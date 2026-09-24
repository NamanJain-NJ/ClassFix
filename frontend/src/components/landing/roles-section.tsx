import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/layout/section-heading";

const roles = [
  {
    title: "For CRs",
    body: "Class Representatives report problems in assigned classrooms, follow ticket status, and verify that a resolved job actually fixed the issue. Students and teachers benefit when those reports are complete and timely; they do not receive a separate public reporting channel on this site.",
  },
  {
    title: "For Maintenance Workers",
    body: "Workers see tickets assigned to them, update progress, and mark work resolved. They cannot verify their own completion. Assignment is done by an administrator.",
  },
  {
    title: "For Administrators",
    body: "Administrators manage users, classroom assignments, assets, and the ticket queue. They monitor activity through the authenticated portal once accounts exist.",
  },
];

export function RolesSection() {
  return (
    <section id="roles" className="scroll-mt-24 border-y border-border bg-card py-14 sm:py-16" aria-labelledby="roles-heading">
      <Container>
        <SectionHeading
          id="roles-heading"
          eyebrow="Who uses it"
          title="Roles with different responsibilities"
          description="Access is role-based. The public landing page does not grant classroom or ticket permissions."
        />
        <ul className="mt-10 grid gap-4 lg:grid-cols-3">
          {roles.map((role) => (
            <li key={role.title} className="rounded-lg border border-border bg-background p-5">
              <h3 className="text-base font-semibold">{role.title}</h3>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">{role.body}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
