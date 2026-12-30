"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { listInvoices } from "@/actions/invoices";

type InvoiceRow = {
  id: string;
  invoiceNumber: string | null;
  customerNameSnapshot: string;
  poNo: string | null;
  issueDate: string;
  subtotal: number;
  vatAmount: number;
  total: number;
  balanceDue: number;
  status: "DRAFT" | "ISSUED" | "CANCELLED";
  paymentStatus: "UNPAID" | "PARTIALLY_PAID" | "PAID";
  paidAmount: number;
  dueDate: string;
};

export default function InvoicesClient({
  invoices: initialInvoices,
  total: initialTotal,
  page: initialPage,
  totalPages: initialTotalPages,
}: {
  invoices: InvoiceRow[];
  total: number;
  page: number;
  totalPages: number;
}) {
  const [invoices, setInvoices] = useState(initialInvoices);
  const [total, setTotal] = useState(initialTotal);
  const [totalPages, setTotalPages] = useState(initialTotalPages);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    | "ALL"
    | "DRAFT"
    | "ISSUED"
    | "CANCELLED"
    | "UNPAID"
    | "PARTIALLY_PAID"
    | "PAID"
    | "OVERDUE"
  >("ALL");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(initialPage);
  const [isPending, startTransition] = useTransition();
  const requestId = useRef(0);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const currentRequest = ++requestId.current;
      startTransition(async () => {
        const result = await listInvoices({
          search,
          status: statusFilter,
          fromDate,
          toDate,
          page,
        });
        if (currentRequest !== requestId.current) return;
        setInvoices(
          result.invoices.map((invoice) => ({
            ...invoice,
            issueDate: invoice.issueDate.toISOString().slice(0, 10),
            dueDate: invoice.dueDate.toISOString().slice(0, 10),
          }))
        );
        setTotal(result.total);
        setTotalPages(result.totalPages);
      });
    }, 200);
    return () => window.clearTimeout(timeout);
  }, [fromDate, page, search, statusFilter, toDate]);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            All Invoices
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            {total} invoices
          </p>
        </div>
        <Link
          href="/invoices/new"
          className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white shadow-sm transition hover:bg-blue-700"
        >
          + New Invoice
        </Link>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs">
        <div className="min-w-[220px] flex-1">
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Search
          </label>
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Invoice #, customer, or PO #..."
            className="w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Status
          </label>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(
                e.target.value as typeof statusFilter
              );
              setPage(1);
            }}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            <option value="DRAFT">Draft</option>
            <option value="ISSUED">Issued</option>
            <option value="CANCELLED">Cancelled</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PARTIALLY_PAID">Partially paid</option>
            <option value="PAID">Paid</option>
            <option value="OVERDUE">Overdue</option>
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
            From
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => {
              setFromDate(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
            To
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => {
              setToDate(e.target.value);
              setPage(1);
            }}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none"
          />
        </div>

        {(search || statusFilter !== "ALL" || fromDate || toDate) && (
          <button
            type="button"
            onClick={() => {
              setSearch("");
              setStatusFilter("ALL");
              setFromDate("");
              setToDate("");
              setPage(1);
            }}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
          >
            Reset
          </button>
        )}
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Invoice #</th>
              <th className="px-4 py-3">Customer Name</th>
              <th className="px-4 py-3">PO #</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Amount</th>
              <th className="px-4 py-3 text-right">Balance Due</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {invoices.length === 0 ? (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-10 text-center text-xs text-slate-500"
                >
                  No matching invoices found.
                </td>
              </tr>
            ) : (
              invoices.map((inv) => {
                const badge =
                  inv.status === "DRAFT"
                    ? "Draft"
                    : inv.status === "CANCELLED"
                      ? "Cancelled"
                      : inv.paymentStatus === "PAID"
                        ? "Paid"
                        : inv.paymentStatus === "PARTIALLY_PAID"
                          ? "Partially paid"
                          : "Issued";
                const badgeClass =
                  inv.status === "CANCELLED"
                    ? "bg-red-50 text-red-700 ring-red-200"
                    : badge === "Paid"
                      ? "bg-blue-50 text-blue-700 ring-blue-200"
                      : badge === "Partially paid"
                        ? "bg-amber-50 text-amber-700 ring-amber-200"
                        : inv.status === "ISSUED"
                          ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                          : "bg-slate-100 text-slate-700 ring-slate-200";
                return (
                <tr key={inv.id} className="transition hover:bg-slate-50/80">
                  <td className="px-4 py-3 text-slate-600">{inv.issueDate}</td>
                  <td className="px-4 py-3 font-mono font-medium text-blue-600">
                    <Link href={`/invoices/${inv.id}`} className="hover:underline">
                      {inv.invoiceNumber ?? "DRAFT"}
                    </Link>
                  </td>
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {inv.customerNameSnapshot}
                  </td>
                  <td className="px-4 py-3 text-slate-500">
                    {inv.poNo || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ${badgeClass}`}
                    >
                      {badge}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-medium text-slate-900">
                    Rs
                    {inv.total.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-700">
                    Rs
                    {inv.balanceDue.toLocaleString("en-US", {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <a
                      href={`/api/invoices/${inv.id}/pdf`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-blue-600 hover:underline"
                    >
                      View
                    </a>
                  </td>
                </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span>
          Page {page} of {totalPages}
          {isPending ? " · Updating…" : ""}
        </span>
        <div className="flex gap-2">
          <button
            type="button"
            disabled={page <= 1 || isPending}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-50"
          >
            Previous
          </button>
          <button
            type="button"
            disabled={page >= totalPages || isPending}
            onClick={() => setPage((current) => Math.min(totalPages, current + 1))}
            className="rounded-md border border-slate-300 px-3 py-1.5 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
