import { z } from "zod";

export const reversePaymentSchema = z.object({
  paymentId: z.string().min(1, "Payment is required"),
  note: z.string().trim().min(3, "Reversal reason is required"),
});
