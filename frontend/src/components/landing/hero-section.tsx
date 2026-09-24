import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/layout/container";
import { CheckCircle2, QrCode, ShieldCheck, Sparkles, Wrench } from "lucide-react";

const audience = ["Class Representatives", "Students", "Teachers", "Maintenance workers", "Administrators"];

export function HeroSection() {
  return (
    <section className="relative overflow-hidden border-b border-border/80 bg-gradient-to-b from-card via-card/90 to-background py-16 sm:py-20 lg:py-24" aria-labelledby="hero-heading">
      {/* Subtle university grid background accent */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-primary/5 via-transparent to-transparent opacity-70" aria-hidden="true" />

      <Container className="relative grid items-center gap-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary shadow-xs">
            <span className="flex h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span>CAMPUS FACILITIES &amp; MAINTENANCE NETWORK</span>
          </div>

          <h1
            id="hero-heading"
            className="mt-4 text-3xl font-bold tracking-tight text-balance text-foreground sm:text-4xl lg:text-5xl"
          >
            A Smarter Way to Manage Classroom Maintenance
          </h1>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground sm:text-lg">
            ClassFix connects classroom issue reporting, maintenance operations, and administrative
            monitoring in one unified portal. Built specifically for collegiate and campus facilities.
          </p>

          <ul className="mt-6 space-y-2.5 text-sm font-medium text-foreground sm:text-base">
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-600" />
              <span>Report classroom issues with instant QR verification from assigned rooms.</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-600" />
              <span>Track maintenance progress in a transparent, real-time ticket record.</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-600" />
              <span>Coordinate directly with assigned campus technicians and maintenance staff.</span>
            </li>
            <li className="flex items-center gap-2.5">
              <CheckCircle2 className="h-4.5 w-4.5 shrink-0 text-emerald-600" />
              <span>Verify completed repairs on-site before a ticket is officially closed.</span>
            </li>
          </ul>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <ButtonLink href="/access" size="lg" className="justify-center whitespace-normal shadow-sm font-semibold">
              Access Portal
            </ButtonLink>
            <ButtonLink
              href="/#how-it-works"
              variant="outline"
              size="lg"
              className="justify-center whitespace-normal border-border/80 font-medium"
            >
              Explore How It Works
            </ButtonLink>
          </div>

          <div className="mt-8 pt-6 border-t border-border/70">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2">Designed for Campus Stakeholders</p>
            <ul className="flex flex-wrap gap-2" aria-label="Audience">
              {audience.map((item) => (
                <li
                  key={item}
                  className="rounded-md border border-border/80 bg-card px-2.5 py-1 text-xs font-medium text-muted-foreground shadow-2xs hover:border-primary/30 transition-colors"
                >
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Right column: University Operations Live Snapshot Card */}
        <div className="lg:col-span-5">
          <div className="rounded-2xl border border-border/80 bg-card p-6 shadow-md transition-all duration-300 hover:border-primary/30 hover:shadow-lg">
            <div className="flex items-center justify-between border-b border-border/70 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <ShieldCheck className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">Campus Facility Hub</h3>
                  <p className="text-[11px] text-muted-foreground">Authorized Classroom Operations</p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-600">
                ACTIVE
              </span>
            </div>

            <div className="mt-5 space-y-3">
              <div className="rounded-xl border border-border/70 bg-background/60 p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 text-emerald-600">
                    <QrCode className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-foreground">Room 205 (MCA)</div>
                    <div className="text-[10px] text-muted-foreground">Class Rep Assigned</div>
                  </div>
                </div>
                <span className="text-[10px] font-medium text-emerald-600 bg-emerald-500/10 px-2 py-0.5 rounded-md">Verified</span>
              </div>

              <div className="rounded-xl border border-border/70 bg-background/60 p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/10 text-amber-600">
                    <Wrench className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-foreground">Projector Lamp Repair</div>
                    <div className="text-[10px] text-muted-foreground">Worker Assigned · Priority: High</div>
                  </div>
                </div>
                <span className="text-[10px] font-medium text-amber-600 bg-amber-500/10 px-2 py-0.5 rounded-md">In Progress</span>
              </div>

              <div className="rounded-xl border border-border/70 bg-background/60 p-3.5 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Sparkles className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-foreground">QuickFix Fast Dispatch</div>
                    <div className="text-[10px] text-muted-foreground">Avg. Response Time &lt; 24h</div>
                  </div>
                </div>
                <span className="text-[10px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-md">Enabled</span>
              </div>
            </div>

            <div className="mt-5 rounded-lg bg-muted/60 p-3 text-center text-xs text-muted-foreground">
              Official institutional portal for verified faculty, representatives, and staff.
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
