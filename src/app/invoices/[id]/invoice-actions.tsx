"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  cancelInvoice,
  duplicateInvoice,
  getInvoiceDownloadUrl,
  issueInvoice,
} from "@/actions/invoices";

export default function InvoiceActions({
  id,
  status,
  isAdmin,
}: {
  id: string;
  status: "DRAFT" | "ISSUED" | "CANCELLED";
  isAdmin: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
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

  async function handleDownload() {
    const res = await getInvoiceDownloadUrl(id);
    if (res.ok) {
      window.open(res.url, "_blank", "noopener,noreferrer");
    }
  }

  return (
    <div className="space-y-2">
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
    </div>
  );
}
