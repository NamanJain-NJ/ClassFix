export function safeNextPath(value: string | null | undefined): string {
  if (!value) {
    return "/app";
  }
  if (/^\/report\/[A-Za-z0-9_-]{16,64}$/.test(value)) {
    return value;
  }
  return "/app";
}
