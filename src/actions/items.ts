"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";
import { itemSchema } from "@/lib/validations/items";

export async function listItems(search?: string) {
  await requireAuth();
  const q = search?.trim();

  const items = await prisma.item.findMany({
    where: q
      ? {
          OR: [
            { code: { contains: q, mode: "insensitive" } },
            { description: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    orderBy: { code: "asc" },
  });

  return items.map((item) => ({
    ...item,
    defaultRate: Number(item.defaultRate),
  }));
}

export async function createItem(input: unknown) {
  await requireAuth();
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const count = await prisma.item.count();
  const code =
    parsed.data.code && parsed.data.code.length > 0
      ? parsed.data.code
      : `ITEM-${String(count + 1).padStart(4, "0")}`;

  const existing = await prisma.item.findUnique({
    where: { code },
  });
  if (existing) {
    return { ok: false as const, error: "An item with this code already exists." };
  }

  const item = await prisma.item.create({
    data: {
      ...parsed.data,
      code,
    },
  });

  revalidatePath("/items");
  return { ok: true as const, id: item.id };
}

export async function updateItem(id: string, input: unknown) {
  await requireAuth();
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  await prisma.item.update({
    where: { id },
    data: parsed.data,
  });

  revalidatePath("/items");
  return { ok: true as const };
}

export async function toggleItemActive(id: string, isActive: boolean) {
  await requireAuth();
  await prisma.item.update({
    where: { id },
    data: { isActive },
  });

  revalidatePath("/items");
  return { ok: true as const };
}

export async function importItemsCsv(csvText: string) {
  await requireAuth();
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return {
      ok: false as const,
      error: "CSV must include a header row and at least one data row.",
    };
  }

  let imported = 0;
  for (const line of lines.slice(1)) {
    const [
      code = "",
      description = "",
      unit = "PAC",
      defaultRate = "0",
      vatTreatment = "STANDARD",
    ] = line.split(",").map((c) => c.trim());

    const parsed = itemSchema.safeParse({
      code,
      description,
      unit,
      defaultRate,
      vatTreatment,
    });
    if (!parsed.success) continue;

    await prisma.item.upsert({
      where: { code },
      update: { ...parsed.data, code },
      create: { ...parsed.data, code },
    });
    imported++;
  }

  revalidatePath("/items");
  return { ok: true as const, imported };
}

const ALLOWED_IMAGE_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

export async function uploadItemImage(itemId: string, formData: FormData) {
  await requireAuth();
  const file = formData.get("image");

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false as const, error: "Please select an image file." };
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return {
      ok: false as const,
      error: "Only PNG, JPEG, or WEBP images are allowed.",
    };
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return { ok: false as const, error: "Image must be 2 MB or smaller." };
  }

  const ext = file.type.split("/")[1] || "png";
  const key = `items/${itemId}-${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { uploadToR2 } = await import("@/lib/r2");
  await uploadToR2(key, buffer, file.type);

  await prisma.item.update({
    where: { id: itemId },
    data: { imageR2Key: key },
  });

  revalidatePath("/items");
  return { ok: true as const, imageR2Key: key };
}
