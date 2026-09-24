"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { apiUrl } from "@/lib/api";

type HealthPayload = {
  status: string;
  service: string;
  database: string;
};

type LoadState =
  | { kind: "loading" }
  | { kind: "ok"; data: HealthPayload }
  | { kind: "error"; message: string };

async function readHealth(signal?: AbortSignal): Promise<HealthPayload> {
  const response = await fetch(apiUrl("/api/health"), { signal, cache: "no-store" });
  const body = (await response.json().catch(() => null)) as HealthPayload | null;
  if (
    body &&
    typeof body.status === "string" &&
    typeof body.service === "string" &&
    typeof body.database === "string"
  ) {
    return body;
  }
  throw new Error(`API returned HTTP ${response.status}`);
}

export function SystemStatus() {
  const [state, setState] = useState<LoadState>({ kind: "loading" });

  useEffect(() => {
    const controller = new AbortController();

    readHealth(controller.signal)
      .then((data) => setState({ kind: "ok", data }))
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
        const message =
          error instanceof Error ? error.message : "Could not reach the ClassFix API";
        setState({ kind: "error", message });
      });

    return () => controller.abort();
  }, []);

  function refresh() {
    setState({ kind: "loading" });
    readHealth()
      .then((data) => setState({ kind: "ok", data }))
      .catch((error: unknown) => {
        const message =
          error instanceof Error ? error.message : "Could not reach the ClassFix API";
        setState({ kind: "error", message });
      });
  }

  if (state.kind === "loading") {
    return (
      <p className="text-sm text-muted-foreground" role="status">
        Checking API status…
      </p>
    );
  }

  if (state.kind === "error") {
    return (
      <div
        className="space-y-3 rounded-md border border-border bg-card px-4 py-3 text-sm"
        role="status"
      >
        <div>
          <p className="font-medium">API unreachable</p>
          <p className="mt-1 text-muted-foreground">
            {state.message}. Start the Spring Boot service on port 8080, then check
            again.
          </p>
        </div>
        <Button type="button" variant="outline" onClick={refresh}>
          Check again
        </Button>
      </div>
    );
  }

  const healthy = state.data.status === "UP" && state.data.database === "UP";

  return (
    <div className="space-y-3">
      <dl className="grid gap-3 rounded-md border border-border bg-card px-4 py-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-muted-foreground">Application</dt>
          <dd className="mt-1 font-medium">{state.data.service}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">API</dt>
          <dd className="mt-1 font-medium">{state.data.status}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Database</dt>
          <dd className="mt-1 font-medium">
            {healthy ? state.data.database : `${state.data.database} (API is degraded)`}
          </dd>
        </div>
      </dl>
      <Button type="button" variant="outline" onClick={refresh}>
        Refresh status
      </Button>
    </div>
  );
}
