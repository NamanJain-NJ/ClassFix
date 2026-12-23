"use client";

import { Moon, Sun } from "lucide-react";
import { useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { getServerTheme, getTheme, subscribeToTheme, toggleTheme } from "@/lib/theme";

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribeToTheme, getTheme, getServerTheme) === "dark";

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="size-11"
      aria-label="Dark mode"
      aria-pressed={dark}
      onClick={toggleTheme}
    >
      <Moon className="dark:hidden" aria-hidden="true" />
      <Sun className="hidden dark:block" aria-hidden="true" />
    </Button>
  );
}
