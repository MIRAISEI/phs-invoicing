import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";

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
      <div className="rounded-xl border border-zinc-200 bg-white p-8 text-center shadow-sm">
        <h1 className="text-xl font-bold text-zinc-900">PHS Billing</h1>
        <p className="mt-2 text-sm text-zinc-600">
          Signed in as {session.user.name} ({session.user.role}).
        </p>
      </div>
    </main>
  );
}
