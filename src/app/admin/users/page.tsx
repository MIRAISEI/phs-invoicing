import { listUsers } from "@/actions/admin/users";
import UsersClient from "./users-client";

export default async function AdminUsersPage() {
  const users = await listUsers();
  return <UsersClient initialUsers={users} />;
}
