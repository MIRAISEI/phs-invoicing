import { listCustomers } from "@/actions/customers";
import { listItems } from "@/actions/items";
import { AppShell } from "@/components/app-nav";
import NewInvoiceClient from "./new-invoice-client";

export const instant = false;

export default async function NewInvoicePage() {
  const [customers, items] = await Promise.all([listCustomers(), listItems()]);
  const activeCustomers = customers.filter((c) => c.isActive);
  const activeItems = items.filter((i) => i.isActive);

  return (
    <AppShell>
      <NewInvoiceClient customers={activeCustomers} items={activeItems} />
    </AppShell>
  );
}
