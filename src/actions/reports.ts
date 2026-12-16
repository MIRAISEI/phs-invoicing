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
