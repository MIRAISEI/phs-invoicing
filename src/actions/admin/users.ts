"use server";

import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import {
  createUserSchema,
  resetPasswordSchema,
  toggleUserActiveSchema,
} from "@/lib/validations/users";

export async function listUsers(companyId?: string, search?: string) {
  await requireRole(["ADMIN"]);
  const q = search?.trim();

  return prisma.user.findMany({
    where: {
      ...(companyId ? { companyId } : {}),
      ...(q
        ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
        : {}),
    },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      companyId: true,
      company: { select: { name: true } },
      isActive: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function createUser(input: unknown) {
  await requireRole(["ADMIN"]);
  const parsed = createUserSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const existing = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  });
  if (existing) {
    return { ok: false as const, error: "A user with this email already exists." };
  }

  const tenant = await prisma.companyProfile.findUnique({
    where: { id: parsed.data.companyId },
    select: { id: true },
  });
  if (!tenant) {
    return { ok: false as const, error: "Selected tenant was not found." };
  }

  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  await prisma.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash,
      role: parsed.data.role,
      companyId: parsed.data.companyId,
      isActive: true,
    },
  });

  revalidatePath("/admin/users");
  return { ok: true as const };
}

export async function toggleUserActive(input: unknown) {
  const currentUser = await requireRole(["ADMIN"]);
  const parsed = toggleUserActiveSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  if (parsed.data.userId === currentUser.id && !parsed.data.isActive) {
    return {
      ok: false as const,
      error: "You cannot deactivate your own account.",
    };
  }

  await prisma.user.update({
    where: { id: parsed.data.userId },
    data: { isActive: parsed.data.isActive },
  });

  revalidatePath("/admin/users");
  return { ok: true as const };
}

export async function resetUserPassword(input: unknown) {
  await requireRole(["ADMIN"]);
  const parsed = resetPasswordSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await prisma.user.update({
    where: { id: parsed.data.userId },
    data: { passwordHash },
  });

  revalidatePath("/admin/users");
  return { ok: true as const };
}
