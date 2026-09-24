import type { ReactNode } from "react";
import { PageHeader } from "@/components/app/page-header";
import { cn } from "@/lib/utils";

export type DashboardPageProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
};

export function DashboardPage({ title, description, actions, children, className }: DashboardPageProps) {
  return (
    <div className={cn("flex flex-col gap-6", className)}>
      <PageHeader title={title} description={description} actions={actions} />
      {children}
    </div>
  );
}
