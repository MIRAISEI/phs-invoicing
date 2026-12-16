import Decimal from "decimal.js";

Decimal.set({ rounding: Decimal.ROUND_HALF_UP });

export type InvoiceMathLine = {
  quantity: number | string;
  rate: number | string;
  vatTreatment: "STANDARD" | "EXEMPT" | "ZERO_RATED";
};

export function calculateInvoiceTotals(
  lines: InvoiceMathLine[],
  vatRatePercent: number | string
) {
  const ratePct = new Decimal(vatRatePercent || 0);
  let subtotal = new Decimal(0);
  let vatAmount = new Decimal(0);

  const computedLines = lines.map((line) => {
    const qty = new Decimal(line.quantity || 0);
    const rate = new Decimal(line.rate || 0);
    const lineTotal = qty.mul(rate).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    subtotal = subtotal.plus(lineTotal);

    if (line.vatTreatment === "STANDARD") {
      const lineVat = lineTotal
        .mul(ratePct)
        .div(100)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      vatAmount = vatAmount.plus(lineVat);
    }

    return {
      lineTotal: lineTotal.toFixed(2),
    };
  });

  const total = subtotal.plus(vatAmount).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  return {
    lines: computedLines,
    subtotal: subtotal.toFixed(2),
    vatAmount: vatAmount.toFixed(2),
    total: total.toFixed(2),
    balanceDue: total.toFixed(2),
  };
}
