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
            <li
              key={step.name}
              className="group rounded-xl border border-border/80 bg-card p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
            >
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors duration-200">
                0{index + 1}
              </div>
              <h3 className="mt-3 text-base font-bold text-foreground">{step.name}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.detail}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}
