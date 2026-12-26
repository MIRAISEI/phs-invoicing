"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { resolveDatePreset, type DatePreset } from "@/lib/report-dates";

type Column = {
  key: string;
  label: string;
  numeric?: boolean;
};

export default function ReportViewer({
  title,
  type,
  from,
  to,
  ageBy,
  columns,
  rows,
}: {
  title: string;
  type: string;
  from: string;
  to: string;
  ageBy?: "dueDate" | "issueDate";
  columns: Column[];
  rows: Record<string, string | number>[];
}) {
  const router = useRouter();
  const [preset, setPreset] = useState<DatePreset>("this_month");
  const [hiddenCols, setHiddenCols] = useState<string[]>([]);

  const visibleColumns = columns.filter((c) => !hiddenCols.includes(c.key));

  function applyPreset(nextPreset: DatePreset) {
    setPreset(nextPreset);
    if (nextPreset === "custom") return;
    const range = resolveDatePreset(nextPreset);
    const params = new URLSearchParams({
      type,
      from: range.from,
      to: range.to,
    });
    if (ageBy) params.set("ageBy", ageBy);
    router.push(`/reports/view?${params.toString()}`);
  }

  function exportCsv() {
    const header = visibleColumns.map((c) => `"${c.label}"`).join(",");
    const body = rows
      .map((r) =>
        visibleColumns.map((c) => `"${String(r[c.key] ?? "")}"`).join(",")
      )
      .join("\n");
    const blob = new Blob([`${header}\n${body}`], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${type}-${from}-to-${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            {title}
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Period: {from} to {to}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={exportCsv}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700"
          >
            Print / PDF
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-end gap-3 rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs print:hidden">
        <div>
          <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Date Range
          </label>
          <select
            value={preset}
            onChange={(e) => applyPreset(e.target.value as DatePreset)}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
          >
            <option value="today">Today</option>
            <option value="this_week">This Week</option>
            <option value="this_month">This Month</option>
            <option value="this_quarter">This Quarter</option>
            <option value="this_year">This Year (Apr–Mar)</option>
            <option value="yesterday">Yesterday</option>
            <option value="previous_week">Previous Week</option>
            <option value="previous_month">Previous Month</option>
            <option value="previous_quarter">Previous Quarter</option>
            <option value="previous_year">Previous Year (Apr–Mar)</option>
          </select>
        </div>

        {type === "ar-aging" && (
          <div>
            <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Age By
            </label>
            <select
              value={ageBy ?? "dueDate"}
              onChange={(e) =>
                router.push(
                  `/reports/view?type=ar-aging&from=${from}&to=${to}&ageBy=${e.target.value}`
                )
              }
              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
            >
              <option value="dueDate">Due Date</option>
              <option value="issueDate">Invoice Date</option>
            </select>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pl-2">
          <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
            Columns:
          </span>
          {columns.map((c) => {
            const visible = !hiddenCols.includes(c.key);
            return (
              <button
                key={c.key}
                type="button"
                onClick={() =>
                  setHiddenCols((prev) =>
                    prev.includes(c.key)
                      ? prev.filter((k) => k !== c.key)
                      : [...prev, c.key]
                  )
                }
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                  visible
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {c.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              {visibleColumns.map((c) => (
                <th
                  key={c.key}
                  className={`px-4 py-3 ${c.numeric ? "text-right" : ""}`}
                >
                  {c.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={visibleColumns.length}
                  className="px-4 py-10 text-center text-xs text-slate-500"
                >
                  No records found for this period.
                </td>
              </tr>
            ) : (
              rows.map((r, idx) => (
                <tr key={idx} className="hover:bg-slate-50/80">
                  {visibleColumns.map((c) => {
                    const val = r[c.key];
                    return (
                      <td
                        key={c.key}
                        className={`px-4 py-3 ${
                          c.numeric ? "text-right font-medium" : ""
                        }`}
                      >
                        {c.numeric && typeof val === "number"
                          ? val.toLocaleString("en-US", {
                              minimumFractionDigits: 2,
                              maximumFractionDigits: 2,
                            })
                          : String(val ?? "—")}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot className="border-t border-slate-200 bg-slate-50 font-semibold">
              <tr>
                {visibleColumns.map((c, idx) => {
                  if (!c.numeric) {
                    return (
                      <td key={c.key} className="px-4 py-3">
                        {idx === 0 ? "Total" : ""}
                      </td>
                    );
                  }
                  const sum = rows.reduce(
                    (acc, r) => acc + Number(r[c.key] ?? 0),
                    0
                  );
                  return (
                    <td key={c.key} className="px-4 py-3 text-right">
                      {sum.toLocaleString("en-US", {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2,
                      })}
                    </td>
                  );
                })}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
