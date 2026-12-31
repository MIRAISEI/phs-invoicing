import { AuthError, requireAuth } from "@/lib/rbac";
import { prisma } from "@/lib/prisma";

export async function resolveReportCompanyId(requestedCompanyId?: string) {
  const user = await requireAuth();
  if (!requestedCompanyId || requestedCompanyId === user.companyId) {
    return user.companyId;
  }
  if (user.role !== "ADMIN") {
    throw new AuthError(
      "You are not authorized to view another tenant's reports.",
      403
    );
  }

  const company = await prisma.companyProfile.findUnique({
    where: { id: requestedCompanyId },
    select: { id: true },
  });
  if (!company) throw new AuthError("Selected tenant was not found.", 403);
  return company.id;
}
