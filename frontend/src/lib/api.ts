export function getApiBaseUrl(): string {
  return "";
}

export function apiUrl(path: string): string {
  const base = getApiBaseUrl();
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
}

export function backendOrigin(): string {
  if (process.env.NODE_ENV === "development" && process.env.CLASSFIX_DEV_API_ORIGIN) {
    return process.env.CLASSFIX_DEV_API_ORIGIN;
  }
  return process.env.CLASSFIX_API_ORIGIN ?? "http://localhost:8080";
}

export function readBrowserCookie(name: string): string | undefined {
  if (typeof document === "undefined") {
    return undefined;
  }
  const prefix = `${name}=`;
  const found = document.cookie.split("; ").find((part) => part.startsWith(prefix));
  if (!found) {
    return undefined;
  }
  return decodeURIComponent(found.slice(prefix.length));
}

export async function apiFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const headers = new Headers(init.headers);
  const method = (init.method ?? "GET").toUpperCase();
  if (method !== "GET" && method !== "HEAD") {
    const csrf = readBrowserCookie("XSRF-TOKEN");
    if (csrf) {
      headers.set("X-XSRF-TOKEN", csrf);
    }
    if (!headers.has("Content-Type") && init.body && !(init.body instanceof FormData)) {
      headers.set("Content-Type", "application/json");
    }
  }
  headers.set("Accept", "application/json");
  return fetch(apiUrl(path), {
    ...init,
    method,
    headers,
    credentials: "include",
    cache: "no-store",
  });
}

export async function ensureCsrfCookie(): Promise<void> {
  await apiFetch("/api/auth/csrf");
}
