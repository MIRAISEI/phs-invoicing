import { AppShell } from "@/components/app-nav";
import { listTenants } from "@/actions/admin/tenants";
import { requireAuth } from "@/lib/rbac";
import ReportsHomeClient from "./reports-home-client";

export const instant = false;

export default async function ReportsHomePage() {
  const user = await requireAuth();
  const tenants =
    user.role === "ADMIN"
      ? (await listTenants()).map((tenant) => ({
          id: tenant.id,
          name: tenant.name,
        }))
      : [];

  return (
    <AppShell>
      <ReportsHomeClient
        initialCompanyId={user.companyId}
        tenants={tenants}
      />
    </AppShell>
  );
}
