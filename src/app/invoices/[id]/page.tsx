import { notFound } from "next/navigation";
import { getInvoice } from "@/actions/invoices";
import { auth } from "@/lib/auth";
import { AppShell } from "@/components/app-nav";
import InvoiceActions from "./invoice-actions";

export const instant = false;

export default async function InvoiceDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const [invoice, session] = await Promise.all([getInvoice(id), auth()]);
  if (!invoice) {
    notFound();
  }

  const isAdmin = session?.user?.role === "ADMIN";

  return (
    <AppShell>
      <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Invoice {invoice.invoiceNumber}
          </h1>
          <p className="mt-1 text-sm text-zinc-500">Status: {invoice.status}</p>
        </div>
        <InvoiceActions
          id={invoice.id}
          status={invoice.status}
          balanceDue={invoice.balanceDue}
          isAdmin={isAdmin}
          payments={invoice.payments}
        />
      </div>

      <div className="space-y-6 rounded-xl border border-zinc-200 bg-white p-8">
        <div className="flex justify-between border-b border-zinc-200 pb-6">
          <div>
            <h2 className="text-lg font-bold text-zinc-900">
              Prestige Hospitality Supplies PVT LTD
            </h2>
            <p className="text-xs text-zinc-500">VAT Reg No: 228897043</p>
          </div>
          <div className="text-right text-sm">
            <p className="font-mono font-semibold">{invoice.invoiceNumber}</p>
            <p className="text-zinc-500">
              Issue Date: {invoice.issueDate.toISOString().slice(0, 10)}
            </p>
            <p className="text-zinc-500">
              Due Date: {invoice.dueDate.toISOString().slice(0, 10)}
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase text-zinc-400">
              Bill To
            </p>
            <p className="mt-1 font-medium text-zinc-900">
              {invoice.customerNameSnapshot}
            </p>
            <p className="text-zinc-600">{invoice.billingAddressSnapshot}</p>
            {invoice.customerVatSnapshot && (
              <p className="text-zinc-500">
                VAT: {invoice.customerVatSnapshot}
              </p>
            )}
          </div>
          {invoice.deliveryAddressSnapshot && (
            <div>
              <p className="text-xs font-semibold uppercase text-zinc-400">
                Deliver To
              </p>
              <p className="mt-1 text-zinc-700">
                {invoice.deliveryAddressSnapshot}
              </p>
            </div>
          )}
        </div>

        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
            <tr>
              <th className="py-2">Code</th>
              <th className="py-2">Description</th>
              <th className="py-2">Unit</th>
              <th className="py-2 text-right">Qty</th>
              <th className="py-2 text-right">Rate</th>
              <th className="py-2 text-right">Discount</th>
              <th className="py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {invoice.items.map((line) => (
              <tr key={line.id}>
                <td className="py-2 font-mono text-xs">{line.codeSnapshot}</td>
                <td className="py-2">{line.descriptionSnapshot}</td>
                <td className="py-2 text-zinc-600">{line.unitSnapshot}</td>
                <td className="py-2 text-right">{line.quantity}</td>
                <td className="py-2 text-right">{line.rate.toFixed(2)}</td>
                <td className="py-2 text-right">{line.lineDiscount.toFixed(2)}</td>
                <td className="py-2 text-right font-medium">
                  {line.lineTotal.toFixed(2)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex justify-end border-t border-zinc-200 pt-4 text-sm">
          <div className="w-64 space-y-1.5">
            <div className="flex justify-between text-zinc-600">
              <span>Subtotal</span>
              <span>{invoice.subtotalBeforeDiscount.toFixed(2)}</span>
            </div>
            {invoice.discountAmount > 0 && (
              <>
                <div className="flex justify-between text-zinc-600">
                  <span>Bill discount</span>
                  <span>-{invoice.discountAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal after discount</span>
                  <span>{invoice.subtotal.toFixed(2)}</span>
                </div>
              </>
            )}
            {invoice.ssclEnabled && (
              <div className="flex justify-between text-zinc-600">
                <span>
                  SSCL ({invoice.ssclCategoryNameSnapshot ?? "Category"},{" "}
                  {Number(invoice.ssclLiablePctSnapshot)}% ×{" "}
                  {Number(invoice.ssclRateSnapshot)}%)
                </span>
                <span>{invoice.ssclAmount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-zinc-600">
              <span>VAT ({invoice.vatRateSnapshot}%)</span>
              <span>{invoice.vatAmount.toFixed(2)}</span>
            </div>
            <div className="flex justify-between border-t border-zinc-200 pt-1.5 font-bold text-zinc-900">
              <span>Total</span>
              <span>{invoice.total.toFixed(2)}</span>
            </div>
          </div>
        </div>

        <div className="border-t border-zinc-200 pt-4 text-xs text-zinc-500">
          <p>Terms: {invoice.termsSnapshot}</p>
          <p className="mt-1">{invoice.closingNoteSnapshot}</p>
        </div>
      </div>
      </div>
    </AppShell>
  );
}
