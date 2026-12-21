import { describe, expect, it } from "vitest";
import { calculateInvoiceTotals } from "@/lib/invoice-math";

describe("calculateInvoiceTotals", () => {
  it("matches the PHS sample invoice (3.00 x 2,400.00 + 18% VAT = 8,496.00)", () => {
    const result = calculateInvoiceTotals(
      [{ quantity: 3, rate: 2400, vatTreatment: "STANDARD" }],
      18
    );

    expect(result.subtotal).toBe("7200.00");
    expect(result.ssclAmount).toBe("0.00");
    expect(result.vatAmount).toBe("1296.00");
    expect(result.total).toBe("8496.00");
  });

  it("computes SSCL on subtotal and compounds VAT on (subtotal + sscl)", () => {
    const result = calculateInvoiceTotals(
      [{ quantity: 10, rate: 1000, vatTreatment: "STANDARD" }],
      18,
      undefined,
      { enabled: true, liablePct: 100, ssclRate: 2.5 }
    );

    // subtotal = 10,000.00, sscl = 250.00, vatBase = 10,250.00, vat = 1,845.00, total = 12,095.00
    expect(result.subtotal).toBe("10000.00");
    expect(result.ssclAmount).toBe("250.00");
    expect(result.vatAmount).toBe("1845.00");
    expect(result.total).toBe("12095.00");
  });

  it("does not apply VAT to EXEMPT or ZERO_RATED lines", () => {
    const result = calculateInvoiceTotals(
      [
        { quantity: 2, rate: 1000, vatTreatment: "EXEMPT" },
        { quantity: 1, rate: 500, vatTreatment: "ZERO_RATED" },
      ],
      18
    );

    expect(result.subtotal).toBe("2500.00");
    expect(result.vatAmount).toBe("0.00");
    expect(result.total).toBe("2500.00");
  });
});
