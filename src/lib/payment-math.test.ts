import { describe, expect, it } from "vitest";
import {
  calculatePaymentAllocation,
  calculatePaymentReversal,
} from "@/lib/payment-math";

describe("calculatePaymentAllocation", () => {
  it("tracks partial payments", () => {
    expect(calculatePaymentAllocation("0.00", "100.00", "35.50")).toEqual({
      amount: "35.50",
      paidAmount: "35.50",
      balanceDue: "64.50",
      paymentStatus: "PARTIALLY_PAID",
    });
  });

  it("marks a fully settled invoice paid", () => {
    expect(calculatePaymentAllocation("75.00", "25.00", "25")).toEqual({
      amount: "25.00",
      paidAmount: "100.00",
      balanceDue: "0.00",
      paymentStatus: "PAID",
    });
  });

  it("rejects an overpayment", () => {
    expect(calculatePaymentAllocation("75.00", "25.00", "25.01")).toBeNull();
  });

  it("reverses a payment and reopens the invoice balance", () => {
    expect(
      calculatePaymentReversal("100.00", "0.00", "100.00", "100.00")
    ).toEqual({
      paidAmount: "0.00",
      balanceDue: "100.00",
      paymentStatus: "UNPAID",
    });
  });

  it("rejects a reversal that exceeds recorded payments", () => {
    expect(
      calculatePaymentReversal("25.00", "75.00", "100.00", "25.01")
    ).toBeNull();
  });
});
