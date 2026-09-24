import { describe, expect, it, vi } from "vitest";
import { getCurrentSession } from "@/lib/auth/session";

vi.mock("next/headers", () => ({
  cookies: async () => ({
    getAll: () => [],
  }),
}));

describe("getCurrentSession", () => {
  it("does not invent a user when no session cookie is present", async () => {
    await expect(getCurrentSession()).resolves.toBeNull();
  });
});
