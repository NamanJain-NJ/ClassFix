import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/layout/section-heading";

const faqs = [
  {
    question: "How do I get an account?",
    answer:
      "Ask your campus administrator for account access. Use your campus-issued email and password to sign in through the Access Portal.",
  },
  {
    question: "Who can report a classroom issue?",
    answer:
      "Class Representatives can report issues for their assigned classrooms. Start in Report issue or scan the room’s QR code, then sign in if prompted.",
  },
  {
    question: "Who assigns and verifies repairs?",
    answer:
      "A Maintenance Coordinator assigns the work to a technician and reviews completed standard repairs. The reporting Class Representative checks the classroom and confirms the fix or sends it back.",
  },
  {
    question: "How do I follow a ticket?",
    answer:
      "Class Representatives can open My tickets. Technicians can use Assigned work and My profile. Campus ticket oversight gives coordinators and administrators a campus-wide view. Work queues refresh while visible, and the bell shows notification updates.",
  },
  {
    question: "What is QuickFix?",
    answer:
      "QuickFix is a separate queue for eligible issues. The coordinator can assign a technician or return the ticket to standard maintenance. The reporting Class Representative still verifies the outcome.",
  },
  {
    question: "Can technicians get WhatsApp assignment alerts?",
    answer:
      "Yes, when the campus has enabled WhatsApp delivery. Technicians can opt in with their own number in My profile. The alert links to the assigned ticket, which opens after sign-in if needed.",
  },
  {
    question: "Where can administrators see maintenance trends?",
    answer:
      "Analytics shows ticket totals, backlog, and daily reporting trends from saved ticket records. It refreshes every 20 seconds while visible and offers date filters.",
  },
];

export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-24 py-16 sm:py-24" aria-labelledby="faq-heading">
      <Container className="grid items-start gap-6 md:grid-cols-[1fr_2fr] md:gap-12">
        <SectionHeading id="faq-heading" eyebrow="FAQ" title="Common questions" />
        <Accordion className="min-w-0 overflow-hidden rounded-2xl border bg-card p-2 shadow-xs sm:px-4" multiple>
          {faqs.map((faq) => (
            <AccordionItem key={faq.question} value={faq.question}>
              <AccordionTrigger className="gap-3 px-3 py-4 text-base">{faq.question}</AccordionTrigger>
              <AccordionContent className="max-w-prose px-3 pb-3 text-pretty leading-relaxed text-muted-foreground">{faq.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Container>
    </section>
  );
}
