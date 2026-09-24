"use client";

import { useMemo, useState } from "react";
import { AppShell } from "@/components/app/app-shell";
import { DashboardPage } from "@/components/app/dashboard-page";
import { UnimplementedFeature } from "@/components/app/unimplemented-feature";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { USER_ROLES, type SessionUser, type UserRole } from "@/lib/auth/roles";
import { navigationForRole } from "@/lib/nav/app-nav";

const PREVIEW_SESSIONS: Record<UserRole, SessionUser> = {
  CR: {
    id: "preview-cr",
    displayName: "Preview CR",
    email: "preview-cr@local",
    role: "CR",
  },
  MAINTENANCE_WORKER: {
    id: "preview-worker",
    displayName: "Preview Worker",
    email: "preview-worker@local",
    role: "MAINTENANCE_WORKER",
  },
  ADMIN: {
    id: "preview-admin",
    displayName: "Preview Admin",
    email: "preview-admin@local",
    role: "ADMIN",
  },
};

export function ShellPreview() {
  const [role, setRole] = useState<UserRole>("CR");
  const session = PREVIEW_SESSIONS[role];
  const itemCount = useMemo(() => navigationForRole(role).length, [role]);

  return (
    <div className="space-y-4">
      <Alert>
        <AlertTitle>UI preview only</AlertTitle>
        <AlertDescription>
          These identities are not accounts. `/app` still redirects until a real session exists. Changing the role
          here does not grant API access.
        </AlertDescription>
      </Alert>
      <div className="flex flex-wrap gap-2">
        {USER_ROLES.map((value) => (
          <Button
            key={value}
            type="button"
            size="sm"
            variant={value === role ? "default" : "outline"}
            onClick={() => setRole(value)}
          >
            {value}
          </Button>
        ))}
      </div>
      <p className="text-sm text-muted-foreground">{itemCount} navigation items for this role.</p>
      <div className="overflow-hidden rounded-xl border border-border" style={{ minHeight: 480 }}>
        <AppShell session={session}>
          <DashboardPage title="Shell preview" description="Layout chrome for the selected role.">
            <UnimplementedFeature
              title="Preview"
              summary="No tickets or classrooms are loaded in this gallery."
            />
          </DashboardPage>
        </AppShell>
      </div>
    </div>
  );
}
