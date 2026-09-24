import Link from "next/link";
import { Container } from "@/components/layout/container";
import { footerLinks, siteName, siteTagline } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border/80 bg-card">
      <Container className="grid gap-8 py-12 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <div className="flex items-center gap-2 font-bold text-foreground tracking-tight">
            <div className="flex h-6 w-6 items-center justify-center rounded bg-primary text-primary-foreground text-xs font-black">
              CF
            </div>
            <span className="text-base">{siteName}</span>
          </div>
          <p className="mt-2.5 max-w-sm text-sm leading-relaxed text-muted-foreground">{siteTagline}</p>
          <span className="mt-4 inline-block rounded-md bg-muted px-2.5 py-1 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
            Campus Operations Network
          </span>
        </div>
        <nav aria-label="Footer">
          <p className="text-sm font-bold text-foreground">Navigation</p>
          <ul className="mt-3 grid gap-2 text-sm text-muted-foreground">
            {footerLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="hover:text-primary transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div>
          <p className="text-sm font-medium">Contact</p>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Account and support channels will be published by the campus administrator. This site
            does not list an unverified email address.
          </p>
        </div>
      </Container>
      <div className="border-t border-border">
        <Container className="flex flex-col gap-2 py-4 text-xs text-muted-foreground sm:flex-row sm:justify-between">
          <p>{siteName}</p>
          <p>Classroom operations software. Not an official university portal.</p>
        </Container>
      </div>
    </footer>
  );
}
