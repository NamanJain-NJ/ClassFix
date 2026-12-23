const storageKey = "classfix-theme";
const systemQuery = "(prefers-color-scheme: dark)";
const themeChange = "classfix-theme-change";

function applyTheme(key: string, query: string) {
  let preference: string | null = null;
  try {
    preference = localStorage.getItem(key);
  } catch {
    // Storage can be unavailable in restricted browsing contexts.
  }

  const dark = preference === "dark" || (preference !== "light" && window.matchMedia?.(query)?.matches === true);
  document.documentElement.classList.toggle("dark", dark);
}

export const themeScript = `(${applyTheme.toString()})(${JSON.stringify(storageKey)}, ${JSON.stringify(systemQuery)});`;

export function getTheme() {
  return document.documentElement.classList.contains("dark") ? "dark" : "light";
}

export function getServerTheme() {
  return "light" as const;
}

export function toggleTheme() {
  const dark = getTheme() === "light";
  document.documentElement.classList.toggle("dark", dark);
  try {
    localStorage.setItem(storageKey, dark ? "dark" : "light");
  } catch {
    // Keep the current page usable without storage.
  }
  window.dispatchEvent(new Event(themeChange));
}

export function subscribeToTheme(listener: () => void) {
  const media = window.matchMedia?.(systemQuery);
  function refresh() {
    applyTheme(storageKey, systemQuery);
    listener();
  }

  media?.addEventListener("change", refresh);
  window.addEventListener("storage", refresh);
  window.addEventListener(themeChange, listener);
  return () => {
    media?.removeEventListener("change", refresh);
    window.removeEventListener("storage", refresh);
    window.removeEventListener(themeChange, listener);
  };
}
