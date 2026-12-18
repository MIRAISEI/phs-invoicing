"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";
import {
  customerSchema,
  deliveryAddressSchema,
} from "@/lib/validations/customers";

export async function listCustomers(search?: string) {
  await requireAuth();
  const q = search?.trim();

  return prisma.customer.findMany({
    where: q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { vatRegNo: { contains: q, mode: "insensitive" } },
            { supplierCode: { contains: q, mode: "insensitive" } },
          ],
        }
      : undefined,
    include: {
      deliveryAddresses: {
        where: { isActive: true },
        orderBy: { isDefault: "desc" },
      },
    },
    orderBy: { name: "asc" },
  });
}

export async function createCustomer(input: unknown) {
  await requireAuth();
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const count = await prisma.customer.count();
  const customerCode = `CUST-${String(count + 1).padStart(4, "0")}`;

  const customer = await prisma.customer.create({
    data: {
      customerCode,
      name: parsed.data.name,
      vatRegNo: parsed.data.vatRegNo || null,
      billingAddress: parsed.data.billingAddress,
      defaultTermsDays: parsed.data.defaultTermsDays,
      supplierCode: parsed.data.supplierCode || null,
      attentionPerson: parsed.data.attentionPerson || null,
      contactNumber: parsed.data.contactNumber || null,
      invoiceCode: parsed.data.invoiceCode || null,
    },
    include: {
      deliveryAddresses: {
        where: { isActive: true },
        orderBy: { isDefault: "desc" },
      },
    },
  });

  revalidatePath("/customers");
  return { ok: true as const, customer };
}

export async function updateCustomer(id: string, input: unknown) {
  await requireAuth();
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  await prisma.customer.update({
    where: { id },
    data: {
      name: parsed.data.name,
      vatRegNo: parsed.data.vatRegNo || null,
      billingAddress: parsed.data.billingAddress,
      defaultTermsDays: parsed.data.defaultTermsDays,
      supplierCode: parsed.data.supplierCode || null,
      attentionPerson: parsed.data.attentionPerson || null,
      contactNumber: parsed.data.contactNumber || null,
      invoiceCode: parsed.data.invoiceCode || null,
    },
  });

  revalidatePath("/customers");
  return { ok: true as const };
}

export async function toggleCustomerActive(id: string, isActive: boolean) {
  await requireAuth();
  await prisma.customer.update({
    where: { id },
    data: { isActive },
  });

  revalidatePath("/customers");
  return { ok: true as const };
}

export async function addDeliveryAddress(input: unknown) {
  await requireAuth();
  const parsed = deliveryAddressSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  if (parsed.data.isDefault) {
    await prisma.deliveryAddress.updateMany({
      where: { customerId: parsed.data.customerId },
      data: { isDefault: false },
    });
  }

  await prisma.deliveryAddress.create({
    data: parsed.data,
  });

  revalidatePath("/customers");
  return { ok: true as const };
}

export async function importCustomersCsv(csvText: string) {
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
      name = "",
      vatRegNo = "",
      billingAddress = "",
      defaultTermsDays = "30",
      supplierCode = "",
      attentionPerson = "",
      invoiceCode = "",
    ] = line.split(",").map((c) => c.trim());

    const parsed = customerSchema.safeParse({
      name,
      vatRegNo,
      billingAddress,
      defaultTermsDays,
      supplierCode,
      attentionPerson,
      invoiceCode,
    });
    if (!parsed.success) continue;

    await prisma.customer.create({
      data: {
        name: parsed.data.name,
        vatRegNo: parsed.data.vatRegNo || null,
        billingAddress: parsed.data.billingAddress,
        defaultTermsDays: parsed.data.defaultTermsDays,
        supplierCode: parsed.data.supplierCode || null,
        attentionPerson: parsed.data.attentionPerson || null,
        invoiceCode: parsed.data.invoiceCode || null,
      },
    });
    imported++;
  }

  revalidatePath("/customers");
  return { ok: true as const, imported };
}
