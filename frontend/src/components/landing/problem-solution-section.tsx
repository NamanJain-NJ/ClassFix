import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/layout/section-heading";

export function ProblemSolutionSection() {
  return (
    <section
      id="problem"
      className="scroll-mt-24 py-16 sm:py-24"
      aria-labelledby="problem-heading"
    >
      <Container>
        <SectionHeading
          id="problem-heading"
          eyebrow="Problem and solution"
          title="Replace scattered handoffs with one maintenance record"
        />
        <div className="mt-8 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border bg-card p-6 sm:p-7 shadow-xs">
            <h3 className="text-lg font-semibold text-foreground">Without a shared system</h3>
            <ul className="mt-4 list-disc space-y-3 pl-5 text-pretty text-sm leading-relaxed text-muted-foreground">
              <li>Issues sit in messages and are hard to find later.</li>
              <li>It is unclear who owns the repair.</li>
              <li>Staff may hear that work is done while the room is still unusable.</li>
              <li>Administrators cannot see a complete history of a classroom.</li>
            </ul>
          </div>
          <div className="rounded-xl border border-primary/20 bg-primary/5 p-6 sm:p-7 shadow-sm">
            <h3 className="text-lg font-semibold text-foreground">With ClassFix</h3>
            <ul className="mt-4 list-disc space-y-3 pl-5 text-pretty text-sm leading-relaxed text-muted-foreground">
              <li>A CR files a report against an assigned classroom.</li>
              <li>The Maintenance Coordinator assigns a technician and tracks the repair.</li>
              <li>The technician records progress and repair notes on the ticket.</li>
              <li>The coordinator reviews the completed standard repair before the reporting CR verifies it.</li>
            </ul>
          </div>
        </div>
      </Container>
    </section>
  );
}
