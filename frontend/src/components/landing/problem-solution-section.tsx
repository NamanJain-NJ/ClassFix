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
          <div className="rounded-lg border border-border bg-background p-6">
            <h3 className="text-base font-semibold">Without a shared system</h3>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
              <li>Issues sit in messages and are hard to find later.</li>
              <li>It is unclear who owns the repair.</li>
              <li>Staff may hear that work is done while the room is still unusable.</li>
              <li>Administrators cannot see a complete history of a classroom.</li>
            </ul>
          </div>
          <div className="rounded-lg border border-border bg-background p-6">
            <h3 className="text-base font-semibold">With ClassFix</h3>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-sm leading-6 text-muted-foreground">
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
