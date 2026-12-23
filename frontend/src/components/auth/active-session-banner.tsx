"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { sessionRoleLabel, type SessionUser } from "@/lib/auth/roles";
import { ArrowRight, LogOut, ShieldCheck, UserCheck, HardHat } from "lucide-react";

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
    session.role === "ADMIN" || session.maintenanceCoordinator ? (
      <ShieldCheck className="h-5 w-5 text-indigo-500" />
    ) : session.role === "MAINTENANCE_WORKER" ? (
      <HardHat className="h-5 w-5 text-amber-500" />
    ) : (
      <UserCheck className="h-5 w-5 text-emerald-500" />
    );

  return (
    <div className="mb-8 rounded-xl border border-border/80 bg-card p-5 shadow-xs">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 border border-primary/15 shadow-2xs">
            {roleIcon}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold text-foreground">{session.displayName}</span>
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary border border-primary/20">
                {sessionRoleLabel(session)}
              </span>
            </div>
            <p className="text-xs text-muted-foreground mt-0.5">{session.email}</p>
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 pt-3 border-t border-border/70">
        <ButtonLink href="/app" size="sm" className="gap-1.5 font-semibold shadow-xs">
          <span>Go to {sessionRoleLabel(session)} portal</span>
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
