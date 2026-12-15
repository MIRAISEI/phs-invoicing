import Link from "next/link";
import { auth, signOut } from "@/lib/auth";

export async function AppNav() {
  const session = await auth();
  const isAdmin = session?.user?.role === "ADMIN";

  return (
    <header className="border-b border-zinc-200 bg-white print:hidden">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-8 py-4">
        <div className="flex items-center gap-6">
          <Link href="/" className="text-sm font-bold text-zinc-900">
            PHS Billing
          </Link>
          <nav className="flex items-center gap-4 text-sm text-zinc-600">
            <Link href="/invoices" className="hover:text-zinc-950">
              Invoices
            </Link>
            <Link href="/customers" className="hover:text-zinc-950">
              Customers
            </Link>
            <Link href="/items" className="hover:text-zinc-950">
              Items
            </Link>
            {isAdmin && (
              <Link href="/admin" className="font-medium text-zinc-900 hover:underline">
                Admin
              </Link>
            )}
          </nav>
        </div>

        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <button
            type="submit"
            className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100"
          >
            Sign Out
          </button>
        </form>
      </div>
    </header>
  );
}
