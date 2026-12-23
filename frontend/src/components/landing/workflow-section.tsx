"use client";

import { Tabs } from "@base-ui/react/tabs";
import { ClipboardCheck, ClipboardList, HardHat, Search, UserRoundCheck } from "lucide-react";
import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/layout/section-heading";
import { StatusBadge } from "@/components/ui/status-badge";

const steps = [
  {
    name: "Report",
    status: "SUBMITTED",
    icon: ClipboardList,
    detail: "A Class Representative signs in and reports an issue for an assigned classroom. A room QR code can open the report page.",
  },
  {
    name: "Review and assign",
    status: "ASSIGNED",
    icon: UserRoundCheck,
    detail: "The Maintenance Coordinator reviews the report and assigns it to an available technician.",
  },
  {
    name: "Carry out the repair",
    status: "IN_PROGRESS",
    icon: HardHat,
    detail: "The technician opens the assignment, records progress or blockers, and submits repair notes when the work is done.",
  },
  {
    name: "Check the work",
    status: "VERIFICATION_PENDING",
    icon: Search,
    detail: "The coordinator reviews the completed standard repair and sends it to the reporting CR for verification or returns it to the technician.",
  },
  {
    name: "Verify the fix",
    status: "VERIFIED",
    icon: ClipboardCheck,
    detail: "The reporting CR checks the classroom, confirms the fix, or reopens the ticket with a note.",
  },
] as const;

export function WorkflowSection() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-24 border-y border-border bg-card py-16 sm:py-24"
      aria-labelledby="workflow-heading"
    >
      <Container>
        <SectionHeading
          id="workflow-heading"
          eyebrow="How it works"
          title="From classroom issue to verified repair"
          description="The standard repair workflow for campuses using a Maintenance Coordinator."
        />
        <Tabs.Root
          defaultValue="SUBMITTED"
          orientation="vertical"
          className="mt-8 grid overflow-hidden rounded-2xl border bg-background shadow-sm md:grid-cols-[minmax(15rem,1fr)_2fr]"
        >
          <Tabs.List
            aria-label="Repair workflow steps"
            className="grid content-start gap-1 border-b bg-muted/45 p-3 sm:p-4 md:border-r md:border-b-0"
          >
            {steps.map(({ name, status, icon: Icon }) => (
              <Tabs.Tab
                key={status}
                value={status}
                className="group flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-muted-foreground outline-none transition-colors hover:bg-background hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring data-active:bg-card data-active:text-foreground data-active:shadow-xs"
              >
                <Icon className="size-4 shrink-0 text-muted-foreground group-data-active:text-primary" aria-hidden="true" />
                {name}
              </Tabs.Tab>
            ))}
          </Tabs.List>
          {steps.map(({ name, status, detail, icon: Icon }) => (
            <Tabs.Panel
              key={status}
              value={status}
              className="landing-workflow-panel min-w-0 content-center bg-[radial-gradient(ellipse_at_top_right,var(--accent),transparent_70%)] p-6 focus-visible:outline-ring sm:p-9"
            >
              <div className="mb-5 flex items-center gap-3">
                <div className="grid size-12 place-items-center rounded-xl border border-primary/15 bg-primary/10 text-primary">
                  <Icon className="size-6" aria-hidden="true" />
                </div>
                <StatusBadge status={status} />
              </div>
              <h3 className="text-xl font-semibold tracking-tight sm:text-2xl">{name}</h3>
              <p className="mt-3 max-w-[52ch] text-pretty text-sm leading-relaxed text-muted-foreground sm:text-base">
                {detail}
              </p>
            </Tabs.Panel>
          ))}
        </Tabs.Root>
        <p className="mt-5 max-w-prose text-pretty text-sm leading-relaxed text-muted-foreground">
          ClassFix keeps assignments, status changes, and repair notes on the same ticket.
          See the QuickFix workflow for eligible requests.
        </p>
      </Container>
    </section>
  );
}
