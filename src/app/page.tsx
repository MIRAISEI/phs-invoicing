import Link from "next/link";
import { redirect } from "next/navigation";
import { auth, signOut } from "@/lib/auth";

export const instant = false;

export default async function HomePage() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  if (session.user.role === "ADMIN") {
    redirect("/admin");
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 p-8">
      <div className="w-full max-w-md space-y-6 rounded-xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-zinc-900">PHS Billing</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Signed in as {session.user.name} ({session.user.role})
          </p>
        </div>

        <div className="grid gap-3">
          <Link
            href="/invoices"
            className="rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-zinc-800"
          >
            Invoices
          </Link>
          <Link
            href="/customers"
            className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
          >
            Customers
          </Link>
          <Link
            href="/items"
            className="rounded-lg border border-zinc-300 px-4 py-2.5 text-sm font-medium text-zinc-800 hover:bg-zinc-100"
          >
            Items
          </Link>
        </div>

        <form
          action={async () => {
            "use server";
            await signOut({ redirectTo: "/login" });
          }}
        >
          <button
            type="submit"
            className="text-xs text-zinc-500 hover:text-zinc-900 hover:underline"
          >
            Sign Out
          </button>
        </form>
      </div>
    </main>
  );
}
