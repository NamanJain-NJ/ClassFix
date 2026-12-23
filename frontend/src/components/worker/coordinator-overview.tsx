import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { WorkerDispatchPanel } from "@/components/worker/worker-dispatch-panel";
import { navigationForRole } from "@/lib/nav/app-nav";

const modules = navigationForRole("MAINTENANCE_WORKER", true).filter((item) => item.id !== "home");

export function CoordinatorOverview() {
  return (
    <div className="space-y-8">
      <section aria-labelledby="dispatch-heading" className="space-y-4 rounded-xl border bg-card p-4 sm:p-6">
        <h2 id="dispatch-heading" className="text-lg font-semibold">Maintenance dispatch</h2>
        <WorkerDispatchPanel />
      </section>

      <nav aria-label="Maintenance modules" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {modules.map(({ id, href, label, description, icon: Icon }) => (
          <Link
            key={id}
            href={href}
            className="flex items-start gap-3 rounded-xl border bg-card p-4 transition-colors hover:border-primary/50 hover:bg-muted/50"
          >
            <Icon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="flex-1 space-y-1">
              <p className="text-sm font-semibold">{label}</p>
              <p className="text-sm text-muted-foreground">{description}</p>
            </div>
            <ArrowUpRight className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </Link>
        ))}
      </nav>
    </div>
  );
}
