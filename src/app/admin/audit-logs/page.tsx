import { listAuditLogs } from "@/actions/admin/audit";

export const instant = false;

export default async function AdminAuditLogsPage({
  searchParams,
}: {
  searchParams: Promise<{ action?: string; search?: string; page?: string }>;
}) {
  const params = await searchParams;
  const { logs, total, page, totalPages } = await listAuditLogs({
    action: params.action || undefined,
    search: params.search || undefined,
    page: params.page || 1,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-zinc-900">
          Audit Logs
        </h1>
        <p className="mt-1 text-sm text-zinc-500">
          Showing {logs.length} of {total} recorded events (Page {page} of{" "}
          {totalPages}).
        </p>
      </div>

      <div className="rounded-xl border border-zinc-200 bg-white">
        <table className="w-full text-left text-sm">
          <thead className="border-b border-zinc-200 bg-zinc-50 text-xs uppercase text-zinc-500">
            <tr>
              <th className="px-6 py-3">User</th>
              <th className="px-6 py-3">Action</th>
              <th className="px-6 py-3">Entity</th>
              <th className="px-6 py-3">Timestamp</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {logs.length === 0 ? (
              <tr>
                <td
                  colSpan={4}
                  className="px-6 py-8 text-center text-sm text-zinc-500"
                >
                  No audit logs found.
                </td>
              </tr>
            ) : (
              logs.map((log) => (
                <tr key={log.id}>
                  <td className="px-6 py-3 font-medium text-zinc-900">
                    {log.user.name} ({log.user.email})
                  </td>
                  <td className="px-6 py-3">
                    <span className="rounded-full bg-zinc-100 px-2.5 py-0.5 text-xs font-medium text-zinc-800">
                      {log.action}
                    </span>
                  </td>
                  <td className="px-6 py-3 text-zinc-600">
                    {log.entityType} · {log.entityId}
                  </td>
                  <td className="px-6 py-3 text-xs text-zinc-500">
                    {log.createdAt.toISOString()}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
