import { toast } from "sonner";

export type NotifyTone = "message" | "success" | "error" | "warning" | "info";

export type NotifyOptions = {
  title: string;
  description?: string;
  tone?: NotifyTone;
};

export function notify({ title, description, tone = "message" }: NotifyOptions): void {
  if (tone === "message") {
    toast(title, { description });
    return;
  }
  toast[tone](title, { description });
}
