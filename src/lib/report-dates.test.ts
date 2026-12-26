import { describe, expect, it } from "vitest";
import { resolveDatePreset } from "@/lib/report-dates";

describe("resolveDatePreset", () => {
  it("uses April-March financial year for this_year and previous_year", () => {
    const dec = new Date("2026-12-26T04:00:00Z");
    expect(resolveDatePreset("this_year", dec)).toEqual({
      from: "2026-04-01",
      to: "2027-03-31",
    });
    expect(resolveDatePreset("previous_year", dec)).toEqual({
      from: "2025-04-01",
      to: "2026-03-31",
    });

    const feb = new Date("2026-02-15T04:00:00Z");
    expect(resolveDatePreset("this_year", feb)).toEqual({
      from: "2025-04-01",
      to: "2026-03-31",
    });
  });

  it("computes this_month and previous_month", () => {
    const dec = new Date("2026-12-26T04:00:00Z");
    expect(resolveDatePreset("this_month", dec)).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(resolveDatePreset("previous_month", dec)).toEqual({
      from: "2026-11-01",
      to: "2026-11-30",
    });
  });
});
