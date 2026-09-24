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
        <ul className="mt-8 grid gap-4 sm:grid-cols-2">
          <li className="rounded-lg border border-border bg-background p-5 text-sm leading-6 text-muted-foreground">
            <h3 className="font-semibold text-foreground">Accounts and roles</h3>
            <p className="mt-2">
              Sign-in, passwords, and role checks belong to the backend. This public site does not
              contain a working login form yet.
            </p>
          </li>
          <li className="rounded-lg border border-border bg-background p-5 text-sm leading-6 text-muted-foreground">
            <h3 className="font-semibold text-foreground">Classroom scope</h3>
            <p className="mt-2">
              Representatives can report only for classrooms assigned to them. Those assignments are
              stored as data, not hardcoded into the page.
            </p>
          </li>
          <li className="rounded-lg border border-border bg-background p-5 text-sm leading-6 text-muted-foreground">
            <h3 className="font-semibold text-foreground">Activity records</h3>
            <p className="mt-2">
              Ticket status changes are intended to be logged. This landing page does not display
              live audit data.
            </p>
          </li>
          <li className="rounded-lg border border-border bg-background p-5 text-sm leading-6 text-muted-foreground">
            <h3 className="font-semibold text-foreground">What we do not claim</h3>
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
