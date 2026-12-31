import { z } from "zod";

export const invoiceLineSchema = z.object({
  itemId: z.string().min(1, "Item is required"),
  code: z.string().trim().min(1, "Item code is required"),
  description: z.string().trim().min(1, "Description is required"),
  unit: z.string().trim().min(1, "Unit is required"),
  quantity: z.coerce.number().positive("Quantity must be greater than 0"),
  rate: z.coerce.number().positive("Rate must be greater than 0"),
  vatTreatment: z.enum(["STANDARD", "EXEMPT", "ZERO_RATED"]),
  discountType: z.enum(["PERCENTAGE", "FLAT"]).optional().nullable(),
  discountValue: z.coerce.number().min(0).default(0),
});

export const createInvoiceSchema = z.object({
  customerId: z.string().min(1, "Customer is required"),
  deliveryAddress: z.string().trim().optional().or(z.literal("")),
  issueDate: z.coerce.date(),
  deliveryDate: z.coerce.date().optional().nullable(),
  termsDays: z.coerce.number().int().min(0).default(30),
  poNo: z.string().trim().optional().or(z.literal("")),
  poDate: z.coerce.date().optional().nullable(),
  subject: z.string().trim().optional().or(z.literal("")),
  notes: z.string().trim().optional().or(z.literal("")),
  discountType: z.enum(["PERCENTAGE", "FLAT"]).optional().nullable(),
  discountValue: z.coerce.number().min(0).default(0),
  ssclEnabled: z.boolean().default(false),
  ssclCategoryId: z.string().optional().or(z.literal("")),
  ssclManualAmount: z.coerce.number().min(0).default(0),
  lines: z.array(invoiceLineSchema).min(1, "At least one line is required"),
});

export const cancelInvoiceSchema = z.object({
  id: z.string().min(1),
  reason: z.string().trim().min(3, "Cancellation reason is required"),
});

export type CreateInvoiceInput = z.infer<typeof createInvoiceSchema>;
