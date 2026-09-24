import type { Metadata } from "next";
import { ActiveSessionBanner } from "@/components/auth/active-session-banner";
import { LoginForm } from "@/components/auth/login-form";
import { SimplePage } from "@/components/layout/simple-page";
import { getCurrentSession } from "@/lib/auth/session";
import { safeNextPath } from "@/lib/auth/safe-next";

export const metadata: Metadata = {
  title: "Access Portal",
  description: "Sign in to ClassFix with a campus-issued account.",
};

export default async function AccessPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const { next } = await searchParams;
  const destination = safeNextPath(next);
  const session = await getCurrentSession();

  return (
    <SimplePage title="Access Portal">
      {session ? (
        <ActiveSessionBanner session={session} />
      ) : (
        <p>
          Sign in with the account issued to you as a Class Representative, maintenance worker, or
          administrator. There is no guest login and no password on this page.
        </p>
      )}
      {session ? (
        <p className="text-xs text-muted-foreground mt-4 font-medium uppercase tracking-wider">
          Sign in to switch account
        </p>
      ) : null}
      <LoginForm nextPath={destination} />
    </SimplePage>
  );
}
