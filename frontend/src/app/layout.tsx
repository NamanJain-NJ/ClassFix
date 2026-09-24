import type { Metadata } from "next";
import { Source_Sans_3 } from "next/font/google";
import "./globals.css";
import { cn } from "@/lib/utils";
import { siteName, siteTagline } from "@/lib/site";
import { AppProviders } from "@/components/providers";

const sourceSans = Source_Sans_3({
  subsets: ["latin"],
  variable: "--font-sans",
});

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
  title: {
    default: `${siteName} — ${siteTagline}`,
    template: `%s · ${siteName}`,
  },
  description:
    "ClassFix connects classroom issue reporting, maintenance operations, and administrative monitoring in one platform.",
  openGraph: {
    title: `${siteName} — A Smarter Way to Manage Classroom Maintenance`,
    description:
      "Report classroom issues, track repairs, coordinate with maintenance staff, and verify completed work.",
    type: "website",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      data-scroll-behavior="smooth"
      className={cn(sourceSans.variable, "h-full scroll-smooth antialiased")}
    >
      <body className="flex min-h-full flex-col bg-background font-sans text-foreground">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
