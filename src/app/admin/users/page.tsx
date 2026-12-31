import { listUsers } from "@/actions/admin/users";
import { listTenants } from "@/actions/admin/tenants";
import UsersClient from "./users-client";

export const instant = false;

export default async function AdminUsersPage() {
  const [users, tenants] = await Promise.all([listUsers(), listTenants()]);
  return (
    <UsersClient
      initialUsers={users}
      tenants={tenants.map((t) => ({ id: t.id, name: t.name }))}
    />
  );
}
