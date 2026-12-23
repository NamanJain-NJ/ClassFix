import { FaqSection } from "@/components/landing/faq-section";
import { HeroSection } from "@/components/landing/hero-section";
import { ProblemSolutionSection } from "@/components/landing/problem-solution-section";
import { QuickFixSection } from "@/components/landing/quickfix-section";
import { RolesSection } from "@/components/landing/roles-section";
import { SecuritySection } from "@/components/landing/security-section";
import { ServicesSection } from "@/components/landing/services-section";
import { WorkflowSection } from "@/components/landing/workflow-section";
import { SiteShell } from "@/components/layout/site-shell";

export default function Home() {
  return (
    <SiteShell>
      <main id="main-content" className="flex-1">
        <HeroSection />
        <ProblemSolutionSection />
        <WorkflowSection />
        <QuickFixSection />
        <ServicesSection />
        <RolesSection />
        <SecuritySection />
        <FaqSection />
      </main>
    </SiteShell>
  );
}
