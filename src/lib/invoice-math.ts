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

export type SsclInput = {
  enabled: boolean;
  liablePct: number | string;
  ssclRate: number | string;
  manualAmount?: number | string | null;
};

export function calculateInvoiceTotals(
  lines: InvoiceMathLine[],
  vatRatePercent: number | string,
  billDiscount?: BillDiscount,
  sscl?: SsclInput
) {
  const ratePct = new Decimal(vatRatePercent || 0);
  let linesSum = new Decimal(0);
  let taxableLinesSum = new Decimal(0);

  const computedLines = lines.map((line) => {
    const qty = new Decimal(line.quantity || 0);
    const rate = new Decimal(line.rate || 0);
    const gross = qty.mul(rate).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    let lineDiscount = new Decimal(0);
    const dVal = new Decimal(line.discountValue || 0);
    if (dVal.gt(0)) {
      if (line.discountType === "PERCENTAGE") {
        lineDiscount = Decimal.min(
          gross,
          gross.mul(dVal).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        );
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
    linesSum = linesSum.plus(lineTotal);
    if (line.vatTreatment === "STANDARD") {
      taxableLinesSum = taxableLinesSum.plus(lineTotal);
    }

    return {
      lineTotal: lineTotal.toFixed(2),
      lineDiscount: lineDiscount.toFixed(2),
    };
  });

  let billDiscountAmount = new Decimal(0);
  const bVal = new Decimal(billDiscount?.discountValue || 0);
  if (bVal.gt(0) && linesSum.gt(0)) {
    if (billDiscount?.discountType === "PERCENTAGE") {
      billDiscountAmount = Decimal.min(
        linesSum,
        linesSum.mul(bVal).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      );
    } else if (billDiscount?.discountType === "FLAT") {
      billDiscountAmount = Decimal.min(linesSum, bVal).toDecimalPlaces(
        2,
        Decimal.ROUND_HALF_UP
      );
    }
  }

  const subtotal = Decimal.max(
    0,
    linesSum.minus(billDiscountAmount)
  ).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  let ssclAmount = new Decimal(0);
  if (sscl?.enabled && subtotal.gt(0)) {
    if (sscl.manualAmount !== undefined && sscl.manualAmount !== null && Number(sscl.manualAmount) > 0) {
      ssclAmount = new Decimal(sscl.manualAmount).toDecimalPlaces(
        2,
        Decimal.ROUND_HALF_UP
      );
    } else {
      const liableTurnover = subtotal
        .mul(new Decimal(sscl.liablePct || 0))
        .div(100);
      ssclAmount = liableTurnover
        .mul(new Decimal(sscl.ssclRate || 0))
        .div(100)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    }
  }

  const effectiveTaxable =
    linesSum.gt(0) && billDiscountAmount.gt(0)
      ? taxableLinesSum
          .mul(subtotal)
          .div(linesSum)
          .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
      : taxableLinesSum;

  const vatBase = effectiveTaxable.gt(0)
    ? effectiveTaxable.plus(ssclAmount)
    : new Decimal(0);

  const vatAmount = vatBase
    .mul(ratePct)
    .div(100)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  const total = subtotal
    .plus(ssclAmount)
    .plus(vatAmount)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  return {
    lines: computedLines,
    linesSum: linesSum.toFixed(2),
    subtotal: subtotal.toFixed(2),
    discountAmount: billDiscountAmount.toFixed(2),
    ssclAmount: ssclAmount.toFixed(2),
    vatAmount: vatAmount.toFixed(2),
    total: total.toFixed(2),
    balanceDue: total.toFixed(2),
  };
}
