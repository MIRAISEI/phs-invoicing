"use server";

import Decimal from "decimal.js";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/rbac";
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
      const inv = await tx.invoice.findUnique({
        where: { id: parsed.data.invoiceId },
      });
      if (!inv) {
        throw new Error("Invoice not found.");
      }
      if (inv.status !== "ISSUED") {
        throw new Error("Payments can only be recorded on ISSUED invoices.");
      }

      const amount = new Decimal(parsed.data.amount).toDecimalPlaces(
        2,
        Decimal.ROUND_HALF_UP
      );
      const currentBalance = new Decimal(inv.balanceDue.toString());
      if (amount.gt(currentBalance)) {
        throw new Error(
          `Payment amount (${amount.toFixed(2)}) exceeds balance due (${currentBalance.toFixed(2)}).`
        );
      }

      const newPaid = new Decimal(inv.paidAmount.toString())
        .plus(amount)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      const newBalance = currentBalance
        .minus(amount)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      const paymentStatus = newBalance.eq(0) ? "PAID" : "PARTIALLY_PAID";

      await tx.payment.create({
        data: {
          invoiceId: inv.id,
          paymentDate: parsed.data.paymentDate,
          amount: amount.toFixed(2),
          mode: parsed.data.mode,
          reference: parsed.data.reference || null,
          recordedById: user.id,
        },
      });

      await tx.invoice.update({
        where: { id: inv.id },
        data: {
          paidAmount: newPaid.toFixed(2),
          balanceDue: newBalance.toFixed(2),
          paymentStatus,
        },
      });

      await tx.auditLog.create({
        data: {
          userId: user.id,
          action: "PAYMENT_RECORDED",
          entityType: "Invoice",
          entityId: inv.id,
          metadata: {
            invoiceNumber: inv.invoiceNumber,
            amount: amount.toFixed(2),
            mode: parsed.data.mode,
            reference: parsed.data.reference || null,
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
