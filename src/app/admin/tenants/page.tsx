import { listTenants } from "@/actions/admin/tenants";
import TenantsClient from "./tenants-client";

export const instant = false;

export default async function AdminTenantsPage() {
  const tenants = await listTenants();
  return <TenantsClient initialTenants={tenants} />;
}
