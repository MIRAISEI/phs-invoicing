"use server";

import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";
import { auditLogFilterSchema } from "@/lib/validations/audit";

const PAGE_SIZE = 25;

export async function listAuditLogs(input: unknown = {}) {
  const user = await requireRole(["ADMIN"]);
  const parsed = auditLogFilterSchema.safeParse(input);
  const filters = parsed.success ? parsed.data : { page: 1 };

  const where = {
    companyId: user.companyId,
    ...(filters.action ? { action: filters.action } : {}),
    ...(filters.userId ? { userId: filters.userId } : {}),
    ...(filters.search
      ? {
          OR: [
            { entityType: { contains: filters.search, mode: "insensitive" as const } },
            { entityId: { contains: filters.search, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [logs, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.auditLog.count({ where }),
  ]);

  return {
    logs,
    total,
    page: filters.page,
    totalPages: Math.max(1, Math.ceil(total / PAGE_SIZE)),
  };
}
