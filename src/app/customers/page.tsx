import { listCustomers } from "@/actions/customers";
import CustomersClient from "./customers-client";

export const instant = false;

export default async function CustomersPage() {
  const customers = await listCustomers();
  return <CustomersClient initialCustomers={customers} />;
}
