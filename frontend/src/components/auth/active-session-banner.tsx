"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { ROLE_LABELS, type SessionUser } from "@/lib/auth/roles";
import { ArrowRight, LogOut, ShieldCheck, UserCheck, Wrench } from "lucide-react";

export function ActiveSessionBanner({ session }: { session: SessionUser }) {
  const router = useRouter();

  async function handleSignOut() {
    try {
      await ensureCsrfCookie();
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch (e) {
      console.error("Sign out error:", e);
    } finally {
      if (typeof window !== "undefined") {
        window.location.href = "/access";
      } else {
        router.push("/access");
        router.refresh();
      }
    }
  }

  const roleIcon =
    session.role === "ADMIN" ? (
      <ShieldCheck className="h-5 w-5 text-indigo-500" />
    ) : session.role === "MAINTENANCE_WORKER" ? (
      <Wrench className="h-5 w-5 text-amber-500" />
    ) : (
      <UserCheck className="h-5 w-5 text-emerald-500" />
    );

  return (
    <div className="mb-8 rounded-xl border border-border bg-card p-5 shadow-xs">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
            {roleIcon}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-foreground">{session.displayName}</span>
              <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                {ROLE_LABELS[session.role]}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">{session.email}</p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 pt-2 border-t border-border">
        <ButtonLink href="/app" size="sm" className="gap-1.5">
          <span>Go to {ROLE_LABELS[session.role]} portal</span>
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
