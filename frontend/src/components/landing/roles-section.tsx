import { ClipboardList, HardHat, ShieldCheck, UsersRound } from "lucide-react";
import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/layout/section-heading";

const roles = [
  {
    title: "Class Representatives",
    icon: ClipboardList,
    body: "Report issues for assigned classrooms, follow standard and QuickFix tickets, and confirm repairs or send them back.",
  },
  {
    title: "Maintenance Coordinators",
    icon: UsersRound,
    body: "Lead the maintenance team. Review campus reports, assign and reassign technicians, monitor progress, and check completed standard repairs before CR verification.",
  },
  {
    title: "Technicians",
    icon: HardHat,
    body: "Use My profile, Assigned work, and Repair tickets to find current tasks and past work. Record progress, blockers, and repair notes on assigned tickets.",
  },
  {
    title: "Administrators",
    icon: ShieldCheck,
    body: "Manage campus accounts and coordinator designations, oversee rooms and equipment, and monitor ticket activity through Analytics and Audit Log.",
  },
];

export function RolesSection() {
  return (
    <section id="roles" className="scroll-mt-24 border-y border-border bg-card py-16 sm:py-24" aria-labelledby="roles-heading">
      <Container>
        <SectionHeading
          id="roles-heading"
          eyebrow="Who uses it"
          title="Four campus roles"
        />
        <ul className="mt-8 grid gap-4 sm:gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {roles.map(({ title, body, icon: Icon }) => (
            <li key={title} className="landing-hover-card rounded-xl border border-border/80 bg-card p-6 shadow-xs">
              <div className="mb-4 grid size-10 place-items-center rounded-lg bg-primary/10 text-primary">
                <Icon className="size-5" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-foreground">{title}</h3>
              <p className="mt-3 text-pretty text-sm leading-relaxed text-muted-foreground">{body}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
