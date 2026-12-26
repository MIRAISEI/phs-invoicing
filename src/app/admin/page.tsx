import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import {
  getArAgingSummary,
  getCustomerBalanceSummary,
  getSalesSummary,
} from "@/actions/reports";
import { resolveDatePreset } from "@/lib/report-dates";

export const instant = false;

export default async function AdminOverviewPage() {
  await requireRole(["ADMIN"]);

  const monthRange = resolveDatePreset("this_month");

  const [
    activeUsers,
    activeCustomers,
    activeItems,
    currentVat,
    salesSummary,
    customerBalances,
    arAging,
  ] = await Promise.all([
    prisma.user.count({ where: { isActive: true } }),
    prisma.customer.count({ where: { isActive: true } }),
    prisma.item.count({ where: { isActive: true } }),
    prisma.vatRate.findFirst({
      where: { effectiveFrom: { lte: new Date() } },
      orderBy: { effectiveFrom: "desc" },
    }),
    getSalesSummary(monthRange.from, monthRange.to),
    getCustomerBalanceSummary(),
    getArAgingSummary("dueDate"),
  ]);

  const topCustomers = [...customerBalances]
    .sort((a, b) => b.balanceDue - a.balanceDue)
    .slice(0, 5);
  const maxBalance = Math.max(1, ...topCustomers.map((c) => c.balanceDue));

  const agingTotals = arAging.reduce(
    (acc, r) => ({
      current: acc.current + r.current,
      d1_15: acc.d1_15 + r["1-15 Days"],
      d16_30: acc.d16_30 + r["16-30 Days"],
      d31_45: acc.d31_45 + r["31-45 Days"],
      d45plus: acc.d45plus + r["> 45 Days"],
    }),
    { current: 0, d1_15: 0, d16_30: 0, d31_45: 0, d45plus: 0 }
  );
  const maxAging = Math.max(
    1,
    agingTotals.current,
    agingTotals.d1_15,
    agingTotals.d16_30,
    agingTotals.d31_45,
    agingTotals.d45plus
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Admin Overview
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          System summary, report charts, and recent audit activity.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-zinc-500">
            This Month Sales
          </p>
          <p className="mt-2 text-2xl font-bold text-zinc-900">
            Rs
            {salesSummary.totals.total.toLocaleString("en-US", {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-zinc-500">
            Active Customers
          </p>
          <p className="mt-2 text-2xl font-bold text-zinc-900">
            {activeCustomers}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-zinc-500">
            Active Items
          </p>
          <p className="mt-2 text-2xl font-bold text-zinc-900">{activeItems}</p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-zinc-500">
            Active Users / VAT
          </p>
          <p className="mt-2 text-2xl font-bold text-zinc-900">
            {activeUsers} ·{" "}
            {currentVat ? `${Number(currentVat.rate).toFixed(0)}%` : "—"}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-zinc-900">
            AR Aging Breakdown
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Outstanding receivables by overdue bucket
          </p>
          <div className="mt-5 space-y-3">
            {[
              { label: "Current", value: agingTotals.current, color: "bg-emerald-500" },
              { label: "1–15 Days", value: agingTotals.d1_15, color: "bg-blue-500" },
              { label: "16–30 Days", value: agingTotals.d16_30, color: "bg-amber-500" },
              { label: "31–45 Days", value: agingTotals.d31_45, color: "bg-orange-500" },
              { label: "> 45 Days", value: agingTotals.d45plus, color: "bg-red-500" },
            ].map((b) => (
              <div key={b.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-zinc-700">{b.label}</span>
                  <span className="text-zinc-600">
                    Rs
                    {b.value.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                  <div
                    className={`h-full rounded-full ${b.color}`}
                    style={{ width: `${Math.round((b.value / maxAging) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-zinc-900">
            Top Customer Balances Due
          </h2>
          <p className="mt-0.5 text-xs text-zinc-500">
            Highest outstanding receivables by customer
          </p>
          <div className="mt-5 space-y-3">
            {topCustomers.length === 0 ? (
              <p className="py-6 text-center text-xs text-zinc-500">
                No outstanding customer balances.
              </p>
            ) : (
              topCustomers.map((c) => (
                <div key={c.customerName} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="truncate font-medium text-zinc-700">
                      {c.customerName}
                    </span>
                    <span className="text-zinc-600">
                      Rs
                      {c.balanceDue.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-zinc-100">
                    <div
                      className="h-full rounded-full bg-slate-800"
                      style={{
                        width: `${Math.round((c.balanceDue / maxBalance) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-zinc-900">
          This Month Sales Breakdown
        </h2>
        <p className="mt-0.5 text-xs text-zinc-500">
          Proportion of Net Sales, SSCL, and VAT
        </p>
        {(() => {
          const net = Math.max(
            0,
            salesSummary.totals.subtotal - salesSummary.totals.discount
          );
          const sscl = salesSummary.totals.sscl;
          const vat = salesSummary.totals.vat;
          const sum = net + sscl + vat;
          const netPct = sum > 0 ? (net / sum) * 100 : 100;
          const ssclPct = sum > 0 ? (sscl / sum) * 100 : 0;
          const vatPct = sum > 0 ? (vat / sum) * 100 : 0;
          const bg =
            sum > 0
              ? `conic-gradient(#0f172a 0% ${netPct.toFixed(2)}%, #f59e0b ${netPct.toFixed(2)}% ${(netPct + ssclPct).toFixed(2)}%, #3b82f6 ${(netPct + ssclPct).toFixed(2)}% 100%)`
              : "conic-gradient(#e4e4e7 0% 100%)";

          return (
            <div className="mt-5 flex flex-wrap items-center gap-8">
              <div
                className="h-36 w-36 shrink-0 rounded-full"
                style={{ background: bg }}
                aria-label="Sales breakdown pie chart"
              />
              <div className="space-y-2.5 text-xs">
                <div className="flex items-center gap-2.5">
                  <span className="h-3 w-3 rounded-sm bg-slate-900" />
                  <span className="w-24 font-medium text-zinc-700">
                    Net Sales
                  </span>
                  <span className="text-zinc-600">
                    Rs
                    {net.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{" "}
                    ({netPct.toFixed(1)}%)
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="h-3 w-3 rounded-sm bg-amber-500" />
                  <span className="w-24 font-medium text-zinc-700">SSCL</span>
                  <span className="text-zinc-600">
                    Rs
                    {sscl.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{" "}
                    ({ssclPct.toFixed(1)}%)
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <span className="h-3 w-3 rounded-sm bg-blue-500" />
                  <span className="w-24 font-medium text-zinc-700">VAT</span>
                  <span className="text-zinc-600">
                    Rs
                    {vat.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{" "}
                    ({vatPct.toFixed(1)}%)
                  </span>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
