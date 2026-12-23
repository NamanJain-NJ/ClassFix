import { Wrench } from "lucide-react";

export function BrandMark() {
  return (
    <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground shadow-xs">
      <Wrench className="size-[18px]" aria-hidden="true" />
    </span>
  );
}
