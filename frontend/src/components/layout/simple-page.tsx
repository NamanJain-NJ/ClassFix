import { Container } from "@/components/layout/container";
import { SiteShell } from "@/components/layout/site-shell";

export function SimplePage({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <SiteShell>
      <main id="main-content" className="flex-1 py-12 sm:py-16">
        <Container className="max-w-2xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1 text-xs font-semibold text-primary">
            <span className="h-1.5 w-1.5 rounded-full bg-primary" />
            <span>CAMPUS FACILITIES &amp; ACCESS</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">{title}</h1>
          <div className="mt-6 space-y-4 text-base leading-7 text-muted-foreground">{children}</div>
        </Container>
      </main>
    </SiteShell>
  );
}
