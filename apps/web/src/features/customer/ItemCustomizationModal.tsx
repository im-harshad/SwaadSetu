"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { resolveAssetUrl } from "@/lib/api";
import { formatMoney } from "@/lib/utils";
import type { LocalCartItem, PublicMenuItem } from "./types";

interface ItemCustomizationModalProps {
  item: PublicMenuItem | null;
  currency: string;
  initialCartItem?: LocalCartItem | null;
  onClose: () => void;
  onSave: (cartLine: LocalCartItem, replacingKey?: string) => void;
}

export function ItemCustomizationModal({
  item,
  currency,
  initialCartItem,
  onClose,
  onSave,
}: ItemCustomizationModalProps) {
  const [selectedVariantId, setSelectedVariantId] = useState<string | null>(null);
  const [selectedModifierIds, setSelectedModifierIds] = useState<string[]>([]);
  const [quantity, setQuantity] = useState(1);
  const [specialInstructions, setSpecialInstructions] = useState("");

  useEffect(() => {
    if (!item) return;
    if (initialCartItem) {
      setSelectedVariantId(initialCartItem.variantId);
      setSelectedModifierIds(initialCartItem.modifierOptionIds);
      setQuantity(initialCartItem.quantity);
      setSpecialInstructions(initialCartItem.specialInstructions);
      return;
    }

    const defaultVar =
      item.variants.find((v) => v.isDefault && v.isAvailable) ??
      item.variants.find((v) => v.isAvailable) ??
      null;
    setSelectedVariantId(defaultVar?.id ?? null);

    // Pre-select first available option for required single-choice groups
    const initialMods: string[] = [];
    for (const g of item.modifierGroups) {
      if (g.isRequired && g.options.length > 0) {
        const firstAvailable = g.options.find((o) => o.isAvailable);
        if (firstAvailable) initialMods.push(firstAvailable.id);
      }
    }
    setSelectedModifierIds(initialMods);
    setQuantity(1);
    setSpecialInstructions("");
  }, [item, initialCartItem]);

  const unitEstimate = useMemo(() => {
    if (!item) return 0;
    let total = Number(item.price);
    if (selectedVariantId) {
      const v = item.variants.find((vr) => vr.id === selectedVariantId);
      if (v) total += Number(v.priceDelta);
    }
    for (const g of item.modifierGroups) {
      for (const o of g.options) {
        if (selectedModifierIds.includes(o.id)) {
          total += Number(o.priceDelta);
        }
      }
    }
    return total;
  }, [item, selectedVariantId, selectedModifierIds]);

  if (!item) return null;

  const toggleModifier = (groupId: string, optionId: string, maxSelections: number) => {
    const group = item.modifierGroups.find((g) => g.id === groupId);
    if (!group) return;
    const groupOptionIds = new Set(group.options.map((o) => o.id));

    setSelectedModifierIds((prev) => {
      const alreadySelected = prev.includes(optionId);
      if (alreadySelected) {
        return prev.filter((id) => id !== optionId);
      }
      const inGroup = prev.filter((id) => groupOptionIds.has(id));
      if (maxSelections === 1) {
        return [...prev.filter((id) => !groupOptionIds.has(id)), optionId];
      }
      if (inGroup.length >= maxSelections) {
        toast.error(`You can select at most ${maxSelections} option(s) in ${group.name}.`);
        return prev;
      }
      return [...prev, optionId];
    });
  };

  const handleConfirm = () => {
    if (!item.isAvailable || item.isSoldOut) {
      toast.error("This dish is currently unavailable.");
      return;
    }

    for (const g of item.modifierGroups) {
      const count = g.options.filter((o) => selectedModifierIds.includes(o.id)).length;
      if (g.isRequired && count < Math.max(1, g.minSelections)) {
        toast.error(`Please select an option for ${g.name}.`);
        return;
      }
      if (count < g.minSelections) {
        toast.error(`Please select at least ${g.minSelections} option(s) for ${g.name}.`);
        return;
      }
    }

    const chosenVariant = item.variants.find((v) => v.id === selectedVariantId) ?? null;
    const chosenModNames: string[] = [];
    for (const g of item.modifierGroups) {
      for (const o of g.options) {
        if (selectedModifierIds.includes(o.id)) {
          chosenModNames.push(`${g.name}: ${o.name}`);
        }
      }
    }

    const sortedMods = [...selectedModifierIds].sort().join(",");
    const cartKey = `${item.id}::${selectedVariantId ?? "base"}::${sortedMods}::${specialInstructions.trim()}`;

    onSave(
      {
        cartKey,
        menuItem: item,
        variantId: chosenVariant?.id ?? null,
        variantName: chosenVariant?.name ?? null,
        modifierOptionIds: [...selectedModifierIds],
        modifierNames: chosenModNames,
        quantity,
        specialInstructions: specialInstructions.trim(),
      },
      initialCartItem?.cartKey,
    );
    onClose();
  };

  return (
    <Dialog open={Boolean(item)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={item.isVeg ? "success" : "danger"}>
              {item.dietaryTag.replace("_", " ")}
            </Badge>
            {item.isPopular && <Badge>Popular</Badge>}
            {item.prepTimeMinutes && <Badge variant="neutral">~{item.prepTimeMinutes} mins</Badge>}
          </div>
          <DialogTitle className="pt-1 text-xl">{item.name}</DialogTitle>
          <DialogDescription>
            {item.description ?? "No description provided by the restaurant."}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {item.imageUrl && (
            <img
              src={resolveAssetUrl(item.imageUrl)}
              alt={item.name}
              className="h-44 w-full rounded-xl object-cover border border-[#E6DCCF]"
            />
          )}

          <div className="rounded-xl border border-[#E6DCCF] bg-[#FCF9F4] p-3 text-xs space-y-1 text-[#57534E]">
            <p>
              <strong>Ingredients:</strong> {item.ingredients ?? "Not provided by the restaurant."}
            </p>
            <p>
              <strong>Allergens:</strong> {item.allergens ?? "Not provided by the restaurant."}
            </p>
          </div>

          {/* Variants */}
          {item.variants.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-[#1C1917]">Choose Portion / Size</p>
              <div className="grid gap-2">
                {item.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    disabled={!v.isAvailable}
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm cursor-pointer disabled:opacity-50 ${
                      selectedVariantId === v.id
                        ? "border-[#9A3412] bg-[#F6EFE6] font-medium"
                        : "border-[#E6DCCF] bg-white"
                    }`}
                  >
                    <span>{v.name}</span>
                    <span className="tabular-nums text-xs font-medium">
                      {Number(v.priceDelta) > 0
                        ? `+${formatMoney(v.priceDelta, currency)}`
                        : "Included"}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Modifier Groups */}
          {item.modifierGroups.map((group) => (
            <div key={group.id} className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-[#1C1917]">{group.name}</p>
                <span className="text-xs text-[#6B635B]">
                  {group.isRequired ? "Required" : "Optional"} · Max {group.maxSelections}
                </span>
              </div>
              <div className="grid gap-2">
                {group.options.map((opt) => {
                  const active = selectedModifierIds.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={!opt.isAvailable}
                      onClick={() => toggleModifier(group.id, opt.id, group.maxSelections)}
                      className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-sm cursor-pointer disabled:opacity-50 ${
                        active
                          ? "border-[#9A3412] bg-[#F6EFE6] font-medium"
                          : "border-[#E6DCCF] bg-white"
                      }`}
                    >
                      <span>{opt.name}</span>
                      <span className="tabular-nums text-xs font-medium">
                        {Number(opt.priceDelta) > 0
                          ? `+${formatMoney(opt.priceDelta, currency)}`
                          : "Included"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          <div>
            <Label htmlFor="special-instructions">Special Kitchen Instructions (Optional)</Label>
            <Input
              id="special-instructions"
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              placeholder="e.g., less oil, serve starter first"
              maxLength={300}
            />
          </div>

          <div className="flex items-center justify-between border-t border-[#E6DCCF] pt-4">
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="icon"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                <Minus className="h-4 w-4" />
              </Button>
              <span className="w-8 text-center font-semibold tabular-nums">{quantity}</span>
              <Button
                variant="outline"
                size="icon"
                aria-label="Increase quantity"
                onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>

            <Button onClick={handleConfirm} disabled={!item.isAvailable || item.isSoldOut}>
              {initialCartItem ? "Update Item" : "Add to Cart"} ·{" "}
              <span className="tabular-nums">{formatMoney(unitEstimate * quantity, currency)}</span>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
