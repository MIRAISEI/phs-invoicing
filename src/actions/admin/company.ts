"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import {
  companyProfileSchema,
  ssclCategorySchema,
  vatRateSchema,
} from "@/lib/validations/company";

export async function getCompanyProfile() {
  const user = await requireRole(["ADMIN"]);

  const [profile, vatRates, ssclCategories] = await Promise.all([
    prisma.companyProfile.findUnique({ where: { id: user.companyId } }),
    prisma.vatRate.findMany({
      where: { companyId: user.companyId },
      orderBy: { effectiveFrom: "desc" },
    }),
    prisma.ssclCategory.findMany({
      where: { companyId: user.companyId },
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    profile: profile
      ? {
          ...profile,
          ssclRate: Number(profile.ssclRate),
        }
      : null,
    vatRates: vatRates.map((v) => ({
      id: v.id,
      rate: Number(v.rate),
      effectiveFrom: v.effectiveFrom,
      createdAt: v.createdAt,
    })),
    ssclCategories: ssclCategories.map((c) => ({
      id: c.id,
      name: c.name,
      liablePct: Number(c.liablePct),
      isManualAmount: c.isManualAmount,
      isActive: c.isActive,
    })),
  };
}

export async function updateCompanyProfile(input: unknown) {
  const user = await requireRole(["ADMIN"]);
  const parsed = companyProfileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  if (parsed.data.defaultSsclCategoryId) {
    const category = await prisma.ssclCategory.findFirst({
      where: {
        id: parsed.data.defaultSsclCategoryId,
        companyId: user.companyId,
        isActive: true,
      },
      select: { id: true },
    });
    if (!category) {
      return { ok: false as const, error: "Default SSCL category not found." };
    }
  }

  await prisma.companyProfile.upsert({
    where: { id: user.companyId },
    update: parsed.data,
    create: {
      id: user.companyId,
      ...parsed.data,
    },
  });

  revalidatePath("/admin/company");
  return { ok: true as const };
}

export async function addVatRate(input: unknown) {
  const user = await requireRole(["ADMIN"]);
  const parsed = vatRateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  await prisma.vatRate.create({
    data: {
      companyId: user.companyId,
      rate: parsed.data.rate,
      effectiveFrom: parsed.data.effectiveFrom,
    },
  });

  revalidatePath("/admin/company");
  return { ok: true as const };
}

const ALLOWED_LOGO_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export async function uploadCompanyLogo(formData: FormData) {
  const user = await requireRole(["ADMIN"]);
  const file = formData.get("logo");

  if (!(file instanceof File) || file.size === 0) {
    return { ok: false as const, error: "Please select a logo image." };
  }
  if (!ALLOWED_LOGO_TYPES.has(file.type)) {
    return {
      ok: false as const,
      error: "Only PNG, JPEG, or WEBP images are allowed.",
    };
  }
  if (file.size > MAX_LOGO_BYTES) {
    return { ok: false as const, error: "Logo must be 2 MB or smaller." };
  }

  const ext = file.type.split("/")[1] || "png";
  const key = `company/${user.companyId}/logo-${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { uploadToR2 } = await import("@/lib/r2");
  await uploadToR2(key, buffer, file.type);

  await prisma.companyProfile.upsert({
    where: { id: user.companyId },
    update: { logoR2Key: key },
    create: { id: user.companyId, logoR2Key: key },
  });

  revalidatePath("/admin/company");
  return { ok: true as const, logoR2Key: key };
}

export async function addSsclCategory(input: unknown) {
  const user = await requireRole(["ADMIN"]);
  const parsed = ssclCategorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  await prisma.ssclCategory.create({
    data: {
      companyId: user.companyId,
      name: parsed.data.name,
      liablePct: parsed.data.liablePct,
      isManualAmount: parsed.data.isManualAmount,
    },
  });

  revalidatePath("/admin/company");
  return { ok: true as const };
}

export async function toggleSsclCategory(id: string, isActive: boolean) {
  const user = await requireRole(["ADMIN"]);
  await prisma.ssclCategory.updateMany({
    where: { id, companyId: user.companyId },
    data: { isActive },
  });
  revalidatePath("/admin/company");
  return { ok: true as const };
}

export async function updateSsclCategory(id: string, input: unknown) {
  const user = await requireRole(["ADMIN"]);
  const parsed = ssclCategorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  await prisma.ssclCategory.updateMany({
    where: { id, companyId: user.companyId },
    data: {
      name: parsed.data.name,
      liablePct: parsed.data.liablePct,
      isManualAmount: parsed.data.isManualAmount,
    },
  });

  revalidatePath("/admin/company");
  return { ok: true as const };
}
