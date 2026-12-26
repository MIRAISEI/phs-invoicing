import { AppShell } from "@/components/app-nav";
import ReportsHomeClient from "./reports-home-client";

export const instant = false;

export default function ReportsHomePage() {
  return (
    <AppShell>
      <ReportsHomeClient />
    </AppShell>
  );
}
