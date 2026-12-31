"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAuth, requireRole } from "@/lib/rbac";
import {
  calculatePaymentAllocation,
  calculatePaymentReversal,
} from "@/lib/payment-math";
import { reversePaymentSchema } from "@/lib/validations/payment-reversals";
import { recordPaymentSchema } from "@/lib/validations/payments";

export async function recordPayment(input: unknown) {
  const user = await requireAuth();
  const parsed = recordPaymentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid payment input",
    };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "Invoice"
        WHERE "id" = ${parsed.data.invoiceId}
          AND "companyId" = ${user.companyId}
        FOR UPDATE
      `;
      const inv = await tx.invoice.findFirst({
        where: {
          id: parsed.data.invoiceId,
          companyId: user.companyId,
        },
      });
      if (!inv) throw new Error("Invoice not found.");
      if (inv.status !== "ISSUED") {
        throw new Error("Payments can only be recorded on ISSUED invoices.");
      }

      const currentBalance = inv.balanceDue.toString();
      const allocation = calculatePaymentAllocation(
        inv.paidAmount.toString(),
        currentBalance,
        parsed.data.amount
      );
      if (!allocation) {
        throw new Error(
          `Payment amount (${Number(parsed.data.amount).toFixed(2)}) exceeds balance due (${Number(currentBalance).toFixed(2)}).`
        );
      }

      await tx.payment.create({
        data: {
          companyId: user.companyId,
          invoiceId: inv.id,
          paymentDate: parsed.data.paymentDate,
          amount: allocation.amount,
          mode: parsed.data.mode,
          reference: parsed.data.reference || null,
          note: parsed.data.note || null,
          recordedById: user.id,
        },
      });

      await tx.invoice.update({
        where: { id: inv.id, companyId: user.companyId },
        data: {
          paidAmount: allocation.paidAmount,
          balanceDue: allocation.balanceDue,
          paymentStatus: allocation.paymentStatus,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          companyId: user.companyId,
          action: "PAYMENT_RECORDED",
          entityType: "Invoice",
          entityId: inv.id,
          metadata: {
            invoiceNumber: inv.invoiceNumber,
            amount: allocation.amount,
            mode: parsed.data.mode,
            reference: parsed.data.reference || null,
            note: parsed.data.note || null,
          },
        },
      });
    });

    revalidatePath("/invoices");
    revalidatePath(`/invoices/${parsed.data.invoiceId}`);
    return { ok: true as const };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to record payment.",
    };
  }
}

export async function reversePayment(input: unknown) {
  const user = await requireRole(["ADMIN"]);
  const parsed = reversePaymentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false as const,
      error: parsed.error.issues[0]?.message ?? "Invalid reversal input.",
    };
  }

  try {
    const invoiceId = await prisma.$transaction(async (tx) => {
      const originalPayment = await tx.payment.findFirst({
        where: {
          id: parsed.data.paymentId,
          companyId: user.companyId,
          reversedAt: null,
        },
        select: { invoiceId: true },
      });
      if (!originalPayment) throw new Error("Active payment not found.");

      await tx.$queryRaw`
        SELECT "id" FROM "Invoice"
        WHERE "id" = ${originalPayment.invoiceId}
          AND "companyId" = ${user.companyId}
        FOR UPDATE
      `;
      await tx.$queryRaw`
        SELECT "id" FROM "Payment"
        WHERE "id" = ${parsed.data.paymentId}
          AND "companyId" = ${user.companyId}
        FOR UPDATE
      `;

      const [payment, invoice] = await Promise.all([
        tx.payment.findFirst({
          where: {
            id: parsed.data.paymentId,
            companyId: user.companyId,
            reversedAt: null,
          },
        }),
        tx.invoice.findFirst({
          where: {
            id: originalPayment.invoiceId,
            companyId: user.companyId,
          },
        }),
      ]);
      if (!payment || !invoice || invoice.status !== "ISSUED") {
        throw new Error("Active payment or issued invoice not found.");
      }

      const allocation = calculatePaymentReversal(
        invoice.paidAmount.toString(),
        invoice.balanceDue.toString(),
        invoice.total.toString(),
        payment.amount.toString()
      );
      if (!allocation) {
        throw new Error("Payment cannot be reversed against the current balance.");
      }

      await tx.invoice.update({
        where: { id: invoice.id, companyId: user.companyId },
        data: allocation,
      });
      await tx.payment.update({
        where: { id: payment.id, companyId: user.companyId },
        data: {
          reversedAt: new Date(),
          reversedById: user.id,
          reversalNote: parsed.data.note,
        },
      });
      await tx.auditLog.create({
        data: {
          userId: user.id,
          companyId: user.companyId,
          action: "PAYMENT_REVERSED",
          entityType: "Payment",
          entityId: payment.id,
          metadata: {
            invoiceId: invoice.id,
            invoiceNumber: invoice.invoiceNumber,
            amount: payment.amount.toString(),
            reason: parsed.data.note,
          },
        },
      });

      return invoice.id;
    });

    revalidatePath("/invoices");
    revalidatePath(`/invoices/${invoiceId}`);
    return { ok: true as const };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Failed to reverse payment.",
    };
  }
}
