import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/layout/section-heading";

export function SecuritySection() {
  return (
    <section className="border-y border-border bg-card py-14 sm:py-16" aria-labelledby="security-heading">
      <Container>
        <SectionHeading
          id="security-heading"
          eyebrow="Security and reliability"
          title="Access is decided on the server"
          description="ClassFix is designed so the browser cannot grant permissions on its own. This section describes intended controls, not a certification."
        />
        <ul className="mt-8 grid gap-5 sm:grid-cols-2">
          <li className="rounded-xl border border-border/80 bg-background/80 p-6 text-sm leading-relaxed text-muted-foreground shadow-xs hover:border-primary/30 transition-colors">
            <h3 className="font-bold text-foreground text-base">Accounts and roles</h3>
            <p className="mt-2">
              Sign-in, passwords, and role checks belong to the backend. This public site does not
              contain a working login form yet.
            </p>
          </li>
          <li className="rounded-xl border border-border/80 bg-background/80 p-6 text-sm leading-relaxed text-muted-foreground shadow-xs hover:border-primary/30 transition-colors">
            <h3 className="font-bold text-foreground text-base">Classroom scope</h3>
            <p className="mt-2">
              Representatives can report only for classrooms assigned to them. Those assignments are
              stored as data, not hardcoded into the page.
            </p>
          </li>
          <li className="rounded-xl border border-border/80 bg-background/80 p-6 text-sm leading-relaxed text-muted-foreground shadow-xs hover:border-primary/30 transition-colors">
            <h3 className="font-bold text-foreground text-base">Activity records</h3>
            <p className="mt-2">
              Ticket status changes are intended to be logged. This landing page does not display
              live audit data.
            </p>
          </li>
          <li className="rounded-xl border border-border/80 bg-background/80 p-6 text-sm leading-relaxed text-muted-foreground shadow-xs hover:border-primary/30 transition-colors">
            <h3 className="font-bold text-foreground text-base">What we do not claim</h3>
            <p className="mt-2">
              ClassFix does not claim ISO, SOC, or other compliance badges. Availability depends on
              the servers and database the institution operates.
            </p>
          </li>
        </ul>
      </Container>
    </section>
  );
}
