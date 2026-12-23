import { useEffect, useRef } from "react";

export function useLiveRefresh(
  load: (signal: AbortSignal) => Promise<unknown>,
  { paused = false, scope = "", intervalMs = 15_000 }: {
    paused?: boolean;
    scope?: string | number;
    intervalMs?: number;
  } = {},
) {
  const latest = useRef(load);
  useEffect(() => {
    latest.current = load;
  }, [load]);

  useEffect(() => {
    if (paused) return;
    const controller = new AbortController();
    let pending = false;
    async function refresh() {
      if (pending || controller.signal.aborted || document.visibilityState === "hidden") return;
      pending = true;
      try {
        await latest.current(controller.signal);
      } catch {
        // Keep the last successful view when a background refresh fails.
      } finally {
        pending = false;
      }
    }

    const timer = window.setInterval(() => void refresh(), intervalMs);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
    };
  }, [intervalMs, paused, scope]);
}
