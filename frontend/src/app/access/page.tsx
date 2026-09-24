import type { Metadata } from "next";
import { redirect } from "next/navigation";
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
  if (session) {
    redirect(destination);
  }

  return (
    <SimplePage title="Access Portal">
      <p>
        Sign in with the account issued to you as a Class Representative, maintenance worker, or
        administrator. There is no guest login and no password on this page.
      </p>
      <LoginForm nextPath={destination} />
    </SimplePage>
  );
}
