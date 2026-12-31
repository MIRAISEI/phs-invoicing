import { z } from "zod";

export const companyProfileSchema = z.object({
  name: z.string().trim().min(2, "Company name is required"),
  vatRegNo: z.string().trim().min(1, "VAT Reg No is required"),
  address: z.string().trim().min(2, "Address is required"),
  defaultTerms: z.string().trim().min(2, "Default terms are required"),
  closingNote: z.string().trim().min(2, "Closing note is required"),
  ssclEnabledDefault: z.boolean().default(false),
  ssclRate: z.coerce.number().min(0).max(100).default(2.5),
  defaultSsclCategoryId: z.string().optional().nullable().or(z.literal("")),
});

export const ssclCategorySchema = z.object({
  name: z.string().trim().min(2, "Category name is required"),
  liablePct: z.coerce.number().min(0).max(100),
  isManualAmount: z.boolean().default(false),
});

export const vatRateSchema = z.object({
  rate: z.coerce
    .number()
    .min(0, "VAT rate must be at least 0%")
    .max(100, "VAT rate cannot exceed 100%"),
  effectiveFrom: z.coerce.date(),
});

export type CompanyProfileInput = z.infer<typeof companyProfileSchema>;
export type VatRateInput = z.infer<typeof vatRateSchema>;
