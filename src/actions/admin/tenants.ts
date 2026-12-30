"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";

const createTenantSchema = z.object({
  id: z
    .string()
    .trim()
    .min(2, "Company ID is required")
    .regex(/^[a-z0-9-]+$/, "Use lowercase letters, numbers, and hyphens only"),
  name: z.string().trim().min(2, "Company name is required"),
  vatRegNo: z.string().trim().min(1, "VAT Reg No is required"),
  address: z.string().trim().min(2, "Address is required"),
});

export async function listTenants() {
  await requireRole(["ADMIN"]);
  return prisma.companyProfile.findMany({
    select: {
      id: true,
      name: true,
      vatRegNo: true,
      address: true,
    },
    orderBy: { name: "asc" },
  });
}

export async function createTenant(input: unknown) {
  await requireRole(["ADMIN"]);
  const parsed = createTenantSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const existing = await prisma.companyProfile.findUnique({
    where: { id: parsed.data.id },
  });
  if (existing) {
    return {
      ok: false as const,
      error: `Company ID "${parsed.data.id}" already exists.`,
    };
  }

  await prisma.companyProfile.create({
    data: {
      id: parsed.data.id,
      name: parsed.data.name,
      vatRegNo: parsed.data.vatRegNo,
      address: parsed.data.address,
    },
  });

  revalidatePath("/admin/tenants");
  return { ok: true as const };
}
