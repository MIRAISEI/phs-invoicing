import { describe, expect, it } from "vitest";
import { companyProfileSchema, vatRateSchema } from "@/lib/validations/company";

describe("Company & VAT Zod schemas", () => {
  it("validates companyProfileSchema", () => {
    const res = companyProfileSchema.safeParse({
      name: "Prestige Hospitality Supplies PVT LTD",
      vatRegNo: "228897043",
      address: "Colombo, Sri Lanka",
      defaultTerms: "Pay within 30 days",
      closingNote: "Thanks for your business.",
    });
    expect(res.success).toBe(true);
  });

  it("rejects out-of-range VAT rates", () => {
    expect(
      vatRateSchema.safeParse({ rate: -1, effectiveFrom: "2026-01-01" }).success
    ).toBe(false);
    expect(
      vatRateSchema.safeParse({ rate: 101, effectiveFrom: "2026-01-01" }).success
    ).toBe(false);
    expect(
      vatRateSchema.safeParse({ rate: 18, effectiveFrom: "2026-01-01" }).success
    ).toBe(true);
  });
});
