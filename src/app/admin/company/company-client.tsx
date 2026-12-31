"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  addSsclCategory,
  addVatRate,
  toggleSsclCategory,
  updateCompanyProfile,
  updateSsclCategory,
  uploadCompanyLogo,
} from "@/actions/admin/company";

type Profile = {
  name: string;
  vatRegNo: string;
  address: string;
  logoR2Key: string | null;
  defaultTerms: string;
  closingNote: string;
  ssclEnabledDefault: boolean;
  ssclRate: number;
  defaultSsclCategoryId: string | null;
} | null;

type VatRateRow = {
  id: string;
  rate: number;
  effectiveFrom: Date;
};

type SsclCategoryRow = {
  id: string;
  name: string;
  liablePct: number;
  isManualAmount: boolean;
  isActive: boolean;
};

export default function CompanyClient({
  profile,
  vatRates,
  ssclCategories,
}: {
  profile: Profile;
  vatRates: VatRateRow[];
  ssclCategories: SsclCategoryRow[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [activeTab, setActiveTab] = useState<"details" | "vat" | "sscl">(
    "details"
  );
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState(
    profile?.name ?? "Prestige Hospitality Supplies PVT LTD"
  );
  const [vatRegNo, setVatRegNo] = useState(profile?.vatRegNo ?? "228897043");
  const [address, setAddress] = useState(profile?.address ?? "");
  const [defaultTerms, setDefaultTerms] = useState(
    profile?.defaultTerms ?? "Pay within 30 days"
  );
  const [closingNote, setClosingNote] = useState(
    profile?.closingNote ?? "Thanks for your business."
  );
  const [ssclEnabledDefault, setSsclEnabledDefault] = useState(
    profile?.ssclEnabledDefault ?? false
  );
  const [ssclRate, setSsclRate] = useState(
    String(profile?.ssclRate ?? 2.5)
  );
  const [defaultSsclCategoryId, setDefaultSsclCategoryId] = useState(
    profile?.defaultSsclCategoryId ?? ""
  );

  const [rate, setRate] = useState("18");
  const [effectiveFrom, setEffectiveFrom] = useState(
    new Date().toISOString().slice(0, 10)
  );

  const [catName, setCatName] = useState("");
  const [catLiablePct, setCatLiablePct] = useState("50");
  const [catIsManualAmount, setCatIsManualAmount] = useState(false);
  const [editingCat, setEditingCat] = useState<SsclCategoryRow | null>(null);
  const [editCatName, setEditCatName] = useState("");
  const [editCatLiablePct, setEditCatLiablePct] = useState("");
  const [editCatIsManualAmount, setEditCatIsManualAmount] = useState(false);

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const res = await updateCompanyProfile({
        name,
        vatRegNo,
        address,
        defaultTerms,
        closingNote,
        ssclEnabledDefault,
        ssclRate,
        defaultSsclCategoryId,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setMessage("Company profile updated.");
      router.refresh();
    });
  }

  function handleAddVat(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const res = await addVatRate({ rate, effectiveFrom });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setMessage("VAT rate added.");
      router.refresh();
    });
  }

  function handleUploadLogo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setMessage(null);
    const formData = new FormData(e.currentTarget);
    startTransition(async () => {
      const res = await uploadCompanyLogo(formData);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      setMessage("Company logo uploaded to R2.");
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Company Profile & VAT
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Manage PHS company details, default invoice terms, and effective VAT rates.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}
      {message && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-700">
          {message}
        </div>
      )}

      <div className="flex gap-2 border-b border-zinc-200">
        {[
          { id: "details" as const, label: "Company Details" },
          { id: "vat" as const, label: "VAT Rates" },
          { id: "sscl" as const, label: "SSCL Categories" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`border-b-2 px-4 py-2.5 text-sm font-medium transition ${
              activeTab === tab.id
                ? "border-zinc-900 text-zinc-900"
                : "border-transparent text-zinc-500 hover:text-zinc-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "details" && (
        <>
          <form
            onSubmit={handleSaveProfile}
            className="space-y-4 rounded-xl border border-zinc-200 bg-white p-6"
          >
        <h2 className="text-sm font-semibold text-zinc-900">Company Details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Company Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              VAT Reg No
            </label>
            <input
              type="text"
              required
              value={vatRegNo}
              onChange={(e) => setVatRegNo(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-700">
            Address
          </label>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Default Terms
            </label>
            <input
              type="text"
              required
              value={defaultTerms}
              onChange={(e) => setDefaultTerms(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Closing Note
            </label>
            <input
              type="text"
              required
              value={closingNote}
              onChange={(e) => setClosingNote(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              SSCL Rate (%)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="100"
              required
              value={ssclRate}
              onChange={(e) => setSsclRate(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex items-end pb-2">
            <label className="flex cursor-pointer items-center gap-2 text-sm text-zinc-700">
              <input
                type="checkbox"
                checked={ssclEnabledDefault}
                onChange={(e) => setSsclEnabledDefault(e.target.checked)}
                className="h-4 w-4 rounded border-zinc-300"
              />
              Enable SSCL by default on new invoices
            </label>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Default SSCL Category
            </label>
            <select
              value={defaultSsclCategoryId}
              onChange={(e) => setDefaultSsclCategoryId(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            >
              <option value="">Select a category</option>
              {ssclCategories.filter((category) => category.isActive).map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
        >
          Save Profile
        </button>
      </form>

      <form
        onSubmit={handleUploadLogo}
        className="space-y-3 rounded-xl border border-zinc-200 bg-white p-6"
      >
        <h2 className="text-sm font-semibold text-zinc-900">Company Logo (R2)</h2>
        {profile?.logoR2Key && (
          <p className="text-xs text-zinc-500">
            Current R2 key: <span className="font-mono">{profile.logoR2Key}</span>
          </p>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <input
            type="file"
            name="logo"
            accept="image/png,image/jpeg,image/webp"
            required
            className="text-sm text-zinc-600"
          />
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            Upload Logo
          </button>
        </div>
      </form>
        </>
      )}

      {activeTab === "vat" && (
      <div className="rounded-xl border border-zinc-200 bg-white p-6 space-y-4">
        <h2 className="text-sm font-semibold text-zinc-900">VAT Rates</h2>
        <form onSubmit={handleAddVat} className="flex flex-wrap items-end gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Rate (%)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="100"
              required
              value={rate}
              onChange={(e) => setRate(e.target.value)}
              className="w-32 rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Effective From
            </label>
            <input
              type="date"
              required
              value={effectiveFrom}
              onChange={(e) => setEffectiveFrom(e.target.value)}
              className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            Add VAT Rate
          </button>
        </form>

        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
            <tr>
              <th className="py-2">Rate</th>
              <th className="py-2">Effective From</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {vatRates.map((v) => (
              <tr key={v.id}>
                <td className="py-2 font-medium">{v.rate.toFixed(2)}%</td>
                <td className="py-2 text-zinc-600">
                  {new Date(v.effectiveFrom).toISOString().slice(0, 10)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      )}

      {activeTab === "sscl" && (
      <div className="rounded-xl border border-zinc-200 bg-white p-6 space-y-4">
        <h2 className="text-sm font-semibold text-zinc-900">SSCL Categories</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setError(null);
            setMessage(null);
            startTransition(async () => {
              const res = await addSsclCategory({
                name: catName,
                liablePct: catLiablePct,
                isManualAmount: catIsManualAmount,
              });
              if (!res.ok) {
                setError(res.error);
                return;
              }
              setCatName("");
              setCatLiablePct("50");
              setCatIsManualAmount(false);
              setMessage("SSCL category added.");
              router.refresh();
            });
          }}
          className="flex flex-wrap items-end gap-3"
        >
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Category Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Wholesale / Retail"
              value={catName}
              onChange={(e) => setCatName(e.target.value)}
              className="w-56 rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 pb-2 text-xs text-zinc-700">
            <input
              type="checkbox"
              checked={catIsManualAmount}
              onChange={(e) => setCatIsManualAmount(e.target.checked)}
            />
            Manual SSCL amount
          </label>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-700">
              Liable Turnover (%)
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="100"
              required
              value={catLiablePct}
              onChange={(e) => setCatLiablePct(e.target.value)}
              className="w-36 rounded-lg border border-zinc-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            Add Category
          </button>
        </form>

        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 text-xs uppercase text-zinc-500">
            <tr>
              <th className="py-2">Category</th>
              <th className="py-2">Liable %</th>
              <th className="py-2">Calculation</th>
              <th className="py-2">Status</th>
              <th className="py-2 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {ssclCategories.map((c) => (
              <tr key={c.id}>
                <td className="py-2 font-medium">{c.name}</td>
                <td className="py-2">{c.liablePct.toFixed(2)}%</td>
                <td className="py-2">
                  {c.isManualAmount ? "Manual amount" : "Liable turnover"}
                </td>
                <td className="py-2 text-xs">
                  {c.isActive ? "Active" : "Inactive"}
                </td>
                <td className="space-x-3 py-2 text-right">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => {
                      setEditingCat(c);
                      setEditCatName(c.name);
                      setEditCatLiablePct(String(c.liablePct));
                      setEditCatIsManualAmount(c.isManualAmount);
                    }}
                    className="text-xs font-medium text-blue-600 hover:underline"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() =>
                      startTransition(async () => {
                        await toggleSsclCategory(c.id, !c.isActive);
                        router.refresh();
                      })
                    }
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
      )}

      {editingCat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setError(null);
              setMessage(null);
              startTransition(async () => {
                const res = await updateSsclCategory(editingCat.id, {
                  name: editCatName,
                  liablePct: editCatLiablePct,
                  isManualAmount: editCatIsManualAmount,
                });
                if (!res.ok) {
                  setError(res.error);
                  return;
                }
                setEditingCat(null);
                setMessage("SSCL category updated.");
                router.refresh();
              });
            }}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-6 shadow-lg"
          >
            <h2 className="text-lg font-semibold text-zinc-900">
              Edit SSCL Category
            </h2>
            <div className="space-y-3 text-sm">
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Category Name
                </label>
                <input
                  type="text"
                  required
                  value={editCatName}
                  onChange={(e) => setEditCatName(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2"
                />
              </div>
              <label className="flex items-center gap-2 text-xs text-zinc-700">
                <input
                  type="checkbox"
                  checked={editCatIsManualAmount}
                  onChange={(e) => setEditCatIsManualAmount(e.target.checked)}
                />
                Manual SSCL amount
              </label>
              <div>
                <label className="mb-1 block text-xs font-medium text-zinc-700">
                  Liable Turnover (%)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  required
                  value={editCatLiablePct}
                  onChange={(e) => setEditCatLiablePct(e.target.value)}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingCat(null)}
                className="rounded-lg border border-zinc-300 px-4 py-2 text-sm"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
              >
                Save
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
