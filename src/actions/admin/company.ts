"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import {
  companyProfileSchema,
  vatRateSchema,
} from "@/lib/validations/company";

export async function getCompanyProfile() {
  await requireRole(["ADMIN"]);

  const [profile, vatRates] = await Promise.all([
    prisma.companyProfile.findUnique({ where: { id: "default" } }),
    prisma.vatRate.findMany({ orderBy: { effectiveFrom: "desc" } }),
  ]);

  return {
    profile,
    vatRates: vatRates.map((v) => ({
      id: v.id,
      rate: Number(v.rate),
      effectiveFrom: v.effectiveFrom,
      createdAt: v.createdAt,
    })),
  };
}

export async function updateCompanyProfile(input: unknown) {
  await requireRole(["ADMIN"]);
  const parsed = companyProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  await prisma.companyProfile.upsert({
    where: { id: "default" },
    update: parsed.data,
    create: {
      id: "default",
      ...parsed.data,
    },
  });

  revalidatePath("/admin/company");
  return { ok: true as const };
}

export async function addVatRate(input: unknown) {
  await requireRole(["ADMIN"]);
  const parsed = vatRateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  await prisma.vatRate.create({
    data: {
      rate: parsed.data.rate,
      effectiveFrom: parsed.data.effectiveFrom,
    },
  });

  revalidatePath("/admin/company");
  return { ok: true as const };
}
