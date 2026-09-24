import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/layout/section-heading";

const steps = [
  {
    name: "Report",
    detail: "A Class Representative submits an issue for a classroom they are assigned to.",
  },
  {
    name: "Review",
    detail: "An administrator reads the request and decides how it should be handled.",
  },
  {
    name: "Assign",
    detail: "The ticket is given to a maintenance worker who can act on it.",
  },
  {
    name: "Resolve",
    detail: "The worker records progress and marks the work resolved when finished.",
  },
  {
    name: "Verify",
    detail: "The reporting CR confirms the classroom is usable, or sends the job back.",
  },
];

export function WorkflowSection() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-24 border-y border-border bg-card py-14 sm:py-16"
      aria-labelledby="workflow-heading"
    >
      <Container>
        <SectionHeading
          id="workflow-heading"
          eyebrow="How it works"
          title="Report → Review → Assign → Resolve → Verify"
          description="Every request follows the same path. Status changes are recorded on the server, not only in the browser."
        />
        <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {steps.map((step, index) => (
            <li key={step.name} className="rounded-lg border border-border bg-card p-4">
              <p className="text-xs font-medium text-muted-foreground">Step {index + 1}</p>
              <h3 className="mt-2 text-base font-semibold">{step.name}</h3>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">{step.detail}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
