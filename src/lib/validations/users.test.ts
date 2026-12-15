import { describe, expect, it } from "vitest";
import {
  createUserSchema,
  resetPasswordSchema,
  toggleUserActiveSchema,
} from "@/lib/validations/users";

describe("User Zod schemas", () => {
  it("validates and normalizes createUserSchema", () => {
    const parsed = createUserSchema.parse({
      name: "  Jane Doe ",
      email: "JANE@PHS.LK ",
      password: "Password123",
      role: "STAFF",
    });
    expect(parsed.name).toBe("Jane Doe");
    expect(parsed.email).toBe("jane@phs.lk");
    expect(parsed.role).toBe("STAFF");
  });

  it("rejects short passwords in createUserSchema and resetPasswordSchema", () => {
    expect(
      createUserSchema.safeParse({
        name: "Jane",
        email: "jane@phs.lk",
        password: "short",
        role: "ADMIN",
      }).success
    ).toBe(false);

    expect(
      resetPasswordSchema.safeParse({
        userId: "u1",
        newPassword: "123",
      }).success
    ).toBe(false);
  });

  it("validates toggleUserActiveSchema", () => {
    expect(
      toggleUserActiveSchema.safeParse({ userId: "u1", isActive: false }).success
    ).toBe(true);
  });
});
