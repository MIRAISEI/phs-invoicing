"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createInvoice } from "@/actions/invoices";
import { calculateInvoiceTotals } from "@/lib/invoice-math";

type CustomerOption = {
  id: string;
  name: string;
  vatRegNo: string | null;
  billingAddress: string;
  defaultTermsDays: number;
  deliveryAddresses: { id: string; address: string; isDefault: boolean }[];
};

type ItemOption = {
  id: string;
  code: string;
  description: string;
  unit: string;
  defaultRate: number;
  vatTreatment: "STANDARD" | "EXEMPT" | "ZERO_RATED";
};

type Line = {
  itemId: string;
  code: string;
  description: string;
  unit: string;
  quantity: number;
  rate: number;
  vatTreatment: "STANDARD" | "EXEMPT" | "ZERO_RATED";
};

export default function NewInvoiceClient({
  customers,
  items,
}: {
  customers: CustomerOption[];
  items: ItemOption[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const selectedCustomer = customers.find((c) => c.id === customerId);
  const [useDifferentDelivery, setUseDifferentDelivery] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState(
    selectedCustomer?.billingAddress ?? ""
  );
  const [issueDate, setIssueDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [termsDays, setTermsDays] = useState(
    selectedCustomer?.defaultTermsDays ?? 30
  );
  const [poNo, setPoNo] = useState("");
  const [subject, setSubject] = useState("");
  const [notes, setNotes] = useState("");

  const [lines, setLines] = useState<Line[]>(
    items[0]
      ? [
          {
            itemId: items[0].id,
            code: items[0].code,
            description: items[0].description,
            unit: items[0].unit,
            quantity: 1,
            rate: items[0].defaultRate,
            vatTreatment: items[0].vatTreatment,
          },
        ]
      : []
  );

  const totals = calculateInvoiceTotals(lines, 18);

  function addLine() {
    if (!items[0]) return;
    setLines((prev) => [
      ...prev,
      {
        itemId: items[0].id,
        code: items[0].code,
        description: items[0].description,
        unit: items[0].unit,
        quantity: 1,
        rate: items[0].defaultRate,
        vatTreatment: items[0].vatTreatment,
      },
    ]);
  }

  function updateLine(index: number, patch: Partial<Line>) {
    setLines((prev) =>
      prev.map((l, i) => (i === index ? { ...l, ...patch } : l))
    );
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createInvoice({
        customerId,
        deliveryAddress,
        issueDate,
        termsDays,
        poNo,
        subject,
        notes,
        lines,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.push(`/invoices/${res.id}`);
    });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          New Invoice
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Create a draft invoice. Totals and VAT are calculated with Decimal precision.
        </p>
      </div>

      {selectedCustomer && !selectedCustomer.vatRegNo && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          Warning: Selected customer has no VAT Reg No. A Tax Invoice normally requires one.
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6 rounded-xl border border-zinc-200 bg-white p-6"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Customer
            </label>
            <select
              required
              value={customerId}
              onChange={(e) => {
                const nextId = e.target.value;
                setCustomerId(nextId);
                const nextCust = customers.find((c) => c.id === nextId);
                if (!useDifferentDelivery) {
                  setDeliveryAddress(nextCust?.billingAddress ?? "");
                }
                setTermsDays(nextCust?.defaultTermsDays ?? 30);
              }}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            >
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Delivery Address
            </label>
            <input
              type="text"
              readOnly={!useDifferentDelivery}
              value={deliveryAddress}
              onChange={(e) => setDeliveryAddress(e.target.value)}
              placeholder="Delivery address"
              className={`w-full rounded-lg border px-3 py-2 text-sm ${
                useDifferentDelivery
                  ? "border-zinc-300 bg-white text-zinc-900"
                  : "border-zinc-200 bg-zinc-50 text-zinc-500"
              }`}
            />
            <label className="mt-1.5 flex cursor-pointer items-center gap-2 text-xs text-zinc-600">
              <input
                type="checkbox"
                checked={useDifferentDelivery}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setUseDifferentDelivery(checked);
                  if (!checked) {
                    setDeliveryAddress(selectedCustomer?.billingAddress ?? "");
                  }
                }}
                className="h-3.5 w-3.5 rounded border-zinc-300"
              />
              Use different address to deliver
            </label>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Issue Date
            </label>
            <input
              type="date"
              required
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Terms (days)
            </label>
            <input
              type="number"
              min="0"
              value={termsDays}
              onChange={(e) => setTermsDays(Number(e.target.value))}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              PO No
            </label>
            <input
              type="text"
              value={poNo}
              onChange={(e) => setPoNo(e.target.value)}
              placeholder="Optional PO number"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Subject
            </label>
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Optional subject"
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-700">
            Notes
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="PO No, Contract Ref, Attn..."
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-900">Line Items</h2>
            <button
              type="button"
              onClick={addLine}
              className="text-xs font-medium text-zinc-700 hover:underline"
            >
              + Add Line
            </button>
          </div>

          {lines.map((line, idx) => (
            <div key={idx} className="grid gap-3 sm:grid-cols-6">
              <select
                value={line.itemId}
                onChange={(e) => {
                  const item = items.find((i) => i.id === e.target.value);
                  if (!item) return;
                  updateLine(idx, {
                    itemId: item.id,
                    code: item.code,
                    description: item.description,
                    unit: item.unit,
                    rate: item.defaultRate,
                    vatTreatment: item.vatTreatment,
                  });
                }}
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm sm:col-span-3"
              >
                {items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.code} — {item.description} ({item.unit})
                  </option>
                ))}
              </select>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={line.quantity}
                onChange={(e) =>
                  updateLine(idx, { quantity: Number(e.target.value) })
                }
                placeholder="Qty"
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={line.rate}
                onChange={(e) =>
                  updateLine(idx, { rate: Number(e.target.value) })
                }
                placeholder="Rate"
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
              <div className="flex items-center justify-end text-sm font-medium text-zinc-900">
                {totals.lines[idx]?.lineTotal ?? "0.00"}
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end border-t border-zinc-200 pt-4 text-sm">
          <div className="w-64 space-y-1">
            <div className="flex justify-between text-zinc-600">
              <span>Sub Total</span>
              <span>{totals.subtotal}</span>
            </div>
            <div className="flex justify-between text-zinc-600">
              <span>VAT (18%)</span>
              <span>{totals.vatAmount}</span>
            </div>
            <div className="flex justify-between font-bold text-zinc-900">
              <span>Total</span>
              <span>Rs{totals.total}</span>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending || lines.length === 0}
          className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
        >
          {isPending ? "Creating..." : "Create Draft Invoice"}
        </button>
      </form>
    </div>
  );
}
