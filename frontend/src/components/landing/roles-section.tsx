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
        <ul className="mt-10 grid gap-5 lg:grid-cols-3">
          {roles.map((role, idx) => {
            const badgeColor =
              idx === 0
                ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/20"
                : idx === 1
                  ? "bg-amber-500/10 text-amber-600 border-amber-500/20"
                  : "bg-primary/10 text-primary border-primary/20";
            return (
              <li
                key={role.title}
                className="flex flex-col justify-between rounded-xl border border-border/80 bg-card p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
              >
                <div>
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold border ${badgeColor} mb-3 uppercase tracking-wider`}>
                    Campus Role
                  </span>
                  <h3 className="text-lg font-bold text-foreground">{role.title}</h3>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{role.body}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}
