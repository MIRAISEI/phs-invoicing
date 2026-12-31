"use server";

import { revalidatePath } from "next/cache";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireRole } from "@/lib/rbac";
import { calculateInvoiceTotals } from "@/lib/invoice-math";
import { renderTaxInvoicePdfBuffer } from "@/lib/pdf/tax-invoice";
import { getSignedR2Url, uploadToR2 } from "@/lib/r2";
import {
  cancelInvoiceSchema,
  createInvoiceSchema,
} from "@/lib/validations/invoices";

export async function listInvoices(input: {
  search?: string;
  status?: string;
  fromDate?: string;
  toDate?: string;
  page?: number;
  pageSize?: number;
} = {}) {
  const user = await requireAuth();
  const q = input.search?.trim();
  const pageSize = Math.min(100, Math.max(1, Math.floor(input.pageSize ?? 25)));
  const page = Math.max(1, Math.floor(input.page ?? 1));
  const now = new Date();
  const todayStart = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  );
  const where: Prisma.InvoiceWhereInput = {
    companyId: user.companyId,
    ...(q
      ? {
          OR: [
            { invoiceNumber: { contains: q, mode: "insensitive" as const } },
            { customerNameSnapshot: { contains: q, mode: "insensitive" as const } },
            { poNo: { contains: q, mode: "insensitive" as const } },
          ],
        }
      : {}),
    ...(input.fromDate || input.toDate
      ? {
          issueDate: {
            ...(input.fromDate
              ? { gte: new Date(`${input.fromDate}T00:00:00.000Z`) }
              : {}),
            ...(input.toDate
              ? { lte: new Date(`${input.toDate}T23:59:59.999Z`) }
              : {}),
          },
        }
      : {}),
    ...(input.status === "DRAFT" || input.status === "CANCELLED"
      ? { status: input.status }
      : input.status === "ISSUED"
        ? { status: "ISSUED" as const }
        : input.status === "UNPAID"
          ? { status: "ISSUED" as const, paymentStatus: "UNPAID" as const }
          : input.status === "PARTIALLY_PAID"
            ? {
                status: "ISSUED" as const,
                paymentStatus: "PARTIALLY_PAID" as const,
              }
            : input.status === "PAID"
              ? { status: "ISSUED" as const, paymentStatus: "PAID" as const }
              : input.status === "OVERDUE"
                ? {
                    status: "ISSUED" as const,
                    balanceDue: { gt: 0 },
                    dueDate: { lt: todayStart },
                  }
                : {}),
  };

  const [invoices, total] = await Promise.all([
    prisma.invoice.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.invoice.count({ where }),
  ]);

  return {
    invoices: invoices.map((inv) => ({
      ...inv,
      vatRateSnapshot: Number(inv.vatRateSnapshot),
      subtotal: Number(inv.subtotal),
      vatAmount: Number(inv.vatAmount),
      total: Number(inv.total),
      balanceDue: Number(inv.balanceDue),
      paidAmount: Number(inv.paidAmount),
    })),
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  };
}

export async function getInvoice(id: string) {
  const user = await requireAuth();
  const inv = await prisma.invoice.findFirst({
    where: { id, companyId: user.companyId },
    include: {
      items: true,
      payments: { orderBy: { paymentDate: "desc" } },
    },
  });
  if (!inv) return null;

  const computedLineDiscounts = calculateInvoiceTotals(
    inv.items.map((line) => ({
      quantity: line.quantity.toString(),
      rate: line.rate.toString(),
      vatTreatment: line.vatTreatmentSnapshot,
      discountType: line.discountType,
      discountValue: line.discountValue.toString(),
    })),
    inv.vatRateSnapshot.toString()
  );

  return {
    ...inv,
    vatRateSnapshot: Number(inv.vatRateSnapshot),
    subtotal: Number(inv.subtotal),
    vatAmount: Number(inv.vatAmount),
    total: Number(inv.total),
    balanceDue: Number(inv.balanceDue),
    discountAmount: Number(inv.discountAmount),
    ssclAmount: Number(inv.ssclAmount),
    subtotalBeforeDiscount: Number(computedLineDiscounts.linesSum),
    items: inv.items.map((line, index) => ({
      ...line,
      quantity: Number(line.quantity),
      rate: Number(line.rate),
      lineTotal: Number(line.lineTotal),
      lineDiscount: Number(computedLineDiscounts.lines[index].lineDiscount),
    })),
    payments: inv.payments.map((payment) => ({
      ...payment,
      amount: Number(payment.amount),
    })),
  };
}

export async function createInvoice(input: unknown) {
  const user = await requireAuth();
  const parsed = createInvoiceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const itemIds = [...new Set(parsed.data.lines.map((line) => line.itemId))];
  const accessibleItemCount = await prisma.item.count({
    where: { companyId: user.companyId, id: { in: itemIds } },
  });
  if (accessibleItemCount !== itemIds.length) {
    return { ok: false as const, error: "One or more items were not found." };
  }

  const [customer, company, vatRateRecord, ssclCategory] = await Promise.all([
    prisma.customer.findFirst({
      where: { id: parsed.data.customerId, companyId: user.companyId },
    }),
    prisma.companyProfile.findUnique({ where: { id: user.companyId } }),
    prisma.vatRate.findFirst({
      where: {
        companyId: user.companyId,
        effectiveFrom: { lte: parsed.data.issueDate },
      },
      orderBy: { effectiveFrom: "desc" },
    }),
    parsed.data.ssclEnabled && parsed.data.ssclCategoryId
      ? prisma.ssclCategory.findFirst({
          where: {
            id: parsed.data.ssclCategoryId,
            companyId: user.companyId,
            isActive: true,
          },
        })
      : Promise.resolve(null),
  ]);

  if (!customer) {
    return { ok: false as const, error: "Customer not found." };
  }
  if (parsed.data.ssclEnabled && !ssclCategory) {
    return { ok: false as const, error: "Select a valid SSCL category." };
  }

  const vatRate = vatRateRecord ? Number(vatRateRecord.rate) : 18;
  const ssclRate = company ? Number(company.ssclRate) : 2.5;
  const ssclLiablePct = ssclCategory ? Number(ssclCategory.liablePct) : 0;
  const ssclEnabled = Boolean(parsed.data.ssclEnabled && ssclCategory);

  const totals = calculateInvoiceTotals(
    parsed.data.lines,
    vatRate,
    {
      discountType: parsed.data.discountType,
      discountValue: parsed.data.discountValue,
    },
    {
      enabled: ssclEnabled,
      liablePct: ssclLiablePct,
      ssclRate,
      manualAmount: ssclCategory?.isManualAmount
        ? parsed.data.ssclManualAmount
        : undefined,
    }
  );

  const dueDate = new Date(parsed.data.issueDate);
  dueDate.setDate(dueDate.getDate() + parsed.data.termsDays);

  const created = await prisma.invoice.create({
    data: {
      companyId: user.companyId,
      invoiceNumber: null,
      status: "DRAFT",
      paymentStatus: "UNPAID",
      issueDate: parsed.data.issueDate,
      deliveryDate: parsed.data.deliveryDate ?? null,
      termsDays: parsed.data.termsDays,
      dueDate,
      poNo: parsed.data.poNo || null,
      poDate: parsed.data.poDate ?? null,
      subject: parsed.data.subject || null,
      notes: parsed.data.notes || null,
      customerId: customer.id,
      customerNameSnapshot: customer.name,
      customerVatSnapshot: customer.vatRegNo,
      billingAddressSnapshot: customer.billingAddress,
      deliveryAddressSnapshot: parsed.data.deliveryAddress || null,
      vatRateSnapshot: vatRate,
      subtotal: totals.subtotal,
      discountType: parsed.data.discountType ?? null,
      discountValue: parsed.data.discountValue ?? 0,
      discountAmount: totals.discountAmount,
      ssclEnabled,
      ssclCategoryNameSnapshot: ssclCategory?.name ?? null,
      ssclIsManualSnapshot: Boolean(ssclCategory?.isManualAmount),
      ssclLiablePctSnapshot: ssclLiablePct,
      ssclRateSnapshot: ssclRate,
      ssclAmount: totals.ssclAmount,
      vatAmount: totals.vatAmount,
      total: totals.total,
      paidAmount: "0.00",
      balanceDue: totals.balanceDue,
      termsSnapshot: company?.defaultTerms ?? "Pay within 30 days",
      closingNoteSnapshot: company?.closingNote ?? "Thanks for your business.",
      createdById: user.id,
      items: {
        create: parsed.data.lines.map((line, idx) => ({
          itemId: line.itemId,
          codeSnapshot: line.code,
          descriptionSnapshot: line.description,
          unitSnapshot: line.unit,
          quantity: line.quantity,
          rate: line.rate,
          discountType: line.discountType ?? null,
          discountValue: line.discountValue ?? 0,
          vatTreatmentSnapshot: line.vatTreatment,
          lineTotal: totals.lines[idx].lineTotal,
        })),
      },
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      companyId: user.companyId,
      action: "CREATED",
      entityType: "Invoice",
      entityId: created.id,
    },
  });

  revalidatePath("/invoices");
  return { ok: true as const, id: created.id };
}

export async function updateInvoice(id: string, input: unknown) {
  const user = await requireAuth();
  const existing = await prisma.invoice.findFirst({
    where: { id, companyId: user.companyId },
  });
  if (!existing || existing.status !== "DRAFT") {
    return {
      ok: false as const,
      error: "Only DRAFT invoices can be edited.",
    };
  }

  const parsed = createInvoiceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const itemIds = [...new Set(parsed.data.lines.map((line) => line.itemId))];
  const accessibleItemCount = await prisma.item.count({
    where: { companyId: user.companyId, id: { in: itemIds } },
  });
  if (accessibleItemCount !== itemIds.length) {
    return { ok: false as const, error: "One or more items were not found." };
  }

  const [customer, company, vatRateRecord, ssclCategory] = await Promise.all([
    prisma.customer.findFirst({
      where: { id: parsed.data.customerId, companyId: user.companyId },
    }),
    prisma.companyProfile.findUnique({ where: { id: user.companyId } }),
    prisma.vatRate.findFirst({
      where: {
        companyId: user.companyId,
        effectiveFrom: { lte: parsed.data.issueDate },
      },
      orderBy: { effectiveFrom: "desc" },
    }),
    parsed.data.ssclEnabled && parsed.data.ssclCategoryId
      ? prisma.ssclCategory.findFirst({
          where: {
            id: parsed.data.ssclCategoryId,
            companyId: user.companyId,
            isActive: true,
          },
        })
      : Promise.resolve(null),
  ]);
  if (!customer) {
    return { ok: false as const, error: "Customer not found." };
  }
  if (parsed.data.ssclEnabled && !ssclCategory) {
    return { ok: false as const, error: "Select a valid SSCL category." };
  }

  const vatRate = vatRateRecord ? Number(vatRateRecord.rate) : 18;
  const ssclRate = company ? Number(company.ssclRate) : 2.5;
  const ssclLiablePct = ssclCategory ? Number(ssclCategory.liablePct) : 0;
  const ssclEnabled = Boolean(parsed.data.ssclEnabled && ssclCategory);
  const totals = calculateInvoiceTotals(
    parsed.data.lines,
    vatRate,
    {
      discountType: parsed.data.discountType,
      discountValue: parsed.data.discountValue,
    },
    {
      enabled: ssclEnabled,
      liablePct: ssclLiablePct,
      ssclRate,
      manualAmount: ssclCategory?.isManualAmount
        ? parsed.data.ssclManualAmount
        : undefined,
    }
  );
  const dueDate = new Date(parsed.data.issueDate);
  dueDate.setDate(dueDate.getDate() + parsed.data.termsDays);

  await prisma.invoice.update({
    where: { id, companyId: user.companyId, status: "DRAFT" },
    data: {
      issueDate: parsed.data.issueDate,
      deliveryDate: parsed.data.deliveryDate ?? null,
      termsDays: parsed.data.termsDays,
      dueDate,
      poNo: parsed.data.poNo || null,
      poDate: parsed.data.poDate ?? null,
      subject: parsed.data.subject || null,
      notes: parsed.data.notes || null,
      customerId: customer.id,
      customerNameSnapshot: customer.name,
      customerVatSnapshot: customer.vatRegNo,
      billingAddressSnapshot: customer.billingAddress,
      deliveryAddressSnapshot: parsed.data.deliveryAddress || null,
      vatRateSnapshot: vatRate,
      subtotal: totals.subtotal,
      discountType: parsed.data.discountType ?? null,
      discountValue: parsed.data.discountValue,
      discountAmount: totals.discountAmount,
      ssclEnabled,
      ssclCategoryNameSnapshot: ssclCategory?.name ?? null,
      ssclIsManualSnapshot: Boolean(ssclCategory?.isManualAmount),
      ssclLiablePctSnapshot: ssclLiablePct,
      ssclRateSnapshot: ssclRate,
      ssclAmount: totals.ssclAmount,
      vatAmount: totals.vatAmount,
      total: totals.total,
      balanceDue: totals.balanceDue,
      paidAmount: "0.00",
      paymentStatus: "UNPAID",
      items: {
        deleteMany: {},
        create: parsed.data.lines.map((line, idx) => ({
          itemId: line.itemId,
          codeSnapshot: line.code,
          descriptionSnapshot: line.description,
          unitSnapshot: line.unit,
          quantity: line.quantity,
          rate: line.rate,
          discountType: line.discountType ?? null,
          discountValue: line.discountValue ?? 0,
          vatTreatmentSnapshot: line.vatTreatment,
          lineTotal: totals.lines[idx].lineTotal,
        })),
      },
    },
  });

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  return { ok: true as const };
}

export async function issueInvoice(id: string) {
  const user = await requireAuth();

  const issued = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT "id" FROM "Invoice"
      WHERE "id" = ${id} AND "companyId" = ${user.companyId}
      FOR UPDATE
    `;
    const inv = await tx.invoice.findFirst({
      where: { id, companyId: user.companyId },
      include: { items: true },
    });
    if (!inv || inv.status !== "DRAFT") {
      throw new Error("Only DRAFT invoices can be issued.");
    }

    const [customer, company] = await Promise.all([
      tx.customer.findFirst({
        where: { id: inv.customerId, companyId: user.companyId },
      }),
      tx.companyProfile.findUnique({ where: { id: user.companyId } }),
    ]);

    const series = customer?.invoiceCode || "INV";
    const counterSeries = `${user.companyId}:${series}`;
    await tx.invoiceCounter.upsert({
      where: { series: counterSeries },
      update: {},
      create: {
        series: counterSeries,
        companyId: user.companyId,
        nextValue: 1,
      },
    });

    const rows = await tx.$queryRaw<{ nextValue: number }[]>`
      UPDATE "InvoiceCounter"
      SET "nextValue" = "nextValue" + 1
      WHERE "series" = ${counterSeries}
      RETURNING "nextValue"
    `;
    const seq = (rows[0]?.nextValue ?? 2) - 1;
    const yy = inv.issueDate.getFullYear().toString().slice(-2);
    const month = inv.issueDate
      .toLocaleString("en-US", { month: "short" })
      .toUpperCase();
    const invoiceNumber = `${yy}${month}_${series}_${String(seq).padStart(4, "0")}`;

    const lineDiscounts = calculateInvoiceTotals(
      inv.items.map((line) => ({
        quantity: line.quantity.toString(),
        rate: line.rate.toString(),
        vatTreatment: line.vatTreatmentSnapshot,
        discountType: line.discountType,
        discountValue: line.discountValue.toString(),
      })),
      inv.vatRateSnapshot.toString()
    );
    let companyLogoUrl: string | null = null;
    if (company?.logoR2Key && process.env.R2_BUCKET_NAME) {
      companyLogoUrl = await getSignedR2Url(company.logoR2Key, 300);
    }

    const pdfBuffer = await renderTaxInvoicePdfBuffer({
      invoiceNumber,
      status: "ISSUED",
      issueDate: inv.issueDate.toISOString().slice(0, 10),
      dueDate: inv.dueDate.toISOString().slice(0, 10),
      deliveryDate: inv.deliveryDate
        ? inv.deliveryDate.toISOString().slice(0, 10)
        : null,
      termsDays: inv.termsDays,
      poNo: inv.poNo,
      subject: inv.subject,
      notes: inv.notes,
      companyName:
        company?.name ?? "Prestige Hospitality Supplies PVT LTD",
      companyVatRegNo: company?.vatRegNo ?? "228897043",
      companyAddress: company?.address ?? "Colombo, Sri Lanka",
      companyLogoUrl,
      customerName: inv.customerNameSnapshot,
      customerId: customer?.id ?? inv.customerId,
      customerCode: customer?.customerCode ?? null,
      customerBrNo: customer?.brNo ?? null,
      customerAttention: customer?.attentionPerson ?? null,
      customerPhone: customer?.phone ?? null,
      customerPhone2: customer?.phone2 ?? null,
      customerVatRegNo: inv.customerVatSnapshot,
      billingAddress: inv.billingAddressSnapshot,
      deliveryAddress: inv.deliveryAddressSnapshot,
      vatRatePercent: Number(inv.vatRateSnapshot).toString(),
      subtotal: Number(inv.subtotal).toFixed(2),
      subtotalBeforeDiscount: lineDiscounts.linesSum,
      discountAmount: Number(inv.discountAmount).toFixed(2),
      ssclEnabled: inv.ssclEnabled,
      ssclCategoryName: inv.ssclCategoryNameSnapshot,
      ssclIsManualAmount: inv.ssclIsManualSnapshot,
      ssclLiablePct: Number(inv.ssclLiablePctSnapshot).toString(),
      ssclRate: Number(inv.ssclRateSnapshot).toString(),
      ssclAmount: Number(inv.ssclAmount).toFixed(2),
      vatAmount: Number(inv.vatAmount).toFixed(2),
      total: Number(inv.total).toFixed(2),
      balanceDue: Number(inv.balanceDue).toFixed(2),
      closingNote: inv.closingNoteSnapshot,
      items: inv.items.map((l, idx) => ({
        code: l.codeSnapshot,
        description: l.descriptionSnapshot,
        unit: l.unitSnapshot,
        quantity: Number(l.quantity).toFixed(2),
        rate: Number(l.rate).toFixed(2),
        discount: lineDiscounts.lines[idx].lineDiscount,
        lineTotal: Number(l.lineTotal).toFixed(2),
      })),
    });

    const cleanName = invoiceNumber.replace(/\s+/g, "");
    const year = inv.issueDate.getFullYear();
    const pdfR2Key = `invoices/${year}/${cleanName}.pdf`;

    if (process.env.R2_BUCKET_NAME) {
      await uploadToR2(pdfR2Key, pdfBuffer, "application/pdf");
    }

    const updated = await tx.invoice.update({
      where: { id, companyId: user.companyId },
      data: {
        invoiceNumber,
        status: "ISSUED",
        issuedAt: new Date(),
        pdfR2Key: process.env.R2_BUCKET_NAME ? pdfR2Key : null,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: user.id,
        companyId: user.companyId,
        action: "ISSUED",
        entityType: "Invoice",
        entityId: id,
        metadata: { invoiceNumber },
      },
    });

    return updated;
  });

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  return { ok: true as const, invoiceNumber: issued.invoiceNumber };
}

export async function cancelInvoice(input: unknown) {
  const user = await requireRole(["ADMIN"]);
  const parsed = cancelInvoiceSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Cancellation reason is required.",
    };
  }

  const result = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`
      SELECT "id" FROM "Invoice"
      WHERE "id" = ${parsed.data.id} AND "companyId" = ${user.companyId}
      FOR UPDATE
    `;
    const inv = await tx.invoice.findFirst({
      where: { id: parsed.data.id, companyId: user.companyId },
      include: { items: true },
    });
    if (!inv || inv.status !== "ISSUED") {
      return {
        ok: false as const,
        error: "Only ISSUED invoices can be cancelled.",
      };
    }
    const paymentCount = await tx.payment.count({
      where: {
        invoiceId: inv.id,
        companyId: user.companyId,
        reversedAt: null,
      },
    });
    if (paymentCount > 0) {
      return {
        ok: false as const,
        error: "Reverse all payments before cancelling this invoice.",
      };
    }

    const [company, customer] = await Promise.all([
      tx.companyProfile.findUnique({ where: { id: user.companyId } }),
      tx.customer.findFirst({
        where: { id: inv.customerId, companyId: user.companyId },
      }),
    ]);
    const lineDiscounts = calculateInvoiceTotals(
      inv.items.map((line) => ({
        quantity: line.quantity.toString(),
        rate: line.rate.toString(),
        vatTreatment: line.vatTreatmentSnapshot,
        discountType: line.discountType,
        discountValue: line.discountValue.toString(),
      })),
      inv.vatRateSnapshot.toString()
    );
    let companyLogoUrl: string | null = null;
    if (company?.logoR2Key && process.env.R2_BUCKET_NAME) {
      companyLogoUrl = await getSignedR2Url(company.logoR2Key, 300);
    }

    let cancelledPdfR2Key: string | null = null;
    if (process.env.R2_BUCKET_NAME && inv.invoiceNumber) {
      const pdfBuffer = await renderTaxInvoicePdfBuffer({
        invoiceNumber: inv.invoiceNumber,
        status: "CANCELLED",
        issueDate: inv.issueDate.toISOString().slice(0, 10),
        dueDate: inv.dueDate.toISOString().slice(0, 10),
        deliveryDate: inv.deliveryDate
          ? inv.deliveryDate.toISOString().slice(0, 10)
          : null,
        termsDays: inv.termsDays,
        poNo: inv.poNo,
        subject: inv.subject,
        notes: inv.notes,
        companyName: company?.name ?? "Prestige Hospitality Supplies PVT LTD",
        companyVatRegNo: company?.vatRegNo ?? "228897043",
        companyAddress: company?.address ?? "Colombo, Sri Lanka",
        companyLogoUrl,
        customerName: inv.customerNameSnapshot,
        customerId: customer?.id ?? inv.customerId,
        customerCode: customer?.customerCode ?? null,
        customerBrNo: customer?.brNo ?? null,
        customerAttention: customer?.attentionPerson ?? null,
        customerPhone: customer?.phone ?? null,
        customerPhone2: customer?.phone2 ?? null,
        customerVatRegNo: inv.customerVatSnapshot,
        billingAddress: inv.billingAddressSnapshot,
        deliveryAddress: inv.deliveryAddressSnapshot,
        vatRatePercent: Number(inv.vatRateSnapshot).toString(),
        subtotal: Number(inv.subtotal).toFixed(2),
        subtotalBeforeDiscount: lineDiscounts.linesSum,
        discountAmount: Number(inv.discountAmount).toFixed(2),
        ssclEnabled: inv.ssclEnabled,
        ssclCategoryName: inv.ssclCategoryNameSnapshot,
        ssclIsManualAmount: inv.ssclIsManualSnapshot,
        ssclLiablePct: Number(inv.ssclLiablePctSnapshot).toString(),
        ssclRate: Number(inv.ssclRateSnapshot).toString(),
        ssclAmount: Number(inv.ssclAmount).toFixed(2),
        vatAmount: Number(inv.vatAmount).toFixed(2),
        total: Number(inv.total).toFixed(2),
        balanceDue: Number(inv.balanceDue).toFixed(2),
        closingNote: inv.closingNoteSnapshot,
        items: inv.items.map((line, idx) => ({
          code: line.codeSnapshot,
          description: line.descriptionSnapshot,
          unit: line.unitSnapshot,
          quantity: Number(line.quantity).toFixed(2),
          rate: Number(line.rate).toFixed(2),
          discount: lineDiscounts.lines[idx].lineDiscount,
          lineTotal: Number(line.lineTotal).toFixed(2),
        })),
      });

      const cleanName = inv.invoiceNumber.replace(/\s+/g, "");
      cancelledPdfR2Key = `invoices/${inv.issueDate.getFullYear()}/${cleanName}-CANCELLED.pdf`;
      await uploadToR2(cancelledPdfR2Key, pdfBuffer, "application/pdf");
    }

    await tx.invoice.update({
      where: { id: inv.id, companyId: user.companyId },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancelReason: parsed.data.reason,
        cancelledPdfR2Key,
      },
    });

    await tx.auditLog.create({
      data: {
        userId: user.id,
        companyId: user.companyId,
        action: "CANCELLED",
        entityType: "Invoice",
        entityId: inv.id,
        metadata: {
          invoiceNumber: inv.invoiceNumber,
          reason: parsed.data.reason,
        },
      },
    });

    return { ok: true as const, id: inv.id };
  });

  if (!result.ok) return result;

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${result.id}`);
  return { ok: true as const };
}

export async function duplicateInvoice(id: string) {
  const user = await requireAuth();
  const inv = await prisma.invoice.findFirst({
    where: { id, companyId: user.companyId },
    include: { items: true },
  });
  if (!inv) {
    return { ok: false as const, error: "Invoice not found." };
  }

  const today = new Date();
  const dueDate = new Date(today);
  dueDate.setDate(dueDate.getDate() + inv.termsDays);
  const totals = calculateInvoiceTotals(
    inv.items.map((line) => ({
      quantity: line.quantity.toString(),
      rate: line.rate.toString(),
      vatTreatment: line.vatTreatmentSnapshot,
      discountType: line.discountType,
      discountValue: line.discountValue.toString(),
    })),
    inv.vatRateSnapshot.toString(),
    {
      discountType: inv.discountType,
      discountValue: inv.discountValue.toString(),
    },
    {
      enabled: inv.ssclEnabled,
      liablePct: inv.ssclLiablePctSnapshot.toString(),
      ssclRate: inv.ssclRateSnapshot.toString(),
      manualAmount: inv.ssclIsManualSnapshot
        ? inv.ssclAmount.toString()
        : undefined,
    }
  );

  const copy = await prisma.invoice.create({
    data: {
      companyId: user.companyId,
      invoiceNumber: null,
      status: "DRAFT",
      paymentStatus: "UNPAID",
      issueDate: today,
      deliveryDate: inv.deliveryDate,
      termsDays: inv.termsDays,
      dueDate,
      poNo: inv.poNo,
      poDate: inv.poDate,
      subject: inv.subject,
      notes: inv.notes,
      customerId: inv.customerId,
      customerNameSnapshot: inv.customerNameSnapshot,
      customerVatSnapshot: inv.customerVatSnapshot,
      billingAddressSnapshot: inv.billingAddressSnapshot,
      deliveryAddressSnapshot: inv.deliveryAddressSnapshot,
      vatRateSnapshot: inv.vatRateSnapshot,
      subtotal: totals.subtotal,
      discountType: inv.discountType,
      discountValue: inv.discountValue,
      discountAmount: totals.discountAmount,
      ssclEnabled: inv.ssclEnabled,
      ssclCategoryNameSnapshot: inv.ssclCategoryNameSnapshot,
      ssclIsManualSnapshot: inv.ssclIsManualSnapshot,
      ssclLiablePctSnapshot: inv.ssclLiablePctSnapshot,
      ssclRateSnapshot: inv.ssclRateSnapshot,
      ssclAmount: totals.ssclAmount,
      vatAmount: totals.vatAmount,
      total: totals.total,
      paidAmount: "0.00",
      balanceDue: totals.balanceDue,
      termsSnapshot: inv.termsSnapshot,
      closingNoteSnapshot: inv.closingNoteSnapshot,
      createdById: user.id,
      items: {
        create: inv.items.map((l, idx) => ({
          itemId: l.itemId,
          codeSnapshot: l.codeSnapshot,
          descriptionSnapshot: l.descriptionSnapshot,
          unitSnapshot: l.unitSnapshot,
          quantity: l.quantity,
          rate: l.rate,
          discountType: l.discountType,
          discountValue: l.discountValue,
          vatTreatmentSnapshot: l.vatTreatmentSnapshot,
          lineTotal: totals.lines[idx].lineTotal,
        })),
      },
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      companyId: user.companyId,
      action: "CREATED",
      entityType: "Invoice",
      entityId: copy.id,
      metadata: { duplicatedFrom: inv.id },
    },
  });

  revalidatePath("/invoices");
  return { ok: true as const, id: copy.id };
}

export async function getInvoiceDownloadUrl(id: string) {
  const user = await requireAuth();
  const inv = await prisma.invoice.findFirst({
    where: { id, companyId: user.companyId },
  });
  if (!inv) {
    return { ok: false as const, error: "Invoice not found." };
  }

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      companyId: user.companyId,
      action: "DOWNLOADED",
      entityType: "Invoice",
      entityId: id,
    },
  });

  if (inv.status === "ISSUED" && inv.pdfR2Key && process.env.R2_BUCKET_NAME) {
    const url = await getSignedR2Url(inv.pdfR2Key, 300);
    return { ok: true as const, url };
  }

  if (
    inv.status === "CANCELLED" &&
    inv.cancelledPdfR2Key &&
    process.env.R2_BUCKET_NAME
  ) {
    const url = await getSignedR2Url(inv.cancelledPdfR2Key, 300);
    return { ok: true as const, url };
  }

  return { ok: true as const, url: `/api/invoices/${id}/pdf` };
}
