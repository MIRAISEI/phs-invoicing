import Decimal from "decimal.js";

Decimal.set({ rounding: Decimal.ROUND_HALF_UP });

export function calculatePaymentAllocation(
  paidAmount: number | string,
  balanceDue: number | string,
  paymentAmount: number | string
) {
  const amount = new Decimal(paymentAmount).toDecimalPlaces(
    2,
    Decimal.ROUND_HALF_UP
  );
  const balance = new Decimal(balanceDue).toDecimalPlaces(
    2,
    Decimal.ROUND_HALF_UP
  );
  if (!amount.gt(0) || amount.gt(balance)) return null;

  const nextPaid = new Decimal(paidAmount)
    .plus(amount)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
  const nextBalance = balance
    .minus(amount)
    .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

  return {
    amount: amount.toFixed(2),
    paidAmount: nextPaid.toFixed(2),
    balanceDue: nextBalance.toFixed(2),
    paymentStatus: nextBalance.eq(0)
      ? ("PAID" as const)
      : ("PARTIALLY_PAID" as const),
  };
}

export function calculatePaymentReversal(
  paidAmount: number | string,
  balanceDue: number | string,
  invoiceTotal: number | string,
  paymentAmount: number | string
) {
  const paid = new Decimal(paidAmount).toDecimalPlaces(
    2,
    Decimal.ROUND_HALF_UP
  );
  const balance = new Decimal(balanceDue).toDecimalPlaces(
    2,
    Decimal.ROUND_HALF_UP
  );
  const total = new Decimal(invoiceTotal).toDecimalPlaces(
    2,
    Decimal.ROUND_HALF_UP
  );
  const amount = new Decimal(paymentAmount).toDecimalPlaces(
    2,
    Decimal.ROUND_HALF_UP
  );
  if (
    !amount.gt(0) ||
    amount.gt(paid) ||
    balance.plus(amount).gt(total)
  ) {
    return null;
  }

  const nextPaid = paid.minus(amount).toDecimalPlaces(
    2,
    Decimal.ROUND_HALF_UP
  );
  const nextBalance = balance.plus(amount).toDecimalPlaces(
    2,
    Decimal.ROUND_HALF_UP
  );
  return {
    paidAmount: nextPaid.toFixed(2),
    balanceDue: nextBalance.toFixed(2),
    paymentStatus: nextPaid.eq(0)
      ? ("UNPAID" as const)
      : ("PARTIALLY_PAID" as const),
  };
}
