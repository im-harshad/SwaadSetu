import { describe, expect, it } from "vitest";
import {
  buildWaiterWelcome,
  explainDishFromMenu,
  recommendDishes,
  suggestComplementaryItems,
  type WaiterCategory,
  type WaiterMenuItem,
} from "../../packages/shared/src/utils/virtualWaiter.js";

const CATEGORIES: WaiterCategory[] = [
  { id: "c1", name: "Mains", description: "Curries" },
  { id: "c2", name: "Breads", description: "Naan & Roti" },
];

const ITEMS: WaiterMenuItem[] = [
  {
    id: "i1",
    categoryId: "c1",
    categoryName: "Mains",
    name: "Dal Makhani",
    description: "Slow cooked black lentils",
    price: "390.00",
    dietaryTag: "VEG",
    isVeg: true,
    isPopular: true,
    isAvailable: true,
    isSoldOut: false,
    prepTimeMinutes: 12,
    spiceLevel: "MILD",
    allergens: "Dairy",
    ingredients: "Black lentils, tomato, butter",
  },
  {
    id: "i2",
    categoryId: "c1",
    categoryName: "Mains",
    name: "Butter Chicken",
    description: null,
    price: "460.00",
    dietaryTag: "NON_VEG",
    isVeg: false,
    isPopular: true,
    isAvailable: true,
    isSoldOut: false,
    prepTimeMinutes: 18,
    spiceLevel: "MILD",
    allergens: null,
    ingredients: null,
  },
  {
    id: "i3",
    categoryId: "c2",
    categoryName: "Breads",
    name: "Garlic Naan",
    description: "Tandoor bread",
    price: "95.00",
    dietaryTag: "VEG",
    isVeg: true,
    isPopular: true,
    isAvailable: true,
    isSoldOut: false,
    prepTimeMinutes: 8,
    spiceLevel: "NONE",
    allergens: "Gluten, Dairy",
    ingredients: "Flour, garlic, butter",
  },
  {
    id: "i4",
    categoryId: "c1",
    categoryName: "Mains",
    name: "Sold Out Prawn Curry",
    description: "Unavailable right now",
    price: "560.00",
    dietaryTag: "NON_VEG",
    isVeg: false,
    isPopular: false,
    isAvailable: true,
    isSoldOut: true,
    prepTimeMinutes: 20,
    spiceLevel: "MEDIUM",
    allergens: "Shellfish",
    ingredients: "Prawns",
  },
];

describe("Rule-Based Virtual Waiter Engine", () => {
  it("excludes sold-out items from welcome and recommendations", () => {
    const welcome = buildWaiterWelcome("The Swaad House", CATEGORIES, ITEMS);
    expect(welcome.items.some((i) => i.id === "i4")).toBe(false);

    const veg = recommendDishes({ items: ITEMS, categories: CATEGORIES, dietaryTag: "VEG" });
    expect(veg.items.every((i) => i.isVeg)).toBe(true);
    expect(veg.items.some((i) => i.id === "i2")).toBe(false);
  });

  it("never invents missing dish ingredients or allergens", () => {
    const explained = explainDishFromMenu(ITEMS[1]!);
    expect(explained.description).toBe("Not provided by the restaurant.");
    expect(explained.ingredients).toBe("Not provided by the restaurant.");
    expect(explained.allergens).toBe("Not provided by the restaurant.");
  });

  it("suggests complementary bread/beverages without crossing veg preference", () => {
    const pairings = suggestComplementaryItems(["i1"], ITEMS);
    expect(pairings.items.map((i) => i.id)).toContain("i3");
    expect(pairings.items.map((i) => i.id)).not.toContain("i2");
  });
});
