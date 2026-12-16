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
    <div className="flex min-h-screen bg-zinc-50 text-zinc-900">
      <aside className="flex w-64 shrink-0 flex-col border-r border-zinc-200 bg-white print:hidden">
        <div className="border-b border-zinc-200 px-6 py-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            PHS Billing
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-zinc-900">
            {isAdmin ? "Admin Console" : "Billing Console"}
          </h2>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4 text-sm">
          {isAdmin && (
            <>
              <Link
                href="/admin"
                className="flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
              >
                <LayoutDashboard className="h-4 w-4" />
                Overview
              </Link>
              <Link
                href="/admin/users"
                className="flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
              >
                <Users className="h-4 w-4" />
                Users
              </Link>
              <Link
                href="/admin/company"
                className="flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
              >
                <Building2 className="h-4 w-4" />
                Company Profile
              </Link>
              <Link
                href="/admin/audit-logs"
                className="flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
              >
                <FileText className="h-4 w-4" />
                Audit Logs
              </Link>
              <div className="my-2 border-t border-zinc-200" />
            </>
          )}

          <Link
            href="/invoices"
            className="flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Invoices
          </Link>
          <Link
            href="/customers"
            className="flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
          >
            <UserCheck className="h-4 w-4" />
            Customers
          </Link>
          <Link
            href="/items"
            className="flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
          >
            <Package className="h-4 w-4" />
            Items
          </Link>
          <Link
            href="/reports/vat"
            className="flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
          >
            <FileText className="h-4 w-4" />
            VAT Report
          </Link>
        </nav>

        <div className="border-t border-zinc-200 p-4">
          {session?.user && (
            <div className="mb-3 text-xs">
              <p className="font-medium text-zinc-900">{session.user.name}</p>
              <p className="text-zinc-500">{session.user.email}</p>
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
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-zinc-200 px-3 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </form>
        </div>
      </aside>

      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}
