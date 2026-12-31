"use client";

import { useState, useTransition } from "react";
import {
  createItem,
  deleteItemImage,
  listItems,
  reorderItemImages,
  setMainItemImage,
  toggleItemActive,
  uploadItemImage,
} from "@/actions/items";

type ItemRow = {
  id: string;
  code: string;
  description: string;
  unit: string;
  defaultRate: number;
  vatTreatment: "STANDARD" | "EXEMPT" | "ZERO_RATED";
  imageR2Key: string | null;
  images: {
    id: string;
    thumbUrl: string | null;
    isMain: boolean;
    sortOrder: number;
  }[];
  isActive: boolean;
};

export default function ItemsClient({
  initialItems,
  initialCompanyId,
  tenants,
}: {
  initialItems: ItemRow[];
  initialCompanyId: string;
  tenants: { id: string; name: string }[];
}) {
  const [isPending, startTransition] = useTransition();
  const [items, setItems] = useState(initialItems);
  const [companyId, setCompanyId] = useState(initialCompanyId);
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);

  const [description, setDescription] = useState("");
  const [unit, setUnit] = useState("PAC");
  const [defaultRate, setDefaultRate] = useState("");
  const [vatTreatment, setVatTreatment] = useState<
    "STANDARD" | "EXEMPT" | "ZERO_RATED"
  >("STANDARD");
  const [imageFile, setImageFile] = useState<File | null>(null);

  const filtered = items.filter(
    (item) =>
      item.code.toLowerCase().includes(search.toLowerCase()) ||
      item.description.toLowerCase().includes(search.toLowerCase())
  );

  async function refreshItems() {
    setItems(await listItems(undefined, companyId));
  }

  function handleTenantChange(nextCompanyId: string) {
    startTransition(async () => {
      const nextItems = await listItems(undefined, nextCompanyId);
      setCompanyId(nextCompanyId);
      setItems(nextItems);
    });
  }

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await createItem({
        code: "",
        description,
        unit,
        defaultRate,
        vatTreatment,
      }, companyId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (imageFile) {
        const fd = new FormData();
        fd.append("image", imageFile);
        const imageResult = await uploadItemImage(res.id, fd, companyId);
        if (!imageResult.ok) {
          setError(imageResult.error);
          setDescription("");
          setUnit("PAC");
          setDefaultRate("");
          setVatTreatment("STANDARD");
          setImageFile(null);
          await refreshItems();
          return;
        }
      }
      setDescription("");
      setUnit("PAC");
      setDefaultRate("");
      setVatTreatment("STANDARD");
      setImageFile(null);
      await refreshItems();
    });
  }

  function handleToggle(item: ItemRow) {
    startTransition(async () => {
      const result = await toggleItemActive(item.id, !item.isActive, companyId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      await refreshItems();
    });
  }

  function handleImageUpload(itemId: string, file: File | undefined) {
    if (!file) return;
    setError(null);
    const formData = new FormData();
    formData.append("image", file);
    startTransition(async () => {
      const res = await uploadItemImage(itemId, formData, companyId);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      await refreshItems();
    });
  }

  function handleSetMain(itemId: string, imageId: string) {
    startTransition(async () => {
      const result = await setMainItemImage(itemId, imageId, companyId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      await refreshItems();
    });
  }

  function handleDeleteImage(itemId: string, imageId: string) {
    if (!window.confirm("Delete this item image?")) return;
    startTransition(async () => {
      const result = await deleteItemImage(itemId, imageId, companyId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      await refreshItems();
    });
  }

  function handleMoveImage(item: ItemRow, imageIndex: number, direction: -1 | 1) {
    const targetIndex = imageIndex + direction;
    if (targetIndex < 0 || targetIndex >= item.images.length) return;
    const ids = item.images.map((image) => image.id);
    [ids[imageIndex], ids[targetIndex]] = [ids[targetIndex], ids[imageIndex]];
    startTransition(async () => {
      const result = await reorderItemImages(item.id, ids, companyId);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      await refreshItems();
    });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8 p-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Items
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Manage billable items, default rates, and VAT treatments
          {tenants.length > 0 ? " by tenant." : "."}
        </p>
      </div>

      {tenants.length > 0 && (
        <label className="flex max-w-sm items-center gap-3 text-sm font-medium text-zinc-700">
          Tenant
          <select
            value={companyId}
            onChange={(event) => handleTenantChange(event.target.value)}
            disabled={isPending}
            className="min-w-0 flex-1 rounded-lg border border-zinc-300 bg-white px-3 py-2"
          >
            {tenants.map((tenant) => (
              <option key={tenant.id} value={tenant.id}>
                {tenant.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleCreate}
        className="grid gap-3 rounded-xl border border-zinc-200 bg-white p-6 sm:grid-cols-6"
      >
        <div className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs text-zinc-500">
          Item code generated on save
        </div>
        <input
          type="text"
          required
          placeholder="Description (e.g. WASABI (400G))"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm sm:col-span-2"
        />
        <input
          type="text"
          required
          placeholder="Unit (e.g. PAC)"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <input
          type="number"
          step="0.01"
          min="0"
          required
          placeholder="Rate (2400.00)"
          value={defaultRate}
          onChange={(e) => setDefaultRate(e.target.value)}
          className="rounded-lg border border-zinc-300 px-3 py-2 text-sm"
        />
        <div className="flex gap-2">
          <select
            value={vatTreatment}
            onChange={(e) =>
              setVatTreatment(
                e.target.value as "STANDARD" | "EXEMPT" | "ZERO_RATED"
              )
            }
            className="w-full rounded-lg border border-zinc-300 px-2 py-2 text-sm"
          >
            <option value="STANDARD">STANDARD</option>
            <option value="EXEMPT">EXEMPT</option>
            <option value="ZERO_RATED">ZERO_RATED</option>
          </select>
        </div>
        <div className="flex gap-2 sm:col-span-2">
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setImageFile(e.target.files?.[0] ?? null)}
            className="w-full rounded-lg border border-zinc-300 px-2 py-1.5 text-xs text-zinc-600"
          />
          <button
            type="submit"
            disabled={isPending}
            className="shrink-0 rounded-lg bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-800 disabled:opacity-50"
          >
            Add
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 p-4">
          <input
            type="search"
            placeholder="Search items by code or description..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full max-w-sm rounded-lg border border-zinc-300 px-3 py-2 text-sm"
          />
        </div>

        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
            <tr>
              <th className="px-6 py-3">Code</th>
              <th className="px-6 py-3">Description</th>
              <th className="px-6 py-3">Unit</th>
              <th className="px-6 py-3">Default Rate</th>
              <th className="px-6 py-3">VAT</th>
              <th className="px-6 py-3">Image</th>
              <th className="px-6 py-3">Status</th>
              <th className="px-6 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {filtered.map((item) => (
              <tr key={item.id}>
                <td className="px-6 py-3 font-mono text-xs font-medium text-zinc-900">
                  {item.code}
                </td>
                <td className="px-6 py-3 text-zinc-900">{item.description}</td>
                <td className="px-6 py-3 text-zinc-600">{item.unit}</td>
                <td className="px-6 py-3 text-zinc-900">
                  {item.defaultRate.toLocaleString("en-US", {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                </td>
                <td className="px-6 py-3">
                  <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-700">
                    {item.vatTreatment}
                  </span>
                </td>
                <td className="px-6 py-3 text-xs">
                  <div className="flex min-w-56 flex-wrap gap-2">
                    {item.images.map((image, index) => (
                      <div
                        key={image.id}
                        className="flex flex-col items-center gap-1 rounded border border-zinc-200 p-1"
                      >
                        {image.thumbUrl ? (
                          <div
                            role="img"
                            aria-label={`${item.code} image ${index + 1}`}
                            className="h-12 w-12 rounded bg-cover bg-center"
                            style={{
                              backgroundImage: `url("${image.thumbUrl}")`,
                            }}
                          />
                        ) : (
                          <div className="h-12 w-12 rounded bg-zinc-100" />
                        )}
                        <div className="flex gap-1">
                          <button
                            type="button"
                            disabled={isPending || index === 0}
                            onClick={() => handleMoveImage(item, index, -1)}
                            aria-label="Move image earlier"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={isPending || index === item.images.length - 1}
                            onClick={() => handleMoveImage(item, index, 1)}
                            aria-label="Move image later"
                          >
                            ↓
                          </button>
                          {!image.isMain && (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleSetMain(item.id, image.id)}
                              className="text-blue-600"
                            >
                              Main
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => handleDeleteImage(item.id, image.id)}
                            className="text-red-600"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                    <label className="cursor-pointer self-center font-medium text-zinc-700 hover:underline">
                      Add image
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={(e) =>
                          handleImageUpload(item.id, e.target.files?.[0])
                        }
                      />
                    </label>
                  </div>
                </td>
                <td className="px-6 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      item.isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-zinc-100 text-zinc-500"
                    }`}
                  >
                    {item.isActive ? "Active" : "Inactive"}
                  </span>
                </td>
                <td className="px-6 py-3 text-right">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => handleToggle(item)}
                    className="text-xs font-medium text-zinc-700 hover:underline"
                  >
                    {item.isActive ? "Deactivate" : "Activate"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
