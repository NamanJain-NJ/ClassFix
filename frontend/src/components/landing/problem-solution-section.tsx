import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/layout/section-heading";

export function ProblemSolutionSection() {
  return (
    <section
      id="problem"
      className="scroll-mt-24 py-14 sm:py-16"
      aria-labelledby="problem-heading"
    >
      <Container>
        <SectionHeading
          id="problem-heading"
          eyebrow="Problem and solution"
          title="Replace scattered handoffs with one maintenance record"
        />
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-destructive/20 bg-card p-6 sm:p-7 shadow-xs">
            <div className="inline-block rounded-md bg-destructive/10 px-2.5 py-0.5 text-xs font-semibold text-destructive mb-3 uppercase tracking-wider">
              Legacy Approach
            </div>
            <h3 className="text-lg font-bold text-foreground">Without a shared system</h3>
            <ul className="mt-4 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-muted-foreground">
              <li>Issues sit in messages and are hard to find later.</li>
              <li>It is unclear who owns the repair.</li>
              <li>Staff may hear that work is done while the room is still unusable.</li>
              <li>Administrators cannot see a complete history of a classroom.</li>
            </ul>
          </div>
          <div className="rounded-xl border border-primary/30 bg-card p-6 sm:p-7 shadow-sm">
            <div className="inline-block rounded-md bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary mb-3 uppercase tracking-wider">
              Collegiate Standard
            </div>
            <h3 className="text-lg font-bold text-foreground">With ClassFix</h3>
            <ul className="mt-4 list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-muted-foreground">
              <li>A CR files a report against an assigned classroom.</li>
              <li>An administrator assigns a maintenance worker.</li>
              <li>The worker updates the same ticket until it is resolved.</li>
              <li>The CR verifies the outcome before the record is closed.</li>
            </ul>
          </div>
        </div>
      </Container>
    </section>
  );
}
