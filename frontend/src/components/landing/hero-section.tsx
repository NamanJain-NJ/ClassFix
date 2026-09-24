import { ButtonLink } from "@/components/ui/button-link";
import { Container } from "@/components/layout/container";

const audience = ["Class Representatives", "Students", "Teachers", "Maintenance workers", "Administrators"];

export function HeroSection() {
  return (
    <section className="border-b border-border bg-card" aria-labelledby="hero-heading">
      <Container className="max-w-3xl py-12 lg:py-16">
        <p className="text-sm font-medium tracking-wide text-primary uppercase">
          Classroom operations
        </p>
        <h1
          id="hero-heading"
          className="mt-3 text-3xl font-semibold tracking-tight text-balance sm:text-4xl lg:text-5xl"
        >
          A Smarter Way to Manage Classroom Maintenance
        </h1>
        <p className="mt-4 text-base leading-7 text-muted-foreground sm:text-lg">
          ClassFix connects classroom issue reporting, maintenance operations, and administrative
          monitoring in one platform. It is built for campus classrooms—not as a replacement for an
          official university website.
        </p>
        <ul className="mt-6 space-y-2 text-sm leading-6 text-foreground sm:text-base">
          <li>Report classroom issues from an assigned room.</li>
          <li>Track maintenance progress in a shared ticket record.</li>
          <li>Coordinate work with assigned maintenance staff.</li>
          <li>Verify completed repairs before a ticket is closed.</li>
        </ul>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <ButtonLink href="/access" size="lg" className="justify-center whitespace-normal">
            Access Portal
          </ButtonLink>
          <ButtonLink
            href="/#how-it-works"
            variant="outline"
            size="lg"
            className="justify-center whitespace-normal"
          >
            Explore How It Works
          </ButtonLink>
        </div>
        <ul className="mt-6 flex flex-wrap gap-2" aria-label="Audience">
          {audience.map((item) => (
            <li
              key={item}
              className="rounded-md border border-border bg-background px-2.5 py-1 text-xs text-muted-foreground"
            >
              {item}
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
