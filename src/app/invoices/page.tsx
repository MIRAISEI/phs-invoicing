import Link from "next/link";
import { listInvoices } from "@/actions/invoices";
import { AppNav } from "@/components/app-nav";

export const instant = false;

export default async function InvoicesPage() {
  const invoices = await listInvoices();

  return (
    <>
      <AppNav />
      <div className="mx-auto max-w-6xl space-y-6 p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
            Invoices
          </h1>
          <p className="mt-1 text-sm text-zinc-500">
            Create, issue, and manage customer invoices.
          </p>
        </div>
        <Link
          href="/invoices/new"
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
        >
          + New Invoice
        </Link>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
            <tr>
              <th className="px-6 py-3">Invoice #</th>
              <th className="px-6 py-3">Customer</th>
              <th className="px-6 py-3">Issue Date</th>
              <th className="px-6 py-3">Total</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3 text-right">View</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {invoices.length === 0 ? (
              <tr>
                <td
                  colSpan={6}
                  className="px-6 py-8 text-center text-sm text-zinc-500"
                >
                  No invoices created yet.
                </td>
              </tr>
            ) : (
              invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="px-6 py-3 font-mono text-xs font-medium text-zinc-900">
                    {inv.invoiceNumber}
                  </td>
                  <td className="px-6 py-3 text-zinc-900">
                    {inv.customerNameSnapshot}
                  </td>
                  <td className="px-6 py-3 text-zinc-600">
                    {inv.issueDate.toISOString().slice(0, 10)}
                  </td>
                  <td className="px-6 py-3 font-medium text-zinc-900">
                    {inv.total.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                  <td className="px-6 py-3">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        inv.status === "ISSUED"
                          ? "bg-emerald-50 text-emerald-700"
                          : inv.status === "CANCELLED"
                            ? "bg-red-50 text-red-700"
                            : "bg-zinc-100 text-zinc-700"
                      }`}
                    >
                      {inv.status}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-right">
                    <Link
                      href={`/invoices/${inv.id}`}
                      className="text-xs font-medium text-zinc-700 hover:underline"
                    >
                      Open
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      </div>
    </>
  );
}
