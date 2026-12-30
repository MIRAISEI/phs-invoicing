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

  it("applies percentage and flat line discounts before the bill discount", () => {
    const result = calculateInvoiceTotals(
      [
        {
          quantity: 2,
          rate: 100,
          vatTreatment: "STANDARD",
          discountType: "PERCENTAGE",
          discountValue: 10,
        },
        {
          quantity: 1,
          rate: 50,
          vatTreatment: "STANDARD",
          discountType: "FLAT",
          discountValue: 5,
        },
      ],
      18,
      { discountType: "FLAT", discountValue: 25 },
      { enabled: true, liablePct: 50, ssclRate: 2.5 }
    );

    expect(result.lines.map((line) => line.lineDiscount)).toEqual([
      "20.00",
      "5.00",
    ]);
    expect(result.linesSum).toBe("225.00");
    expect(result.discountAmount).toBe("25.00");
    expect(result.subtotal).toBe("200.00");
    expect(result.ssclAmount).toBe("2.50");
    expect(result.vatAmount).toBe("36.45");
    expect(result.total).toBe("238.95");
  });

  it("applies percentage bill discounts after flat line discounts", () => {
    const result = calculateInvoiceTotals(
      [
        {
          quantity: 3,
          rate: 20,
          vatTreatment: "STANDARD",
          discountType: "FLAT",
          discountValue: 5,
        },
      ],
      0,
      { discountType: "PERCENTAGE", discountValue: 10 }
    );

    expect(result.lines[0].lineDiscount).toBe("5.00");
    expect(result.linesSum).toBe("55.00");
    expect(result.discountAmount).toBe("5.50");
    expect(result.subtotal).toBe("49.50");
    expect(result.total).toBe("49.50");
  });

  it("uses the manual SSCL amount for manual categories", () => {
    const result = calculateInvoiceTotals(
      [{ quantity: 1, rate: 100, vatTreatment: "STANDARD" }],
      18,
      undefined,
      { enabled: true, liablePct: 0, ssclRate: 2.5, manualAmount: 42 }
    );

    expect(result.ssclAmount).toBe("42.00");
    expect(result.vatAmount).toBe("25.56");
    expect(result.total).toBe("167.56");
  });

  it("caps percentage discounts at the affected line or invoice total", () => {
    const result = calculateInvoiceTotals(
      [
        {
          quantity: 1,
          rate: 100,
          vatTreatment: "STANDARD",
          discountType: "PERCENTAGE",
          discountValue: 150,
        },
      ],
      18,
      { discountType: "PERCENTAGE", discountValue: 150 }
    );

    expect(result.lines[0].lineDiscount).toBe("100.00");
    expect(result.discountAmount).toBe("0.00");
    expect(result.subtotal).toBe("0.00");
    expect(result.total).toBe("0.00");
  });
});
