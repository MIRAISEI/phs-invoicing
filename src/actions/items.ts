"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { AuthError, requireAuth, requireRole } from "@/lib/rbac";
import { getSignedR2Url } from "@/lib/r2";
import { itemSchema } from "@/lib/validations/items";

async function nextItemCode(companyId: string) {
  const series = `${companyId}:ITEM`;
  await prisma.invoiceCounter.upsert({
    where: { series },
    update: {},
    create: { series, companyId, nextValue: 1 },
  });

  for (let attempt = 0; attempt < 100; attempt++) {
    const rows = await prisma.$queryRaw<{ nextValue: number }[]>`
      UPDATE "InvoiceCounter"
      SET "nextValue" = "nextValue" + 1
      WHERE "series" = ${series}
      RETURNING "nextValue"
    `;
    const code = `ITEM-${String((rows[0]?.nextValue ?? 2) - 1).padStart(4, "0")}`;
    const existing = await prisma.item.findFirst({
      where: { companyId, code },
      select: { id: true },
    });
    if (!existing) return code;
  }

  throw new Error("Unable to allocate a unique item code.");
}

async function resolveItemCompanyId(requestedCompanyId?: string) {
  const user = await requireAuth();
  if (!requestedCompanyId || requestedCompanyId === user.companyId) {
    return user.companyId;
  }

  await requireRole(["ADMIN"]);
  const tenant = await prisma.companyProfile.findUnique({
    where: { id: requestedCompanyId },
    select: { id: true },
  });
  if (!tenant) {
    throw new AuthError("Forbidden", 403);
  }
  return tenant.id;
}

export async function listItems(search?: string, requestedCompanyId?: string) {
  const companyId = await resolveItemCompanyId(requestedCompanyId);
  const q = search?.trim();

  const items = await prisma.item.findMany({
    where: {
      companyId,
      ...(q
        ? {
            OR: [
              { code: { contains: q, mode: "insensitive" } },
              { description: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
    },
    orderBy: { code: "asc" },
  });

  return Promise.all(
    items.map(async (item) => ({
      ...item,
      defaultRate: Number(item.defaultRate),
      images: await Promise.all(
        item.images.map(async (image) => ({
          ...image,
          thumbUrl: process.env.R2_BUCKET_NAME
            ? await getSignedR2Url(image.thumbR2Key, 1800)
            : null,
        }))
      ),
    }))
  );
}

export async function createItem(input: unknown, requestedCompanyId?: string) {
  const companyId = await resolveItemCompanyId(requestedCompanyId);
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const generatedCode = !parsed.data.code;
  for (let attempt = 0; attempt < (generatedCode ? 5 : 1); attempt++) {
    const code = generatedCode
      ? await nextItemCode(companyId)
      : parsed.data.code ?? "";
    try {
      const item = await prisma.item.create({
        data: {
          ...parsed.data,
          companyId,
          code,
        },
      });
      revalidatePath("/items");
      return { ok: true as const, id: item.id };
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        if (generatedCode) continue;
        return {
          ok: false as const,
          error: "An item with this code already exists.",
        };
      }
      throw error;
    }
  }

  return {
    ok: false as const,
    error: "Unable to generate a unique item code. Please try again.",
  };
}

export async function updateItem(
  id: string,
  input: unknown,
  requestedCompanyId?: string
) {
  const companyId = await resolveItemCompanyId(requestedCompanyId);
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid input",
    };
  }

  const result = await prisma.item
    .updateMany({
      where: { id, companyId },
      data: parsed.data,
    })
    .catch((error) => {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        return null;
      }
      throw error;
    });
  if (!result) {
    return {
      ok: false as const,
      error: "An item with this code already exists.",
    };
  }
  if (result.count === 0) {
    return { ok: false as const, error: "Item not found." };
  }

  revalidatePath("/items");
  return { ok: true as const };
}

export async function toggleItemActive(
  id: string,
  isActive: boolean,
  requestedCompanyId?: string
) {
  const companyId = await resolveItemCompanyId(requestedCompanyId);
  const result = await prisma.item.updateMany({
    where: { id, companyId },
    data: { isActive },
  });
  if (result.count === 0) {
    return { ok: false as const, error: "Item not found." };
  }

  revalidatePath("/items");
  return { ok: true as const };
}

export async function importItemsCsv(
  csvText: string,
  requestedCompanyId?: string
) {
  const companyId = await resolveItemCompanyId(requestedCompanyId);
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

    const itemCode = code || (await nextItemCode(companyId));
    await prisma.item.upsert({
      where: {
        companyId_code: { companyId, code: itemCode },
      },
      update: { ...parsed.data, code: itemCode },
      create: {
        ...parsed.data,
        companyId,
        code: itemCode,
      },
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
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export async function uploadItemImage(
  itemId: string,
  formData: FormData,
  requestedCompanyId?: string
) {
  const companyId = await resolveItemCompanyId(requestedCompanyId);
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
    return { ok: false as const, error: "Image must be 5 MB or smaller." };
  }

  const item = await prisma.item.findFirst({
    where: { id: itemId, companyId },
    include: { images: true },
  });
  if (!item) {
    return { ok: false as const, error: "Item not found." };
  }

  const ext = file.type.split("/")[1] || "png";
  const ts = Date.now();
  const key = `items/${itemId}-${ts}.${ext}`;
  const thumbKey = `items/${itemId}-${ts}-thumb.webp`;
  const buffer = Buffer.from(await file.arrayBuffer());

  const sharp = (await import("sharp")).default;
  const thumbBuffer = await sharp(buffer)
    .resize(200, 200, { fit: "cover" })
    .webp({ quality: 80 })
    .toBuffer();

  const { uploadToR2 } = await import("@/lib/r2");
  await Promise.all([
    uploadToR2(key, buffer, file.type),
    uploadToR2(thumbKey, thumbBuffer, "image/webp"),
  ]);

  const isMain = item.images.length === 0;
  await prisma.itemImage.create({
    data: {
      itemId,
      r2Key: key,
      thumbR2Key: thumbKey,
      isMain,
      sortOrder: item.images.length,
    },
  });

  if (isMain) {
    await prisma.item.update({
      where: { id: itemId },
      data: { imageR2Key: thumbKey },
    });
  }

  revalidatePath("/items");
  return { ok: true as const, imageR2Key: thumbKey };
}

export async function setMainItemImage(
  itemId: string,
  imageId: string,
  requestedCompanyId?: string
) {
  const companyId = await resolveItemCompanyId(requestedCompanyId);
  const item = await prisma.item.findFirst({
    where: { id: itemId, companyId },
  });
  if (!item) return { ok: false as const, error: "Item not found." };

  const img = await prisma.itemImage.findFirst({
    where: { id: imageId, itemId },
  });
  if (!img) return { ok: false as const, error: "Image not found." };

  await prisma.$transaction([
    prisma.itemImage.updateMany({
      where: { itemId },
      data: { isMain: false },
    }),
    prisma.itemImage.update({
      where: { id: imageId },
      data: { isMain: true },
    }),
    prisma.item.update({
      where: { id: itemId },
      data: { imageR2Key: img.thumbR2Key },
    }),
  ]);

  revalidatePath("/items");
  return { ok: true as const };
}

export async function reorderItemImages(
  itemId: string,
  imageIds: string[],
  requestedCompanyId?: string
) {
  const companyId = await resolveItemCompanyId(requestedCompanyId);
  const item = await prisma.item.findFirst({
    where: { id: itemId, companyId },
    include: { images: { select: { id: true } } },
  });
  if (!item) return { ok: false as const, error: "Item not found." };

  const existingIds = new Set(item.images.map((image) => image.id));
  if (
    imageIds.length !== existingIds.size ||
    new Set(imageIds).size !== imageIds.length ||
    imageIds.some((imageId) => !existingIds.has(imageId))
  ) {
    return { ok: false as const, error: "Invalid item image order." };
  }

  await prisma.$transaction(
    imageIds.map((imageId, sortOrder) =>
      prisma.itemImage.update({
        where: { id: imageId },
        data: { sortOrder },
      })
    )
  );

  revalidatePath("/items");
  return { ok: true as const };
}

export async function deleteItemImage(
  itemId: string,
  imageId: string,
  requestedCompanyId?: string
) {
  const companyId = await resolveItemCompanyId(requestedCompanyId);
  const item = await prisma.item.findFirst({
    where: { id: itemId, companyId },
    include: { images: { orderBy: { sortOrder: "asc" } } },
  });
  if (!item) return { ok: false as const, error: "Item not found." };

  const image = item.images.find((candidate) => candidate.id === imageId);
  if (!image) return { ok: false as const, error: "Image not found." };

  const nextMain = image.isMain
    ? item.images.find((candidate) => candidate.id !== imageId)
    : null;
  await prisma.$transaction(async (tx) => {
    await tx.itemImage.delete({ where: { id: imageId } });
    if (nextMain) {
      await tx.itemImage.update({
        where: { id: nextMain.id },
        data: { isMain: true },
      });
    }
    if (image.isMain) {
      await tx.item.update({
        where: { id: itemId, companyId },
        data: { imageR2Key: nextMain?.thumbR2Key ?? null },
      });
    }
  });

  revalidatePath("/items");
  return { ok: true as const };
}
