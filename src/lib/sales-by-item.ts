import Decimal from "decimal.js";

Decimal.set({ rounding: Decimal.ROUND_HALF_UP });

export type SalesItemLine = {
  invoiceId: string;
  itemId: string;
  code: string;
  description: string;
  quantity: number | string;
  lineTotal: number | string;
  invoiceDiscountAmount: number | string;
};

export function summarizeSalesByItem(lines: SalesItemLine[]) {
  const invoiceGroups = new Map<string, SalesItemLine[]>();
  for (const line of lines) {
    const group = invoiceGroups.get(line.invoiceId) ?? [];
    group.push(line);
    invoiceGroups.set(line.invoiceId, group);
  }

  const itemTotals = new Map<
    string,
    { code: string; description: string; quantity: Decimal; amount: Decimal }
  >();

  for (const invoiceLines of invoiceGroups.values()) {
    const linesSum = invoiceLines.reduce(
      (sum, line) => sum.plus(line.lineTotal),
      new Decimal(0)
    );
    const invoiceDiscount = Decimal.min(
      linesSum,
      Decimal.max(0, invoiceLines[0].invoiceDiscountAmount)
    );
    let allocated = new Decimal(0);

    invoiceLines.forEach((line, index) => {
      const lineTotal = new Decimal(line.lineTotal);
      const remainingDiscount = invoiceDiscount.minus(allocated);
      const proportionalDiscount = linesSum.gt(0)
        ? invoiceDiscount
                .mul(lineTotal)
                .div(linesSum)
                .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
        : new Decimal(0);
      const discount =
        index === invoiceLines.length - 1
          ? remainingDiscount
          : Decimal.min(remainingDiscount, proportionalDiscount, lineTotal);
      allocated = allocated.plus(discount);
      const netAmount = Decimal.max(0, lineTotal.minus(discount));
      const current = itemTotals.get(line.itemId) ?? {
        code: line.code,
        description: line.description,
        quantity: new Decimal(0),
        amount: new Decimal(0),
      };
      current.quantity = current.quantity.plus(line.quantity);
      current.amount = current.amount.plus(netAmount);
      itemTotals.set(line.itemId, current);
    });
  }

  return Array.from(itemTotals.values()).map((item) => ({
    code: item.code,
    description: item.description,
    quantitySold: Number(item.quantity.toFixed(2)),
    amount: Number(item.amount.toFixed(2)),
    averagePrice: item.quantity.eq(0)
      ? 0
      : Number(
          item.amount
            .div(item.quantity)
            .toDecimalPlaces(2, Decimal.ROUND_HALF_UP)
            .toFixed(2)
        ),
  }));
}
