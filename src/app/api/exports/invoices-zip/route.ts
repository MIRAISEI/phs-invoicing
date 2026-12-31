import { NextResponse } from "next/server";
import { PassThrough } from "node:stream";
import { prisma } from "@/lib/prisma";
import { AuthError } from "@/lib/rbac";
import { resolveReportCompanyId } from "@/lib/report-scope";
import { renderTaxInvoicePdfBuffer } from "@/lib/pdf/tax-invoice";
import { calculateInvoiceTotals } from "@/lib/invoice-math";
import { getSignedR2Url } from "@/lib/r2";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  let companyId: string;
  try {
    companyId = await resolveReportCompanyId(
      searchParams.get("companyId") ?? undefined
    );
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: error.message }, { status: error.status });
    }
    throw error;
  }

  const now = new Date();
  const startDate = from
    ? new Date(`${from}T00:00:00.000Z`)
    : new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
  const endDate = to
    ? new Date(`${to}T23:59:59.999Z`)
    : new Date(
        Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59, 999)
      );

  const [invoices, company] = await Promise.all([
    prisma.invoice.findMany({
      where: {
        companyId,
        status: "ISSUED",
        issueDate: { gte: startDate, lte: endDate },
      },
      include: { items: true },
      orderBy: { issueDate: "asc" },
    }),
    prisma.companyProfile.findUnique({ where: { id: companyId } }),
  ]);
  let companyLogoUrl: string | null = null;
  if (company?.logoR2Key && process.env.R2_BUCKET_NAME) {
    companyLogoUrl = await getSignedR2Url(company.logoR2Key, 300);
  }
  const customers = await prisma.customer.findMany({
    where: {
      companyId,
      id: { in: [...new Set(invoices.map((invoice) => invoice.customerId))] },
    },
    select: {
      id: true,
      customerCode: true,
      brNo: true,
      attentionPerson: true,
      phone: true,
      phone2: true,
    },
  });
  const customersById = new Map(customers.map((customer) => [customer.id, customer]));

  type ArchiverFn = (
    format: "zip",
    options?: { zlib?: { level?: number } }
  ) => import("archiver").Archiver;
  const archiverMod = (await import("archiver")) as unknown as {
    default?: ArchiverFn;
  };
  const archiver =
    archiverMod.default ?? (archiverMod as unknown as ArchiverFn);
  const archive = archiver("zip", { zlib: { level: 6 } });
  const pass = new PassThrough();
  archive.pipe(pass);

  for (const inv of invoices) {
    const customer = customersById.get(inv.customerId);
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
    const pdfBuffer = await renderTaxInvoicePdfBuffer({
      invoiceNumber: inv.invoiceNumber,
      status: inv.status,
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
      customerId: inv.customerId,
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

    const name = `${(inv.invoiceNumber ?? inv.id).replace(/\s+/g, "")}.pdf`;
    archive.append(pdfBuffer, { name });
  }

  void archive.finalize();

  const webStream = new ReadableStream({
    start(controller) {
      pass.on("data", (chunk) => controller.enqueue(chunk));
      pass.on("end", () => controller.close());
      pass.on("error", (err) => controller.error(err));
    },
  });

  const fileName = `invoices-${companyId}-${startDate
    .toISOString()
    .slice(0, 10)}-to-${endDate.toISOString().slice(0, 10)}.zip`;

  return new NextResponse(webStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
