import { z } from "zod";

const slPhoneRegex = /^(?:0|\+94)?[1-9]\d{8}$/;

function normalizePhone(val: string) {
  return val.replace(/[\s\-()]/g, "");
}

export const customerSchema = z.object({
  customerType: z.enum(["INDIVIDUAL", "COMPANY"]).default("COMPANY"),
  customerCode: z.string().trim().min(1, "Customer code is required"),
  name: z.string().trim().min(2, "Name is required"),
  brNo: z.string().trim().optional().or(z.literal("")),
  vatRegNo: z.string().trim().optional().or(z.literal("")),
  billingAddress: z.string().trim().min(2, "Billing address is required"),
  defaultTermsDays: z.coerce
    .number()
    .int()
    .min(0, "Terms days must be 0 or more")
    .default(30),
  supplierCode: z.string().trim().optional().or(z.literal("")),
  attentionPerson: z.string().trim().optional().or(z.literal("")),
  phone: z
    .string()
    .trim()
    .transform(normalizePhone)
    .refine((v) => slPhoneRegex.test(v), {
      message: "Enter a valid Sri Lankan phone number (e.g. 0771234567 or +94771234567)",
    }),
  phone2: z
    .string()
    .trim()
    .optional()
    .or(z.literal(""))
    .transform((v) => (v ? normalizePhone(v) : ""))
    .refine((v) => !v || slPhoneRegex.test(v), {
      message: "Enter a valid Sri Lankan secondary phone number",
    }),
  invoiceCode: z.string().trim().optional().or(z.literal("")),
});

export const deliveryAddressSchema = z.object({
  customerId: z.string().min(1, "Customer ID is required"),
  address: z.string().trim().min(2, "Delivery address is required"),
  isDefault: z.boolean().default(false),
});

export type CustomerInput = z.infer<typeof customerSchema>;
export type DeliveryAddressInput = z.infer<typeof deliveryAddressSchema>;
