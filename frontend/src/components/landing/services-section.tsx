import {
  Bell,
  ClipboardList,
  Monitor,
  Package,
  ChartNoAxesCombined,
  Zap,
} from "lucide-react";
import { AssetShowcase } from "@/components/landing/asset-showcase";
import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/layout/section-heading";

const services = [
  {
    title: "Classroom reporting",
    body: "Class Representatives can report issues in assigned classrooms, attach photos, select registered equipment, and follow the tickets they submit.",
    icon: ClipboardList,
  },
  {
    title: "QuickFix",
    body: "Eligible requests go into a dedicated queue. The coordinator reviews them and can route them to standard maintenance when needed.",
    icon: Zap,
  },
  {
    title: "Work queues and repair history",
    body: "Coordinators track campus repairs and technician assignments. Technicians see their own tasks and repair history, with work queues that refresh while visible.",
    icon: Monitor,
  },
  {
    title: "Classrooms and equipment",
    body: "Administrators and coordinators can set up rooms, programs, sections, CR assignments, printable QR codes, and classroom assets.",
    icon: Package,
  },
  {
    title: "Assignment alerts",
    body: "The notification bell shows ticket updates. If the campus enables WhatsApp delivery, opted-in technicians can receive assignment messages that link to the ticket.",
    icon: Bell,
  },
  {
    title: "Campus analytics and audit",
    body: "Administrators can monitor ticket volumes, backlog, verification, and trends in Analytics, and review recorded administrative actions in Audit Log.",
    icon: ChartNoAxesCombined,
  },
];

export function ServicesSection() {
  return (
    <section id="services" className="scroll-mt-24 py-16 sm:py-24" aria-labelledby="services-heading">
      <Container>
        <SectionHeading
          id="services-heading"
          eyebrow="Services"
          title="What ClassFix covers"
        />
        <AssetShowcase />
        <ul className="mt-8 grid gap-4 sm:gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {services.map((service) => (
            <li
              key={service.title}
              className="landing-hover-card group rounded-xl border border-border/80 bg-card p-6 shadow-xs"
            >
              <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors duration-200 group-hover:bg-primary group-hover:text-primary-foreground">
                <service.icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="mt-4 text-base font-semibold text-foreground">{service.title}</h3>
              <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">{service.body}</p>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}
