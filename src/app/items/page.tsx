import { listItems } from "@/actions/items";
import { listTenants } from "@/actions/admin/tenants";
import { AppShell } from "@/components/app-nav";
import { requireAuth } from "@/lib/rbac";
import ItemsClient from "./items-client";

export const instant = false;

export default async function ItemsPage() {
  const user = await requireAuth();
  const [items, tenants] = await Promise.all([
    listItems(),
    user.role === "ADMIN" ? listTenants() : Promise.resolve([]),
  ]);
  return (
    <AppShell>
      <ItemsClient
        initialItems={items}
        initialCompanyId={user.companyId}
        tenants={tenants.map((tenant) => ({ id: tenant.id, name: tenant.name }))}
      />
    </AppShell>
  );
}
