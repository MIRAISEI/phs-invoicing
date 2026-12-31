ALTER TYPE "PaymentMode" ADD VALUE 'CARD';
ALTER TYPE "PaymentMode" ADD VALUE 'OTHER';
ALTER TYPE "AuditAction" ADD VALUE 'PAYMENT_REVERSED';

ALTER TABLE "Payment"
ADD COLUMN "note" TEXT,
ADD COLUMN "reversedAt" TIMESTAMP(3),
ADD COLUMN "reversedById" TEXT,
ADD COLUMN "reversalNote" TEXT;

ALTER TABLE "Invoice"
ADD COLUMN "ssclIsManualSnapshot" BOOLEAN NOT NULL DEFAULT false;

UPDATE "Invoice" AS invoice
SET "ssclIsManualSnapshot" = category."isManualAmount"
FROM "SsclCategory" AS category
WHERE category."companyId" = invoice."companyId"
  AND category."name" = invoice."ssclCategoryNameSnapshot";

INSERT INTO "ItemImage" (
  "id",
  "itemId",
  "r2Key",
  "thumbR2Key",
  "isMain",
  "sortOrder"
)
SELECT
  'legacy-' || item."id",
  item."id",
  item."imageR2Key",
  item."imageR2Key",
  true,
  0
FROM "Item" AS item
WHERE item."imageR2Key" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM "ItemImage" AS image WHERE image."itemId" = item."id"
  );
