"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createUser,
  resetUserPassword,
  toggleUserActive,
} from "@/actions/admin/users";

type UserRow = {
  id: string;
  name: string;
  email: string;
  role: "ADMIN" | "STAFF";
  companyId: string;
  company: { name: string };
  isActive: boolean;
  createdAt: Date;
};

export default function UsersClient({
  initialUsers,
  tenants,
}: {
  initialUsers: UserRow[];
  tenants: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [tenantFilter, setTenantFilter] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"ADMIN" | "STAFF">("STAFF");
  const [companyId, setCompanyId] = useState(tenants[0]?.id ?? "default");

  const [resetTarget, setResetTarget] = useState<UserRow | null>(null);
  const [newPassword, setNewPassword] = useState("");

  const filtered = initialUsers.filter(
    (u) =>
      (!tenantFilter || u.companyId === tenantFilter) &&
      (u.name.toLowerCase().includes(search.toLowerCase()) ||
        u.email.toLowerCase().includes(search.toLowerCase()))
  );

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createUser({ name, email, password, role, companyId });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setName("");
      setEmail("");
      setPassword("");
      setRole("STAFF");
      router.refresh();
    });
  }

  function handleToggle(user: UserRow) {
    setError(null);
    startTransition(async () => {
      const res = await toggleUserActive({
        userId: user.id,
        isActive: !user.isActive,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      router.refresh();
    });
  }

  function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setError(null);
    startTransition(async () => {
      const res = await resetUserPassword({
        userId: resetTarget.id,
        newPassword,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setResetTarget(null);
      setNewPassword("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Users
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Add, deactivate, and reset passwords for Admin and Staff accounts.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="grid gap-4 rounded-xl border border-zinc-200 bg-white p-6 sm:grid-cols-5"
      >
        <input
          type="text"
          required
          placeholder="Full name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          type="email"
          required
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          type="password"
          required
          minLength={8}
          placeholder="Password (min 8 chars)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <select
          value={role}
          onChange={(e) => setRole(e.target.value as "ADMIN" | "STAFF")}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        >
          <option value="STAFF">STAFF</option>
          <option value="ADMIN">ADMIN</option>
        </select>
        <select
          value={companyId}
          onChange={(e) => setCompanyId(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        >
          {tenants.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
        >
          Add User
        </button>
      </form>

      <div className="rounded-xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 p-4">
          <div className="flex flex-wrap gap-3">
            <input
              type="search"
              placeholder="Search users by name or email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full max-w-sm rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
            <select
              value={tenantFilter}
              onChange={(e) => setTenantFilter(e.target.value)}
              aria-label="Filter users by tenant"
              className="min-w-52 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm"
            >
              <option value="">All tenants</option>
              {tenants.map((tenant) => (
                <option key={tenant.id} value={tenant.id}>
                  {tenant.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
            <tr>
              <th className="px-6 py-3">Name</th>
              <th className="px-6 py-3">Email</th>
              <th className="px-6 py-3">Role</th>
              <th className="px-6 py-3">Tenant</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {filtered.map((user) => (
              <tr key={user.id}>
                <td className="px-6 py-3 font-medium text-zinc-900">
                  {user.name}
                </td>
                <td className="px-6 py-3 text-zinc-600">{user.email}</td>
                <td className="px-6 py-3">
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-800">
                    {user.role}
                  </span>
                </td>
                <td className="px-6 py-3 text-xs text-zinc-600">
                  {user.company.name}
                </td>
                <td className="px-6 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      user.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-zinc-100 text-zinc-500"
                    }`}
                  >
                    {user.isActive ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="space-x-3 px-6 py-3 text-right">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setResetTarget(user)}
                    className="text-xs font-medium text-zinc-700 hover:underline"
                  >
                    Reset Password
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleToggle(user)}
                    className="text-xs font-medium text-zinc-700 hover:underline"
                  >
                    {user.isActive ? "Deactivate" : "Activate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-lg"
          >
            <h2 className="text-lg font-semibold text-zinc-900">
              Reset Password for {resetTarget.name}
            </h2>
            <input
              type="password"
              required
              minLength={8}
              placeholder="New password (min 8 characters)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setResetTarget(null);
                  setNewPassword("");
                }}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
              >
                Save Password
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
