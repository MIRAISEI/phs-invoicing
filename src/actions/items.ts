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

  const existing = await prisma.item.findUnique({
    where: { code: parsed.data.code },
  });
  if (existing) {
    return { ok: false as const, error: "An item with this code already exists." };
  }

  await prisma.item.create({
    data: parsed.data,
  });

  revalidatePath("/items");
  return { ok: true as const };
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
      where: { code: parsed.data.code },
      update: parsed.data,
      create: parsed.data,
    });
    imported++;
  }

  revalidatePath("/items");
  return { ok: true as const, imported };
}
