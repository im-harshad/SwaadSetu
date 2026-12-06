"use client";

import React, { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  buildWaiterWelcome,
  explainDishFromMenu,
  recommendDishes,
  suggestComplementaryItems,
  type DietaryTag,
  type WaiterCategory,
  type WaiterDishExplanation,
  type WaiterMenuItem,
} from "@swaadsetu/shared";
import { Bot, Sparkles, Utensils, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/utils";
import type { PublicMenuCategory, PublicMenuItem } from "./types";

interface VirtualWaiterPanelProps {
  open: boolean;
  onClose: () => void;
  restaurantName: string;
  currency: string;
  categories: PublicMenuCategory[];
  cartItemIds: string[];
  onSelectCategory: (categoryId: string) => void;
  onSelectDietaryFilter: (tag: DietaryTag | "ALL") => void;
  onOpenItem: (item: PublicMenuItem) => void;
}

export function VirtualWaiterPanel({
  open,
  onClose,
  restaurantName,
  currency,
  categories,
  cartItemIds,
  onSelectCategory,
  onSelectDietaryFilter,
  onOpenItem,
}: VirtualWaiterPanelProps) {
  const [selectedPrompt, setSelectedPrompt] = useState<string>("welcome");
  const [explainedDish, setExplainedDish] = useState<WaiterDishExplanation | null>(null);

  const allItems = useMemo(() => categories.flatMap((c) => c.items), [categories]);

  const waiterCategories: WaiterCategory[] = useMemo(
    () => categories.map((c) => ({ id: c.id, name: c.name, description: c.description })),
    [categories],
  );

  const waiterItems: WaiterMenuItem[] = useMemo(
    () =>
      allItems.map((i) => ({
        id: i.id,
        categoryId: i.categoryId,
        categoryName: i.categoryName,
        name: i.name,
        description: i.description,
        price: i.price,
        dietaryTag: i.dietaryTag,
        isVeg: i.isVeg,
        isPopular: i.isPopular,
        isAvailable: i.isAvailable,
        isSoldOut: i.isSoldOut,
        prepTimeMinutes: i.prepTimeMinutes,
        spiceLevel: i.spiceLevel,
        allergens: i.allergens,
        ingredients: i.ingredients,
      })),
    [allItems],
  );

  const itemLookup = useMemo(() => new Map(allItems.map((i) => [i.id, i])), [allItems]);

  const recommendation = useMemo(() => {
    switch (selectedPrompt) {
      case "popular":
        return recommendDishes({
          items: waiterItems,
          categories: waiterCategories,
          popularOnly: true,
        });
      case "veg":
        return recommendDishes({
          items: waiterItems,
          categories: waiterCategories,
          dietaryTag: "VEG",
        });
      case "non-veg":
        return recommendDishes({
          items: waiterItems,
          categories: waiterCategories,
          dietaryTag: "NON_VEG",
        });
      case "jain":
        return recommendDishes({
          items: waiterItems,
          categories: waiterCategories,
          dietaryTag: "JAIN",
        });
      case "quick":
        return recommendDishes({
          items: waiterItems,
          categories: waiterCategories,
          maxPrepMinutes: 12,
        });
      case "pairings":
        return suggestComplementaryItems(cartItemIds, waiterItems);
      default:
        return buildWaiterWelcome(restaurantName, waiterCategories, waiterItems);
    }
  }, [selectedPrompt, waiterItems, waiterCategories, restaurantName, cartItemIds]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/45 p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.22 }}
            role="dialog"
            aria-label="Virtual Waiter Assistant"
            className="w-full max-w-xl max-h-[88vh] flex flex-col rounded-t-2xl sm:rounded-2xl border border-[#E6DCCF] bg-[#FCF9F4] shadow-2xl overflow-hidden"
          >
            {/* Header */}
            <div className="flex items-center justify-between bg-[#9A3412] px-5 py-4 text-white">
              <div className="flex items-center gap-3">
                <motion.div
                  animate={{ y: [0, -3, 0] }}
                  transition={{ repeat: Infinity, duration: 2.6, ease: "easeInOut" }}
                  className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 border border-white/25"
                >
                  <Bot className="h-5 w-5" />
                </motion.div>
                <div>
                  <h2 className="text-base font-semibold">SwaadSetu Virtual Waiter</h2>
                  <p className="text-xs text-orange-100">
                    Rule-based guide using live menu data only
                  </p>
                </div>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={onClose}
                className="text-white hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4 mr-1" />
                Skip
              </Button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Quick Prompts */}
              <div className="space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#6B635B]">
                  How can I help you choose?
                </p>
                <div className="flex flex-wrap gap-2">
                  {[
                    { id: "welcome", label: "Welcome Guide" },
                    { id: "popular", label: "Guest Favorites" },
                    { id: "veg", label: "Vegetarian" },
                    { id: "non-veg", label: "Non-Veg" },
                    { id: "jain", label: "Jain Options" },
                    { id: "quick", label: "Quick Prep (≤ 12m)" },
                    { id: "pairings", label: "Pair With My Cart" },
                  ].map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => {
                        setExplainedDish(null);
                        setSelectedPrompt(chip.id);
                      }}
                      className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors cursor-pointer ${
                        selectedPrompt === chip.id
                          ? "bg-[#9A3412] text-white border-[#9A3412]"
                          : "bg-white text-[#1C1917] border-[#E6DCCF] hover:border-[#9A3412]"
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Recommendation Card */}
              <div className="rounded-xl border border-[#E6DCCF] bg-white p-4 space-y-3">
                <div className="flex items-start gap-2.5">
                  <Sparkles className="h-4 w-4 text-[#9A3412] mt-1 shrink-0" />
                  <div>
                    <h3 className="font-semibold text-sm text-[#1C1917]">
                      {recommendation.headline}
                    </h3>
                    <p className="text-xs text-[#6B635B] mt-0.5">{recommendation.message}</p>
                  </div>
                </div>

                {/* Recommended Items */}
                {recommendation.items.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {recommendation.items.map((wItem) => {
                      const fullItem = itemLookup.get(wItem.id);
                      return (
                        <div
                          key={wItem.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-[#E6DCCF] bg-[#FCF9F4] p-3"
                        >
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm font-semibold text-[#1C1917]">
                                {wItem.name}
                              </span>
                              <Badge variant={wItem.isVeg ? "success" : "danger"}>
                                {wItem.dietaryTag.replace("_", " ")}
                              </Badge>
                            </div>
                            <p className="text-xs text-[#6B635B]">
                              {wItem.categoryName} ·{" "}
                              <span className="font-semibold text-[#1C1917] tabular-nums">
                                {formatMoney(wItem.price, currency)}
                              </span>
                              {wItem.prepTimeMinutes ? ` · ~${wItem.prepTimeMinutes} min` : ""}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setExplainedDish(explainDishFromMenu(wItem))}
                            >
                              Details
                            </Button>
                            {fullItem && (
                              <Button
                                size="sm"
                                onClick={() => {
                                  onOpenItem(fullItem);
                                  onClose();
                                }}
                              >
                                Select
                              </Button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Context-aware category / filter actions */}
                {recommendation.actions.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-2 border-t border-[#E6DCCF]/60">
                    {recommendation.actions.map((act, idx) => (
                      <Button
                        key={`${act.type}-${idx}`}
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          if (act.type === "OPEN_CATEGORY" && act.categoryId) {
                            onSelectCategory(act.categoryId);
                            onClose();
                          } else if (act.type === "APPLY_DIETARY_FILTER" && act.dietaryTag) {
                            onSelectDietaryFilter(act.dietaryTag);
                            onClose();
                          } else if (act.type === "OPEN_ITEM" && act.itemId) {
                            const found = itemLookup.get(act.itemId);
                            if (found) {
                              onOpenItem(found);
                              onClose();
                            }
                          }
                        }}
                      >
                        <Utensils className="h-3.5 w-3.5" />
                        {act.label}
                      </Button>
                    ))}
                  </div>
                )}
              </div>

              {/* Dish Explanation Panel (Strict restaurant-provided fields only) */}
              {explainedDish && (
                <div className="rounded-xl border border-[#9A3412]/30 bg-white p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-[#1C1917]">
                      Dish Information: {explainedDish.itemName}
                    </h4>
                    <span className="font-semibold text-[#9A3412] tabular-nums">
                      {formatMoney(explainedDish.price, currency)}
                    </span>
                  </div>
                  <p className="text-[#57534E]">
                    <strong>Description:</strong> {explainedDish.description}
                  </p>
                  <p className="text-[#57534E]">
                    <strong>Ingredients:</strong> {explainedDish.ingredients}
                  </p>
                  <p className="text-[#57534E]">
                    <strong>Allergens:</strong> {explainedDish.allergens}
                  </p>
                  <p className="text-[#57534E]">
                    <strong>Prep Estimate:</strong> {explainedDish.prepTimeText} ·{" "}
                    <strong>Spice:</strong> {explainedDish.spiceLabel}
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
