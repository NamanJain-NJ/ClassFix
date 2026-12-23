import type { Metadata } from "next";
import { redirect } from "next/navigation";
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
  if (session && destination.startsWith("/app/tickets/")) redirect(destination);

  return (
    <SimplePage title="Access Portal">
      {session ? (
        <ActiveSessionBanner session={session} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Sign in with your campus-issued credentials to access your classroom, maintenance queue, or administration workspace.
        </p>
      )}

      <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-sm sm:max-w-lg sm:p-8">
        <div className="space-y-1.5 border-b border-border/70 pb-4">
          <h2 className="text-lg font-bold text-foreground">
            {session ? "Switch Account / Sign in as Different Role" : "Sign In to Campus Workspace"}
          </h2>
          <p className="text-xs text-muted-foreground">
            Sign in with your campus email address and password.
          </p>
        </div>

        <LoginForm nextPath={destination} />
      </div>
    </SimplePage>
  );
}
