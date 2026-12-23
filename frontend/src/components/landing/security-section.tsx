import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/layout/section-heading";

export function SecuritySection() {
  return (
    <section className="border-y border-border bg-card py-16 sm:py-24" aria-labelledby="security-heading">
      <Container>
        <SectionHeading
          id="security-heading"
          eyebrow="Security and reliability"
          title="Access is decided on the server"
          description="The Access Portal uses campus accounts and checks permissions for ticket, classroom, and account actions."
        />
        <ul className="mt-8 grid gap-5 sm:grid-cols-2">
          <li className="rounded-xl border border-border/80 bg-background/80 p-6 text-pretty text-sm leading-relaxed text-muted-foreground shadow-xs hover:border-primary/30 transition-colors">
            <h3 className="font-bold text-foreground text-base">Accounts and roles</h3>
            <p className="mt-2">
              Sign in through the Access Portal with your campus-issued account. ClassFix checks your role
              before opening the workspace and when you read or change records.
            </p>
          </li>
          <li className="rounded-xl border border-border/80 bg-background/80 p-6 text-pretty text-sm leading-relaxed text-muted-foreground shadow-xs hover:border-primary/30 transition-colors">
            <h3 className="font-bold text-foreground text-base">Classroom scope</h3>
            <p className="mt-2">
              Class Representatives report for their assigned classrooms. Scanning a classroom QR code
              opens that room’s report page and prompts for sign-in when needed.
            </p>
          </li>
          <li className="rounded-xl border border-border/80 bg-background/80 p-6 text-pretty text-sm leading-relaxed text-muted-foreground shadow-xs hover:border-primary/30 transition-colors">
            <h3 className="font-bold text-foreground text-base">Activity records</h3>
            <p className="mt-2">
              Ticket timelines record assignments and status changes. Administrators can review recorded
              actions such as account updates, classroom changes, and QR rotation in Audit Log.
            </p>
          </li>
          <li className="rounded-xl border border-border/80 bg-background/80 p-6 text-pretty text-sm leading-relaxed text-muted-foreground shadow-xs hover:border-primary/30 transition-colors">
            <h3 className="font-bold text-foreground text-base">Private ticket links</h3>
            <p className="mt-2">
              Ticket links in notifications and WhatsApp open the Access Portal when sign-in is needed.
              ClassFix checks whether the signed-in account can view the ticket.
            </p>
          </li>
        </ul>
      </Container>
    </section>
  );
}
