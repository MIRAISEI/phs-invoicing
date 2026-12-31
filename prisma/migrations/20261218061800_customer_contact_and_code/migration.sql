-- AlterTable
ALTER TABLE "Customer" ADD COLUMN "customerCode" TEXT,
ADD COLUMN "contactNumber" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "Customer_customerCode_key" ON "Customer"("customerCode");
