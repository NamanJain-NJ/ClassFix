import { apiFetch, ensureCsrfCookie } from "@/lib/api";

export async function uploadTicketPhoto(ticketId: string, file: File): Promise<void> {
  await ensureCsrfCookie();
  const attachmentsPath = `/api/tickets/${encodeURIComponent(ticketId)}/attachments`;
  const body = new FormData();
  body.append("file", file);

  const upload = await apiFetch(attachmentsPath, { method: "POST", body });
  if (!upload.ok) {
    const error = await upload.json().catch(() => null);
    throw new Error(error?.message || "The photo could not be uploaded.");
  }

  const attachment = (await upload.json()) as { id: string };
  const preview = await apiFetch(`${attachmentsPath}/${encodeURIComponent(attachment.id)}`, { method: "HEAD" });
  if (!preview.ok || !preview.headers.get("content-type")?.startsWith("image/")) {
    throw new Error("The server did not make the photo available. Contact your administrator before retrying.");
  }
}
