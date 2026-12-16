import { NextResponse } from "next/server";
import { PassThrough } from "node:stream";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";
import { renderTaxInvoicePdfBuffer } from "@/lib/pdf/tax-invoice";

export async function GET(req: Request) {
  await requireAuth();
  const { searchParams } = new URL(req.url);
  const from = searchParams.get("from");
  const to = searchParams.get("to");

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
        status: "ISSUED",
        issueDate: { gte: startDate, lte: endDate },
      },
      include: { items: true },
      orderBy: { issueDate: "asc" },
    }),
    prisma.companyProfile.findUnique({ where: { id: "default" } }),
  ]);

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

  const fileName = `invoices-${startDate.toISOString().slice(0, 10)}-to-${endDate
    .toISOString()
    .slice(0, 10)}.zip`;

  return new NextResponse(webStream, {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${fileName}"`,
    },
  });
}
