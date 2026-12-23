"use client";

import { useEffect, useRef, useState } from "react";
import { ClipboardCheck, ClipboardList, HardHat, Ticket } from "lucide-react";
import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/layout/section-heading";
import styles from "./quickfix-section.module.css";

const steps = [
  {
    role: "Coordinator",
    icon: ClipboardList,
    title: "Review the request",
    description: "The coordinator assigns an eligible request to a technician or routes it to the standard maintenance queue.",
  },
  {
    role: "Technician",
    icon: HardHat,
    title: "Complete the repair",
    description: "The assigned technician starts work and records the completed fix on the ticket.",
  },
  {
    role: "Reporting CR",
    icon: ClipboardCheck,
    title: "Confirm the outcome",
    description: "The reporting CR verifies the fix. If the problem persists, the CR sends it back with a note and it returns to standard maintenance.",
  },
] as const;

export function QuickFixSection() {
  const scene = useRef<HTMLDivElement>(null);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const illustration = scene.current;
    if (!illustration || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      setPlaying(entry.isIntersecting && entry.intersectionRatio >= 0.35);
    }, { threshold: 0.35 });
    observer.observe(illustration);
    return () => observer.disconnect();
  }, []);

  return (
    <section id="quickfix" className="scroll-mt-24 py-16 sm:py-24" aria-labelledby="quickfix-heading">
      <Container>
        <SectionHeading
          id="quickfix-heading"
          eyebrow="QuickFix"
          title="A dedicated queue for eligible repairs"
          description="CRs can submit eligible issues from QuickFix or request QuickFix on an eligible existing ticket."
        />

        <figure className="mt-8 overflow-hidden rounded-2xl border bg-card shadow-sm">
          <div ref={scene} className={styles.scene}>
            <div className={styles.illustration} data-playing={playing} aria-hidden="true">
              <div className={styles.track}>
                <div className={styles.progress} />
                <span className={styles.ticket}><Ticket className="size-4" /></span>
              </div>

              <div className={styles.stations}>
                {steps.map(({ role, icon: Icon }) => (
                  <div className={styles.station} key={role}>
                    <div className={styles.emblem}><Icon className="size-6 sm:size-9" strokeWidth={1.6} /></div>
                    <span className={styles.dot} />
                    <span className="text-center text-xs font-semibold text-foreground sm:text-sm">{role}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <figcaption>
            <ol className="grid divide-y border-t md:grid-cols-3 md:divide-x md:divide-y-0">
              {steps.map(({ role, title, description }) => (
                <li key={role} className="p-5 sm:p-6">
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-2 text-pretty text-sm leading-relaxed text-muted-foreground">{description}</p>
                </li>
              ))}
            </ol>
          </figcaption>
        </figure>
        <p className="mt-4 text-sm text-muted-foreground">Repair times depend on technician availability, parts, and the work required.</p>
      </Container>
    </section>
  );
}
