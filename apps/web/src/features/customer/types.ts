import type {
  DietaryTag,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  SpiceLevel,
} from "@swaadsetu/shared";

export interface PublicRestaurant {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  welcomeMessage: string | null;
  cuisineType: string | null;
  logoUrl: string | null;
  coverImageUrl: string | null;
  address: string | null;
  phone: string | null;
  status: string;
  ratingSummary: {
    averageRating: number | null;
    totalReviews: number;
  };
  settings: {
    timezone: string;
    currency: string;
    taxRatePercent: number;
    taxLabel: string;
    isAcceptingOrders: boolean;
    requireOtpForOrders: boolean;
    allowCashAtCounter: boolean;
    allowOnlinePayment: boolean;
    estimatedPrepBaseMins: number;
    openingHoursText: string | null;
  } | null;
}

export interface MenuVariantDto {
  id: string;
  name: string;
  priceDelta: string;
  isDefault: boolean;
  isAvailable: boolean;
}

export interface ModifierOptionDto {
  id: string;
  name: string;
  priceDelta: string;
  isAvailable: boolean;
}

export interface ModifierGroupDto {
  id: string;
  name: string;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number;
  options: ModifierOptionDto[];
}

export interface PublicMenuItem {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string | null;
  price: string;
  imageUrl: string | null;
  dietaryTag: DietaryTag;
  isVeg: boolean;
  isAvailable: boolean;
  isSoldOut: boolean;
  isPopular: boolean;
  prepTimeMinutes: number | null;
  spiceLevel: SpiceLevel | null;
  allergens: string | null;
  ingredients: string | null;
  variants: MenuVariantDto[];
  modifierGroups: ModifierGroupDto[];
}

export interface PublicMenuCategory {
  id: string;
  name: string;
  description: string | null;
  sortOrder: number;
  items: PublicMenuItem[];
}

export interface ActiveTableSession {
  sessionId: string;
  sessionToken: string;
  expiresAt: string;
  restaurantId: string;
  restaurantSlug: string;
  restaurantName: string;
  tableId: string;
  tableNumber: string;
  tableLabel: string;
}

export interface LocalCartItem {
  cartKey: string;
  menuItem: PublicMenuItem;
  variantId: string | null;
  variantName: string | null;
  modifierOptionIds: string[];
  modifierNames: string[];
  quantity: number;
  specialInstructions: string;
}

export interface ServerCartPreview {
  currency: string;
  taxLabel: string;
  taxRatePercent: number;
  subtotal: string;
  discountAmount: string;
  taxAmount: string;
  totalAmount: string;
  estimatedPrepMinutes: number;
  items: Array<{
    menuItemId: string;
    itemName: string;
    variantName: string | null;
    unitPrice: string;
    quantity: number;
    lineTotal: string;
    modifiers: Array<{
      modifierOptionId: string;
      modifierGroupNameSnapshot: string;
      modifierOptionNameSnapshot: string;
      priceDeltaSnapshot: string;
    }>;
  }>;
}

export interface OrderDetailDto {
  id: string;
  restaurantId: string;
  orderNumber: string;
  status: OrderStatus;
  customerName: string;
  customerPhone: string;
  subtotal: string;
  discountAmount: string;
  taxRatePercent: string;
  taxAmount: string;
  totalAmount: string;
  currency: string;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  customerNotes: string | null;
  rejectionReason: string | null;
  cancellationReason: string | null;
  estimatedPrepMinutes: number | null;
  confirmedAt: string | null;
  preparingAt: string | null;
  readyAt: string | null;
  servedAt: string | null;
  createdAt: string;
  updatedAt: string;
  restaurant?: {
    id: string;
    name: string;
    slug: string;
    address: string | null;
    phone: string | null;
  };
  table: {
    tableNumber: string;
    label: string;
  };
  items: Array<{
    id: string;
    itemNameSnapshot: string;
    variantNameSnapshot: string | null;
    unitPriceSnapshot: string;
    quantity: number;
    lineTotal: string;
    specialInstructions: string | null;
    modifiers: Array<{
      id: string;
      modifierGroupNameSnapshot: string;
      modifierOptionNameSnapshot: string;
      priceDeltaSnapshot: string;
    }>;
  }>;
  statusHistory: Array<{
    id: string;
    fromStatus: OrderStatus | null;
    toStatus: OrderStatus;
    changedByRole: string;
    reason: string | null;
    createdAt: string;
  }>;
  payment: {
    id: string;
    method: PaymentMethod;
    status: PaymentStatus;
    amount: string;
    paidAt: string | null;
  } | null;
  review: {
    id: string;
    rating: number;
    comment: string | null;
    createdAt: string;
  } | null;
}
