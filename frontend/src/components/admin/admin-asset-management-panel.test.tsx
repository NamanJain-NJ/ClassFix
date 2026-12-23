import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AdminAssetManagementPanel } from "@/components/admin/admin-asset-management-panel";
import type { ClassroomAssetRecord } from "@/lib/admin/types";

vi.mock("@/lib/api", () => ({
  apiFetch: vi.fn(),
  ensureCsrfCookie: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("@/lib/notify", () => ({
  notify: vi.fn(),
}));

import { apiFetch } from "@/lib/api";
import { notify } from "@/lib/notify";

const mockAssets: ClassroomAssetRecord[] = [
  {
    id: 1,
    classroomId: 10,
    classroomCode: "205",
    classroomLabel: "Room 205",
    assetType: "Air Conditioner",
    identifier: "AC-205-1",
    status: "ACTIVE",
    createdAt: "2026-09-01T10:00:00Z",
  },
  {
    id: 2,
    classroomId: 10,
    classroomCode: "205",
    classroomLabel: "Room 205",
    assetType: "Projector",
    identifier: "PRJ-205-1",
    status: "RETIRED",
    createdAt: "2026-09-02T10:00:00Z",
  },
];

describe("AdminAssetManagementPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders asset inventory metrics and records", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockAssets,
    } as Response);

    render(<AdminAssetManagementPanel />);

    await waitFor(() => {
      expect(screen.getByText("AC-205-1")).toBeDefined();
      expect(screen.getByText("PRJ-205-1")).toBeDefined();
    });

    expect(screen.getByText("Total Inventory")).toBeDefined();
    expect(screen.getByText("Active Equipment")).toBeDefined();
    expect(screen.getByText("Retired Equipment")).toBeDefined();
  });

  it("shows each asset type once and keeps separate classroom records", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      json: async () => [
        ...mockAssets,
        { ...mockAssets[0], id: 3, classroomId: 11, classroomCode: "206", classroomLabel: "Room 206", identifier: "AC-206-1", assetType: "air conditioner" },
      ],
    } as Response);

    render(<AdminAssetManagementPanel />);

    const group = await screen.findByText("Air Conditioner");
    expect(screen.getAllByText(/^air conditioner$/i)).toHaveLength(1);
    expect(screen.getByText("2 items")).toBeVisible();
    expect(group.closest("details")).not.toHaveAttribute("open");

    fireEvent.click(group);

    expect(group.closest("details")).toHaveAttribute("open");
    expect(screen.getByRole("table", { name: "Air Conditioner inventory" })).toBeVisible();
    expect(screen.getByText("AC-205-1")).toBeVisible();
    expect(screen.getByText("AC-206-1")).toBeVisible();
  });

  it("filters assets by status", async () => {
    vi.mocked(apiFetch).mockResolvedValueOnce({
      ok: true,
      json: async () => mockAssets,
    } as Response);

    render(<AdminAssetManagementPanel />);

    await waitFor(() => {
      expect(screen.getByText("AC-205-1")).toBeDefined();
    });

    // Select "Retired Only"
    const statusSelect = screen.getByLabelText(/Filter assets by status/i);
    fireEvent.change(statusSelect, { target: { value: "RETIRED" } });

    expect(screen.queryByText("AC-205-1")).toBeNull();
    expect(screen.getByText("PRJ-205-1")).toBeDefined();
  });

  it("toggles asset status", async () => {
    vi.mocked(apiFetch)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => mockAssets,
      } as Response) // load
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({ ...mockAssets[0], status: "RETIRED" }),
      } as Response) // patch
      .mockResolvedValueOnce({
        ok: true,
        json: async () => [{ ...mockAssets[0], status: "RETIRED" }, mockAssets[1]],
      } as Response); // reload

    render(<AdminAssetManagementPanel />);

    await waitFor(() => {
      expect(screen.getByText("AC-205-1")).toBeDefined();
    });

    fireEvent.click(screen.getByText("Air Conditioner"));
    const retireBtn = screen.getByRole("button", { name: "Retire" });
    fireEvent.click(retireBtn);

    // Confirmation dialog appears
    expect(screen.getByText(/Retire Asset AC-205-1\?/i)).toBeDefined();

    const confirmBtn = screen.getByRole("button", { name: "Retire Asset" });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(notify).toHaveBeenCalledWith(
        expect.objectContaining({
          title: expect.stringContaining("Retired"),
          tone: "success",
        })
      );
    });
  });
});

