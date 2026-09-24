import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { TicketIssueForm } from "@/components/tickets/ticket-issue-form";
import type { ClassroomSummary, QuickFixCategory } from "@/lib/tickets/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  ensureCsrfCookie: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/notify", () => ({
  notify: vi.fn(),
}));

import { apiFetch } from "@/lib/api";

const mockClassrooms: ClassroomSummary[] = [
  {
    id: "101",
    code: "205",
    label: "Classroom 205",
    building: "Academic Block",
    floor: "2",
    active: true,
    departmentName: "School of Computer Applications",
    programName: "MCA",
    yearLabel: "First Year",
    sectionName: "A",
  },
  {
    id: "102",
    code: "206",
    label: "Classroom 206",
    building: "Academic Block",
    floor: "2",
    active: true,
    departmentName: "School of Computer Applications",
    programName: "MCA",
    yearLabel: "First Year",
    sectionName: "B",
  },
];

const mockCategories: QuickFixCategory[] = [
  { code: "AC", label: "AC" },
  { code: "FAN", label: "Fan" },
  { code: "SMART_BOARD", label: "Smart Board" },
  { code: "PROJECTOR", label: "Projector" },
  { code: "TABLE_SWITCH", label: "Table Switch" },
  { code: "LIGHT", label: "Light" },
  { code: "FURNITURE", label: "Furniture" },
  { code: "ELECTRICAL", label: "Electrical" },
  { code: "OTHER", label: "Other" },
];

describe("TicketIssueForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiFetch).mockImplementation((path) => {
      if (typeof path === "string" && path.includes("/assets")) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve([
              { id: "asset-1", assetType: "SMART_BOARD", identifier: "SB-205-01", status: "ACTIVE" },
              { id: "asset-2", assetType: "AC", identifier: "AC-205-01", status: "ACTIVE" },
            ]),
        } as Response);
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ id: "99" }),
      } as Response);
    });
  });

  it("renders classroom, academic context (department, program, section), and categories", async () => {
    render(<TicketIssueForm classrooms={mockClassrooms} categories={mockCategories} />);

    expect(screen.getByText("School of Computer Applications")).toBeInTheDocument();
    expect(screen.getByText("MCA (First Year)")).toBeInTheDocument();
    expect(screen.getByText("Section A")).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "AC" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Smart Board" })).toBeInTheDocument();
    expect(screen.getByRole("option", { name: "Table Switch" })).toBeInTheDocument();
  });

  it("loads and displays registered classroom assets in the asset dropdown", async () => {
    render(<TicketIssueForm classrooms={mockClassrooms} categories={mockCategories} />);

    await waitFor(() => {
      expect(screen.getByRole("option", { name: "SB-205-01 (SMART_BOARD)" })).toBeInTheDocument();
      expect(screen.getByRole("option", { name: "AC-205-01 (AC)" })).toBeInTheDocument();
    });
  });

  it("shows locked room banner when lockedClassroomId is provided", () => {
    render(
      <TicketIssueForm
        classrooms={mockClassrooms}
        lockedClassroomId="101"
        categories={mockCategories}
      />,
    );

    expect(screen.getByText("205 · Classroom 205")).toBeInTheDocument();
    expect(screen.getByText("Classroom locked from QR code or room link.")).toBeInTheDocument();
  });

  it("submits ticket with chosen asset, category, priority, and description", async () => {
    render(<TicketIssueForm classrooms={mockClassrooms} categories={mockCategories} />);

    await waitFor(() => {
      expect(screen.getByRole("option", { name: "SB-205-01 (SMART_BOARD)" })).toBeInTheDocument();
    });

    const assetSelect = screen.getByLabelText(/Affected Asset/i);
    fireEvent.change(assetSelect, { target: { value: "asset-1" } });

    const descInput = screen.getByLabelText(/Issue Description/i);
    fireEvent.change(descInput, { target: { value: "Smart board touch calibration is off" } });

    const submitBtn = screen.getByRole("button", { name: /Submit report/i });
    fireEvent.click(submitBtn);

    // Confirmation dialog appears
    const confirmBtn = screen.getByRole("button", { name: /Confirm submission/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(apiFetch).toHaveBeenCalledWith(
        "/api/tickets",
        expect.objectContaining({
          method: "POST",
          body: expect.stringContaining('"assetId":"asset-1"'),
        }),
      );
    });
  });
});

