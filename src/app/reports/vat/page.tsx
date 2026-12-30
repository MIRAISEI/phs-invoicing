import { getVatReport } from "@/actions/reports";
import { listTenants } from "@/actions/admin/tenants";
import { AppShell } from "@/components/app-nav";
import { requireAuth } from "@/lib/rbac";
import { notFound } from "next/navigation";

export const instant = false;

export default async function VatReportPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; companyId?: string }>;
}) {
  const params = await searchParams;
  const user = await requireAuth();
  const tenantRows = user.role === "ADMIN" ? await listTenants() : [];
  const companyId =
    user.role === "ADMIN"
      ? (params.companyId ?? user.companyId)
      : user.companyId;
  if (
    user.role === "ADMIN" &&
    !tenantRows.some((tenant) => tenant.id === companyId)
  ) {
    notFound();
  }
  const report = await getVatReport(params.from, params.to, companyId);
  const exportQuery = new URLSearchParams({
    from: report.from,
    to: report.to,
    companyId,
  }).toString();
  const selectedTenant = tenantRows.find((tenant) => tenant.id === companyId);

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
              VAT Report
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              Issued invoices from {report.from} to {report.to}. Cancelled
              invoices are listed but excluded from totals.
            </p>
            {selectedTenant && (
              <p className="mt-1 text-sm font-medium text-zinc-700">
                Tenant: {selectedTenant.name} ({selectedTenant.id})
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <a
              href={`/api/exports/vat-report?${exportQuery}`}
              className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800"
            >
              Export Excel
            </a>
            <a
              href={`/api/exports/invoices-zip?${exportQuery}`}
              className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
            >
              Download PDFs (ZIP)
            </a>
          </div>
        </div>

        <form className="flex flex-wrap items-end gap-3 rounded-xl border border-zinc-200 bg-white p-4">
          {tenantRows.length > 1 && (
            <div>
              <label
                htmlFor="vat-company"
                className="mb-1 block text-xs font-medium text-zinc-700"
              >
                Tenant
              </label>
              <select
                id="vat-company"
                name="companyId"
                defaultValue={companyId}
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm"
              >
                {tenantRows.map((tenant) => (
                  <option key={tenant.id} value={tenant.id}>
                    {tenant.name} ({tenant.id})
                  </option>
                ))}
              </select>
            </div>
          )}
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              From
            </label>
            <input
              type="date"
              name="from"
              defaultValue={report.from}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              To
            </label>
            <input
              type="date"
              name="to"
              defaultValue={report.to}
              className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm"
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-zinc-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Apply
          </button>
        </form>

        <div className="rounded-xl border border-zinc-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
              <tr>
                <th className="px-4 py-3">Date</th>
                <th className="px-4 py-3">Invoice #</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">VAT No</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Taxable</th>
                <th className="px-4 py-3 text-right">VAT</th>
                <th className="px-4 py-3 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {report.rows.length === 0 ? (
                <tr>
                  <td
                    colSpan={8}
                    className="px-4 py-8 text-center text-sm text-zinc-500"
                  >
                    No issued or cancelled invoices in this period.
                  </td>
                </tr>
              ) : (
                report.rows.map((r) => (
                  <tr
                    key={r.id}
                    className={
                      r.status === "CANCELLED" ? "bg-red-50/40 text-zinc-400" : ""
                    }
                  >
                    <td className="px-4 py-3">{r.issueDate}</td>
                    <td className="px-4 py-3 font-mono text-xs">
                      {r.invoiceNumber}
                    </td>
                    <td className="px-4 py-3">{r.customerName}</td>
                    <td className="px-4 py-3">{r.customerVat}</td>
                    <td className="px-4 py-3 text-xs">{r.status}</td>
                    <td className="px-4 py-3 text-right">
                      {r.taxableValue.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {r.vatAmount.toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-medium">
                      {r.total.toFixed(2)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot className="border-t border-zinc-200 bg-zinc-50 font-semibold">
              <tr>
                <td colSpan={5} className="px-4 py-3 text-right">
                  Issued Totals:
                </td>
                <td className="px-4 py-3 text-right">
                  {report.totals.taxableValue.toFixed(2)}
                </td>
                <td className="px-4 py-3 text-right">
                  {report.totals.vatAmount.toFixed(2)}
                </td>
                <td className="px-4 py-3 text-right">
                  {report.totals.total.toFixed(2)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
