import { z } from "zod";

export const customerSchema = z.object({
  name: z.string().trim().min(2, "Customer name is required"),
  vatRegNo: z.string().trim().optional().or(z.literal("")),
  billingAddress: z.string().trim().min(2, "Billing address is required"),
  defaultTermsDays: z.coerce
    .number()
    .int()
    .min(0, "Terms days must be 0 or more")
    .default(30),
  supplierCode: z.string().trim().optional().or(z.literal("")),
  attentionPerson: z.string().trim().optional().or(z.literal("")),
  contactNumber: z.string().trim().optional().or(z.literal("")),
  invoiceCode: z.string().trim().optional().or(z.literal("")),
});

export const deliveryAddressSchema = z.object({
  customerId: z.string().min(1, "Customer ID is required"),
  address: z.string().trim().min(2, "Delivery address is required"),
  isDefault: z.boolean().default(false),
});

export type CustomerInput = z.infer<typeof customerSchema>;
export type DeliveryAddressInput = z.infer<typeof deliveryAddressSchema>;
