import { listInvoices } from "@/actions/invoices";
import { AppShell } from "@/components/app-nav";
import InvoicesClient from "./invoices-client";

export const instant = false;

export default async function InvoicesPage() {
  const result = await listInvoices();

  const serialized = result.invoices.map((inv) => ({
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    customerNameSnapshot: inv.customerNameSnapshot,
    poNo: inv.poNo,
    issueDate: inv.issueDate.toISOString().slice(0, 10),
    subtotal: inv.subtotal,
    vatAmount: inv.vatAmount,
    total: inv.total,
    balanceDue: inv.balanceDue,
    status: inv.status,
    paymentStatus: inv.paymentStatus,
    paidAmount: inv.paidAmount,
    dueDate: inv.dueDate.toISOString().slice(0, 10),
  }));

  return (
    <AppShell>
      <InvoicesClient
        invoices={serialized}
        total={result.total}
        page={result.page}
        totalPages={result.totalPages}
      />
    </AppShell>
  );
}
