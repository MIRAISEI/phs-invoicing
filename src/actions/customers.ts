"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";
import {
  customerSchema,
  deliveryAddressSchema,
} from "@/lib/validations/customers";

function isUniqueConstraintError(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

export async function listCustomers(search?: string) {
  const user = await requireAuth();
  const q = search?.trim();

  return prisma.customer.findMany({
    where: {
      companyId: user.companyId,
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" } },
              { customerCode: { contains: q, mode: "insensitive" } },
              { vatRegNo: { contains: q, mode: "insensitive" } },
              { supplierCode: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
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
  const user = await requireAuth();
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const existing = await prisma.customer.findUnique({
    where: {
      companyId_customerCode: {
        companyId: user.companyId,
        customerCode: parsed.data.customerCode,
      },
    },
  });
  if (existing) {
    return {
      ok: false as const,
      error: `Customer code "${parsed.data.customerCode}" is already in use.`,
    };
  }

  const customer = await prisma.customer
    .create({
      data: {
      companyId: user.companyId,
      customerType: parsed.data.customerType,
      customerCode: parsed.data.customerCode,
      name: parsed.data.name,
      brNo: parsed.data.brNo || null,
      vatRegNo: parsed.data.vatRegNo || null,
      billingAddress: parsed.data.billingAddress,
      defaultTermsDays: parsed.data.defaultTermsDays,
      supplierCode: parsed.data.supplierCode || null,
      attentionPerson: parsed.data.attentionPerson || null,
      phone: parsed.data.phone,
      phone2: parsed.data.phone2 || null,
      contactNumber: parsed.data.phone,
      invoiceCode: parsed.data.invoiceCode || null,
      },
      include: {
        deliveryAddresses: {
          where: { isActive: true },
          orderBy: { isDefault: "desc" },
        },
      },
    })
    .catch((error) => {
      if (isUniqueConstraintError(error)) return null;
      throw error;
    });
  if (!customer) {
    return {
      ok: false as const,
      error: `Customer code "${parsed.data.customerCode}" is already in use.`,
    };
  }

  revalidatePath("/customers");
  return { ok: true as const, customer };
}

export async function updateCustomer(id: string, input: unknown) {
  const user = await requireAuth();
  const parsed = customerSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const duplicate = await prisma.customer.findFirst({
    where: {
      companyId: user.companyId,
      customerCode: parsed.data.customerCode,
      id: { not: id },
    },
  });
  if (duplicate) {
    return {
      ok: false as const,
      error: `Customer code "${parsed.data.customerCode}" is already in use.`,
    };
  }

  try {
    const result = await prisma.customer.updateMany({
      where: { id, companyId: user.companyId },
      data: {
        customerType: parsed.data.customerType,
        customerCode: parsed.data.customerCode,
        name: parsed.data.name,
        brNo: parsed.data.brNo || null,
        vatRegNo: parsed.data.vatRegNo || null,
        billingAddress: parsed.data.billingAddress,
        defaultTermsDays: parsed.data.defaultTermsDays,
        supplierCode: parsed.data.supplierCode || null,
        attentionPerson: parsed.data.attentionPerson || null,
        phone: parsed.data.phone,
        phone2: parsed.data.phone2 || null,
        contactNumber: parsed.data.phone,
        invoiceCode: parsed.data.invoiceCode || null,
      },
    });
    if (result.count === 0) {
      return { ok: false as const, error: "Customer not found." };
    }
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      return {
        ok: false as const,
        error: `Customer code "${parsed.data.customerCode}" is already in use.`,
      };
    }
    throw error;
  }

  revalidatePath("/customers");
  return { ok: true as const };
}

export async function toggleCustomerActive(id: string, isActive: boolean) {
  const user = await requireAuth();
  await prisma.customer.updateMany({
    where: { id, companyId: user.companyId },
    data: { isActive },
  });

  revalidatePath("/customers");
  return { ok: true as const };
}

export async function addDeliveryAddress(input: unknown) {
  const user = await requireAuth();
  const parsed = deliveryAddressSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const customer = await prisma.customer.findFirst({
    where: { id: parsed.data.customerId, companyId: user.companyId },
  });
  if (!customer) {
    return { ok: false as const, error: "Customer not found." };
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
  const user = await requireAuth();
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
  for (let i = 1; i < lines.length; i++) {
    const [
      name = "",
      vatRegNo = "",
      billingAddress = "",
      defaultTermsDays = "30",
      supplierCode = "",
      attentionPerson = "",
      phone = "0110000000",
      customerCode = `CUST-${String(i).padStart(4, "0")}`,
    ] = lines[i].split(",").map((c) => c.trim());

    const parsed = customerSchema.safeParse({
      customerType: "COMPANY",
      customerCode,
      name,
      vatRegNo,
      billingAddress,
      defaultTermsDays,
      supplierCode,
      attentionPerson,
      phone,
    });
    if (!parsed.success) continue;

    await prisma.customer.upsert({
      where: {
        companyId_customerCode: {
          companyId: user.companyId,
          customerCode: parsed.data.customerCode,
        },
      },
      update: {},
      create: {
        companyId: user.companyId,
        customerType: parsed.data.customerType,
        customerCode: parsed.data.customerCode,
        name: parsed.data.name,
        vatRegNo: parsed.data.vatRegNo || null,
        billingAddress: parsed.data.billingAddress,
        defaultTermsDays: parsed.data.defaultTermsDays,
        supplierCode: parsed.data.supplierCode || null,
        attentionPerson: parsed.data.attentionPerson || null,
        phone: parsed.data.phone,
        contactNumber: parsed.data.phone,
      },
    });
    imported++;
  }

  revalidatePath("/customers");
  return { ok: true as const, imported };
}
