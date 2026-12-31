import { describe, expect, it } from "vitest";
import { summarizeSalesByItem } from "@/lib/sales-by-item";

describe("summarizeSalesByItem", () => {
  it("allocates bill discounts so item sales reconcile with invoice subtotals", () => {
    const summary = summarizeSalesByItem([
      {
        invoiceId: "invoice-1",
        itemId: "item-1",
        code: "A",
        description: "Item A",
        quantity: 1,
        lineTotal: "60.00",
        invoiceDiscountAmount: "10.00",
      },
      {
        invoiceId: "invoice-1",
        itemId: "item-2",
        code: "B",
        description: "Item B",
        quantity: 2,
        lineTotal: "40.00",
        invoiceDiscountAmount: "10.00",
      },
    ]);

    expect(summary).toEqual([
      {
        code: "A",
        description: "Item A",
        quantitySold: 1,
        amount: 54,
        averagePrice: 54,
      },
      {
        code: "B",
        description: "Item B",
        quantitySold: 2,
        amount: 36,
        averagePrice: 18,
      },
    ]);
    expect(summary.reduce((sum, item) => sum + item.amount, 0)).toBe(90);
  });
});
