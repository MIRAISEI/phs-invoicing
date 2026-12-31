import Link from "next/link";
import { auth, signOut } from "@/lib/auth";
import {
  Building2,
  FileSpreadsheet,
  FileText,
  LayoutDashboard,
  LogOut,
  Package,
  Users,
  UserCheck,
} from "lucide-react";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const session = await auth();
  const isAdmin = session?.user?.role === "ADMIN";

  return (
    <div className="flex min-h-screen bg-[#f8fafc] text-slate-900">
      <aside className="flex w-60 shrink-0 flex-col bg-[#1e293b] text-slate-200 print:hidden">
        <div className="border-b border-slate-700/70 px-5 py-4">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-slate-400">
            PHS Billing
          </p>
          <h2 className="mt-0.5 text-base font-semibold tracking-tight text-white">
            {isAdmin ? "Admin Console" : "Billing Console"}
          </h2>
        </div>

        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4 text-[13px]">
          <div>
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Sales
            </p>
            <div className="space-y-0.5">
              <Link
                href="/invoices"
                className="flex items-center gap-2.5 rounded-md px-2.5 py-2 font-medium text-slate-200 transition hover:bg-slate-800 hover:text-white"
              >
                <FileSpreadsheet className="h-4 w-4 text-slate-400" />
                Invoices
              </Link>
              <Link
                href="/customers"
                className="flex items-center gap-2.5 rounded-md px-2.5 py-2 font-medium text-slate-200 transition hover:bg-slate-800 hover:text-white"
              >
                <UserCheck className="h-4 w-4 text-slate-400" />
                Customers
              </Link>
              <Link
                href="/items"
                className="flex items-center gap-2.5 rounded-md px-2.5 py-2 font-medium text-slate-200 transition hover:bg-slate-800 hover:text-white"
              >
                <Package className="h-4 w-4 text-slate-400" />
                Items
              </Link>
            </div>
          </div>

          <div>
            <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Reports
            </p>
            <Link
              href="/reports"
              className="flex items-center gap-2.5 rounded-md px-2.5 py-2 font-medium text-slate-200 transition hover:bg-slate-800 hover:text-white"
            >
              <FileText className="h-4 w-4 text-slate-400" />
              All Reports
            </Link>
          </div>

          {isAdmin && (
            <div>
              <p className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Admin
              </p>
              <div className="space-y-0.5">
                <Link
                  href="/admin"
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-2 font-medium text-slate-200 transition hover:bg-slate-800 hover:text-white"
                >
                  <LayoutDashboard className="h-4 w-4 text-slate-400" />
                  Overview
                </Link>
                <Link
                  href="/admin/users"
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-2 font-medium text-slate-200 transition hover:bg-slate-800 hover:text-white"
                >
                  <Users className="h-4 w-4 text-slate-400" />
                  Users
                </Link>
                <Link
                  href="/admin/company"
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-2 font-medium text-slate-200 transition hover:bg-slate-800 hover:text-white"
                >
                  <Building2 className="h-4 w-4 text-slate-400" />
                  Company Profile
                </Link>
                <Link
                  href="/admin/audit-logs"
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-2 font-medium text-slate-200 transition hover:bg-slate-800 hover:text-white"
                >
                  <FileText className="h-4 w-4 text-slate-400" />
                  Audit Logs
                </Link>
                <Link
                  href="/admin/tenants"
                  className="flex items-center gap-2.5 rounded-md px-2.5 py-2 font-medium text-slate-200 transition hover:bg-slate-800 hover:text-white"
                >
                  <Building2 className="h-4 w-4 text-slate-400" />
                  Tenants
                </Link>
              </div>
            </div>
          )}
        </nav>

        <div className="border-t border-slate-700/70 p-4">
          {session?.user && (
            <div className="mb-3 text-xs">
              <p className="font-medium text-white">{session.user.name}</p>
              <p className="truncate text-slate-400">{session.user.email}</p>
            </div>
          )}
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-700 bg-slate-800/60 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-800 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </form>
        </div>
      </aside>

      <main className="flex-1 p-6 lg:p-8">{children}</main>
    </div>
  );
}
