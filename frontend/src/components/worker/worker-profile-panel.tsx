"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell, HardHat, History, MessageCircle, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/ui/status-badge";
import { ErrorState, LoadingState } from "@/components/feedback/states";
import { apiFetch, ensureCsrfCookie } from "@/lib/api";
import { isTicketStatus } from "@/lib/tickets/status";
import type { TicketRecord } from "@/lib/tickets/types";
import { AVAILABILITY_LABELS, type WorkerAvailability } from "@/lib/worker/professions";

type WorkerProfile = {
  displayName: string;
  email: string;
  profession: string | null;
  employeeId: string | null;
  maintenanceUnit: string | null;
  contactNumber: string | null;
  availability: WorkerAvailability;
  whatsappNumber: string | null;
  whatsappOptIn: boolean;
  whatsappDeliveryEnabled: boolean;
};

const callingCodes = [
  ["+91", "India"],
  ["+61", "Australia"],
  ["+880", "Bangladesh"],
  ["+975", "Bhutan"],
  ["+977", "Nepal"],
  ["+92", "Pakistan"],
  ["+966", "Saudi Arabia"],
  ["+65", "Singapore"],
  ["+94", "Sri Lanka"],
  ["+971", "United Arab Emirates"],
  ["+44", "United Kingdom"],
  ["+1", "United States, Canada and other NANP regions"],
] as const;

function splitWhatsappNumber(number: string | null) {
  if (!number) return { code: "+91", digits: "" };
  const code = callingCodes.find(([prefix]) => number.startsWith(prefix))?.[0] ?? "";
  return { code, digits: number.slice(code.length) };
}

async function read<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await apiFetch(url, { signal });
  if (!response.ok) throw new Error("Could not load your work information.");
  return response.json() as Promise<T>;
}

export function WorkerProfilePanel() {
  const [profile, setProfile] = useState<WorkerProfile | null>(null);
  const [assigned, setAssigned] = useState<TicketRecord[]>([]);
  const [history, setHistory] = useState<TicketRecord[]>([]);
  const [historyLimit, setHistoryLimit] = useState(10);
  const [phone, setPhone] = useState(() => splitWhatsappNumber(null));
  const [optIn, setOptIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [workError, setWorkError] = useState<string | null>(null);
  const [preferenceMessage, setPreferenceMessage] = useState("");
  const [preferenceError, setPreferenceError] = useState("");

  const loadProfile = useCallback((signal?: AbortSignal) => {
    return read<WorkerProfile>("/api/worker/profile", signal).then((account) => {
      if (signal?.aborted) return;
      setProfile(account);
      setPhone(splitWhatsappNumber(account.whatsappNumber));
      setOptIn(account.whatsappOptIn);
      setProfileError(null);
    }).catch(() => {
      if (!signal?.aborted) setProfileError("Could not load your technician profile.");
    });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadProfile(controller.signal);
    let pending = false;
    async function refreshWork() {
      if (pending || document.visibilityState === "hidden") return;
      pending = true;
      try {
        const [active, previous] = await Promise.all([
          read<TicketRecord[]>("/api/worker/tickets?queue=all", controller.signal),
          read<TicketRecord[]>("/api/worker/tickets?queue=history", controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setAssigned(active);
        setHistory(previous);
        setWorkError(null);
      } catch {
        if (!controller.signal.aborted) setWorkError("Could not refresh your assignments and repair history.");
      } finally {
        pending = false;
      }
    }
    void refreshWork();
    const timer = window.setInterval(() => void refreshWork(), 10_000);
    document.addEventListener("visibilitychange", refreshWork);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshWork);
    };
  }, [loadProfile]);

  async function savePreferences(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setPreferenceMessage("");
    setPreferenceError("");
    try {
      await ensureCsrfCookie();
      const response = await apiFetch("/api/worker/profile/whatsapp", {
        method: "PATCH",
        body: JSON.stringify({ number: optIn ? phone.code + phone.digits.trim() : null, optIn }),
      });
      if (!response.ok) {
        const failure = await response.json().catch(() => null);
        throw new Error(failure?.error === "invalid_whatsapp_number"
          ? "Enter your WhatsApp number in international format, including the country code."
          : "Could not save WhatsApp preferences.");
      }
      const account = (await response.json()) as WorkerProfile;
      setProfile(account);
      setPhone(splitWhatsappNumber(account.whatsappNumber));
      setOptIn(account.whatsappOptIn);
      setPreferenceMessage("WhatsApp preferences saved.");
    } catch (error) {
      setPreferenceError(error instanceof Error ? error.message : "Could not save WhatsApp preferences.");
    } finally {
      setSaving(false);
    }
  }

  if (!profile) return profileError
    ? <ErrorState description={profileError} onRetry={() => void loadProfile()} />
    : <LoadingState label="Loading your profile" />;

  return (
    <div className="space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="space-y-4 rounded-xl border bg-card p-5">
          <div className="flex gap-3">
            <div className="rounded-lg bg-primary/10 p-2 text-primary"><HardHat className="size-5" aria-hidden /></div>
            <div>
              <h2 className="font-semibold">{profile.displayName}</h2>
              <p className="text-sm text-muted-foreground">{profile.email}</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-4 text-sm">
            {[
              ["Profession", profile.profession],
              ["Employee ID", profile.employeeId],
              ["Maintenance unit", profile.maintenanceUnit],
              ["Contact number", profile.contactNumber],
              ["Availability", AVAILABILITY_LABELS[profile.availability]],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="font-medium">{value || "—"}</dd>
              </div>
            ))}
          </dl>
        </section>

        <form className="space-y-3 rounded-xl border bg-card p-5" onSubmit={(event) => void savePreferences(event)}>
          <h2 className="flex items-center gap-2 font-semibold"><MessageCircle className="size-5 text-primary" aria-hidden />WhatsApp alerts</h2>
          <p className="text-sm text-muted-foreground">Receive a message with a ticket link when a coordinator assigns you a task.</p>
          {!profile.whatsappDeliveryEnabled && (
            <p className="text-sm text-muted-foreground">WhatsApp delivery is awaiting campus setup. In-app alerts are active.</p>
          )}
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={optIn} onChange={(event) => setOptIn(event.target.checked)} />
            Send assignment alerts to my WhatsApp number
          </label>
          {optIn && (
            <div className="grid min-w-0 gap-3 sm:grid-cols-2">
              <Field id="whatsapp-country-code" label="Country code">
                <select
                  id="whatsapp-country-code"
                  className="h-10.5 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-base md:text-sm"
                  value={phone.code}
                  onChange={(event) => {
                    const code = event.target.value;
                    setPhone(({ code: previousCode, digits }) => ({
                      code,
                      digits: !code ? previousCode + digits
                        : previousCode ? digits
                        : digits.startsWith(code) ? digits.slice(code.length) : "",
                    }));
                  }}
                >
                  {callingCodes.map(([code, country]) => (
                    <option key={code} value={code}>{country} ({code})</option>
                  ))}
                  <option value="">Other country code</option>
                </select>
              </Field>
              <Field id="whatsapp-number" label={phone.code ? "WhatsApp number" : "Full international number"}>
                <Input id="whatsapp-number" type="tel"
                  autoComplete={phone.code ? "tel-national" : "tel"}
                  placeholder={phone.code ? "e.g. 9876543210" : "e.g. +33123456789"}
                  value={phone.digits}
                  onChange={(event) => {
                    const digits = event.target.value;
                    setPhone((current) => digits.startsWith("+") && current.code
                      ? splitWhatsappNumber(digits)
                      : { ...current, digits });
                  }}
                  pattern={phone.code ? `[0-9]{1,${16 - phone.code.length}}` : "[+][1-9][0-9]{7,14}"}
                  required
                  maxLength={16}
                />
              </Field>
            </div>
          )}
          <Button type="submit" size="sm" disabled={saving}>{saving ? "Saving…" : "Save preferences"}</Button>
          {preferenceMessage && <p role="status" className="text-sm">{preferenceMessage}</p>}
          {preferenceError && <p role="alert" className="text-sm text-destructive">{preferenceError}</p>}
        </form>
      </div>

      {workError && <p role="status" className="text-sm text-destructive">{workError}</p>}
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold"><Wrench className="size-5 text-primary" aria-hidden />Assigned tasks</h2>
          <ButtonLink href="/app/work" variant="outline" size="sm">Open assigned work</ButtonLink>
        </div>
        <p className="flex items-center gap-2 text-sm text-muted-foreground"><Bell className="size-4" aria-hidden />Assignments refresh every 10 seconds. Check the notification bell for new updates.</p>
        <TicketList tickets={assigned} empty="No active assignments." />
      </section>
      <section className="space-y-3 rounded-xl border bg-card p-5">
        <h2 className="flex items-center gap-2 font-semibold"><History className="size-5 text-primary" aria-hidden />Repair history</h2>
        <p className="text-sm text-muted-foreground">Past assignments and repairs awaiting review. Each row shows the ticket’s current status.</p>
        <TicketList tickets={history.slice(0, historyLimit)} empty="No repair history yet." />
        {history.length > historyLimit && (
          <Button type="button" size="sm" variant="outline" onClick={() => setHistoryLimit((limit) => limit + 10)}>Show more</Button>
        )}
      </section>
    </div>
  );
}

function TicketList({ tickets, empty }: { tickets: TicketRecord[]; empty: string }) {
  if (!tickets.length) return <p className="text-sm text-muted-foreground">{empty}</p>;
  return (
    <ul className="divide-y">
      {tickets.map((ticket) => (
        <li key={ticket.id}>
          <Link href={`/app/tickets/${encodeURIComponent(ticket.id)}`}
            className="flex flex-wrap items-center justify-between gap-2 py-3 hover:text-primary">
            <span className="min-w-0">
              <span className="block text-sm font-medium">#{ticket.id} · Room {ticket.classroomCode} · {ticket.category}</span>
              <span className="line-clamp-1 text-sm text-muted-foreground">{ticket.description}</span>
            </span>
            {isTicketStatus(ticket.status) && <StatusBadge status={ticket.status} />}
          </Link>
        </li>
      ))}
    </ul>
  );
}
