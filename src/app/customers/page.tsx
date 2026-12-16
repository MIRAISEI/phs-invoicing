import { listCustomers } from "@/actions/customers";
import { AppShell } from "@/components/app-nav";
import CustomersClient from "./customers-client";

export const instant = false;

export default async function CustomersPage() {
  const customers = await listCustomers();
  return (
    <AppShell>
      <CustomersClient initialCustomers={customers} />
    </AppShell>
  );
}
