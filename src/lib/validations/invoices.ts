import { z } from "zod";

export const invoiceLineSchema = z.object({
  itemId: z.string().min(1, "Item is required"),
  quantity: z.coerce.number().positive("Quantity must be greater than 0"),
  rate: z.coerce.number().min(0, "Rate must be 0 or more"),
});

export const createInvoiceSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  deliveryAddressId: z.string().optional().or(z.literal("")),
  issueDate: z.coerce.date().default(() => new Date()),
  lines: z.array(invoiceLineSchema).min(1, "At least one item is required"),
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
