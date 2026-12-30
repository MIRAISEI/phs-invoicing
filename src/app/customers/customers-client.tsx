"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addDeliveryAddress,
  createCustomer,
  toggleCustomerActive,
  updateCustomer,
} from "@/actions/customers";

type DeliveryAddress = {
  id: string;
  address: string;
  isDefault: boolean;
};

type CustomerRow = {
  id: string;
  customerType: "INDIVIDUAL" | "COMPANY";
  customerCode: string | null;
  name: string;
  brNo: string | null;
  vatRegNo: string | null;
  billingAddress: string;
  defaultTermsDays: number;
  supplierCode: string | null;
  attentionPerson: string | null;
  phone: string;
  phone2: string | null;
  isActive: boolean;
  deliveryAddresses: DeliveryAddress[];
};

export default function CustomersClient({
  initialCustomers,
}: {
  initialCustomers: CustomerRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [customers, setCustomers] = useState<CustomerRow[]>(initialCustomers);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [customerType, setCustomerType] = useState<"INDIVIDUAL" | "COMPANY">(
    "COMPANY"
  );
  const [customerCode, setCustomerCode] = useState(
    `CUST-${String(initialCustomers.length + 1).padStart(4, "0")}`
  );
  const [name, setName] = useState("");
  const [brNo, setBrNo] = useState("");
  const [vatRegNo, setVatRegNo] = useState("");
  const [billingAddress, setBillingAddress] = useState("");
  const [defaultTermsDays, setDefaultTermsDays] = useState("30");
  const [supplierCode, setSupplierCode] = useState("");
  const [attentionPerson, setAttentionPerson] = useState("");
  const [phone, setPhone] = useState("");
  const [phone2, setPhone2] = useState("");

  const [addrCustomer, setAddrCustomer] = useState<CustomerRow | null>(null);
  const [newAddress, setNewAddress] = useState("");

  const filtered = customers.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      (c.customerCode ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (c.vatRegNo ?? "").toLowerCase().includes(search.toLowerCase()) ||
      (c.supplierCode ?? "").toLowerCase().includes(search.toLowerCase())
  );

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createCustomer({
        customerType,
        customerCode,
        name,
        brNo,
        vatRegNo,
        billingAddress,
        defaultTermsDays,
        supplierCode,
        attentionPerson,
        phone,
        phone2,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setCustomers((prev) =>
        [...prev, res.customer].sort((a, b) => a.name.localeCompare(b.name))
      );
      setCustomerCode(
        `CUST-${String(customers.length + 2).padStart(4, "0")}`
      );
      setName("");
      setBrNo("");
      setVatRegNo("");
      setBillingAddress("");
      setDefaultTermsDays("30");
      setSupplierCode("");
      setAttentionPerson("");
      setPhone("");
      setPhone2("");
      router.refresh();
    });
  }

  function handleToggle(c: CustomerRow) {
    startTransition(async () => {
      const nextActive = !c.isActive;
      await toggleCustomerActive(c.id, nextActive);
      setCustomers((prev) =>
        prev.map((row) =>
          row.id === c.id ? { ...row, isActive: nextActive } : row
        )
      );
      router.refresh();
    });
  }

  function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    if (!addrCustomer) return;
    startTransition(async () => {
      const res = await addDeliveryAddress({
        customerId: addrCustomer.id,
        address: newAddress,
        isDefault: addrCustomer.deliveryAddresses.length === 0,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setAddrCustomer(null);
      setNewAddress("");
      router.refresh();
    });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Customers
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Manage individual & company customers, Sri Lankan phone numbers, and
          delivery addresses.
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
        <select
          value={customerType}
          onChange={(e) =>
            setCustomerType(e.target.value as "INDIVIDUAL" | "COMPANY")
          }
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        >
          <option value="COMPANY">Company</option>
          <option value="INDIVIDUAL">Individual</option>
        </select>
        <input
          type="text"
          required
          placeholder="Customer Code (e.g. CUST-0001)"
          value={customerCode}
          onChange={(e) => setCustomerCode(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 font-mono text-sm"
        />
        <input
          type="text"
          required
          placeholder={
            customerType === "COMPANY" ? "Registered Company Name" : "Full Name"
          }
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          placeholder="Contact Person (Attn)"
          value={attentionPerson}
          onChange={(e) => setAttentionPerson(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          required
          placeholder="Phone * (e.g. 0771234567)"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          placeholder="Phone 2 (Optional)"
          value={phone2}
          onChange={(e) => setPhone2(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          required
          placeholder="Billing Address"
          value={billingAddress}
          onChange={(e) => setBillingAddress(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm sm:col-span-2"
        />
        {customerType === "COMPANY" && (
          <input
            type="text"
            placeholder="BR No."
            value={brNo}
            onChange={(e) => setBrNo(e.target.value)}
            className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
        )}
        <input
          type="text"
          placeholder="VAT Reg Number"
          value={vatRegNo}
          onChange={(e) => setVatRegNo(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          type="number"
          min="0"
          placeholder="Terms (days)"
          value={defaultTermsDays}
          onChange={(e) => setDefaultTermsDays(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          type="text"
          placeholder="Supplier Code (e.g. 1003030)"
          value={supplierCode}
          onChange={(e) => setSupplierCode(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
        >
          Add Customer
        </button>
      </form>

      <div className="rounded-xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 p-4">
          <input
            type="search"
            placeholder="Search customers..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full max-w-sm rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
        </div>

        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
            <tr>
              <th className="px-6 py-3">Code / Name</th>
              <th className="px-6 py-3">Contact Person</th>
              <th className="px-6 py-3">Phone</th>
              <th className="px-6 py-3">VAT / BR</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {filtered.map((c) => (
              <tr key={c.id}>
                <td className="px-6 py-3 font-medium text-zinc-900">
                  {c.customerCode && (
                    <span className="mr-2 font-mono text-xs text-zinc-500">
                      {c.customerCode}
                    </span>
                  )}
                  {c.name}
                  <div className="text-xs font-normal text-zinc-500">
                    {c.customerType} · {c.billingAddress}
                  </div>
                </td>
                <td className="px-6 py-3 text-xs text-zinc-600">
                  {c.attentionPerson || "—"}
                </td>
                <td className="px-6 py-3 text-xs text-zinc-600">
                  <div>{c.phone || "—"}</div>
                  {c.phone2 && <div className="text-zinc-400">{c.phone2}</div>}
                </td>
                <td className="px-6 py-3 text-xs text-zinc-600">
                  <div>VAT: {c.vatRegNo || "—"}</div>
                  {c.brNo && <div className="text-zinc-400">BR: {c.brNo}</div>}
                </td>
                <td className="px-6 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      c.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-zinc-100 text-zinc-500"
                    }`}
                  >
                    {c.isActive ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="space-x-3 px-6 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => setAddrCustomer(c)}
                    className="text-xs font-medium text-zinc-700 hover:underline"
                  >
                    + Address
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleToggle(c)}
                    className="text-xs font-medium text-zinc-700 hover:underline"
                  >
                    {c.isActive ? "Deactivate" : "Activate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {addrCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={handleAddAddress}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-lg"
          >
            <h2 className="text-lg font-semibold text-zinc-900">
              Add Delivery Address for {addrCustomer.name}
            </h2>
            <input
              type="text"
              required
              placeholder="e.g. Moragalle, Beruwala"
              value={newAddress}
              onChange={(e) => setNewAddress(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setAddrCustomer(null);
                  setNewAddress("");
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
                Save Address
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
