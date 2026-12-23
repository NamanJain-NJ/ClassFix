import { ArrowRight, ClipboardCheck, QrCode, HardHat, UserRoundCheck } from "lucide-react";
import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/layout/container";
import { Card } from "@/components/ui/card";
import { StatusBadge } from "@/components/ui/status-badge";

const preview = [
  { icon: QrCode, label: "Class Representative", detail: "Report an issue for an assigned classroom.", status: "SUBMITTED" },
  { icon: UserRoundCheck, label: "Maintenance Coordinator", detail: "Review the report and assign a technician.", status: "ASSIGNED" },
  { icon: HardHat, label: "Technician", detail: "Carry out the repair and record the work.", status: "IN_PROGRESS" },
  { icon: ClipboardCheck, label: "Reporting CR", detail: "Confirm the fix after the coordinator reviews the repair.", status: "VERIFIED" },
] as const;

export function HeroSection() {
  return (
    <section className="night-hero border-b bg-card bg-[radial-gradient(ellipse_at_top_right,var(--accent),transparent_65%)]" aria-labelledby="hero-heading">
      <Container className="grid items-center gap-10 py-16 sm:py-20 lg:grid-cols-[1fr_1fr] lg:gap-14 lg:py-24">
        <div>
          <p className="mb-5 text-sm font-semibold text-primary">Classroom maintenance for campuses</p>
          <h1
            id="hero-heading"
            className="max-w-[14ch] text-balance text-[clamp(2.75rem,6vw,5.25rem)] leading-[1.02] font-semibold tracking-[-0.055em]"
          >
            Keep classrooms <span className="text-primary">ready to learn.</span>
          </h1>
          <p className="mt-6 max-w-[42ch] text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
            Report classroom issues, assign repairs to technicians, and confirm the fix in one campus workspace.
          </p>
          <div className="landing-hero-actions mt-8 flex flex-wrap gap-3">
            <ButtonLink href="/access" size="lg">
              Access Portal <ArrowRight data-icon="inline-end" aria-hidden="true" />
            </ButtonLink>
            <ButtonLink href="/#how-it-works" variant="outline" size="lg">
              Explore How It Works
            </ButtonLink>
          </div>
        </div>

        <div className="landing-preview-scene min-w-0">
          <figure className="landing-preview-panel min-w-0 rounded-3xl border bg-background p-3 shadow-lg sm:p-5">
            <figcaption className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1">
              <span className="text-base font-semibold">From report to repair</span>
              <span className="text-sm text-muted-foreground">Workflow preview</span>
            </figcaption>
            <Card className="landing-preview-content gap-0 p-0">
              <ol className="divide-y divide-border">
                {preview.map(({ icon: Icon, label, detail, status }) => (
                  <li key={status} className="landing-preview-row grid grid-cols-[auto_1fr] items-start gap-x-3 gap-y-2 p-4 sm:grid-cols-[auto_1fr_auto]">
                    <span className="row-span-2 grid size-9 place-items-center rounded-lg bg-accent text-accent-foreground sm:row-span-1">
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <div>
                      <p className="font-semibold">{label}</p>
                      <p className="mt-1 text-pretty text-sm leading-relaxed text-muted-foreground">{detail}</p>
                    </div>
                    <StatusBadge status={status} className="col-start-2 justify-self-start sm:col-start-auto" />
                  </li>
                ))}
              </ol>
            </Card>
          </figure>
        </div>
      </Container>
    </section>
  );
}
