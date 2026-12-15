import { z } from "zod";

export const auditLogFilterSchema = z.object({
  action: z.enum(["CREATED", "ISSUED", "CANCELLED", "DOWNLOADED"]).optional(),
  userId: z.string().optional(),
  search: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
});

export type AuditLogFilterInput = z.infer<typeof auditLogFilterSchema>;
