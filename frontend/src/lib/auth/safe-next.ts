export function safeNextPath(value: string | null | undefined): string {
  if (!value) {
    return "/app";
  }
  if (/^\/report\/[A-Za-z0-9_-]{16,64}$/.test(value) || /^\/app\/tickets\/[1-9][0-9]{0,18}$/.test(value)) {
    return value;
  }
  return "/app";
}
