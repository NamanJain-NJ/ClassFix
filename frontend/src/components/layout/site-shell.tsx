import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";

export function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="night-backdrop flex min-h-full flex-col">
      <SiteHeader />
      {children}
      <SiteFooter />
    </div>
  );
}
