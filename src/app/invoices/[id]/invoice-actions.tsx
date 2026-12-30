"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  cancelInvoice,
  duplicateInvoice,
  getInvoiceDownloadUrl,
  issueInvoice,
} from "@/actions/invoices";
import { recordPayment, reversePayment } from "@/actions/payments";

export default function InvoiceActions({
  id,
  status,
  balanceDue,
  isAdmin,
  payments,
}: {
  id: string;
  status: "DRAFT" | "ISSUED" | "CANCELLED";
  balanceDue: number;
  isAdmin: boolean;
  payments: {
    id: string;
    amount: number;
    mode: "CASH" | "CHEQUE" | "BANK_TRANSFER" | "CARD" | "OTHER";
    paymentDate: Date;
    reference: string | null;
    note: string | null;
    reversedAt: Date | null;
    reversalNote: string | null;
  }[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [payOpen, setPayOpen] = useState(false);
  const [payDate, setPayDate] = useState(new Date().toISOString().slice(0, 10));
  const [payAmount, setPayAmount] = useState(balanceDue.toFixed(2));
  const [payMode, setPayMode] = useState<
    "CASH" | "CHEQUE" | "BANK_TRANSFER" | "CARD" | "OTHER"
  >("BANK_TRANSFER");
  const [payRef, setPayRef] = useState("");
  const [payNote, setPayNote] = useState("");
  const [reversePaymentId, setReversePaymentId] = useState<string | null>(null);
  const [reverseReason, setReverseReason] = useState("");
  const [error, setError] = useState<string | null>(null);

  function handleIssue() {
    setError(null);
    startTransition(async () => {
      const res = await issueInvoice(id);
      if (!res.ok) {
        setError("Unable to issue invoice.");
        return;
      }
      router.refresh();
    });
  }

  function handleDuplicate() {
    setError(null);
    startTransition(async () => {
      const res = await duplicateInvoice(id);
      if (res.ok) {
        router.push(`/invoices/${res.id}`);
      }
    });
  }

  function handleCancel(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await cancelInvoice({ id, reason });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setCancelOpen(false);
      setReason("");
      router.refresh();
    });
  }

  function handleReverse(e: React.FormEvent) {
    e.preventDefault();
    if (!reversePaymentId) return;
    setError(null);
    startTransition(async () => {
      const res = await reversePayment({
        paymentId: reversePaymentId,
        note: reverseReason,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setReversePaymentId(null);
      setReverseReason("");
      router.refresh();
    });
  }

  async function handleDownload() {
    const res = await getInvoiceDownloadUrl(id);
    if (res.ok) {
      window.open(res.url, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <div className="space-y-2">
      {payments.length > 0 && (
        <div className="rounded-lg border border-zinc-200 bg-white p-3">
          <h2 className="mb-2 text-xs font-semibold uppercase text-zinc-500">
            Payments
          </h2>
          <div className="space-y-2">
            {payments.map((payment) => (
              <div
                key={payment.id}
                className="flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <span>
                  {payment.paymentDate.toISOString().slice(0, 10)} ·{" "}
                  {payment.mode.replace("_", " ")} · Rs
                  {payment.amount.toFixed(2)}
                  {payment.reference ? ` · ${payment.reference}` : ""}
                  {payment.reversedAt ? " · Reversed" : ""}
                </span>
                {isAdmin && status === "ISSUED" && !payment.reversedAt && (
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setReversePaymentId(payment.id)}
                    className="font-medium text-red-600 hover:underline"
                  >
                    Reverse
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {status === "DRAFT" && (
          <button
            type="button"
            disabled={isPending}
            onClick={handleIssue}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            Issue Invoice
          </button>
        )}

        {status === "ISSUED" && balanceDue > 0 && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => setPayOpen(true)}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Record Payment
          </button>
        )}

        {status === "ISSUED" && isAdmin && (
          <button
            type="button"
            disabled={isPending}
            onClick={() => setCancelOpen(true)}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            Cancel Invoice
          </button>
        )}

        <button
          type="button"
          disabled={isPending}
          onClick={handleDuplicate}
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
        >
          Duplicate
        </button>

        <button
          type="button"
          onClick={handleDownload}
          className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
        >
          {status === "DRAFT" ? "Preview PDF" : "Download PDF"}
        </button>
      </div>

      {error && <p className="text-xs text-red-600">{error}</p>}

      {cancelOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleCancel}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-lg"
          >
            <h2 className="text-lg font-semibold text-zinc-900">
              Cancel Issued Invoice
            </h2>
            <input
              type="text"
              required
              minLength={3}
              placeholder="Reason for cancellation"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCancelOpen(false)}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white"
              >
                Confirm Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {payOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              startTransition(async () => {
                const res = await recordPayment({
                  invoiceId: id,
                  paymentDate: payDate,
                  amount: Number(payAmount),
                  mode: payMode,
                  reference: payRef,
                  note: payNote,
                });
                if (!res.ok) {
                  setError(res.error);
                  return;
                }
                setPayOpen(false);
                setPayRef("");
                setPayNote("");
                router.refresh();
              });
            }}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-lg"
          >
            <h2 className="text-lg font-semibold text-zinc-900">
              Record Payment
            </h2>
            <div className="space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Payment Date
                </label>
                <input
                  type="date"
                  required
                  value={payDate}
                  onChange={(e) => setPayDate(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Amount (Balance Due: Rs{balanceDue.toFixed(2)})
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  max={balanceDue}
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Payment Mode
                </label>
                <select
                  value={payMode}
                  onChange={(e) =>
                    setPayMode(
                      e.target.value as
                        | "CASH"
                        | "CHEQUE"
                        | "BANK_TRANSFER"
                        | "CARD"
                        | "OTHER"
                    )
                  }
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2"
                >
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="CHEQUE">Cheque</option>
                  <option value="CASH">Cash</option>
                  <option value="CARD">Card</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Reference
                </label>
                <input
                  type="text"
                  placeholder="Cheque # / Transfer ref"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Note
                </label>
                <input
                  type="text"
                  value={payNote}
                  onChange={(e) => setPayNote(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayOpen(false)}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white"
              >
                Save Payment
              </button>
            </div>
          </form>
        </div>
      )}

      {reversePaymentId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleReverse}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-lg"
          >
            <h2 className="text-lg font-semibold text-zinc-900">
              Reverse Payment
            </h2>
            <label className="block text-xs font-medium text-zinc-700">
              Reason
              <input
                type="text"
                required
                minLength={3}
                value={reverseReason}
                onChange={(e) => setReverseReason(e.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setReversePaymentId(null);
                  setReverseReason("");
                }}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white"
              >
                Confirm Reversal
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
