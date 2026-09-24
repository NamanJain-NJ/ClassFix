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
    question: "What is ClassFix?",
    answer:
      "ClassFix is a classroom maintenance and asset management platform. Class Representatives report issues, maintenance workers handle assigned repairs, and administrators manage users, rooms, assets, and tickets.",
  },
  {
    question: "Who can report a classroom issue?",
    answer:
      "Authorized Class Representatives, for classrooms assigned to them. This public website does not accept anonymous reports.",
  },
  {
    question: "Can teachers log in?",
    answer:
      "The first product roles are CR, maintenance worker, and administrator. Teachers benefit when rooms are repaired; a separate teacher login is not part of the current design.",
  },
  {
    question: "What is QuickFix?",
    answer:
      "QuickFix is a handling path for eligible requests. It does not skip verification, and it does not guarantee how quickly a repair will finish.",
  },
  {
    question: "Is this the official KIET website?",
    answer:
      "No. ClassFix is operations software for classroom maintenance. It does not replace the university’s official portal and does not use official university branding here.",
  },
  {
    question: "How do I get an account?",
    answer:
      "Administrators will issue accounts. The Access Portal page explains that sign-in is not enabled until that identity work is complete.",
  },
];

export function FaqSection() {
  return (
    <section id="faq" className="scroll-mt-24 py-14 sm:py-16" aria-labelledby="faq-heading">
      <Container>
        <SectionHeading id="faq-heading" eyebrow="FAQ" title="Common questions" />
        <Accordion className="mt-8 max-w-3xl border-t border-border" multiple>
          {faqs.map((faq) => (
            <AccordionItem key={faq.question} value={faq.question}>
              <AccordionTrigger className="text-base">{faq.question}</AccordionTrigger>
              <AccordionContent className="text-muted-foreground">{faq.answer}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </Container>
    </section>
  );
}
