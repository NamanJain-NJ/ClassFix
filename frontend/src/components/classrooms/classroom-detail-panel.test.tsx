import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ClassroomDetailPanel } from "@/components/classrooms/classroom-detail-panel";
import { apiFetch } from "@/lib/api";
import type { ClassroomDetail } from "@/lib/classrooms/types";

const { replace } = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace }) }));

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn(), ensureCsrfCookie: vi.fn() }));

const assignedCr = { userId: "10", displayName: "CR Section A", email: "cr.a@test.local" };
const room: ClassroomDetail = {
  id: "1", code: "205", label: "Room 205", building: null, floor: null, active: true,
  qr: null, sectionAssignments: [], classRepresentatives: [assignedCr], assets: [],
};
const candidatesPath = "/api/admin/classrooms/assignable-crs";

beforeEach(() => {
  vi.mocked(apiFetch).mockReset();
  replace.mockClear();
});

it("loads eligible CRs from the older backend and submits the selected account", async () => {
  vi.mocked(apiFetch).mockImplementation(async (url) => {
    if (url === candidatesPath) return new Response(null, { status: 400 });
    if (url === "/api/admin/users?role=CR&status=ACTIVE") {
      return Response.json([
        { ...assignedCr, id: "10", role: "CR", status: "ACTIVE" },
        { id: "11", displayName: "CR Section B", email: "cr.b@test.local", role: "CR", status: "ACTIVE" },
        { id: "12", displayName: "Inactive CR", email: "disabled@test.local", role: "CR", status: "DISABLED" },
      ]);
    }
    return Response.json(url === "/api/admin/sections" ? [] : room);
  });

  render(<ClassroomDetailPanel classroomId="1" />);
  const select = await screen.findByRole("combobox", { name: "Assign CR" });
  await within(select).findByRole("option", { name: /CR Section B/ });
  expect(within(select).getAllByRole("option")).toHaveLength(2);

  fireEvent.change(select, { target: { value: "11" } });
  fireEvent.click(screen.getByRole("button", { name: "Assign CR" }));
  await vi.waitFor(() => expect(apiFetch).toHaveBeenCalledWith("/api/admin/classrooms/1/crs", {
    method: "POST", body: JSON.stringify({ userId: 11 }),
  }));
});

it("shows a load error and retries without falling back after an authorization failure", async () => {
  let canLoadCrs = false;
  vi.mocked(apiFetch).mockImplementation(async (url) => {
    if (url === candidatesPath) {
      return canLoadCrs ? Response.json([assignedCr]) : new Response(null, { status: 403 });
    }
    return Response.json(url === "/api/admin/sections" ? [] : room);
  });

  render(<ClassroomDetailPanel classroomId="1" />);
  expect(await screen.findByRole("alert")).toHaveTextContent("Could not load Class Representatives.");
  expect(vi.mocked(apiFetch).mock.calls.map(([url]) => url))
    .not.toContain("/api/admin/users?role=CR&status=ACTIVE");

  canLoadCrs = true;
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByRole("option", { name: "No additional active CRs" });
  expect(screen.getByRole("button", { name: "Assign CR" })).toBeDisabled();
});


it("requires confirmation and shows why a classroom with tickets cannot be deleted", async () => {
  vi.mocked(apiFetch).mockImplementation(async (url, init) => {
    if (init?.method === "DELETE") {
      return Response.json({ error: "classroom_has_tickets" }, { status: 409 });
    }
    return Response.json(url === "/api/admin/classrooms/1" ? room : []);
  });

  render(<ClassroomDetailPanel classroomId="1" canDelete />);
  fireEvent.click(await screen.findByRole("button", { name: "Delete classroom" }));
  const dialog = await screen.findByRole("dialog", { name: "Delete classroom 205?" });
  expect(vi.mocked(apiFetch).mock.calls.some(([, init]) => init?.method === "DELETE")).toBe(false);
  fireEvent.click(within(dialog).getByRole("button", { name: "Delete permanently" }));
  expect(await within(dialog).findByRole("alert")).toHaveTextContent("This classroom has ticket history.");
  expect(replace).not.toHaveBeenCalled();
});

it("returns the administrator to the classroom list after confirmed deletion", async () => {
  vi.mocked(apiFetch).mockImplementation(async (url, init) => {
    if (init?.method === "DELETE") return new Response(null, { status: 204 });
    return Response.json(url === "/api/admin/classrooms/1" ? room : []);
  });

  render(<ClassroomDetailPanel classroomId="1" canDelete />);
  fireEvent.click(await screen.findByRole("button", { name: "Delete classroom" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete permanently" }));
  await waitFor(() => expect(replace).toHaveBeenCalledWith("/app/classrooms"));
});
