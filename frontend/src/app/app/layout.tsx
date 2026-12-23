import type { ReactNode } from "react";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app/app-shell";
import { RoleGate } from "@/components/app/role-gate";
import { getCurrentSession } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Workspace",
  robots: { index: false, follow: false },
};

export default async function AppLayout({ children }: { children: ReactNode }) {
  const session = await getCurrentSession();
  if (!session) {
    redirect("/access");
  }

  return (
    <AppShell session={session}>
      <RoleGate role={session.role} maintenanceCoordinator={session.maintenanceCoordinator}>{children}</RoleGate>
    </AppShell>
  );
}
