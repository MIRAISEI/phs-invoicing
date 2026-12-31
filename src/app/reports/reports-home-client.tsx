"use client";

import { useState } from "react";
import Link from "next/link";
import { Star } from "lucide-react";

const REPORT_GROUPS = [
  {
    category: "Sales",
    items: [
      { id: "sales-summary", title: "Sales Summary", href: "/reports/view?type=sales-summary" },
      { id: "sales-by-customer", title: "Sales by Customer", href: "/reports/view?type=sales-by-customer" },
      { id: "sales-by-item", title: "Sales by Item", href: "/reports/view?type=sales-by-item" },
      { id: "invoice-details", title: "Invoice Details", href: "/reports/view?type=invoice-details" },
    ],
  },
  {
    category: "Receivables",
    items: [
      { id: "customer-balance", title: "Customer Balance Summary", href: "/reports/view?type=customer-balance" },
      { id: "ar-aging", title: "AR Aging Summary", href: "/reports/view?type=ar-aging" },
      { id: "ar-aging-details", title: "AR Aging Details", href: "/reports/view?type=ar-aging-details" },
    ],
  },
  {
    category: "Payments Received",
    items: [
      { id: "payments-received", title: "Payments Received", href: "/reports/view?type=payments-received" },
      { id: "time-to-get-paid", title: "Time to Get Paid", href: "/reports/view?type=time-to-get-paid" },
    ],
  },
  {
    category: "Taxes & Activity",
    items: [
      { id: "vat-summary", title: "VAT Summary", href: "/reports/vat" },
      { id: "activity-log", title: "Activity Log", href: "/admin/audit-logs" },
    ],
  },
];

export default function ReportsHomeClient({
  initialCompanyId,
  tenants,
}: {
  initialCompanyId: string;
  tenants: { id: string; name: string }[];
}) {
  const [search, setSearch] = useState("");
  const [companyId, setCompanyId] = useState(initialCompanyId);
  const [favorites, setFavorites] = useState<string[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const saved = window.localStorage.getItem("phs_fav_reports");
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  function toggleFav(id: string) {
    setFavorites((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      try {
        window.localStorage.setItem("phs_fav_reports", JSON.stringify(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }

  function reportHref(href: string) {
    if (tenants.length === 0 || !href.startsWith("/reports/")) return href;
    const [path, query = ""] = href.split("?");
    const params = new URLSearchParams(query);
    params.set("companyId", companyId);
    return `${path}?${params.toString()}`;
  }

  const q = search.trim().toLowerCase();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Reports
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Sales, receivables, payments, and tax reports.
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search reports..."
          className="w-64 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
        />
      </div>

      <section aria-labelledby="all-reports-heading" className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2
            id="all-reports-heading"
            className="text-sm font-semibold text-slate-900"
          >
            All Reports
          </h2>
          {tenants.length > 0 && (
            <div>
              <label
                htmlFor="reports-home-company"
                className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500"
              >
                Select Tenant
              </label>
              <select
                id="reports-home-company"
                value={companyId}
                onChange={(event) => setCompanyId(event.target.value)}
                className="rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                {tenants.map((tenant) => (
                  <option key={tenant.id} value={tenant.id}>
                    {tenant.name} ({tenant.id})
                  </option>
                ))}
              </select>
              {tenants.length === 1 && (
                <p className="mt-1 text-xs text-slate-500">
                  Only one tenant is currently available.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {REPORT_GROUPS.map((group) => {
            const items = group.items.filter(
              (i) => !q || i.title.toLowerCase().includes(q)
            );
            if (items.length === 0) return null;

            return (
              <div
                key={group.category}
                className="rounded-lg border border-slate-200 bg-white p-5 shadow-xs"
              >
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {group.category}
                </h3>
                <ul className="divide-y divide-slate-100">
                  {items.map((item) => {
                    const isFav = favorites.includes(item.id);
                    return (
                      <li
                        key={item.id}
                        className="flex items-center justify-between py-2.5 text-sm"
                      >
                        <Link
                          href={reportHref(item.href)}
                          className="font-medium text-blue-600 hover:underline"
                        >
                          {item.title}
                        </Link>
                        <button
                          type="button"
                          onClick={() => toggleFav(item.id)}
                          aria-label={`Toggle ${item.title} favourite`}
                          className="text-slate-400 hover:text-amber-500 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                        >
                          <Star
                            className={`h-4 w-4 ${
                              isFav ? "fill-amber-400 text-amber-400" : ""
                            }`}
                          />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
