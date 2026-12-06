import { describe, expect, it } from "vitest";
import {
  calculateLineUnitPaise,
  calculateOrderTotals,
  paiseToDecimalString,
  toPaise,
} from "../../packages/shared/src/utils/pricing.js";

describe("Pricing & Decimal Arithmetic", () => {
  it("converts decimals to integer paise without floating-point drift", () => {
    expect(toPaise("0.10") + toPaise("0.20")).toBe(30);
    expect(paiseToDecimalString(30)).toBe("0.30");
    expect(toPaise(249.99)).toBe(24999);
  });

  it("calculates unit price with variant and modifier deltas", () => {
    const unitPaise = calculateLineUnitPaise({
      basePrice: "340.00",
      variantPriceDelta: "150.00",
      modifierPriceDeltas: ["30.00", "40.00"],
    });
    expect(unitPaise).toBe(56000);
  });

  it("calculates order subtotal, discount, GST tax, and total accurately", () => {
    const breakdown = calculateOrderTotals({
      items: [
        {
          basePrice: "240.00",
          modifierPriceDeltas: ["30.00"],
          quantity: 2,
        },
        {
          basePrice: "95.00",
          quantity: 1,
        },
      ],
      taxRatePercent: 5,
      discountAmount: "35.00",
    });

    // (270 * 2) + 95 = 635.00
    expect(breakdown.subtotalDecimal).toBe("635.00");
    expect(breakdown.discountDecimal).toBe("35.00");
    // Taxable = 600.00 -> 5% GST = 30.00 -> Total = 630.00
    expect(breakdown.taxAmountDecimal).toBe("30.00");
    expect(breakdown.totalDecimal).toBe("630.00");
  });

  it("clamps discount so it never exceeds subtotal", () => {
    const breakdown = calculateOrderTotals({
      items: [{ basePrice: "100.00", quantity: 1 }],
      taxRatePercent: 5,
      discountAmount: "500.00",
    });
    expect(breakdown.discountDecimal).toBe("100.00");
    expect(breakdown.taxAmountDecimal).toBe("0.00");
    expect(breakdown.totalDecimal).toBe("0.00");
  });

  it("rejects invalid quantities or negative unit totals", () => {
    expect(() =>
      calculateOrderTotals({
        items: [{ basePrice: "100.00", quantity: 0 }],
        taxRatePercent: 5,
      }),
    ).toThrow();

    expect(() =>
      calculateLineUnitPaise({
        basePrice: "50.00",
        variantPriceDelta: "-100.00",
      }),
    ).toThrow();
  });
});
