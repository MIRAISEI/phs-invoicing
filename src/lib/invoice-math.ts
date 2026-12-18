import Decimal from "decimal.js";

Decimal.set({ rounding: Decimal.ROUND_HALF_UP });

export type DiscountType = "PERCENTAGE" | "FLAT";

export type InvoiceMathLine = {
  quantity: number | string;
  rate: number | string;
  vatTreatment: "STANDARD" | "EXEMPT" | "ZERO_RATED";
  discountType?: DiscountType | null;
  discountValue?: number | string | null;
};

export type BillDiscount = {
  discountType?: DiscountType | null;
  discountValue?: number | string | null;
};

export function calculateInvoiceTotals(
  lines: InvoiceMathLine[],
  vatRatePercent: number | string,
  billDiscount?: BillDiscount
) {
  const ratePct = new Decimal(vatRatePercent || 0);
  let subtotal = new Decimal(0);
  let taxableSubtotal = new Decimal(0);

  const computedLines = lines.map((line) => {
    const qty = new Decimal(line.quantity || 0);
    const rate = new Decimal(line.rate || 0);
    const gross = qty.mul(rate).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    let lineDiscount = new Decimal(0);
    const dVal = new Decimal(line.discountValue || 0);
    if (dVal.gt(0)) {
      if (line.discountType === "PERCENTAGE") {
        lineDiscount = gross
          .mul(dVal)
          .div(100)
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      } else if (line.discountType === "FLAT") {
        lineDiscount = Decimal.min(gross, dVal).toDecimalPlaces(
          2,
          Decimal.ROUND_HALF_UP
        );
      }
    }

    const lineTotal = Decimal.max(0, gross.minus(lineDiscount)).toDecimalPlaces(
      2,
      Decimal.ROUND_HALF_UP
    );
    subtotal = subtotal.plus(lineTotal);
    if (line.vatTreatment === "STANDARD") {
      taxableSubtotal = taxableSubtotal.plus(lineTotal);
    }

    return {
      lineTotal: lineTotal.toFixed(2),
      lineDiscount: lineDiscount.toFixed(2),
    };
  });

  let billDiscountAmount = new Decimal(0);
  const bVal = new Decimal(billDiscount?.discountValue || 0);
  if (bVal.gt(0) && subtotal.gt(0)) {
    if (billDiscount?.discountType === "PERCENTAGE") {
      billDiscountAmount = subtotal
        .mul(bVal)
        .div(100)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    } else if (billDiscount?.discountType === "FLAT") {
      billDiscountAmount = Decimal.min(subtotal, bVal).toDecimalPlaces(
        2,
        Decimal.ROUND_HALF_UP
      );
    }
  }

  const netSubtotal = Decimal.max(
    0,
    subtotal.minus(billDiscountAmount)
  ).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  // Proportionally reduce taxableSubtotal by bill discount
  const effectiveTaxable =
    subtotal.gt(0) && billDiscountAmount.gt(0)
      ? taxableSubtotal
          .mul(netSubtotal)
          .div(subtotal)
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : taxableSubtotal;

  const vatAmount = effectiveTaxable
    .mul(ratePct)
    .div(100)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  const total = netSubtotal
    .plus(vatAmount)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  return {
    lines: computedLines,
    subtotal: subtotal.toFixed(2),
    discountAmount: billDiscountAmount.toFixed(2),
    vatAmount: vatAmount.toFixed(2),
    total: total.toFixed(2),
    balanceDue: total.toFixed(2),
  };
}
