import {
  ClipboardCheck,
  ClipboardList,
  Monitor,
  Package,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/layout/section-heading";

const services = [
  {
    title: "Issue Reporting",
    body: "Authorized Class Representatives describe a classroom problem, attach context, and submit it against a room they are assigned to.",
    icon: ClipboardList,
  },
  {
    title: "QuickFix Requests",
    body: "Eligible small jobs follow the same record as other tickets, with a shorter handling path. Eligibility is set by administrators.",
    icon: Zap,
  },
  {
    title: "Maintenance Tracking",
    body: "Each request has a status trail: open, assigned, in progress, resolved, verified, or closed. Progress is visible to people who need it.",
    icon: Monitor,
  },
  {
    title: "Asset Management",
    body: "Administrators keep classroom equipment on record so reports can refer to the projector, fan, furniture, or other items in that room.",
    icon: Package,
  },
  {
    title: "Resolution Verification",
    body: "When a worker marks a job resolved, the reporting CR confirms whether the classroom is actually usable again.",
    icon: ClipboardCheck,
  },
  {
    title: "Admin Monitoring",
    body: "Administrators oversee users, classroom assignments, tickets, and activity history from the server-backed portal—not from this public page.",
    icon: ShieldCheck,
  },
];

export function ServicesSection() {
  return (
    <section id="services" className="scroll-mt-24 py-14 sm:py-16" aria-labelledby="services-heading">
      <Container>
        <SectionHeading
          id="services-heading"
          eyebrow="Services"
          title="What ClassFix covers"
          description="These are the operations the platform is designed to support. They are not live on this public page."
        />
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <li
              key={service.title}
              className="group rounded-xl border border-border/80 bg-card p-6 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground">
                <service.icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-bold text-foreground">{service.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{service.body}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
