import type { DietaryTag, SpiceLevel } from "../constants/enums.js";

export interface WaiterCategory {
  id: string;
  name: string;
  description: string | null;
}

export interface WaiterMenuItem {
  id: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string | null;
  price: string;
  dietaryTag: DietaryTag;
  isVeg: boolean;
  isPopular: boolean;
  isAvailable: boolean;
  isSoldOut: boolean;
  prepTimeMinutes: number | null;
  spiceLevel: SpiceLevel | null;
  allergens: string | null;
  ingredients: string | null;
}

export interface WaiterAction {
  type: "OPEN_CATEGORY" | "OPEN_ITEM" | "APPLY_DIETARY_FILTER";
  label: string;
  categoryId?: string;
  itemId?: string;
  dietaryTag?: DietaryTag;
}

export interface WaiterDishExplanation {
  itemId: string;
  itemName: string;
  price: string;
  description: string;
  ingredients: string;
  allergens: string;
  prepTimeText: string;
  dietaryLabel: string;
  spiceLabel: string;
}

export interface WaiterRecommendationResult {
  headline: string;
  message: string;
  items: WaiterMenuItem[];
  actions: WaiterAction[];
}

const NOT_PROVIDED = "Not provided by the restaurant.";

function isOrderable(item: WaiterMenuItem): boolean {
  return item.isAvailable && !item.isSoldOut;
}

export function buildWaiterWelcome(
  restaurantName: string,
  categories: WaiterCategory[],
  items: WaiterMenuItem[],
): WaiterRecommendationResult {
  const available = items.filter(isOrderable);
  const popular = available.filter((item) => item.isPopular).slice(0, 3);
  const recommended = popular.length > 0 ? popular : available.slice(0, 3);

  const actions: WaiterAction[] = categories.slice(0, 4).map((cat) => ({
    type: "OPEN_CATEGORY",
    label: `Browse ${cat.name}`,
    categoryId: cat.id,
  }));

  return {
    headline: `Namaste! Welcome to ${restaurantName}`,
    message:
      recommended.length > 0
        ? `I am your SwaadSetu virtual waiter. Pick a preference below or explore ${recommended.length} guest favorites available right now.`
        : "I am your SwaadSetu virtual waiter. Browse the menu categories below to explore available dishes.",
    items: recommended,
    actions,
  };
}

export function recommendDishes(params: {
  items: WaiterMenuItem[];
  categories: WaiterCategory[];
  dietaryTag?: DietaryTag;
  spiceLevel?: SpiceLevel;
  maxPrepMinutes?: number;
  categoryId?: string;
  popularOnly?: boolean;
  searchText?: string;
}): WaiterRecommendationResult {
  let candidates = params.items.filter(isOrderable);

  if (params.dietaryTag) {
    if (params.dietaryTag === "VEG") {
      candidates = candidates.filter(
        (i) =>
          i.isVeg || i.dietaryTag === "VEG" || i.dietaryTag === "VEGAN" || i.dietaryTag === "JAIN",
      );
    } else {
      candidates = candidates.filter((i) => i.dietaryTag === params.dietaryTag);
    }
  }

  if (params.spiceLevel) {
    candidates = candidates.filter((i) => i.spiceLevel === params.spiceLevel);
  }

  if (params.maxPrepMinutes !== undefined) {
    candidates = candidates.filter(
      (i) => i.prepTimeMinutes !== null && i.prepTimeMinutes <= params.maxPrepMinutes!,
    );
  }

  if (params.categoryId) {
    candidates = candidates.filter((i) => i.categoryId === params.categoryId);
  }

  if (params.popularOnly) {
    candidates = candidates.filter((i) => i.isPopular);
  }

  if (params.searchText && params.searchText.trim().length > 0) {
    const q = params.searchText.trim().toLowerCase();
    candidates = candidates.filter(
      (i) =>
        i.name.toLowerCase().includes(q) ||
        (i.description ?? "").toLowerCase().includes(q) ||
        i.categoryName.toLowerCase().includes(q),
    );
  }

  const sorted = [...candidates].sort((a, b) => {
    if (a.isPopular !== b.isPopular) return a.isPopular ? -1 : 1;
    return Number(a.price) - Number(b.price);
  });

  const top = sorted.slice(0, 4);
  const actions: WaiterAction[] = top.map((item) => ({
    type: "OPEN_ITEM",
    label: `Inspect ${item.name}`,
    itemId: item.id,
  }));

  if (params.dietaryTag) {
    actions.unshift({
      type: "APPLY_DIETARY_FILTER",
      label: `Filter menu: ${params.dietaryTag.replace("_", " ")}`,
      dietaryTag: params.dietaryTag,
    });
  }

  return {
    headline:
      top.length > 0
        ? `Found ${sorted.length} matching ${sorted.length === 1 ? "dish" : "dishes"}`
        : "No matching dishes available right now",
    message:
      top.length > 0
        ? "Here are the top matches based solely on the restaurant's current live menu."
        : "Try clearing one of the filters or browsing another category.",
    items: top,
    actions,
  };
}

/**
 * Explains a dish strictly using stored restaurant data.
 * Never fabricates ingredients, allergens, or nutritional claims.
 */
export function explainDishFromMenu(item: WaiterMenuItem): WaiterDishExplanation {
  return {
    itemId: item.id,
    itemName: item.name,
    price: item.price,
    description: item.description?.trim() ? item.description.trim() : NOT_PROVIDED,
    ingredients: item.ingredients?.trim() ? item.ingredients.trim() : NOT_PROVIDED,
    allergens: item.allergens?.trim() ? item.allergens.trim() : NOT_PROVIDED,
    prepTimeText:
      item.prepTimeMinutes !== null ? `Approx. ${item.prepTimeMinutes} mins` : NOT_PROVIDED,
    dietaryLabel: item.dietaryTag.replace("_", " "),
    spiceLabel: item.spiceLevel ? item.spiceLevel.replace("_", " ") : NOT_PROVIDED,
  };
}

const COMPLEMENTARY_CATEGORY_KEYWORDS = [
  "bread",
  "roti",
  "naan",
  "beverage",
  "drink",
  "lassi",
  "chai",
  "dessert",
  "sweet",
  "side",
  "raita",
  "starter",
];

export function suggestComplementaryItems(
  cartItemIds: string[],
  allItems: WaiterMenuItem[],
): WaiterRecommendationResult {
  const cartSet = new Set(cartItemIds);
  const available = allItems.filter((item) => isOrderable(item) && !cartSet.has(item.id));

  const cartItems = allItems.filter((i) => cartSet.has(i.id));
  const cartCategories = new Set(cartItems.map((i) => i.categoryId));
  const onlyVegInCart = cartItems.length > 0 && cartItems.every((i) => i.isVeg);

  const complements = available.filter((item) => {
    if (onlyVegInCart && !item.isVeg) return false;
    const catLower = item.categoryName.toLowerCase();
    const isComplementCategory = COMPLEMENTARY_CATEGORY_KEYWORDS.some((kw) =>
      catLower.includes(kw),
    );
    return isComplementCategory && !cartCategories.has(item.categoryId);
  });

  const fallback =
    complements.length > 0
      ? complements.slice(0, 3)
      : available.filter((item) => (!onlyVegInCart || item.isVeg) && item.isPopular).slice(0, 3);

  return {
    headline: "Pairs nicely with your selection",
    message:
      fallback.length > 0
        ? "Based on what is in your cart and available on the menu:"
        : "Your cart already covers the available menu pairings.",
    items: fallback,
    actions: fallback.map((item) => ({
      type: "OPEN_ITEM",
      label: `Add ${item.name}`,
      itemId: item.id,
    })),
  };
}
