-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('UNPAID', 'PARTIALLY_PAID', 'PAID');

-- AlterTable
ALTER TABLE "CompanyProfile" ADD COLUMN "ssclEnabledDefault" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "ssclRate" DECIMAL(5,2) NOT NULL DEFAULT 2.50;

-- CreateTable
CREATE TABLE "SsclCategory" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "liablePct" DECIMAL(5,2) NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SsclCategory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "SsclCategory_name_key" ON "SsclCategory"("name");

-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'UNPAID',
ADD COLUMN "ssclEnabled" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "ssclCategoryNameSnapshot" TEXT,
ADD COLUMN "ssclLiablePctSnapshot" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN "ssclRateSnapshot" DECIMAL(5,2) NOT NULL DEFAULT 0,
ADD COLUMN "ssclAmount" DECIMAL(12,2) NOT NULL DEFAULT 0;
