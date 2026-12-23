"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { getServerTheme, getTheme, subscribeToTheme } from "@/lib/theme";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

export function AppProviders({ children }: { children: ReactNode }) {
  const theme = useSyncExternalStore(subscribeToTheme, getTheme, getServerTheme);

  return (
    <TooltipProvider delay={200}>
      {children}
      <Toaster theme={theme} />
    </TooltipProvider>
  );
}
