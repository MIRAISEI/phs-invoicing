import { z } from "zod";

export const itemSchema = z.object({
  code: z.string().trim().min(1, "Item code is required"),
  description: z.string().trim().min(2, "Description is required"),
  unit: z.string().trim().min(1, "Unit is required"),
  defaultRate: z.coerce
    .number()
    .min(0, "Default rate must be 0 or more"),
  vatTreatment: z.enum(["STANDARD", "EXEMPT", "ZERO_RATED"]),
});

export type ItemInput = z.infer<typeof itemSchema>;
