export const PLATFORM_ROLES = ["USER", "SUPER_ADMIN"] as const;
export type PlatformRole = (typeof PLATFORM_ROLES)[number];

export const RESTAURANT_ROLES = ["OWNER", "MANAGER", "STAFF", "KITCHEN"] as const;
export type RestaurantRole = (typeof RESTAURANT_ROLES)[number];

export const ACTIVE_STAFF_ROLES = ["STAFF", "KITCHEN"] as const;
export type ActiveStaffRole = (typeof ACTIVE_STAFF_ROLES)[number];

export const RESTAURANT_STATUSES = ["PENDING", "ACTIVE", "SUSPENDED"] as const;
export type RestaurantStatus = (typeof RESTAURANT_STATUSES)[number];

export const ONBOARDING_PAYMENT_STATUSES = ["UNPAID", "SUBMITTED", "VERIFIED"] as const;
export type OnboardingPaymentStatus = (typeof ONBOARDING_PAYMENT_STATUSES)[number];

export const SUBSCRIPTION_PLANS = {
  STARTER: {
    id: "STARTER" as const,
    name: "SwaadSetu Starter",
    feeInr: 1999,
    summary: "Up to 15 tables, 3D dining room & virtual waiter, Front-Desk & Kitchen workflows",
  },
  PRO: {
    id: "PRO" as const,
    name: "SwaadSetu Pro",
    feeInr: 4999,
    summary: "Unlimited tables, full analytics suite, priority onboarding & multi-staff support",
  },
};
export type SubscriptionPlanId = keyof typeof SUBSCRIPTION_PLANS;

export const ORDER_STATUSES = [
  "PENDING_APPROVAL",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "SERVED",
  "REJECTED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ["CASH_AT_COUNTER", "ONLINE"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_STATUSES = ["PENDING", "PAID", "FAILED", "REFUNDED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const DIETARY_TAGS = ["VEG", "NON_VEG", "VEGAN", "JAIN", "GLUTEN_FREE", "EGG"] as const;
export type DietaryTag = (typeof DIETARY_TAGS)[number];

export const SPICE_LEVELS = ["NONE", "MILD", "MEDIUM", "SPICY", "EXTRA_SPICY"] as const;
export type SpiceLevel = (typeof SPICE_LEVELS)[number];

export const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; description: string; stepIndex: number }
> = {
  PENDING_APPROVAL: {
    label: "Waiting for Approval",
    description: "Your order has been sent to the restaurant desk for confirmation.",
    stepIndex: 0,
  },
  CONFIRMED: {
    label: "Order Confirmed",
    description: "The restaurant confirmed your order and sent it to the kitchen.",
    stepIndex: 1,
  },
  PREPARING: {
    label: "Preparing",
    description: "The kitchen team is freshly preparing your dishes.",
    stepIndex: 2,
  },
  READY: {
    label: "Ready to Serve",
    description: "Your order is plated and ready to be brought to your table.",
    stepIndex: 3,
  },
  SERVED: {
    label: "Served",
    description: "Your order has been served. Enjoy your meal!",
    stepIndex: 4,
  },
  REJECTED: {
    label: "Rejected",
    description: "The restaurant could not accept this order.",
    stepIndex: -1,
  },
  CANCELLED: {
    label: "Cancelled",
    description: "This order was cancelled.",
    stepIndex: -1,
  },
};

export const VALID_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING_APPROVAL: ["CONFIRMED", "REJECTED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "CANCELLED"],
  READY: ["SERVED"],
  SERVED: [],
  REJECTED: [],
  CANCELLED: [],
};

export function isValidOrderTransition(from: OrderStatus, to: OrderStatus): boolean {
  return VALID_ORDER_TRANSITIONS[from].includes(to);
}

/**
 * Role matrix for state transitions:
 * - Approve/Reject (PENDING_APPROVAL -> CONFIRMED | REJECTED): OWNER, MANAGER, STAFF
 * - Kitchen prep (CONFIRMED -> PREPARING, PREPARING -> READY): OWNER, MANAGER, KITCHEN
 * - Mark served (READY -> SERVED): OWNER, MANAGER, STAFF
 * - Cancel eligible order (-> CANCELLED): OWNER, MANAGER, STAFF
 */
export function canRoleTransitionOrder(
  role: RestaurantRole,
  from: OrderStatus,
  to: OrderStatus,
): boolean {
  if (!isValidOrderTransition(from, to)) {
    return false;
  }

  if (to === "CONFIRMED" || to === "REJECTED") {
    return role === "OWNER" || role === "MANAGER" || role === "STAFF";
  }
  if (to === "PREPARING" || to === "READY") {
    return role === "OWNER" || role === "MANAGER" || role === "KITCHEN";
  }
  if (to === "SERVED") {
    return role === "OWNER" || role === "MANAGER" || role === "STAFF";
  }
  if (to === "CANCELLED") {
    return role === "OWNER" || role === "MANAGER" || role === "STAFF";
  }
  return false;
}
