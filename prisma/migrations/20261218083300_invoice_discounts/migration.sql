-- CreateEnum
CREATE TYPE "DiscountType" AS ENUM ('PERCENTAGE', 'FLAT');

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN "discountType" "DiscountType",
ADD COLUMN "discountValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "InvoiceItem" ADD COLUMN "discountType" "DiscountType",
ADD COLUMN "discountValue" DECIMAL(12,2) NOT NULL DEFAULT 0;
