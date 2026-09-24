"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { LogOut } from "lucide-react";
import { displayInitials, ROLE_LABELS, type SessionUser } from "@/lib/auth/roles";

export function UserMenu({ session }: { session: SessionUser }) {
  const router = useRouter();

  async function signOut() {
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
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button variant="ghost" size="sm" className="gap-2 px-1.5" aria-label="Account menu" />
        }
      >
        <Avatar size="sm">
          <AvatarFallback className="bg-primary text-primary-foreground">
            {displayInitials(session.displayName)}
          </AvatarFallback>
        </Avatar>
        <span className="hidden max-w-40 truncate text-left text-sm font-medium sm:inline">
          {session.displayName}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-56">
        <DropdownMenuLabel>
          <p className="truncate font-medium text-foreground">{session.displayName}</p>
          <p className="truncate text-xs font-normal">{session.email}</p>
          <p className="mt-1 text-xs font-normal">{ROLE_LABELS[session.role]}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          className="cursor-pointer"
          onClick={() => void signOut()}
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
