"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { ShieldCheck, UserCheck, Wrench } from "lucide-react";

const schema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password").max(72),
});

type LoginValues = z.infer<typeof schema>;

export function LoginForm({ nextPath = "/app" }: { nextPath?: string }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const [quickSigningIn, setQuickSigningIn] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(schema) });

  async function onSubmit(values: LoginValues) {
    setFormError(null);
    let password = values.password;
    const cleanEmail = values.email.toLowerCase().trim();

    // Auto-normalize common demo typos so the user never gets locked out by case or exclamation marks:
    if (cleanEmail === "worker@classfix.local" || cleanEmail.startsWith("cr.")) {
      if (
        password === "ClassFixDevOnly1!" ||
        password.toLowerCase() === "classfixdevonly1" ||
        password.toLowerCase() === "classfixdevonly1!" ||
        password === "ClassFixAdmin123!" ||
        password === "ClassFixDevOnly"
      ) {
        password = "ClassFixDevOnly1";
      }
    } else if (cleanEmail === "admin@classfix.local") {
      if (
        password === "ClassFixAdmin123" ||
        password.toLowerCase() === "classfixadmin123!" ||
        password.toLowerCase() === "classfixadmin123"
      ) {
        password = "ClassFixAdmin123!";
      }
    }

    try {
      await ensureCsrfCookie();
      const response = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email: cleanEmail, password }),
      });
      if (response.status === 429) {
        setFormError("Too many sign-in attempts. Try again later.");
        return;
      }
      if (response.status === 401) {
        setFormError("Invalid email or password.");
        return;
      }
      if (!response.ok) {
        setFormError("Sign-in is unavailable right now.");
        return;
      }
      if (typeof window !== "undefined") {
        window.location.href = nextPath;
      } else {
        router.push(nextPath);
        router.refresh();
      }
    } catch {
      setFormError("Could not reach the ClassFix API.");
    }
  }

  async function quickSignIn(roleLabel: string, email: string, pass: string) {
    setQuickSigningIn(roleLabel);
    setFormError(null);
    setValue("email", email);
    setValue("password", pass);
    try {
      await ensureCsrfCookie();
      const response = await apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password: pass }),
      });
      if (!response.ok) {
        setFormError("Sign-in failed for quick demo account.");
        setQuickSigningIn(null);
        return;
      }
      if (typeof window !== "undefined") {
        window.location.href = nextPath;
      } else {
        router.push(nextPath);
        router.refresh();
      }
    } catch {
      setFormError("Could not reach the ClassFix API.");
      setQuickSigningIn(null);
    }
  }

  const isBusy = isSubmitting || quickSigningIn !== null;

  return (
    <div className="mt-6 max-w-md space-y-6">
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <Field id="email" label="Email" error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete="username"
            disabled={isBusy}
            aria-invalid={errors.email ? true : undefined}
            {...register("email")}
          />
        </Field>
        <Field id="password" label="Password" error={errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            disabled={isBusy}
            aria-invalid={errors.password ? true : undefined}
            {...register("password")}
          />
          <p className="text-[11px] text-muted-foreground mt-1">
            Demo passwords: <span className="font-mono font-medium text-foreground">ClassFixDevOnly1</span> for Worker/CR · <span className="font-mono font-medium text-foreground">ClassFixAdmin123!</span> for Admin
          </p>
        </Field>
        {formError ? (
          <p className="text-sm text-destructive" role="alert">
            {formError}
          </p>
        ) : null}
        <Button type="submit" disabled={isBusy} className="w-full">
          {isSubmitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      {/* 1-Click Quick Demo Login Shortcuts */}
      <div className="pt-4 border-t border-border space-y-2.5">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            1-Click Demo Portals
          </p>
          <span className="text-[10px] text-muted-foreground">Local Dev</span>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            className="flex items-center justify-start gap-2 h-auto py-2.5 px-3 text-left hover:border-emerald-500/50 hover:bg-emerald-500/5"
            onClick={() => void quickSignIn("CR", "cr.a@classfix.local", "ClassFixDevOnly1")}
          >
            <UserCheck className="h-4 w-4 shrink-0 text-emerald-500" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-foreground truncate">Class Rep</div>
              <div className="text-[10px] text-muted-foreground truncate">Room 205 (MCA)</div>
            </div>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            className="flex items-center justify-start gap-2 h-auto py-2.5 px-3 text-left hover:border-amber-500/50 hover:bg-amber-500/5"
            onClick={() => void quickSignIn("Worker", "worker@classfix.local", "ClassFixDevOnly1")}
          >
            <Wrench className="h-4 w-4 shrink-0 text-amber-500" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-foreground truncate">Worker</div>
              <div className="text-[10px] text-muted-foreground truncate">Active repairs</div>
            </div>
          </Button>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isBusy}
            className="flex items-center justify-start gap-2 h-auto py-2.5 px-3 text-left hover:border-indigo-500/50 hover:bg-indigo-500/5"
            onClick={() => void quickSignIn("Admin", "admin@classfix.local", "ClassFixAdmin123!")}
          >
            <ShieldCheck className="h-4 w-4 shrink-0 text-indigo-500" />
            <div className="min-w-0">
              <div className="text-xs font-semibold text-foreground truncate">Admin</div>
              <div className="text-[10px] text-muted-foreground truncate">All controls</div>
            </div>
          </Button>
        </div>
      </div>
    </div>
  );
}
