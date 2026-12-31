-- CreateEnum
CREATE TYPE "CustomerType" AS ENUM ('INDIVIDUAL', 'COMPANY');

-- DropIndex
DROP INDEX IF EXISTS "Customer_customerCode_key";
DROP INDEX IF EXISTS "Item_code_key";
DROP INDEX IF EXISTS "SsclCategory_name_key";

-- AlterTable
ALTER TABLE "User" ADD COLUMN "companyId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "CompanyProfile" ADD COLUMN "defaultSsclCategoryId" TEXT;
ALTER TABLE "SsclCategory" ADD COLUMN "companyId" TEXT NOT NULL DEFAULT 'default',
ADD COLUMN "isManualAmount" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "VatRate" ADD COLUMN "companyId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "Customer" ADD COLUMN "companyId" TEXT NOT NULL DEFAULT 'default',
ADD COLUMN "customerType" "CustomerType" NOT NULL DEFAULT 'COMPANY',
ADD COLUMN "brNo" TEXT,
ADD COLUMN "phone" TEXT NOT NULL DEFAULT '',
ADD COLUMN "phone2" TEXT;
ALTER TABLE "Item" ADD COLUMN "companyId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "AuditLog" ADD COLUMN "companyId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "InvoiceCounter" ADD COLUMN "companyId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "Invoice" ADD COLUMN "companyId" TEXT NOT NULL DEFAULT 'default';
ALTER TABLE "Payment" ADD COLUMN "companyId" TEXT NOT NULL DEFAULT 'default';

-- CreateTable
CREATE TABLE "ItemImage" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "r2Key" TEXT NOT NULL,
    "thumbR2Key" TEXT NOT NULL,
    "isMain" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ItemImage_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "User_companyId_idx" ON "User"("companyId");
CREATE INDEX "SsclCategory_companyId_idx" ON "SsclCategory"("companyId");
CREATE UNIQUE INDEX "SsclCategory_companyId_name_key" ON "SsclCategory"("companyId", "name");
CREATE INDEX "VatRate_companyId_idx" ON "VatRate"("companyId");
CREATE INDEX "Customer_companyId_idx" ON "Customer"("companyId");
CREATE UNIQUE INDEX "Customer_companyId_customerCode_key" ON "Customer"("companyId", "customerCode");
CREATE INDEX "Item_companyId_idx" ON "Item"("companyId");
CREATE UNIQUE INDEX "Item_companyId_code_key" ON "Item"("companyId", "code");
CREATE INDEX "ItemImage_itemId_idx" ON "ItemImage"("itemId");
CREATE INDEX "AuditLog_companyId_idx" ON "AuditLog"("companyId");
CREATE INDEX "InvoiceCounter_companyId_idx" ON "InvoiceCounter"("companyId");
CREATE INDEX "Payment_companyId_idx" ON "Payment"("companyId");

-- AddForeignKey
ALTER TABLE "ItemImage" ADD CONSTRAINT "ItemImage_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "Item"("id") ON DELETE CASCADE ON UPDATE CASCADE;
