import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/rbac";

export const instant = false;

export default async function AdminOverviewPage() {
  await requireRole(["ADMIN"]);

  const [activeUsers, activeCustomers, activeItems, currentVat, recentLogs] =
    await Promise.all([
      prisma.user.count({ where: { isActive: true } }),
      prisma.customer.count({ where: { isActive: true } }),
      prisma.item.count({ where: { isActive: true } }),
      prisma.vatRate.findFirst({
        where: { effectiveFrom: { lte: new Date() } },
        orderBy: { effectiveFrom: "desc" },
      }),
      prisma.auditLog.findMany({
        take: 10,
        orderBy: { createdAt: "desc" },
        include: { user: { select: { name: true, email: true } } },
      }),
    ]);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Admin Overview
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          System summary and recent audit activity.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-zinc-500">
            Active Users
          </p>
          <p className="mt-2 text-2xl font-bold text-zinc-900">{activeUsers}</p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-zinc-500">
            Active Customers
          </p>
          <p className="mt-2 text-2xl font-bold text-zinc-900">
            {activeCustomers}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-zinc-500">
            Active Items
          </p>
          <p className="mt-2 text-2xl font-bold text-zinc-900">{activeItems}</p>
        </div>
        <div className="rounded-xl border border-zinc-200 bg-white p-5">
          <p className="text-xs font-medium uppercase text-zinc-500">
            Current VAT Rate
          </p>
          <p className="mt-2 text-2xl font-bold text-zinc-900">
            {currentVat ? `${Number(currentVat.rate).toFixed(2)}%` : "—"}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 px-6 py-4">
          <h2 className="text-sm font-semibold text-zinc-900">
            Recent Audit Activity
          </h2>
        </div>
        <div className="divide-y divide-zinc-100">
          {recentLogs.length === 0 ? (
            <p className="px-6 py-8 text-center text-sm text-zinc-500">
              No audit events recorded yet.
            </p>
          ) : (
            recentLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between px-6 py-3 text-sm"
              >
                <div>
                  <span className="font-medium text-zinc-900">
                    {log.user.name}
                  </span>{" "}
                  <span className="text-zinc-500">
                    {log.action.toLowerCase()} {log.entityType} ({log.entityId})
                  </span>
                </div>
                <span className="text-xs text-zinc-400">
                  {log.createdAt.toISOString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
