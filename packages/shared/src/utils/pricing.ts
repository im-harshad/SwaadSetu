export interface PricingLineInput {
  basePrice: number | string;
  variantPriceDelta?: number | string;
  modifierPriceDeltas?: Array<number | string>;
  quantity: number;
}

export interface OrderPricingBreakdown {
  subtotalPaise: number;
  discountPaise: number;
  taxablePaise: number;
  taxRatePercent: number;
  taxAmountPaise: number;
  totalPaise: number;
  subtotalDecimal: string;
  discountDecimal: string;
  taxAmountDecimal: string;
  totalDecimal: string;
}

/**
 * Converts a decimal currency value (e.g. 249.50 or "249.50") into integer minor units (paise).
 * Using integer minor units avoids floating-point arithmetic drift.
 */
export function toPaise(amount: number | string): number {
  if (typeof amount === "number") {
    if (!Number.isFinite(amount)) {
      throw new Error("Invalid numeric amount");
    }
    return Math.round(amount * 100);
  }
  const trimmed = amount.trim();
  if (!/^-?\d+(\.\d{1,4})?$/.test(trimmed)) {
    throw new Error(`Invalid decimal money format: ${amount}`);
  }
  const negative = trimmed.startsWith("-");
  const unsigned = negative ? trimmed.slice(1) : trimmed;
  const [whole = "0", frac = ""] = unsigned.split(".");
  const paddedFrac = (frac + "00").slice(0, 2);
  const paise = Number(whole) * 100 + Number(paddedFrac);
  return negative ? -paise : paise;
}

export function fromPaise(paise: number): number {
  return Number((paise / 100).toFixed(2));
}

export function paiseToDecimalString(paise: number): string {
  const negative = paise < 0;
  const abs = Math.abs(Math.round(paise));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${frac}`;
}

export function formatCurrency(
  amountOrPaise: number | string,
  currency = "INR",
  isPaise = false,
): string {
  const value = isPaise ? fromPaise(Number(amountOrPaise)) : Number(amountOrPaise);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function calculateLineUnitPaise(input: Omit<PricingLineInput, "quantity">): number {
  const base = toPaise(input.basePrice);
  const variant = input.variantPriceDelta !== undefined ? toPaise(input.variantPriceDelta) : 0;
  const modifiers = (input.modifierPriceDeltas ?? []).reduce<number>(
    (sum, delta) => sum + toPaise(delta),
    0,
  );
  const unitPaise = base + variant + modifiers;
  if (unitPaise < 0) {
    throw new Error("Unit price cannot be negative");
  }
  return unitPaise;
}

export function calculateOrderTotals(params: {
  items: PricingLineInput[];
  taxRatePercent: number | string;
  discountAmount?: number | string;
}): OrderPricingBreakdown {
  const subtotalPaise = params.items.reduce((sum, item) => {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
      throw new Error("Item quantity must be a positive integer");
    }
    const unitPaise = calculateLineUnitPaise(item);
    return sum + unitPaise * item.quantity;
  }, 0);

  const requestedDiscountPaise =
    params.discountAmount !== undefined ? Math.max(0, toPaise(params.discountAmount)) : 0;
  const discountPaise = Math.min(subtotalPaise, requestedDiscountPaise);
  const taxablePaise = Math.max(0, subtotalPaise - discountPaise);

  const taxRatePercent = Number(params.taxRatePercent);
  if (!Number.isFinite(taxRatePercent) || taxRatePercent < 0 || taxRatePercent > 100) {
    throw new Error("Invalid tax rate percentage");
  }

  const taxAmountPaise = Math.round((taxablePaise * taxRatePercent) / 100);
  const totalPaise = taxablePaise + taxAmountPaise;

  return {
    subtotalPaise,
    discountPaise,
    taxablePaise,
    taxRatePercent,
    taxAmountPaise,
    totalPaise,
    subtotalDecimal: paiseToDecimalString(subtotalPaise),
    discountDecimal: paiseToDecimalString(discountPaise),
    taxAmountDecimal: paiseToDecimalString(taxAmountPaise),
    totalDecimal: paiseToDecimalString(totalPaise),
  };
}
