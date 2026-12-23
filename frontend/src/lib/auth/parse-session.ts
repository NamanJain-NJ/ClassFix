import { isUserRole, type SessionUser } from "@/lib/auth/roles";

export function parseSessionUser(payload: unknown): SessionUser | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const body = payload as Record<string, unknown>;
  if (
    typeof body.id !== "string" ||
    typeof body.displayName !== "string" ||
    typeof body.email !== "string" ||
    typeof body.role !== "string" ||
    !isUserRole(body.role)
  ) {
    return null;
  }
  return {
    id: body.id,
    displayName: body.displayName,
    email: body.email,
    role: body.role,
    ...(body.role === "MAINTENANCE_WORKER" && body.maintenanceCoordinator === true
      ? { maintenanceCoordinator: true }
      : {}),
    ...(body.maintenanceDispatchActive === true ? { maintenanceDispatchActive: true } : {}),
  };
}
