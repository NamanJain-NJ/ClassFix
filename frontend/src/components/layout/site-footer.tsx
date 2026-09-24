import Link from "next/link";
import { Container } from "@/components/layout/container";
import { footerLinks, siteName, siteTagline } from "@/lib/site";

export function SiteFooter() {
  const platformLinks = footerLinks.filter((l) =>
    ["/#problem", "/#how-it-works", "/#services", "/#roles"].includes(l.href),
  );
  const portalLinks = footerLinks.filter((l) =>
    ["/access", "/status", "/contact"].includes(l.href),
  );
  const legalLinks = footerLinks.filter((l) =>
    ["/privacy", "/terms"].includes(l.href),
  );

  return (
    <footer className="mt-auto border-t border-border/80 bg-card">
      <Container className="grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        {/* Col 1: Identity & Operations Badge */}
        <div className="space-y-4">
          <div className="flex items-center gap-2.5 font-bold text-foreground tracking-tight">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground text-xs font-black shadow-xs">
              CF
            </div>
            <span className="text-lg font-bold">{siteName}</span>
          </div>
          <p className="text-sm leading-relaxed text-muted-foreground">{siteTagline}</p>
          <div className="flex items-center gap-2 rounded-lg border border-border/80 bg-background/80 p-3 text-xs text-muted-foreground shadow-2xs">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse shrink-0" />
            <div>
              <span className="font-semibold text-foreground block">Campus Operations Live</span>
              <span>Classroom Facility Network</span>
            </div>
          </div>
        </div>

        {/* Col 2: Platform Architecture */}
        <div>
          <p className="text-sm font-bold text-foreground uppercase tracking-wider">Platform Guide</p>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            {platformLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="font-medium hover:text-primary transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Col 3: Workspaces & Access */}
        <div>
          <p className="text-sm font-bold text-foreground uppercase tracking-wider">Access &amp; Services</p>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            {portalLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="font-medium hover:text-primary transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        {/* Col 4: Campus Governance & Policies */}
        <div>
          <p className="text-sm font-bold text-foreground uppercase tracking-wider">Policies &amp; Support</p>
          <ul className="mt-4 space-y-2.5 text-sm text-muted-foreground">
            {legalLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="font-medium hover:text-primary transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs leading-relaxed text-muted-foreground/80 border-t border-border/70 pt-3">
            Account and support channels are published by the campus administrator.
          </p>
        </div>
      </Container>

      {/* Bottom Bar */}
      <div className="border-t border-border/80 bg-background/50">
        <Container className="flex flex-col gap-2.5 py-5 text-xs font-medium text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {siteName} · Classroom Operations Software</p>
          <p className="text-muted-foreground/80">Authorized campus deployment · Not an official university website</p>
        </Container>
      </div>
    </footer>
  );
}
