-- AlterTable
ALTER TABLE "Invoice" ADD COLUMN     "balanceDue" DECIMAL(12,2) NOT NULL DEFAULT 0,
ADD COLUMN     "cancelReason" TEXT,
ADD COLUMN     "cancelledPdfR2Key" TEXT,
ADD COLUMN     "deliveryDate" TIMESTAMP(3),
ADD COLUMN     "notes" TEXT,
ADD COLUMN     "pdfR2Key" TEXT,
ADD COLUMN     "poDate" TIMESTAMP(3),
ADD COLUMN     "poNo" TEXT,
ADD COLUMN     "subject" TEXT,
ADD COLUMN     "termsDays" INTEGER NOT NULL DEFAULT 30,
ALTER COLUMN "invoiceNumber" DROP NOT NULL;

-- CreateTable
CREATE TABLE "InvoiceCounter" (
    "series" TEXT NOT NULL,
    "nextValue" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "InvoiceCounter_pkey" PRIMARY KEY ("series")
);
