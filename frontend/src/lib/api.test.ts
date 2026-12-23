import { afterEach, expect, it, vi } from "vitest";
import { apiFetch } from "@/lib/api";
import { uploadTicketPhoto } from "@/lib/tickets/photo-api";

afterEach(() => vi.unstubAllGlobals());

it("lets the browser set the multipart boundary for attachment uploads", async () => {
  const fetchMock = vi.fn<typeof fetch>();
  fetchMock.mockResolvedValue(new Response(null, { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);
  const photo = new FormData();
  photo.append("file", new File(["photo bytes"], "report.png", { type: "image/png" }));

  await apiFetch("/api/tickets/1/attachments", { method: "POST", body: photo });

  const request = fetchMock.mock.calls[0][1];
  expect(request?.body).toBe(photo);
  expect(new Headers(request?.headers).has("Content-Type")).toBe(false);
});

it("continues to set the content type for JSON requests", async () => {
  const fetchMock = vi.fn<typeof fetch>();
  fetchMock.mockResolvedValue(new Response(null, { status: 201 }));
  vi.stubGlobal("fetch", fetchMock);

  await apiFetch("/api/tickets", { method: "POST", body: JSON.stringify({ classroomId: "1" }) });

  expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get("Content-Type")).toBe("application/json");
});

it("reports a failed photo upload if the server saves metadata without making the image available", async () => {
  const fetchMock = vi.fn<typeof fetch>();
  fetchMock
    .mockResolvedValueOnce(new Response(null, { status: 200 }))
    .mockResolvedValueOnce(Response.json({ id: "10" }, { status: 201 }))
    .mockResolvedValueOnce(new Response(null, { status: 404 }));
  vi.stubGlobal("fetch", fetchMock);

  const file = new File(["photo bytes"], "report.png", { type: "image/png" });
  await expect(uploadTicketPhoto("1", file)).rejects.toThrow("did not make the photo available");
  expect(fetchMock).toHaveBeenLastCalledWith(
    "/api/tickets/1/attachments/10",
    expect.objectContaining({ method: "HEAD" }),
  );
});
