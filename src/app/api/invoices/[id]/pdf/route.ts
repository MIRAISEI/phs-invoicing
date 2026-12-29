import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";
import { renderTaxInvoicePdfBuffer } from "@/lib/pdf/tax-invoice";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  await requireAuth();
  const { id } = await params;

  const [inv, company] = await Promise.all([
    prisma.invoice.findUnique({ where: { id }, include: { items: true } }),
    prisma.companyProfile.findUnique({ where: { id: "default" } }),
  ]);

  if (!inv) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let companyLogoUrl: string | null = null;
  if (company?.logoR2Key && process.env.R2_BUCKET_NAME) {
    const { getSignedR2Url } = await import("@/lib/r2");
    companyLogoUrl = await getSignedR2Url(company.logoR2Key, 300);
  }

  const customer = await prisma.customer.findUnique({
    where: { id: inv.customerId },
    select: { customerCode: true, attentionPerson: true, phone: true },
  });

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
    customerId: inv.customerId,
    customerCode: customer?.customerCode ?? null,
    customerAttention: customer?.attentionPerson ?? null,
    customerPhone: customer?.phone ?? null,
    subject: inv.subject,
    notes: inv.notes,
    companyName: company?.name ?? "Prestige Hospitality Supplies PVT LTD",
    companyVatRegNo: company?.vatRegNo ?? "228897043",
    companyAddress: company?.address ?? "Colombo, Sri Lanka",
    companyLogoUrl,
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

  const fileName = inv.invoiceNumber
    ? `${inv.invoiceNumber.replace(/\s+/g, "")}.pdf`
    : `DRAFT-${inv.id}.pdf`;

  return new NextResponse(new Uint8Array(pdfBuffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${fileName}"`,
    },
  });
}
