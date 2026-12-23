import type { Metadata } from "next";
import "./globals.css";
import { themeScript } from "@/lib/theme";
import { siteName, siteTagline } from "@/lib/site";
import { AppProviders } from "@/components/providers";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: `${siteName} — ${siteTagline}`,
    template: `%s · ${siteName}`,
  },
  description:
    "ClassFix connects classroom reporting, coordinator dispatch, technician repair tracking, and verification in one campus workspace.",
  openGraph: {
    title: `${siteName} — A Smarter Way to Manage Classroom Maintenance`,
    description:
      "Report classroom issues, assign technicians, track repairs, and verify completed work.",
    type: "website",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning className="h-full scroll-smooth antialiased">
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
