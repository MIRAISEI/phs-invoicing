"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireRole } from "@/lib/rbac";
import { createInvoiceSchema } from "@/lib/validations/invoices";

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

  const [customer, company, vatRateRecord, items] = await Promise.all([
    prisma.customer.findUnique({
      where: { id: parsed.data.customerId },
      include: { deliveryAddresses: true },
    }),
    prisma.companyProfile.findUnique({ where: { id: "default" } }),
    prisma.vatRate.findFirst({
      where: { effectiveFrom: { lte: parsed.data.issueDate } },
      orderBy: { effectiveFrom: "desc" },
    }),
    prisma.item.findMany({
      where: { id: { in: parsed.data.lines.map((l) => l.itemId) } },
    }),
  ]);

  if (!customer) {
    return { ok: false as const, error: "Customer not found." };
  }

  const vatRate = vatRateRecord ? Number(vatRateRecord.rate) : 18;
  const itemMap = new Map(items.map((i) => [i.id, i]));

  let subtotal = 0;
  let vatAmount = 0;

  const lineCreates = parsed.data.lines.map((line) => {
    const item = itemMap.get(line.itemId);
    if (!item) {
      throw new Error(`Item not found: ${line.itemId}`);
    }
    const lineTotal = Number((line.quantity * line.rate).toFixed(2));
    subtotal += lineTotal;
    if (item.vatTreatment === "STANDARD") {
      vatAmount += Number(((lineTotal * vatRate) / 100).toFixed(2));
    }
    return {
      itemId: item.id,
      codeSnapshot: item.code,
      descriptionSnapshot: item.description,
      unitSnapshot: item.unit,
      quantity: line.quantity,
      rate: line.rate,
      vatTreatmentSnapshot: item.vatTreatment,
      lineTotal,
    };
  });

  const total = Number((subtotal + vatAmount).toFixed(2));
  const dueDate = new Date(parsed.data.issueDate);
  dueDate.setDate(dueDate.getDate() + customer.defaultTermsDays);

  const deliveryAddress = parsed.data.deliveryAddressId
    ? customer.deliveryAddresses.find(
        (d) => d.id === parsed.data.deliveryAddressId
      )?.address ?? null
    : customer.deliveryAddresses.find((d) => d.isDefault)?.address ?? null;

  const prefix = customer.invoiceCode ? `${customer.invoiceCode}-` : "INV-";
  const invoiceNumber = `${prefix}${Date.now().toString().slice(-6)}`;

  const created = await prisma.invoice.create({
    data: {
      invoiceNumber,
      status: "DRAFT",
      issueDate: parsed.data.issueDate,
      dueDate,
      customerId: customer.id,
      customerNameSnapshot: customer.name,
      customerVatSnapshot: customer.vatRegNo,
      billingAddressSnapshot: customer.billingAddress,
      deliveryAddressSnapshot: deliveryAddress,
      vatRateSnapshot: vatRate,
      subtotal,
      vatAmount,
      total,
      termsSnapshot: company?.defaultTerms ?? "Pay within 30 days",
      closingNoteSnapshot: company?.closingNote ?? "Thanks for your business.",
      createdById: user.id,
      items: {
        create: lineCreates,
      },
    },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "CREATED",
      entityType: "Invoice",
      entityId: created.id,
      metadata: { invoiceNumber: created.invoiceNumber },
    },
  });

  revalidatePath("/invoices");
  return { ok: true as const, id: created.id };
}

export async function issueInvoice(id: string) {
  const user = await requireAuth();
  const inv = await prisma.invoice.findUnique({ where: { id } });
  if (!inv || inv.status !== "DRAFT") {
    return { ok: false as const, error: "Only DRAFT invoices can be issued." };
  }

  await prisma.invoice.update({
    where: { id },
    data: { status: "ISSUED", issuedAt: new Date() },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "ISSUED",
      entityType: "Invoice",
      entityId: id,
      metadata: { invoiceNumber: inv.invoiceNumber },
    },
  });

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  return { ok: true as const };
}

export async function cancelInvoice(id: string) {
  const user = await requireRole(["ADMIN"]);
  const inv = await prisma.invoice.findUnique({ where: { id } });
  if (!inv || inv.status !== "ISSUED") {
    return {
      ok: false as const,
      error: "Only ISSUED invoices can be cancelled.",
    };
  }

  await prisma.invoice.update({
    where: { id },
    data: { status: "CANCELLED", cancelledAt: new Date() },
  });

  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "CANCELLED",
      entityType: "Invoice",
      entityId: id,
      metadata: { invoiceNumber: inv.invoiceNumber },
    },
  });

  revalidatePath("/invoices");
  revalidatePath(`/invoices/${id}`);
  return { ok: true as const };
}

export async function recordInvoiceDownload(id: string) {
  const user = await requireAuth();
  await prisma.auditLog.create({
    data: {
      userId: user.id,
      action: "DOWNLOADED",
      entityType: "Invoice",
      entityId: id,
    },
  });
  return { ok: true as const };
}
