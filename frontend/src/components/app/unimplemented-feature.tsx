import { Inbox } from "lucide-react";
import { EmptyState } from "@/components/feedback/states";

export type UnimplementedFeatureProps = {
  title: string;
  summary: string;
};

export function UnimplementedFeature({ title, summary }: UnimplementedFeatureProps) {
  return (
    <EmptyState
      icon={<Inbox className="size-6" aria-hidden />}
      title={`${title} is not available yet`}
      description={`${summary} This screen is layout only. It does not load records, and it is not a substitute for backend authorization.`}
    />
  );
}
