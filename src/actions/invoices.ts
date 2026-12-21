"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireRole } from "@/lib/rbac";
import { calculateInvoiceTotals } from "@/lib/invoice-math";
import { renderTaxInvoicePdfBuffer } from "@/lib/pdf/tax-invoice";
import { getSignedR2Url, uploadToR2 } from "@/lib/r2";
import {
  cancelInvoiceSchema,
  createInvoiceSchema,
} from "@/lib/validations/invoices";

export async function listInvoices(search?: string) {
  await requireAuth();
  const q = search?.trim();

  const invoices = await prisma.invoice.findMany({
    where: q
      ? {
          OR: [
            { invoiceNumber: { contains: q, mode: "insensitive" } },
            { customerNameSnapshot: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { createdAt: "desc" },
  });

  return invoices.map((inv) => ({
    ...inv,
    vatRateSnapshot: Number(inv.vatRateSnapshot),
    subtotal: Number(inv.subtotal),
    vatAmount: Number(inv.vatAmount),
    total: Number(inv.total),
    balanceDue: Number(inv.balanceDue),
  }));
}

export async function getInvoice(id: string) {
  await requireAuth();
  const inv = await prisma.invoice.findUnique({
    where: { id },
    include: { items: true },
  });
  if (!inv) return null;

  return {
    ...inv,
    vatRateSnapshot: Number(inv.vatRateSnapshot),
    subtotal: Number(inv.subtotal),
    vatAmount: Number(inv.vatAmount),
    total: Number(inv.total),
    balanceDue: Number(inv.balanceDue),
    items: inv.items.map((line) => ({
      ...line,
      quantity: Number(line.quantity),
      rate: Number(line.rate),
      lineTotal: Number(line.lineTotal),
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

  const [customer, company, vatRateRecord, ssclCategory] = await Promise.all([
    prisma.customer.findUnique({ where: { id: parsed.data.customerId } }),
    prisma.companyProfile.findUnique({ where: { id: "default" } }),
    prisma.vatRate.findFirst({
      where: { effectiveFrom: { lte: parsed.data.issueDate } },
      orderBy: { effectiveFrom: "desc" },
    }),
    parsed.data.ssclEnabled && parsed.data.ssclCategoryId
      ? prisma.ssclCategory.findUnique({
          where: { id: parsed.data.ssclCategoryId },
        })
      : Promise.resolve(null),
  ]);

  if (!customer) {
    return { ok: false as const, error: "Customer not found." };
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
    }
  );

  const dueDate = new Date(parsed.data.issueDate);
  dueDate.setDate(dueDate.getDate() + parsed.data.termsDays);

  const paidAmount = Math.min(Number(totals.total), parsed.data.paidAmount ?? 0);
  const balanceDueNum = Math.max(0, Number(totals.total) - paidAmount);
  const balanceDue = balanceDueNum.toFixed(2);
  const paymentStatus =
    balanceDueNum === 0 && Number(totals.total) > 0
      ? "PAID"
      : paidAmount > 0
        ? "PARTIALLY_PAID"
        : "UNPAID";

  const created = await prisma.invoice.create({
    data: {
      invoiceNumber: null,
      status: "DRAFT",
      paymentStatus,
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
      ssclLiablePctSnapshot: ssclLiablePct,
      ssclRateSnapshot: ssclRate,
      ssclAmount: totals.ssclAmount,
      vatAmount: totals.vatAmount,
      total: totals.total,
      paidAmount: paidAmount.toFixed(2),
      balanceDue,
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
      action: "CREATED",
      entityType: "Invoice",
      entityId: created.id,
    },
  });

  revalidatePath("/invoices");
  return { ok: true as const, id: created.id };
}

export async function updateInvoice(id: string, input: unknown) {
  await requireAuth();
  const existing = await prisma.invoice.findUnique({ where: { id } });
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

  const [customer, vatRateRecord] = await Promise.all([
    prisma.customer.findUnique({ where: { id: parsed.data.customerId } }),
    prisma.vatRate.findFirst({
      where: { effectiveFrom: { lte: parsed.data.issueDate } },
      orderBy: { effectiveFrom: "desc" },
    }),
  ]);
  if (!customer) {
    return { ok: false as const, error: "Customer not found." };
  }

  const vatRate = vatRateRecord ? Number(vatRateRecord.rate) : 18;
  const totals = calculateInvoiceTotals(parsed.data.lines, vatRate);
  const dueDate = new Date(parsed.data.issueDate);
  dueDate.setDate(dueDate.getDate() + parsed.data.termsDays);

  await prisma.invoice.update({
    where: { id },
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
      vatAmount: totals.vatAmount,
      total: totals.total,
      balanceDue: totals.balanceDue,
      items: {
        deleteMany: {},
        create: parsed.data.lines.map((line, idx) => ({
          itemId: line.itemId,
          codeSnapshot: line.code,
          descriptionSnapshot: line.description,
          unitSnapshot: line.unit,
          quantity: line.quantity,
          rate: line.rate,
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
    const inv = await tx.invoice.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!inv || inv.status !== "DRAFT") {
      throw new Error("Only DRAFT invoices can be issued.");
    }

    const [customer, company] = await Promise.all([
      tx.customer.findUnique({ where: { id: inv.customerId } }),
      tx.companyProfile.findUnique({ where: { id: "default" } }),
    ]);

    const series = customer?.customerCode || customer?.invoiceCode || "INV";
    await tx.invoiceCounter.upsert({
      where: { series },
      update: {},
      create: { series, nextValue: 1 },
    });

    const rows = await tx.$queryRaw<{ nextValue: number }[]>`
      UPDATE "InvoiceCounter"
      SET "nextValue" = "nextValue" + 1
      WHERE "series" = ${series}
      RETURNING "nextValue"
    `;
    const seq = (rows[0]?.nextValue ?? 2) - 1;
    const yy = inv.issueDate.getFullYear().toString().slice(-2);
    const month = inv.issueDate
      .toLocaleString("en-US", { month: "short" })
      .toUpperCase();
    const invoiceNumber = `${yy}${month}_${series}_${String(seq).padStart(4, "0")}`;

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
      customerName: inv.customerNameSnapshot,
      customerVatRegNo: inv.customerVatSnapshot,
      billingAddress: inv.billingAddressSnapshot,
      deliveryAddress: inv.deliveryAddressSnapshot,
      vatRatePercent: Number(inv.vatRateSnapshot).toString(),
      subtotal: Number(inv.subtotal).toFixed(2),
      vatAmount: Number(inv.vatAmount).toFixed(2),
      total: Number(inv.total).toFixed(2),
      balanceDue: Number(inv.balanceDue).toFixed(2),
      closingNote: inv.closingNoteSnapshot,
      items: inv.items.map((l) => ({
        code: l.codeSnapshot,
        description: l.descriptionSnapshot,
        unit: l.unitSnapshot,
        quantity: Number(l.quantity).toFixed(2),
        rate: Number(l.rate).toFixed(2),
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
      where: { id },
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

  const inv = await prisma.invoice.findUnique({
    where: { id: parsed.data.id },
    include: { items: true },
  });
  if (!inv || inv.status !== "ISSUED") {
    return {
      ok: false as const,
      error: "Only ISSUED invoices can be cancelled.",
    };
  }

  const company = await prisma.companyProfile.findUnique({
    where: { id: "default" },
  });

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
      companyName:
        company?.name ?? "Prestige Hospitality Supplies PVT LTD",
      companyVatRegNo: company?.vatRegNo ?? "228897043",
      companyAddress: company?.address ?? "Colombo, Sri Lanka",
      customerName: inv.customerNameSnapshot,
      customerVatRegNo: inv.customerVatSnapshot,
      billingAddress: inv.billingAddressSnapshot,
      deliveryAddress: inv.deliveryAddressSnapshot,
      vatRatePercent: Number(inv.vatRateSnapshot).toString(),
      subtotal: Number(inv.subtotal).toFixed(2),
      vatAmount: Number(inv.vatAmount).toFixed(2),
      total: Number(inv.total).toFixed(2),
      balanceDue: Number(inv.balanceDue).toFixed(2),
      closingNote: inv.closingNoteSnapshot,
      items: inv.items.map((l) => ({
        code: l.codeSnapshot,
        description: l.descriptionSnapshot,
        unit: l.unitSnapshot,
        quantity: Number(l.quantity).toFixed(2),
        rate: Number(l.rate).toFixed(2),
        lineTotal: Number(l.lineTotal).toFixed(2),
      })),
    });

    const cleanName = inv.invoiceNumber.replace(/\s+/g, "");
    const year = inv.issueDate.getFullYear();
    cancelledPdfR2Key = `invoices/${year}/${cleanName}-CANCELLED.pdf`;
    await uploadToR2(cancelledPdfR2Key, pdfBuffer, "application/pdf");
  }

  await prisma.invoice.update({
    where: { id: inv.id },
    data: {
      status: "CANCELLED",
      cancelledAt: new Date(),
      cancelReason: parsed.data.reason,
      cancelledPdfR2Key,
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "CANCELLED",
      entityType: "Invoice",
      entityId: inv.id,
      metadata: {
        invoiceNumber: inv.invoiceNumber,
        reason: parsed.data.reason,
      },
    },
  });

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${inv.id}`);
  return { ok: true as const };
}

export async function duplicateInvoice(id: string) {
  const user = await requireAuth();
  const inv = await prisma.invoice.findUnique({
    where: { id },
    include: { items: true },
  });
  if (!inv) {
    return { ok: false as const, error: "Invoice not found." };
  }

  const today = new Date();
  const dueDate = new Date(today);
  dueDate.setDate(dueDate.getDate() + inv.termsDays);

  const copy = await prisma.invoice.create({
    data: {
      invoiceNumber: null,
      status: "DRAFT",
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
      subtotal: inv.subtotal,
      vatAmount: inv.vatAmount,
      total: inv.total,
      balanceDue: inv.balanceDue,
      termsSnapshot: inv.termsSnapshot,
      closingNoteSnapshot: inv.closingNoteSnapshot,
      createdById: user.id,
      items: {
        create: inv.items.map((l) => ({
          itemId: l.itemId,
          codeSnapshot: l.codeSnapshot,
          descriptionSnapshot: l.descriptionSnapshot,
          unitSnapshot: l.unitSnapshot,
          quantity: l.quantity,
          rate: l.rate,
          vatTreatmentSnapshot: l.vatTreatmentSnapshot,
          lineTotal: l.lineTotal,
        })),
      },
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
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
  const inv = await prisma.invoice.findUnique({ where: { id } });
  if (!inv) {
    return { ok: false as const, error: "Invoice not found." };
  }

  await prisma.auditLog.create({
    data: {
      userId: user.id,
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
