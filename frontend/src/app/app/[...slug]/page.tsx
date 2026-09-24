import { notFound } from "next/navigation";
import { DashboardPage } from "@/components/app/dashboard-page";
import { UnimplementedFeature } from "@/components/app/unimplemented-feature";
import { APP_NAV_ITEMS } from "@/lib/nav/app-nav";

type AppSectionPageProps = {
  params: Promise<{ slug: string[] }>;
};

export default async function AppSectionPage({ params }: AppSectionPageProps) {
  const { slug } = await params;
  const href = `/app/${slug.join("/")}`;
  const item = APP_NAV_ITEMS.find((entry) => entry.href === href);
  if (!item) {
    notFound();
  }

  return (
    <DashboardPage title={item.label} description={item.description}>
      <UnimplementedFeature title={item.label} summary={`${item.description}.`} />
    </DashboardPage>
  );
}
