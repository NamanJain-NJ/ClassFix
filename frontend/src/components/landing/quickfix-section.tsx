import { Container } from "@/components/layout/container";
import { SectionHeading } from "@/components/layout/section-heading";

export function QuickFixSection() {
  return (
    <section className="py-14 sm:py-16" aria-labelledby="quickfix-heading">
      <Container>
        <SectionHeading
          id="quickfix-heading"
          eyebrow="QuickFix"
          title="A faster path for eligible requests"
          description="QuickFix supports rapid handling of eligible maintenance requests. It is still a tracked ticket, not an informal chat."
        />
        <div className="mt-8 max-w-3xl rounded-xl border border-primary/20 bg-card p-6 sm:p-8 text-sm leading-relaxed text-muted-foreground shadow-xs">
          <p>
            Some jobs are small enough that administrators can treat them as QuickFix: the same
            report, assignment, and verification steps, with a shorter expected handling path.
            Eligibility and categories are configured by administrators.
          </p>
          <p className="mt-4 pt-4 border-t border-border/70 text-xs">
            ClassFix does not promise a guaranteed repair time. Completion depends on staffing,
            parts, and campus operations outside this software.
          </p>
        </div>
      </Container>
    </section>
  );
}
