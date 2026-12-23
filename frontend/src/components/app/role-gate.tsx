"use client";

import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { ErrorState } from "@/components/feedback/states";
import type { UserRole } from "@/lib/auth/roles";
import { canAccessPath, navItemForPath } from "@/lib/nav/app-nav";

export function RoleGate({ role, maintenanceCoordinator, children }: {
  role: UserRole;
  maintenanceCoordinator?: boolean;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const item = navItemForPath(pathname);

  if (!item) {
    return (
      <ErrorState
        title="Page not found"
        description="This application route is not part of the navigation map."
      />
    );
  }

  if (!canAccessPath(role, pathname, maintenanceCoordinator)) {
    return (
      <ErrorState
        title="Not authorized"
        description="This destination is hidden for your role. Hiding a menu item is not permission. The API will still return 403 when identity exists."
      />
    );
  }

  return children;
}
