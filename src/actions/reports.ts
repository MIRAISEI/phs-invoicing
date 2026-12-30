"use server";

import Decimal from "decimal.js";
import { prisma } from "@/lib/prisma";
import { resolveReportCompanyId } from "@/lib/report-scope";
import { summarizeSalesByItem } from "@/lib/sales-by-item";

export async function getReportFilterOptions(
  requestedCompanyId: string,
  includeCustomers: boolean,
  includeItems: boolean
) {
  const companyId = await resolveReportCompanyId(requestedCompanyId);
  const [customers, items] = await Promise.all([
    includeCustomers
      ? prisma.customer.findMany({
          where: { companyId },
          select: { id: true, name: true, customerCode: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
    includeItems
      ? prisma.item.findMany({
          where: { companyId },
          select: { id: true, code: true, description: true },
          orderBy: { code: "asc" },
        })
      : Promise.resolve([]),
  ]);
  return {
    customers: customers.map((customer) => ({
      id: customer.id,
      name: customer.name,
      code: customer.customerCode,
    })),
    items: items.map((item) => ({
      id: item.id,
      name: item.description,
      code: item.code,
    })),
  };
}

export async function getVatReport(
  from?: string,
  to?: string,
  requestedCompanyId?: string
) {
  const companyId = await resolveReportCompanyId(requestedCompanyId);

  const now = new Date();
  const startDate = from
    ? new Date(`${from}T00:00:00.000Z`)
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const endDate = to
    ? new Date(`${to}T23:59:59.999Z`)
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999));

  const invoices = await prisma.invoice.findMany({
    where: {
      companyId,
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

export async function getSalesSummary(
  from?: string,
  to?: string,
  groupBy: "invoice" | "day" | "week" | "month" = "invoice",
  customerId?: string,
  requestedCompanyId?: string
) {
  const companyId = await resolveReportCompanyId(requestedCompanyId);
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
      companyId,
      status: "ISSUED",
      issueDate: { gte: startDate, lte: endDate },
      ...(customerId ? { customerId } : {}),
    },
    orderBy: { issueDate: "asc" },
  });

  let subtotal = new Decimal(0);
  let discount = new Decimal(0);
  let sscl = new Decimal(0);
  let vat = new Decimal(0);
  let total = new Decimal(0);

  const invoiceRows = invoices.map((inv) => {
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
      salesWithTax: Number(inv.total),
    };
  });

  let rows: Record<string, string | number>[] = invoiceRows;
  if (groupBy !== "invoice") {
    const grouped = new Map<
      string,
      {
        invoiceCount: number;
        subtotal: Decimal;
        discount: Decimal;
        sscl: Decimal;
        vat: Decimal;
        salesWithTax: Decimal;
      }
    >();
    for (const inv of invoices) {
      const date = new Date(inv.issueDate);
      let period = date.toISOString().slice(0, 10);
      if (groupBy === "week") {
        date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
        period = date.toISOString().slice(0, 10);
      } else if (groupBy === "month") {
        period = date.toISOString().slice(0, 7);
      }
      const current = grouped.get(period) ?? {
        invoiceCount: 0,
        subtotal: new Decimal(0),
        discount: new Decimal(0),
        sscl: new Decimal(0),
        vat: new Decimal(0),
        salesWithTax: new Decimal(0),
      };
      current.invoiceCount += 1;
      current.subtotal = current.subtotal.plus(inv.subtotal.toString());
      current.discount = current.discount.plus(inv.discountAmount.toString());
      current.sscl = current.sscl.plus(inv.ssclAmount.toString());
      current.vat = current.vat.plus(inv.vatAmount.toString());
      current.salesWithTax = current.salesWithTax.plus(inv.total.toString());
      grouped.set(period, current);
    }
    rows = Array.from(grouped, ([period, values]) => ({
      date: period,
      invoiceCount: values.invoiceCount,
      subtotal: Number(values.subtotal.toFixed(2)),
      discount: Number(values.discount.toFixed(2)),
      sscl: Number(values.sscl.toFixed(2)),
      vat: Number(values.vat.toFixed(2)),
      salesWithTax: Number(values.salesWithTax.toFixed(2)),
    }));
  }

  return {
    rows,
    totals: {
      subtotal: Number(subtotal.toFixed(2)),
      discount: Number(discount.toFixed(2)),
      sscl: Number(sscl.toFixed(2)),
      vat: Number(vat.toFixed(2)),
      total: Number(total.toFixed(2)),
      salesWithTax: Number(total.toFixed(2)),
    },
  };
}

export async function getSalesByCustomer(
  from?: string,
  to?: string,
  customerId?: string,
  requestedCompanyId?: string
) {
  const companyId = await resolveReportCompanyId(requestedCompanyId);
  const startDate = from ? new Date(`${from}T00:00:00.000Z`) : new Date(0);
  const endDate = to ? new Date(`${to}T23:59:59.999Z`) : new Date();

  const invoices = await prisma.invoice.findMany({
    where: {
      companyId,
      status: "ISSUED",
      issueDate: { gte: startDate, lte: endDate },
      ...(customerId ? { customerId } : {}),
    },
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

export async function getSalesByItem(
  from?: string,
  to?: string,
  itemId?: string,
  customerId?: string,
  requestedCompanyId?: string
) {
  const companyId = await resolveReportCompanyId(requestedCompanyId);
  const startDate = from ? new Date(`${from}T00:00:00.000Z`) : new Date(0);
  const endDate = to ? new Date(`${to}T23:59:59.999Z`) : new Date();

  const lines = await prisma.invoiceItem.findMany({
    where: {
      invoice: {
        companyId,
        status: "ISSUED",
        issueDate: { gte: startDate, lte: endDate },
        ...(customerId ? { customerId } : {}),
      },
      ...(itemId ? { itemId } : {}),
    },
    include: {
      invoice: {
        select: {
          id: true,
          discountAmount: true,
        },
      },
    },
  });

  return summarizeSalesByItem(
    lines.map((line) => ({
      invoiceId: line.invoice.id,
      itemId: line.itemId,
      code: line.codeSnapshot,
      description: line.descriptionSnapshot,
      quantity: line.quantity.toString(),
      lineTotal: line.lineTotal.toString(),
      invoiceDiscountAmount: line.invoice.discountAmount.toString(),
    }))
  );
}

export async function getCustomerBalanceSummary(requestedCompanyId?: string) {
  const companyId = await resolveReportCompanyId(requestedCompanyId);
  const invoices = await prisma.invoice.findMany({
    where: { companyId, status: "ISSUED" },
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
  ageBy: "dueDate" | "issueDate" = "dueDate",
  requestedCompanyId?: string
) {
  const companyId = await resolveReportCompanyId(requestedCompanyId);
  const now = new Date();
  const invoices = await prisma.invoice.findMany({
    where: {
      companyId,
      status: "ISSUED",
      balanceDue: { gt: 0 },
    },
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

export async function getPaymentsReceivedReport(
  from?: string,
  to?: string,
  customerId?: string,
  requestedCompanyId?: string
) {
  const companyId = await resolveReportCompanyId(requestedCompanyId);
  const startDate = from ? new Date(`${from}T00:00:00.000Z`) : new Date(0);
  const endDate = to ? new Date(`${to}T23:59:59.999Z`) : new Date();

  const payments = await prisma.payment.findMany({
    where: {
      companyId,
      reversedAt: null,
      paymentDate: { gte: startDate, lte: endDate },
      ...(customerId
        ? { invoice: { companyId, customerId } }
        : {}),
    },
    include: { invoice: true },
    orderBy: { paymentDate: "desc" },
  });

  return payments.map((p) => ({
    date: p.paymentDate.toISOString().slice(0, 10),
    invoiceNumber: p.invoice.invoiceNumber ?? "—",
    customerName: p.invoice.customerNameSnapshot,
    mode: p.mode,
    reference: p.reference ?? "—",
    note: p.note ?? "—",
    amount: Number(p.amount),
  }));
}

export async function getInvoiceDetailsReport(
  from?: string,
  to?: string,
  customerId?: string,
  requestedCompanyId?: string
) {
  const companyId = await resolveReportCompanyId(requestedCompanyId);
  const now = new Date();
  const startDate = from
    ? new Date(`${from}T00:00:00.000Z`)
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const endDate = to
    ? new Date(`${to}T23:59:59.999Z`)
    : new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999)
      );

  const invoices = await prisma.invoice.findMany({
    where: {
      companyId,
      status: { in: ["ISSUED", "CANCELLED"] },
      issueDate: { gte: startDate, lte: endDate },
      ...(customerId ? { customerId } : {}),
    },
    orderBy: { issueDate: "asc" },
  });

  return invoices.map((invoice) => ({
    invoiceNumber: invoice.invoiceNumber ?? "—",
    issueDate: invoice.issueDate.toISOString().slice(0, 10),
    dueDate: invoice.dueDate.toISOString().slice(0, 10),
    customerName: invoice.customerNameSnapshot,
    status: invoice.status,
    subtotal: Number(invoice.subtotal),
    discount: Number(invoice.discountAmount),
    sscl: Number(invoice.ssclAmount),
    vat: Number(invoice.vatAmount),
    total: Number(invoice.total),
    paid: Number(invoice.paidAmount),
    balanceDue: Number(invoice.balanceDue),
  }));
}

export async function getArAgingDetails(requestedCompanyId?: string) {
  const companyId = await resolveReportCompanyId(requestedCompanyId);
  const now = new Date();
  const invoices = await prisma.invoice.findMany({
    where: {
      companyId,
      status: "ISSUED",
      balanceDue: { gt: 0 },
    },
    orderBy: [{ dueDate: "asc" }, { customerNameSnapshot: "asc" }],
  });

  return invoices.map((invoice) => {
    const daysPastDue = Math.max(
      0,
      Math.floor((now.getTime() - invoice.dueDate.getTime()) / 86_400_000)
    );
    const agingBucket =
      daysPastDue === 0
        ? "Current"
        : daysPastDue <= 15
          ? "1-15 Days"
          : daysPastDue <= 30
            ? "16-30 Days"
            : daysPastDue <= 45
              ? "31-45 Days"
              : "> 45 Days";

    return {
      invoiceNumber: invoice.invoiceNumber ?? "—",
      customerName: invoice.customerNameSnapshot,
      issueDate: invoice.issueDate.toISOString().slice(0, 10),
      dueDate: invoice.dueDate.toISOString().slice(0, 10),
      daysPastDue,
      agingBucket,
      balanceDue: Number(invoice.balanceDue),
    };
  });
}

export async function getTimeToGetPaidReport(
  from?: string,
  to?: string,
  requestedCompanyId?: string
) {
  const companyId = await resolveReportCompanyId(requestedCompanyId);
  const now = new Date();
  const startDate = from
    ? new Date(`${from}T00:00:00.000Z`)
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const endDate = to
    ? new Date(`${to}T23:59:59.999Z`)
    : new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999)
      );
  const invoices = await prisma.invoice.findMany({
    where: {
      companyId,
      status: "ISSUED",
      paymentStatus: "PAID",
      issueDate: { gte: startDate, lte: endDate },
    },
    include: {
      payments: {
        orderBy: [{ paymentDate: "desc" }, { createdAt: "desc" }],
        take: 1,
        select: { paymentDate: true },
      },
    },
    orderBy: { issueDate: "asc" },
  });

  const rows = invoices.flatMap((invoice) => {
    const paidDate = invoice.payments[0]?.paymentDate;
    if (!paidDate) return [];
    const daysToGetPaid = Math.max(
      0,
      Math.floor((paidDate.getTime() - invoice.issueDate.getTime()) / 86_400_000)
    );
    return [{
      invoiceNumber: invoice.invoiceNumber ?? "—",
      customerName: invoice.customerNameSnapshot,
      issueDate: invoice.issueDate.toISOString().slice(0, 10),
      paidDate: paidDate.toISOString().slice(0, 10),
      daysToGetPaid,
      total: Number(invoice.total),
    }];
  });

  const totalDays = rows.reduce((sum, row) => sum + row.daysToGetPaid, 0);
  return {
    rows,
    averageDaysToGetPaid:
      rows.length === 0 ? 0 : Number((totalDays / rows.length).toFixed(2)),
  };
}
