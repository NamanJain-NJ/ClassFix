import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { LoginForm } from "@/components/auth/login-form";
import { apiFetch } from "@/lib/api";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/api", () => ({ apiFetch: vi.fn(), ensureCsrfCookie: vi.fn().mockResolvedValue(undefined) }));

it("fills the demo credentials and waits for explicit sign-in", async () => {
  vi.mocked(apiFetch).mockResolvedValueOnce(Response.json({ role: "ADMIN" }));
  render(<LoginForm />);

  fireEvent.change(screen.getByLabelText("Email"), { target: { value: "admin@classfix.local" } });
  fireEvent.click(screen.getByRole("button", { name: "Fill Maintenance Coordinator credentials" }));
  expect(screen.getByLabelText("Email")).toHaveValue("maintenance.coordinator@classfix.local");
  const password = screen.getByLabelText("Password");
  expect(password).toHaveValue("ClassFixDevOnly1");
  expect(password).toHaveAttribute("type", "password");
  fireEvent.click(screen.getByRole("button", { name: "Show password" }));
  expect(password).toHaveAttribute("type", "text");
  fireEvent.click(screen.getByRole("button", { name: "Hide password" }));
  expect(password).toHaveAttribute("type", "password");
  expect(password).toHaveValue("ClassFixDevOnly1");
  expect(apiFetch).not.toHaveBeenCalled();

  fireEvent.click(screen.getByRole("button", { name: "Sign in" }));

  await waitFor(() => {
    expect(apiFetch).toHaveBeenCalledWith("/api/auth/login", expect.objectContaining({ method: "POST" }));
  });
  const body = vi.mocked(apiFetch).mock.calls[0][1]?.body;
  expect(JSON.parse(String(body)).email).toBe("maintenance.coordinator@classfix.local");
  expect(await screen.findByRole("alert")).toHaveTextContent("This demo account has a different role");
});
