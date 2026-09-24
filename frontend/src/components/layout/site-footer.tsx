import Link from "next/link";
import { Container } from "@/components/layout/container";
import { footerLinks, siteName, siteTagline } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-card">
      <Container className="grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <p className="font-semibold">{siteName}</p>
          <p className="mt-2 max-w-sm text-sm leading-6 text-muted-foreground">{siteTagline}</p>
        </div>
        <nav aria-label="Footer">
          <p className="text-sm font-medium">Navigation</p>
          <ul className="mt-3 grid gap-2 text-sm text-muted-foreground">
            {footerLinks.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className="hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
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
