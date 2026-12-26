"use server";

import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";

export async function getVatReport(from?: string, to?: string) {
  await requireAuth();

  const now = new Date();
  const startDate = from
    ? new Date(`${from}T00:00:00.000Z`)
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const endDate = to
    ? new Date(`${to}T23:59:59.999Z`)
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));

  const invoices = await prisma.invoice.findMany({
    where: {
      status: { in: ["ISSUED", "CANCELLED"] },
      issueDate: { gte: startDate, lte: endDate },
    },
    orderBy: { issueDate: "asc" },
  });

  let totalTaxable = new Decimal(0);
  let totalVat = new Decimal(0);
  let totalAmount = new Decimal(0);

  const rows = invoices.map((inv) => {
    const subtotal = new Decimal(inv.subtotal.toString());
    const vat = new Decimal(inv.vatAmount.toString());
    const total = new Decimal(inv.total.toString());

    if (inv.status === "ISSUED") {
      totalTaxable = totalTaxable.plus(subtotal);
      totalVat = totalVat.plus(vat);
      totalAmount = totalAmount.plus(total);
    }

    return {
      id: inv.id,
      invoiceNumber: inv.invoiceNumber ?? "—",
      issueDate: inv.issueDate.toISOString().slice(0, 10),
      customerName: inv.customerNameSnapshot,
      customerVat: inv.customerVatSnapshot ?? "—",
      status: inv.status,
      taxableValue: Number(subtotal.toFixed(2)),
      vatAmount: Number(vat.toFixed(2)),
      total: Number(total.toFixed(2)),
    };
  });

  return {
    from: startDate.toISOString().slice(0, 10),
    to: endDate.toISOString().slice(0, 10),
    rows,
    totals: {
      taxableValue: Number(totalTaxable.toFixed(2)),
      vatAmount: Number(totalVat.toFixed(2)),
      total: Number(totalAmount.toFixed(2)),
    },
  };
}

export async function getSalesSummary(from?: string, to?: string) {
  await requireAuth();
  const startDate = from
    ? new Date(`${from}T00:00:00.000Z`)
    : new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), 1));
  const endDate = to
    ? new Date(`${to}T23:59:59.999Z`)
    : new Date(
        Date.UTC(
          new Date().getUTCFullYear(),
          new Date().getUTCMonth() + 1,
          0,
          23,
          59,
          59,
          999
        )
      );

  const invoices = await prisma.invoice.findMany({
    where: {
      status: "ISSUED",
      issueDate: { gte: startDate, lte: endDate },
    },
    orderBy: { issueDate: "asc" },
  });

  let subtotal = new Decimal(0);
  let discount = new Decimal(0);
  let sscl = new Decimal(0);
  let vat = new Decimal(0);
  let total = new Decimal(0);

  const rows = invoices.map((inv) => {
    subtotal = subtotal.plus(inv.subtotal.toString());
    discount = discount.plus(inv.discountAmount.toString());
    sscl = sscl.plus(inv.ssclAmount.toString());
    vat = vat.plus(inv.vatAmount.toString());
    total = total.plus(inv.total.toString());

    return {
      date: inv.issueDate.toISOString().slice(0, 10),
      invoiceNumber: inv.invoiceNumber ?? "—",
      customerName: inv.customerNameSnapshot,
      subtotal: Number(inv.subtotal),
      discount: Number(inv.discountAmount),
      sscl: Number(inv.ssclAmount),
      vat: Number(inv.vatAmount),
      total: Number(inv.total),
    };
  });

  return {
    rows,
    totals: {
      subtotal: Number(subtotal.toFixed(2)),
      discount: Number(discount.toFixed(2)),
      sscl: Number(sscl.toFixed(2)),
      vat: Number(vat.toFixed(2)),
      total: Number(total.toFixed(2)),
    },
  };
}

export async function getSalesByCustomer(from?: string, to?: string) {
  await requireAuth();
  const startDate = from ? new Date(`${from}T00:00:00.000Z`) : new Date(0);
  const endDate = to ? new Date(`${to}T23:59:59.999Z`) : new Date();

  const invoices = await prisma.invoice.findMany({
    where: { status: "ISSUED", issueDate: { gte: startDate, lte: endDate } },
  });

  const map = new Map<
    string,
    { customerName: string; count: number; sales: Decimal; vat: Decimal; total: Decimal }
  >();

  for (const inv of invoices) {
    const cur = map.get(inv.customerId) ?? {
      customerName: inv.customerNameSnapshot,
      count: 0,
      sales: new Decimal(0),
      vat: new Decimal(0),
      total: new Decimal(0),
    };
    cur.count += 1;
    cur.sales = cur.sales.plus(inv.subtotal.toString());
    cur.vat = cur.vat.plus(inv.vatAmount.toString());
    cur.total = cur.total.plus(inv.total.toString());
    map.set(inv.customerId, cur);
  }

  return Array.from(map.values()).map((r) => ({
    customerName: r.customerName,
    invoiceCount: r.count,
    sales: Number(r.sales.toFixed(2)),
    vat: Number(r.vat.toFixed(2)),
    total: Number(r.total.toFixed(2)),
  }));
}

export async function getSalesByItem(from?: string, to?: string) {
  await requireAuth();
  const startDate = from ? new Date(`${from}T00:00:00.000Z`) : new Date(0);
  const endDate = to ? new Date(`${to}T23:59:59.999Z`) : new Date();

  const lines = await prisma.invoiceItem.findMany({
    where: {
      invoice: {
        status: "ISSUED",
        issueDate: { gte: startDate, lte: endDate },
      },
    },
  });

  const map = new Map<
    string,
    { code: string; description: string; qty: Decimal; amount: Decimal }
  >();

  for (const l of lines) {
    const cur = map.get(l.itemId) ?? {
      code: l.codeSnapshot,
      description: l.descriptionSnapshot,
      qty: new Decimal(0),
      amount: new Decimal(0),
    };
    cur.qty = cur.qty.plus(l.quantity.toString());
    cur.amount = cur.amount.plus(l.lineTotal.toString());
    map.set(l.itemId, cur);
  }

  return Array.from(map.values()).map((r) => ({
    code: r.code,
    description: r.description,
    quantitySold: Number(r.qty.toFixed(2)),
    amount: Number(r.amount.toFixed(2)),
  }));
}

export async function getCustomerBalanceSummary() {
  await requireAuth();
  const invoices = await prisma.invoice.findMany({
    where: { status: "ISSUED" },
  });

  const map = new Map<
    string,
    { customerName: string; invoiced: Decimal; paid: Decimal; balance: Decimal }
  >();

  for (const inv of invoices) {
    const cur = map.get(inv.customerId) ?? {
      customerName: inv.customerNameSnapshot,
      invoiced: new Decimal(0),
      paid: new Decimal(0),
      balance: new Decimal(0),
    };
    cur.invoiced = cur.invoiced.plus(inv.total.toString());
    cur.paid = cur.paid.plus(inv.paidAmount.toString());
    cur.balance = cur.balance.plus(inv.balanceDue.toString());
    map.set(inv.customerId, cur);
  }

  return Array.from(map.values()).map((r) => ({
    customerName: r.customerName,
    invoiced: Number(r.invoiced.toFixed(2)),
    paid: Number(r.paid.toFixed(2)),
    balanceDue: Number(r.balance.toFixed(2)),
  }));
}

export async function getArAgingSummary(
  ageBy: "dueDate" | "issueDate" = "dueDate"
) {
  await requireAuth();
  const now = new Date();
  const invoices = await prisma.invoice.findMany({
    where: { status: "ISSUED", balanceDue: { gt: 0 } },
  });

  const map = new Map<
    string,
    {
      customerName: string;
      current: Decimal;
      d1_15: Decimal;
      d16_30: Decimal;
      d31_45: Decimal;
      d45plus: Decimal;
      total: Decimal;
    }
  >();

  for (const inv of invoices) {
    const refDate = ageBy === "dueDate" ? inv.dueDate : inv.issueDate;
    const days = Math.floor(
      (now.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24)
    );
    const bal = new Decimal(inv.balanceDue.toString());

    const cur = map.get(inv.customerId) ?? {
      customerName: inv.customerNameSnapshot,
      current: new Decimal(0),
      d1_15: new Decimal(0),
      d16_30: new Decimal(0),
      d31_45: new Decimal(0),
      d45plus: new Decimal(0),
      total: new Decimal(0),
    };

    if (days <= 0) cur.current = cur.current.plus(bal);
    else if (days <= 15) cur.d1_15 = cur.d1_15.plus(bal);
    else if (days <= 30) cur.d16_30 = cur.d16_30.plus(bal);
    else if (days <= 45) cur.d31_45 = cur.d31_45.plus(bal);
    else cur.d45plus = cur.d45plus.plus(bal);

    cur.total = cur.total.plus(bal);
    map.set(inv.customerId, cur);
  }

  return Array.from(map.values()).map((r) => ({
    customerName: r.customerName,
    current: Number(r.current.toFixed(2)),
    "1-15 Days": Number(r.d1_15.toFixed(2)),
    "16-30 Days": Number(r.d16_30.toFixed(2)),
    "31-45 Days": Number(r.d31_45.toFixed(2)),
    "> 45 Days": Number(r.d45plus.toFixed(2)),
    total: Number(r.total.toFixed(2)),
  }));
}

export async function getPaymentsReceivedReport(from?: string, to?: string) {
  await requireAuth();
  const startDate = from ? new Date(`${from}T00:00:00.000Z`) : new Date(0);
  const endDate = to ? new Date(`${to}T23:59:59.999Z`) : new Date();

  const payments = await prisma.payment.findMany({
    where: { paymentDate: { gte: startDate, lte: endDate } },
    include: { invoice: true },
    orderBy: { paymentDate: "desc" },
  });

  return payments.map((p) => ({
    date: p.paymentDate.toISOString().slice(0, 10),
    invoiceNumber: p.invoice.invoiceNumber ?? "—",
    customerName: p.invoice.customerNameSnapshot,
    mode: p.mode,
    reference: p.reference ?? "—",
    amount: Number(p.amount),
  }));
}
