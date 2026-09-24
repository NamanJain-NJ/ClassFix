import { cookies } from "next/headers";
import { backendOrigin } from "@/lib/api";
import { parseSessionUser } from "@/lib/auth/parse-session";
import type { SessionUser } from "@/lib/auth/roles";

export async function getCurrentSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore
    .getAll()
    .map((cookie) => `${cookie.name}=${cookie.value}`)
    .join("; ");
  if (!cookieHeader) {
    return null;
  }

  try {
    const response = await fetch(`${backendOrigin()}/api/auth/me`, {
      headers: { cookie: cookieHeader },
      cache: "no-store",
    });
    if (!response.ok) {
      return null;
    }
    return parseSessionUser(await response.json());
  } catch {
    return null;
  }
}
