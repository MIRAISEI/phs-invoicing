"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createInvoice, issueInvoice } from "@/actions/invoices";
import { recordPayment } from "@/actions/payments";
import { calculateInvoiceTotals } from "@/lib/invoice-math";

type CustomerOption = {
  id: string;
  name: string;
  customerCode: string | null;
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
  imageUrl?: string | null;
};

type Line = {
  itemId: string;
  code: string;
  description: string;
  unit: string;
  quantity: number;
  rate: number;
  vatTreatment: "STANDARD" | "EXEMPT" | "ZERO_RATED";
  discountType?: "PERCENTAGE" | "FLAT" | null;
  discountValue?: number;
  imageUrl?: string | null;
};

type SsclCategoryOption = {
  id: string;
  name: string;
  liablePct: number;
};

export default function NewInvoiceClient({
  customers,
  items,
  ssclEnabledDefault,
  ssclRate,
  vatRate,
  vatRates,
  defaultSsclCategoryId,
  ssclCategories,
}: {
  customers: CustomerOption[];
  items: ItemOption[];
  ssclEnabledDefault: boolean;
  ssclRate: number;
  vatRate: number;
  vatRates: { rate: number; effectiveFrom: string }[];
  defaultSsclCategoryId: string;
  ssclCategories: (SsclCategoryOption & { isManualAmount: boolean })[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [createdInvoiceId, setCreatedInvoiceId] = useState<string | null>(null);
  const [paymentReceived, setPaymentReceived] = useState(false);
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentMode, setPaymentMode] = useState<"FULL" | "PARTIAL">("FULL");
  const [paymentMethod, setPaymentMethod] = useState<
    "CASH" | "CHEQUE" | "BANK_TRANSFER" | "CARD" | "OTHER"
  >("BANK_TRANSFER");
  const [paymentDate, setPaymentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [paymentBeforeModal, setPaymentBeforeModal] = useState(false);
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentNote, setPaymentNote] = useState("");
  const [partialPaidAmount, setPartialPaidAmount] = useState("");
  const [paymentModalError, setPaymentModalError] = useState<string | null>(
    null
  );

  const [customerId, setCustomerId] = useState(customers[0]?.id ?? "");
  const selectedCustomer = customers.find((c) => c.id === customerId);
  const [customerSearch, setCustomerSearch] = useState("");
  const matchingCustomers = customers.filter((customer) =>
    `${customer.customerCode ?? ""} ${customer.name}`
      .toLowerCase()
      .includes(customerSearch.trim().toLowerCase())
  );
  const [useDifferentDelivery, setUseDifferentDelivery] = useState(false);
  const [deliveryAddress, setDeliveryAddress] = useState(
    selectedCustomer?.billingAddress ?? ""
  );
  const [issueDate, setIssueDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const effectiveVatRate =
    [...vatRates]
      .reverse()
      .find((record) => record.effectiveFrom <= issueDate)?.rate ?? vatRate;
  const [termsDays, setTermsDays] = useState(
    selectedCustomer?.defaultTermsDays ?? 30
  );
  const [poNo, setPoNo] = useState("");
  const [subject, setSubject] = useState("");
  const [notes, setNotes] = useState("");

  const [billDiscountType, setBillDiscountType] = useState<
    "PERCENTAGE" | "FLAT" | ""
  >("");
  const [billDiscountValue, setBillDiscountValue] = useState<number>(0);
  const [editingDiscountIdx, setEditingDiscountIdx] = useState<number | null>(
    null
  );

  const [ssclEnabled, setSsclEnabled] = useState(ssclEnabledDefault);
  const [ssclCategoryId, setSsclCategoryId] = useState(
    defaultSsclCategoryId || ssclCategories[0]?.id || ""
  );
  const [ssclManualAmount, setSsclManualAmount] = useState(0);
  const selectedSsclCategory = ssclCategories.find(
    (c) => c.id === ssclCategoryId
  );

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
            imageUrl: items[0].imageUrl,
            discountType: null,
            discountValue: 0,
          },
        ]
      : []
  );

  const totals = calculateInvoiceTotals(
    lines,
    effectiveVatRate,
    {
      discountType: billDiscountType || null,
      discountValue: billDiscountValue,
    },
    {
      enabled: Boolean(ssclEnabled && selectedSsclCategory),
      liablePct: selectedSsclCategory?.liablePct ?? 0,
      ssclRate,
      manualAmount: selectedSsclCategory?.isManualAmount
        ? ssclManualAmount
        : undefined,
    }
  );

  const paymentAmount =
    paymentMode === "FULL" ? Number(totals.total) : Number(partialPaidAmount);

  function validatePaymentAmount() {
    if (!Number.isFinite(paymentAmount) || paymentAmount <= 0) {
      setPaymentModalError("Enter a payment amount greater than zero.");
      return false;
    }
    if (paymentAmount > Number(totals.total)) {
      setPaymentModalError("Payment cannot exceed the invoice total.");
      return false;
    }
    setPaymentModalError(null);
    return true;
  }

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
        imageUrl: items[0].imageUrl,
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
    if (paymentModalOpen) return;
    if (paymentReceived && !validatePaymentAmount()) {
      setPaymentModalOpen(true);
      return;
    }
    startTransition(async () => {
      let invoiceId: string | null = null;
      try {
        const res = await createInvoice({
          customerId,
          deliveryAddress,
          issueDate,
          termsDays,
          poNo,
          subject,
          notes,
          discountType: billDiscountType || null,
          discountValue: billDiscountValue,
          ssclEnabled,
          ssclCategoryId,
          ssclManualAmount,
          lines,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        invoiceId = res.id;
        if (paymentReceived) {
          setCreatedInvoiceId(res.id);
          await issueInvoice(res.id);
          const paymentResult = await recordPayment({
            invoiceId: res.id,
            paymentDate,
            amount: paymentAmount,
            mode: paymentMethod,
            reference: paymentReference,
            note: paymentNote,
          });
          if (!paymentResult.ok) {
            setError(
              `Invoice issued, but payment was not recorded: ${paymentResult.error}`
            );
            return;
          }
        }
        router.push(`/invoices/${res.id}`);
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "An unexpected error occurred.";
        if (invoiceId) {
          setCreatedInvoiceId(invoiceId);
          setError(
            `Invoice created, but issuing it or recording the payment failed: ${message}`
          );
          return;
        }
        setError(message);
      }
    });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          New Invoice
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Create a draft invoice. Payments are recorded after issue. Totals and VAT are calculated with Decimal precision.
        </p>
      </div>

      {selectedCustomer && !selectedCustomer.vatRegNo && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-800">
          Warning: Selected customer has no VAT Reg No. A Tax Invoice normally requires one.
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
            <input
              type="search"
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              placeholder="Search customer or code"
              className="mb-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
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
              {matchingCustomers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.customerCode ? `${c.customerCode} — ` : ""}{c.name}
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
              Customer PO No.
            </label>
            <input
              type="text"
              value={poNo}
              onChange={(e) => setPoNo(e.target.value)}
              placeholder="Optional Customer PO No."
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
            <div key={idx} className="grid gap-3 sm:grid-cols-7">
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
                    imageUrl: item.imageUrl,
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
              {line.imageUrl && (
                <div
                  role="img"
                  aria-label={`Thumbnail for ${line.code}`}
                  className="h-12 w-12 rounded-md border border-zinc-200 bg-cover bg-center"
                  style={{ backgroundImage: `url("${line.imageUrl}")` }}
                />
              )}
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
              <div className="relative flex items-center justify-end gap-2 text-sm font-medium text-zinc-900">
                <button
                  type="button"
                  onClick={() =>
                    setEditingDiscountIdx(
                      editingDiscountIdx === idx ? null : idx
                    )
                  }
                  className="rounded-full border border-zinc-300 bg-zinc-50 px-2.5 py-0.5 text-[11px] font-medium text-zinc-700 hover:bg-zinc-100"
                >
                  {line.discountValue && line.discountValue > 0
                    ? line.discountType === "PERCENTAGE"
                      ? `${line.discountValue}% off`
                      : `Rs${line.discountValue} off`
                    : "Set Discount"}
                </button>
                <span>{totals.lines[idx]?.lineTotal ?? "0.00"}</span>

                {editingDiscountIdx === idx && (
                  <div className="absolute right-0 top-full z-50 mt-2 w-72 rounded-xl border border-zinc-200 bg-white p-4 text-left shadow-xl">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-xs font-semibold text-zinc-900">
                        Item Discount ({line.code})
                      </h3>
                      <button
                        type="button"
                        onClick={() => setEditingDiscountIdx(null)}
                        className="text-xs text-zinc-500 hover:text-zinc-900"
                      >
                        Close
                      </button>
                    </div>
                    <div className="space-y-2.5">
                      <select
                        value={line.discountType ?? "PERCENTAGE"}
                        onChange={(e) =>
                          updateLine(idx, {
                            discountType: e.target.value as
                              | "PERCENTAGE"
                              | "FLAT",
                          })
                        }
                        className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-xs"
                      >
                        <option value="PERCENTAGE">Percentage (%)</option>
                        <option value="FLAT">Amount (Flat)</option>
                      </select>
                      <input
                        type="number"
                        step="0.01"
                        min="0"
                        value={line.discountValue ?? 0}
                        onChange={(e) =>
                          updateLine(idx, {
                            discountType: line.discountType ?? "PERCENTAGE",
                            discountValue: Number(e.target.value),
                          })
                        }
                        placeholder="Discount amount or %"
                        className="w-full rounded-lg border border-zinc-300 px-3 py-1.5 text-xs"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            updateLine(idx, {
                              discountType: null,
                              discountValue: 0,
                            });
                            setEditingDiscountIdx(null);
                          }}
                          className="rounded-lg border border-zinc-300 px-2.5 py-1 text-xs"
                        >
                          Clear
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDiscountIdx(null)}
                          className="rounded-lg bg-zinc-900 px-2.5 py-1 text-xs font-medium text-white"
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4 border-t border-zinc-200 pt-4 text-sm">
          <div className="flex items-end gap-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-zinc-700">
                Bill Discount
              </label>
              <select
                value={billDiscountType}
                onChange={(e) =>
                  setBillDiscountType(
                    e.target.value as "PERCENTAGE" | "FLAT" | ""
                  )
                }
                className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm"
              >
                <option value="">None</option>
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FLAT">Flat (Rs)</option>
              </select>
            </div>
            {billDiscountType && (
              <input
                type="number"
                step="0.01"
                min="0"
                value={billDiscountValue}
                onChange={(e) => setBillDiscountValue(Number(e.target.value))}
                placeholder="Value"
                className="w-28 rounded-lg border border-zinc-300 px-3 py-1.5 text-sm"
              />
            )}

            <div className="ml-4 flex items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-zinc-700">
                <input
                  type="checkbox"
                  checked={ssclEnabled}
                  onChange={(e) => setSsclEnabled(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-zinc-300"
                />
                SSCL
              </label>
              {ssclEnabled && (
                <select
                  value={ssclCategoryId}
                  onChange={(e) => setSsclCategoryId(e.target.value)}
                  className="rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs"
                >
                  {ssclCategories.length === 0 ? (
                    <option value="">No categories</option>
                  ) : (
                    ssclCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.liablePct}%)
                      </option>
                    ))
                  )}
                </select>
              )}
              {ssclEnabled && selectedSsclCategory?.isManualAmount && (
                <input
                  aria-label="Manual SSCL amount"
                  type="number"
                  min="0"
                  step="0.01"
                  value={ssclManualAmount}
                  onChange={(e) =>
                    setSsclManualAmount(Number(e.target.value))
                  }
                  className="w-28 rounded-lg border border-zinc-300 px-2.5 py-1.5 text-xs"
                />
              )}
            </div>
          </div>

          <div className="w-72 space-y-1">
            <div className="flex justify-between text-zinc-600">
              <span>Sub Total</span>
              <span>{totals.linesSum}</span>
            </div>
            {Number(totals.discountAmount) > 0 && (
              <>
                <div className="flex justify-between text-zinc-600">
                  <span>Discount</span>
                  <span>-{totals.discountAmount}</span>
                </div>
                <div className="flex justify-between text-zinc-600">
                  <span>Subtotal after discount</span>
                  <span>{totals.subtotal}</span>
                </div>
              </>
            )}
            {ssclEnabled && selectedSsclCategory && (
              <div className="flex justify-between text-zinc-600">
                <span>
                  SSCL ({selectedSsclCategory.name}, {selectedSsclCategory.liablePct}% × {ssclRate}%)
                </span>
                <span>{totals.ssclAmount}</span>
              </div>
            )}
            <div className="flex justify-between text-zinc-600">
              <span>VAT ({effectiveVatRate}%)</span>
              <span>{totals.vatAmount}</span>
            </div>
            <div className="flex justify-between font-bold text-zinc-900">
              <span>Grand Total</span>
              <span>Rs{totals.total}</span>
            </div>
            {paymentReceived && (
              <>
                <div className="flex justify-between text-emerald-700">
                  <span>Paid</span>
                  <span>Rs{paymentAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-semibold text-zinc-900">
                  <span>Balance Due</span>
                  <span>
                    Rs
                    {Math.max(0, Number(totals.total) - paymentAmount).toFixed(
                      2
                    )}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-zinc-700">
              <input
                type="checkbox"
                checked={paymentReceived}
                disabled={Boolean(createdInvoiceId)}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setPaymentReceived(checked);
                  setPaymentBeforeModal(false);
                  setPaymentModalError(null);
                  if (checked) setPaymentModalOpen(true);
                }}
                className="h-4 w-4 rounded border-zinc-300"
              />
              Payment Received
            </label>
            {paymentReceived && (
              <button
                type="button"
                disabled={Boolean(createdInvoiceId)}
                onClick={() => {
                  setPaymentBeforeModal(true);
                  setPaymentModalError(null);
                  setPaymentModalOpen(true);
                }}
                className="text-xs font-medium text-blue-600 hover:underline disabled:opacity-50"
              >
                Edit ({paymentMethod.replace("_", " ")})
              </button>
            )}
          </div>
          <button
            type="submit"
            disabled={
              isPending || lines.length === 0 || Boolean(createdInvoiceId)
            }
            className="rounded-lg bg-zinc-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            {isPending
              ? "Saving Invoice..."
              : paymentReceived
                ? "Create and Issue Invoice"
                : "Create Draft Invoice"}
          </button>
        </div>
      </form>
      {error && (
        <div aria-live="polite" className="text-sm text-red-700">
          {error}
          {createdInvoiceId && (
            <button
              type="button"
              onClick={() => router.push(`/invoices/${createdInvoiceId}`)}
              className="ml-2 font-medium underline"
            >
              Open saved invoice
            </button>
          )}
        </div>
      )}
      {paymentModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="payment-details-title"
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h2
                id="payment-details-title"
                className="text-base font-semibold text-zinc-900"
              >
                Payment Details
              </h2>
              <button
                type="button"
                onClick={() => {
                  setPaymentReceived(paymentBeforeModal);
                  setPaymentModalOpen(false);
                  setPaymentModalError(null);
                }}
                className="rounded px-2 py-1 text-xs text-zinc-600 hover:text-zinc-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                Close
              </button>
            </div>

            <div className="space-y-3 text-sm">
              <div className="space-y-2">
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="paymentMode"
                    checked={paymentMode === "FULL"}
                    onChange={() => {
                      setPaymentMode("FULL");
                      setPaymentModalError(null);
                    }}
                  />
                  Full Payment Received (Rs{totals.total})
                </label>
                <label className="flex cursor-pointer items-center gap-2">
                  <input
                    type="radio"
                    name="paymentMode"
                    checked={paymentMode === "PARTIAL"}
                    onChange={() => {
                      setPaymentMode("PARTIAL");
                      setPaymentModalError(null);
                    }}
                  />
                  Partial Payment
                </label>
              </div>

              {paymentMode === "PARTIAL" && (
                <div>
                  <label
                    htmlFor="partial-payment-amount"
                    className="mb-1 block text-xs font-medium text-zinc-700"
                  >
                    Paid Amount (Rs)
                  </label>
                  <input
                    id="partial-payment-amount"
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={Number(totals.total)}
                    value={partialPaidAmount}
                    onChange={(e) => {
                      setPartialPaidAmount(e.target.value);
                      setPaymentModalError(null);
                    }}
                    onBlur={validatePaymentAmount}
                    className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="new-invoice-payment-date"
                  className="mb-1 block text-xs font-medium text-zinc-700"
                >
                  Payment Date
                </label>
                <input
                  id="new-invoice-payment-date"
                  type="date"
                  required
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="new-invoice-payment-method"
                  className="mb-1 block text-xs font-medium text-zinc-700"
                >
                  Payment Method
                </label>
                <select
                  id="new-invoice-payment-method"
                  value={paymentMethod}
                  onChange={(e) =>
                    setPaymentMethod(
                      e.target.value as
                        | "CASH"
                        | "CHEQUE"
                        | "BANK_TRANSFER"
                        | "CARD"
                        | "OTHER"
                    )
                  }
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="new-invoice-payment-reference"
                  className="mb-1 block text-xs font-medium text-zinc-700"
                >
                  Reference (Optional)
                </label>
                <input
                  id="new-invoice-payment-reference"
                  type="text"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="new-invoice-payment-note"
                  className="mb-1 block text-xs font-medium text-zinc-700"
                >
                  Note (Optional)
                </label>
                <input
                  id="new-invoice-payment-note"
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                />
              </div>
            </div>

            {paymentModalError && (
              <p role="alert" className="text-sm text-red-700">
                {paymentModalError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setPaymentReceived(paymentBeforeModal);
                  setPaymentModalOpen(false);
                  setPaymentModalError(null);
                }}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-xs font-medium text-zinc-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!validatePaymentAmount()) return;
                  setPaymentReceived(true);
                  setPaymentBeforeModal(true);
                  setPaymentModalOpen(false);
                }}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-xs font-medium text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                Done
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
