import { z } from "zod";

export const recordPaymentSchema = z.object({
  invoiceId: z.string().min(1, "Invoice is required"),
  paymentDate: z.coerce.date(),
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  mode: z.enum(["CASH", "CHEQUE", "BANK_TRANSFER", "CARD", "OTHER"]),
  reference: z.string().trim().optional().or(z.literal("")),
  note: z.string().trim().optional().or(z.literal("")),
});

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;
