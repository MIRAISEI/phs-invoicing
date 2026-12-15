import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";
import { Building2, FileText, LayoutDashboard, LogOut, Users } from "lucide-react";

async function AdminShell({ children }: { children: React.ReactNode }) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }
  if (session.user.role !== "ADMIN") {
    redirect("/");
  }

  return (
    <div className="flex min-h-screen bg-zinc-50 text-zinc-900">
      <aside className="flex w-64 flex-col border-r border-zinc-200 bg-white">
        <div className="border-b border-zinc-200 px-6 py-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
            PHS Billing
          </p>
          <h2 className="mt-0.5 text-lg font-bold tracking-tight text-zinc-900">
            Admin Console
          </h2>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4 text-sm">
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
          <Link
            href="/invoices"
            className="flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
          >
            Invoices
          </Link>
          <Link
            href="/customers"
            className="flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
          >
            Customers
          </Link>
          <Link
            href="/items"
            className="flex items-center gap-3 rounded-lg px-3 py-2 font-medium text-zinc-700 hover:bg-zinc-100 hover:text-zinc-950"
          >
            Items
          </Link>
        </nav>

        <div className="border-t border-zinc-200 p-4">
          <div className="mb-3 text-xs">
            <p className="font-medium text-zinc-900">{session.user.name}</p>
            <p className="text-zinc-500">{session.user.email}</p>
          </div>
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

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-zinc-50 text-sm text-zinc-500">
          Loading Admin Console...
        </div>
      }
    >
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
