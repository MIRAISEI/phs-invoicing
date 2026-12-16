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

const ALLOWED_LOGO_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
]);
const MAX_LOGO_BYTES = 2 * 1024 * 1024;

export async function uploadCompanyLogo(formData: FormData) {
  await requireRole(["ADMIN"]);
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
  const key = `company/logo-${Date.now()}.${ext}`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const { uploadToR2 } = await import("@/lib/r2");
  await uploadToR2(key, buffer, file.type);

  await prisma.companyProfile.upsert({
    where: { id: "default" },
    update: { logoR2Key: key },
    create: { id: "default", logoR2Key: key },
  });

  revalidatePath("/admin/company");
  return { ok: true as const, logoR2Key: key };
}
