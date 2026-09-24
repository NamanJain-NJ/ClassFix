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
      <main id="main-content" className="flex-1 py-12">
        <Container className="max-w-3xl">
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          <div className="mt-6 space-y-4 text-base leading-7 text-muted-foreground">{children}</div>
        </Container>
      </main>
    </SiteShell>
  );
}
