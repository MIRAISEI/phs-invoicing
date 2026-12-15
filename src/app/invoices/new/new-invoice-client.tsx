"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createInvoice } from "@/actions/invoices";

type CustomerOption = {
  id: string;
  name: string;
  deliveryAddresses: { id: string; address: string; isDefault: boolean }[];
};

type ItemOption = {
  id: string;
  code: string;
  description: string;
  unit: string;
  defaultRate: number;
};

type Line = {
  itemId: string;
  quantity: number;
  rate: number;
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
  const [deliveryAddressId, setDeliveryAddressId] = useState(
    selectedCustomer?.deliveryAddresses[0]?.id ?? ""
  );
  const [issueDate, setIssueDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [lines, setLines] = useState<Line[]>(
    items[0]
      ? [{ itemId: items[0].id, quantity: 1, rate: items[0].defaultRate }]
      : []
  );

  function addLine() {
    if (!items[0]) return;
    setLines((prev) => [
      ...prev,
      { itemId: items[0].id, quantity: 1, rate: items[0].defaultRate },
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
        deliveryAddressId,
        issueDate,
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
    <div className="mx-auto max-w-4xl space-y-6 p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          New Invoice
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Create a draft invoice. Totals and VAT are calculated automatically.
        </p>
      </div>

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
                setDeliveryAddressId(
                  nextCust?.deliveryAddresses[0]?.id ?? ""
                );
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
            <select
              value={deliveryAddressId}
              onChange={(e) => setDeliveryAddressId(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            >
              <option value="">Default / None</option>
              {selectedCustomer?.deliveryAddresses.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.address}
                </option>
              ))}
            </select>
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
            <div key={idx} className="grid gap-3 sm:grid-cols-4">
              <select
                value={line.itemId}
                onChange={(e) => {
                  const item = items.find((i) => i.id === e.target.value);
                  updateLine(idx, {
                    itemId: e.target.value,
                    rate: item?.defaultRate ?? 0,
                  });
                }}
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm sm:col-span-2"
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
                min="0"
                value={line.rate}
                onChange={(e) =>
                  updateLine(idx, { rate: Number(e.target.value) })
                }
                placeholder="Rate"
                className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </div>
          ))}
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
