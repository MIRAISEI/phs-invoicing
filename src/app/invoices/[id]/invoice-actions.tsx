"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  cancelInvoice,
  issueInvoice,
  recordInvoiceDownload,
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

  return (
    <div className="flex items-center gap-2">
      {status === "DRAFT" && (
        <button
          type="button"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              await issueInvoice(id);
              router.refresh();
            })
          }
          className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
        >
          Issue Invoice
        </button>
      )}

      {status === "ISSUED" && isAdmin && (
        <button
          type="button"
          disabled={isPending}
          onClick={() =>
            startTransition(async () => {
              await cancelInvoice(id);
              router.refresh();
            })
          }
          className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
        >
          Cancel Invoice
        </button>
      )}

      <button
        type="button"
        onClick={async () => {
          await recordInvoiceDownload(id);
          window.print();
        }}
        className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
      >
        Print / PDF
      </button>
    </div>
  );
}
