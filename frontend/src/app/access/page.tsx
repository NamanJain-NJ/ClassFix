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
        <p className="text-sm text-muted-foreground">
          Sign in with your campus-issued credentials to access your classroom, maintenance queue, or administration workspace.
        </p>
      )}

      <div className="space-y-2">
        <h2 className="text-base font-semibold text-foreground">
          {session ? "Switch Account / Sign in as Different Role" : "Sign In"}
        </h2>
        <p className="text-xs text-muted-foreground">
          Use your email and password, or choose a 1-click role shortcut below.
        </p>
      </div>

      <LoginForm nextPath={destination} />
    </SimplePage>
  );
}
