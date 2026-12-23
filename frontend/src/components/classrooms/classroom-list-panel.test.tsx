import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ClassroomListPanel } from "@/components/classrooms/classroom-list-panel";
import { apiFetch } from "@/lib/api";

vi.mock("@/lib/api", () => ({ apiFetch: vi.fn(), ensureCsrfCookie: vi.fn() }));

it("submits a new classroom, section, and CR together", async () => {
  vi.mocked(apiFetch).mockImplementation(async (url) =>
    Response.json(url === "/api/admin/classrooms/programs"
      ? [{ id: "1", code: "MCA", name: "Computer Applications" }]
      : []),
  );
  render(<ClassroomListPanel />);
  fireEvent.change(await screen.findByLabelText("Room code"), { target: { value: "210" } });
  fireEvent.change(screen.getByLabelText("Label"), { target: { value: "Classroom 210" } });
  fireEvent.change(screen.getByLabelText("Section allotment"), { target: { value: "new" } });
  await screen.findByRole("option", { name: /Computer Applications/ });
  fireEvent.change(screen.getByLabelText("Program"), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText("Year"), { target: { value: "First Year" } });
  fireEvent.change(screen.getByLabelText("Section name"), { target: { value: "F" } });
  fireEvent.change(screen.getByLabelText("New Class Representatives"), { target: { value: "1" } });
  fireEvent.change(screen.getByLabelText("Full name"), { target: { value: "CR Section F" } });
  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "cr.f@test.local" } });
  fireEvent.change(screen.getByLabelText("Initial password"), { target: { value: "test-password" } });
  fireEvent.click(screen.getByRole("button", { name: "Create classroom" }));

  await waitFor(() => expect(apiFetch).toHaveBeenCalledWith("/api/admin/classrooms/setup", {
    method: "POST",
    body: JSON.stringify({
      code: "210", label: "Classroom 210", active: true,
      newSection: { yearLabel: "First Year", name: "F", programId: 1 },
      newCrs: [{ displayName: "CR Section F", email: "cr.f@test.local", password: "test-password" }],
    }),
  }));
});

it("lets an administrator create a program and assign two new CRs", async () => {
  vi.mocked(apiFetch).mockImplementation(async (url) =>
    Response.json(url === "/api/admin/classrooms/departments"
      ? [{ id: "4", code: "CA", name: "Computer Applications" }]
      : []),
  );
  render(<ClassroomListPanel canCreatePrograms />);
  fireEvent.change(await screen.findByLabelText("Room code"), { target: { value: "211" } });
  fireEvent.change(screen.getByLabelText("Label"), { target: { value: "Classroom 211" } });
  fireEvent.change(screen.getByLabelText("Section allotment"), { target: { value: "new" } });
  fireEvent.change(screen.getByLabelText("Program"), { target: { value: "new" } });
  await screen.findByRole("option", { name: /Computer Applications/ });
  fireEvent.change(screen.getByLabelText("Department"), { target: { value: "4" } });
  fireEvent.change(screen.getByLabelText("Program code"), { target: { value: "MDS" } });
  fireEvent.change(screen.getByLabelText("Program name"), { target: { value: "Master of Data Science" } });
  fireEvent.change(screen.getByLabelText("Year"), { target: { value: "First Year" } });
  fireEvent.change(screen.getByLabelText("Section name"), { target: { value: "A" } });
  fireEvent.change(screen.getByLabelText("New Class Representatives"), { target: { value: "2" } });

  const representatives = [
    { displayName: "First Representative", email: "first@test.local", password: "first-password" },
    { displayName: "Second Representative", email: "second@test.local", password: "second-password" },
  ];
  representatives.forEach((cr, index) => {
    const fields = within(screen.getByRole("group", { name: `Class Representative ${index + 1}` }));
    fireEvent.change(fields.getByLabelText("Full name"), { target: { value: cr.displayName } });
    fireEvent.change(fields.getByLabelText("Email"), { target: { value: cr.email } });
    fireEvent.change(fields.getByLabelText("Initial password"), { target: { value: cr.password } });
  });
  fireEvent.click(screen.getByRole("button", { name: "Create classroom" }));

  await waitFor(() => expect(apiFetch).toHaveBeenCalledWith("/api/admin/classrooms/setup", {
    method: "POST",
    body: JSON.stringify({
      code: "211", label: "Classroom 211", active: true,
      newSection: {
        yearLabel: "First Year", name: "A",
        newProgram: { departmentId: 4, code: "MDS", name: "Master of Data Science" },
      },
      newCrs: representatives,
    }),
  }));
});
