import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { EmptyState, ErrorState, LoadingState } from "@/components/feedback/states";
import { ConfirmationDialog } from "@/components/feedback/confirmation-dialog";
import { StatusBadge } from "@/components/ui/status-badge";
import { DataPagination } from "@/components/ui/data-pagination";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardTitle } from "@/components/ui/card";

describe("feedback states", () => {
  it("renders an empty state title and description", () => {
    render(<EmptyState title="No tickets" description="None are loaded." />);
    expect(screen.getByRole("heading", { name: "No tickets" })).toBeInTheDocument();
    expect(screen.getByText("None are loaded.")).toBeInTheDocument();
  });

  it("exposes a retry action on error", async () => {
    const onRetry = vi.fn();
    const user = userEvent.setup();
    render(<ErrorState description="The list could not be loaded." onRetry={onRetry} />);
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("announces loading to assistive tech", () => {
    render(<LoadingState label="Loading tickets" />);
    expect(screen.getByRole("status")).toHaveTextContent("Loading tickets");
  });
});

describe("status badge", () => {
  it("labels the ticket status", () => {
    render(<StatusBadge status="IN_PROGRESS" />);
    expect(screen.getByLabelText("Status: In progress")).toHaveTextContent("In progress");
  });
});

describe("primitives", () => {
  it("renders a button and input", () => {
    render(
      <div>
        <Button type="button">Save</Button>
        <Input aria-label="Classroom" />
        <Badge>Open</Badge>
        <Card>
          <CardTitle>Card</CardTitle>
        </Card>
      </div>,
    );
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
    expect(screen.getByLabelText("Classroom")).toBeInTheDocument();
    expect(screen.getByText("Open")).toBeInTheDocument();
    expect(screen.getByText("Card")).toBeInTheDocument();
  });
});

describe("data pagination", () => {
  it("disables previous on the first page", async () => {
    const onPageChange = vi.fn();
    const user = userEvent.setup();
    render(<DataPagination page={1} pageSize={10} totalItems={35} onPageChange={onPageChange} />);
    expect(screen.getByRole("button", { name: "Previous" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Next" }));
    expect(onPageChange).toHaveBeenCalledWith(2);
  });

  it("hides when there is a single page", () => {
    const { container } = render(
      <DataPagination page={1} pageSize={10} totalItems={4} onPageChange={() => undefined} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});

describe("confirmation dialog", () => {
  it("calls onConfirm", async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(
      <ConfirmationDialog
        open
        onOpenChange={() => undefined}
        title="Close ticket"
        description="This is a confirmation example."
        onConfirm={onConfirm}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Confirm" }));
    expect(onConfirm).toHaveBeenCalledOnce();
  });
});
