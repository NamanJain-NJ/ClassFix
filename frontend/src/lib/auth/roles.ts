export const USER_ROLES = ["CR", "MAINTENANCE_WORKER", "ADMIN"] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_LABELS: Record<UserRole, string> = {
  CR: "Class Representative",
  MAINTENANCE_WORKER: "Maintenance",
  ADMIN: "Administrator",
};

export function isUserRole(value: string): value is UserRole {
  return (USER_ROLES as readonly string[]).includes(value);
}

export type SessionUser = {
  id: string;
  displayName: string;
  email: string;
  role: UserRole;
};

export function displayInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "?";
  }
  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
