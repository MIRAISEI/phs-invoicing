import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  auth: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
    },
  },
}));

import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AuthError, requireAuth, requireRole } from "@/lib/rbac";

describe("RBAC guards", () => {
  it("throws 401 when session is missing", async () => {
    vi.mocked(auth).mockResolvedValueOnce(null as never);
    await expect(requireAuth()).rejects.toThrow(AuthError);
  });

  it("throws 403 when user role is not allowed", async () => {
    vi.mocked(auth).mockResolvedValueOnce({
      user: { id: "u1", role: "STAFF", twoFactorVerified: true },
    } as never);
    vi.mocked(prisma.user.findUnique).mockResolvedValueOnce({
      id: "u1",
      role: "STAFF",
      isActive: true,
      email: "staff@phs.lk",
      name: "Staff User",
    } as never);

    await expect(requireRole(["ADMIN"])).rejects.toThrow("Forbidden");
  });
});
