"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createTenant } from "@/actions/admin/tenants";

type TenantRow = {
  id: string;
  name: string;
  vatRegNo: string;
  address: string;
};

export default function TenantsClient({
  initialTenants,
}: {
  initialTenants: TenantRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [id, setId] = useState("");
  const [name, setName] = useState("");
  const [vatRegNo, setVatRegNo] = useState("");
  const [address, setAddress] = useState("");

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createTenant({ id, name, vatRegNo, address });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setId("");
      setName("");
      setVatRegNo("");
      setAddress("");
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Tenants (Companies)
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Manage multi-tenant company profiles.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-6 sm:grid-cols-4"
      >
        <input
          type="text"
          required
          placeholder="Company ID (e.g. lgh-holdings)"
          value={id}
          onChange={(e) => setId(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 font-mono text-sm"
        />
        <input
          type="text"
          required
          placeholder="Company Name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          required
          placeholder="VAT Reg No"
          value={vatRegNo}
          onChange={(e) => setVatRegNo(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          required
          placeholder="Address"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50 sm:col-span-4 sm:w-fit"
        >
          Add Tenant
        </button>
      </form>

      <div className="rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
            <tr>
              <th className="px-6 py-3">Company ID</th>
              <th className="px-6 py-3">Name</th>
              <th className="px-6 py-3">VAT Reg No</th>
              <th className="px-6 py-3">Address</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {initialTenants.map((t) => (
              <tr key={t.id}>
                <td className="px-6 py-3 font-mono text-xs font-medium text-zinc-900">
                  {t.id}
                </td>
                <td className="px-6 py-3 font-medium text-zinc-900">
                  {t.name}
                </td>
                <td className="px-6 py-3 text-zinc-600">{t.vatRegNo}</td>
                <td className="px-6 py-3 text-zinc-600">{t.address}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
