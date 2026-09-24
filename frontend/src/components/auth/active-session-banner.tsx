"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { ROLE_LABELS, type SessionUser } from "@/lib/auth/roles";
import { ArrowRight, LogOut, UserCheck } from "lucide-react";

export function ActiveSessionBanner({ session }: { session: SessionUser }) {
  const router = useRouter();

  async function handleSignOut() {
    try {
      await ensureCsrfCookie();
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch (e) {
      console.error("Sign out failed:", e);
    } finally {
      if (typeof window !== "undefined") {
        window.location.href = "/access";
      } else {
        router.push("/access");
        router.refresh();
      }
    }
  }

  return (
    <div className="mb-6 rounded-xl border border-primary/20 bg-primary/5 p-4 space-y-3">
      <div className="flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <UserCheck className="h-4 w-4" />
        </div>
        <div>
          <p className="text-sm font-semibold text-foreground">
            Signed in as {session.displayName}
          </p>
          <p className="text-xs text-muted-foreground">
            {session.email} · <span className="font-medium text-foreground">{ROLE_LABELS[session.role]}</span>
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 pt-1">
        <ButtonLink href="/app" size="sm" className="gap-1.5">
          <span>Go to dashboard</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </ButtonLink>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleSignOut()}
          className="gap-1.5 text-muted-foreground hover:text-destructive hover:border-destructive/40"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </Button>
      </div>
    </div>
  );
}
