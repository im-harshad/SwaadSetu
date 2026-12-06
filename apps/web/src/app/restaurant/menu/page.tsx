"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Clock,
  Flame,
  Layers,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ApiClientError, apiRequest, resolveAssetUrl } from "@/lib/api";
import { formatMoney } from "@/lib/utils";

interface CategoryDto {
  id: string;
  name: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
}

interface VariantDto {
  id?: string;
  name: string;
  priceDelta: string;
  isDefault: boolean;
  isAvailable: boolean;
  sortOrder: number;
}

interface ModifierOptionDto {
  id?: string;
  name: string;
  priceDelta: string;
  isAvailable: boolean;
  sortOrder: number;
}

interface ModifierGroupDto {
  id?: string;
  name: string;
  isRequired: boolean;
  minSelections: number;
  maxSelections: number;
  sortOrder: number;
  options: ModifierOptionDto[];
}

interface MenuItemDto {
  id: string;
  categoryId: string;
  name: string;
  description: string | null;
  price: string;
  imageUrl: string | null;
  dietaryTag: string;
  isVeg: boolean;
  isAvailable: boolean;
  isSoldOut: boolean;
  isPopular: boolean;
  prepTimeMinutes: number | null;
  spiceLevel: string | null;
  ingredients: string | null;
  allergens: string | null;
  category: { id: string; name: string };
  variants?: VariantDto[];
  modifierGroups?: ModifierGroupDto[];
}

interface VariantDraft {
  name: string;
  priceDelta: string;
  isDefault: boolean;
}

interface ModifierOptionDraft {
  name: string;
  priceDelta: string;
}

interface ModifierGroupDraft {
  name: string;
  isRequired: boolean;
  minSelections: string;
  maxSelections: string;
  options: ModifierOptionDraft[];
}

type QuickAvailabilityFilter = "ALL" | "LIVE" | "SOLD_OUT" | "HIDDEN" | "POPULAR";

export default function RestaurantMenuPage() {
  const { activeRestaurantId } = useAuth();
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [items, setItems] = useState<MenuItemDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<QuickAvailabilityFilter>("ALL");

  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState("");
  const [catDesc, setCatDesc] = useState("");

  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItemDto | null>(null);
  const [itemForm, setItemForm] = useState({
    categoryId: "",
    name: "",
    description: "",
    price: "",
    dietaryTag: "VEG",
    isVeg: true,
    isPopular: false,
    prepTimeMinutes: "12",
    spiceLevel: "MEDIUM",
    ingredients: "",
    allergens: "",
    imageUrl: "",
  });
  const [variantsDraft, setVariantsDraft] = useState<VariantDraft[]>([]);
  const [modifierGroupsDraft, setModifierGroupsDraft] = useState<ModifierGroupDraft[]>([]);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [savingItem, setSavingItem] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<MenuItemDto | null>(null);

  const fetchMenu = useCallback(async () => {
    if (!activeRestaurantId) return;
    setLoading(true);
    try {
      const [cats, menuItems] = await Promise.all([
        apiRequest<CategoryDto[]>(`/restaurants/${activeRestaurantId}/categories`),
        apiRequest<MenuItemDto[]>(`/restaurants/${activeRestaurantId}/items`),
      ]);
      setCategories(cats);
      setItems(menuItems);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load menu");
    } finally {
      setLoading(false);
    }
  }, [activeRestaurantId]);

  useEffect(() => {
    void fetchMenu();
  }, [fetchMenu]);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurantId) return;
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/categories`, {
        method: "POST",
        body: JSON.stringify({
          name: catName,
          description: catDesc || null,
          sortOrder: categories.length + 1,
        }),
      });
      toast.success("Category created.");
      setCatName("");
      setCatDesc("");
      setCatModalOpen(false);
      await fetchMenu();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not create category");
    }
  };

  const handleReorderCategory = async (index: number, direction: -1 | 1) => {
    if (!activeRestaurantId) return;
    const target = index + direction;
    if (target < 0 || target >= categories.length) return;
    const next = [...categories];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved!);
    setCategories(next);
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/categories/reorder`, {
        method: "POST",
        body: JSON.stringify({ orderedIds: next.map((c) => c.id) }),
      });
    } catch {
      await fetchMenu();
    }
  };

  const openNewItemModal = () => {
    setEditingItem(null);
    setItemForm({
      categoryId: selectedCategoryId !== "ALL" ? selectedCategoryId : (categories[0]?.id ?? ""),
      name: "",
      description: "",
      price: "",
      dietaryTag: "VEG",
      isVeg: true,
      isPopular: false,
      prepTimeMinutes: "15",
      spiceLevel: "MEDIUM",
      ingredients: "",
      allergens: "",
      imageUrl: "",
    });
    setVariantsDraft([]);
    setModifierGroupsDraft([]);
    setItemModalOpen(true);
  };

  const openEditItemModal = (item: MenuItemDto) => {
    setEditingItem(item);
    setItemForm({
      categoryId: item.categoryId,
      name: item.name,
      description: item.description ?? "",
      price: String(Number(item.price)),
      dietaryTag: item.dietaryTag,
      isVeg: item.isVeg,
      isPopular: item.isPopular,
      prepTimeMinutes: item.prepTimeMinutes ? String(item.prepTimeMinutes) : "",
      spiceLevel: item.spiceLevel ?? "NONE",
      ingredients: item.ingredients ?? "",
      allergens: item.allergens ?? "",
      imageUrl: item.imageUrl ?? "",
    });
    setVariantsDraft(
      (item.variants ?? []).map((v) => ({
        name: v.name,
        priceDelta: String(Number(v.priceDelta)),
        isDefault: v.isDefault,
      })),
    );
    setModifierGroupsDraft(
      (item.modifierGroups ?? []).map((g) => ({
        name: g.name,
        isRequired: g.isRequired,
        minSelections: String(g.minSelections),
        maxSelections: String(g.maxSelections),
        options: g.options.map((o) => ({
          name: o.name,
          priceDelta: String(Number(o.priceDelta)),
        })),
      })),
    );
    setItemModalOpen(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeRestaurantId) return;
    const formData = new FormData();
    formData.append("image", file);
    setUploadingImage(true);
    try {
      const res = await apiRequest<{ imageUrl: string }>(
        `/restaurants/${activeRestaurantId}/uploads/menu-image`,
        { method: "POST", body: formData },
      );
      setItemForm((prev) => ({ ...prev, imageUrl: res.imageUrl }));
      toast.success("Image uploaded.");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Image upload failed");
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurantId) return;

    const cleanVariants = variantsDraft
      .filter((v) => v.name.trim().length > 0)
      .map((v, idx) => ({
        name: v.name.trim(),
        priceDelta: Number(v.priceDelta || "0"),
        isDefault: v.isDefault,
        isAvailable: true,
        sortOrder: idx + 1,
      }));

    const cleanModifierGroups = modifierGroupsDraft
      .filter((g) => g.name.trim().length > 0)
      .map((g, idx) => {
        const cleanOptions = g.options
          .filter((o) => o.name.trim().length > 0)
          .map((o, oIdx) => ({
            name: o.name.trim(),
            priceDelta: Number(o.priceDelta || "0"),
            isAvailable: true,
            sortOrder: oIdx + 1,
          }));
        return {
          name: g.name.trim(),
          isRequired: g.isRequired,
          minSelections: Math.max(0, Number(g.minSelections || "0")),
          maxSelections: Math.max(1, Number(g.maxSelections || "1")),
          sortOrder: idx + 1,
          options: cleanOptions,
        };
      })
      .filter((g) => g.options.length > 0);

    const payload = {
      categoryId: itemForm.categoryId,
      name: itemForm.name,
      description: itemForm.description || null,
      price: Number(itemForm.price),
      dietaryTag: itemForm.dietaryTag,
      isVeg: itemForm.dietaryTag !== "NON_VEG" && itemForm.dietaryTag !== "EGG",
      isPopular: itemForm.isPopular,
      prepTimeMinutes: itemForm.prepTimeMinutes ? Number(itemForm.prepTimeMinutes) : null,
      spiceLevel: itemForm.spiceLevel || null,
      ingredients: itemForm.ingredients || null,
      allergens: itemForm.allergens || null,
      imageUrl: itemForm.imageUrl || null,
      variants: cleanVariants,
      modifierGroups: cleanModifierGroups,
    };

    setSavingItem(true);
    try {
      if (editingItem) {
        await apiRequest(`/restaurants/${activeRestaurantId}/items/${editingItem.id}`, {
          method: "PATCH",
          body: JSON.stringify(payload),
        });
        toast.success("Dish updated.");
      } else {
        await apiRequest(`/restaurants/${activeRestaurantId}/items`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Dish added to menu.");
      }
      setItemModalOpen(false);
      await fetchMenu();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save item");
    } finally {
      setSavingItem(false);
    }
  };

  const handleToggleItemFlag = async (
    item: MenuItemDto,
    field: "isAvailable" | "isSoldOut" | "isPopular",
    value: boolean,
  ) => {
    if (!activeRestaurantId) return;
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/items/${item.id}`, {
        method: "PATCH",
        body: JSON.stringify({ [field]: value }),
      });
      toast.success(`Updated ${item.name}`);
      await fetchMenu();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update item");
    }
  };

  const handleArchiveItem = async () => {
    if (!activeRestaurantId || !archiveTarget) return;
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/items/${archiveTarget.id}`, {
        method: "DELETE",
      });
      toast.success(`${archiveTarget.name} archived.`);
      setArchiveTarget(null);
      await fetchMenu();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to archive item");
    }
  };

  const categoryItemCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of items) {
      map.set(item.categoryId, (map.get(item.categoryId) ?? 0) + 1);
    }
    return map;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (selectedCategoryId !== "ALL" && item.categoryId !== selectedCategoryId) {
        return false;
      }
      if (statusFilter === "LIVE" && (!item.isAvailable || item.isSoldOut)) return false;
      if (statusFilter === "SOLD_OUT" && !item.isSoldOut) return false;
      if (statusFilter === "HIDDEN" && item.isAvailable) return false;
      if (statusFilter === "POPULAR" && !item.isPopular) return false;
      if (q) {
        const hay =
          `${item.name} ${item.description ?? ""} ${item.category.name} ${item.ingredients ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, selectedCategoryId, statusFilter, searchQuery]);

  const menuSummary = useMemo(() => {
    return {
      total: items.length,
      live: items.filter((i) => i.isAvailable && !i.isSoldOut).length,
      soldOut: items.filter((i) => i.isSoldOut).length,
      popular: items.filter((i) => i.isPopular).length,
    };
  }, [items]);

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1C1917]">Menu Studio</h1>
            <p className="text-sm text-[#6B635B]">
              Organize categories, portion sizes, add-on modifiers, imagery, and instant stock
              toggles.
            </p>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setCatModalOpen(true)}>
              <Plus className="h-4 w-4" />
              New Category
            </Button>
            <Button onClick={openNewItemModal} disabled={categories.length === 0}>
              <Plus className="h-4 w-4" />
              New Dish
            </Button>
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[#E6DCCF] bg-white px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B635B]">
              Catalog Dishes
            </p>
            <p className="text-2xl font-bold text-[#1C1917] tabular-nums">{menuSummary.total}</p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
              Live on Menu
            </p>
            <p className="text-2xl font-bold text-emerald-950 tabular-nums">{menuSummary.live}</p>
          </div>
          <div className="rounded-xl border border-red-200 bg-red-50/70 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-red-800">
              86 / Sold Out
            </p>
            <p className="text-2xl font-bold text-red-950 tabular-nums">{menuSummary.soldOut}</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              Chef Popular
            </p>
            <p className="text-2xl font-bold text-amber-950 tabular-nums">{menuSummary.popular}</p>
          </div>
        </div>

        {/* Categories Sequence Bar */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center justify-between">
              <span>Categories & Display Order ({categories.length})</span>
              <span className="text-xs font-normal text-[#6B635B]">
                Click a category to filter dishes below
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-[#6B635B]">Loading categories...</p>
            ) : categories.length === 0 ? (
              <p className="text-sm text-[#6B635B]">Create your first category to add dishes.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId("ALL")}
                  className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    selectedCategoryId === "ALL"
                      ? "border-[#9A3412] bg-[#9A3412] text-white"
                      : "border-[#E6DCCF] bg-[#FCF9F4] text-[#44403C] hover:bg-[#F3ECE1]"
                  }`}
                >
                  All Categories ({items.length})
                </button>
                {categories.map((cat, idx) => {
                  const selected = selectedCategoryId === cat.id;
                  const count = categoryItemCounts.get(cat.id) ?? 0;
                  return (
                    <div
                      key={cat.id}
                      className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs transition-all ${
                        selected
                          ? "border-[#9A3412] bg-[#FFF7ED] text-[#9A3412]"
                          : "border-[#E6DCCF] bg-[#FCF9F4] text-[#1C1917]"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedCategoryId(cat.id)}
                        className="font-semibold cursor-pointer pr-1"
                      >
                        {cat.name} ({count})
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${cat.name} up`}
                        disabled={idx === 0}
                        onClick={() => void handleReorderCategory(idx, -1)}
                        className="text-[#6B635B] hover:text-[#1C1917] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Move ${cat.name} down`}
                        disabled={idx === categories.length - 1}
                        onClick={() => void handleReorderCategory(idx, 1)}
                        className="text-[#6B635B] hover:text-[#1C1917] disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Search + Quick Status Filter */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="h-4 w-4 text-[#6B635B] absolute left-3 top-1/2 -translate-y-1/2" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dishes, flavors, or ingredients..."
              className="pl-9 bg-white"
            />
          </div>
          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { id: "ALL", label: "All" },
                { id: "LIVE", label: "Live" },
                { id: "SOLD_OUT", label: "Sold Out" },
                { id: "HIDDEN", label: "Hidden" },
                { id: "POPULAR", label: "Popular" },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  statusFilter === pill.id
                    ? "bg-[#1C1917] text-white"
                    : "bg-white border border-[#E6DCCF] text-[#575049] hover:bg-[#F6F0E6]"
                }`}
              >
                {pill.label}
              </button>
            ))}
          </div>
        </div>

        {/* Menu Items Grid */}
        {filteredItems.length === 0 ? (
          <Card>
            <CardContent className="p-10 text-center space-y-2">
              <Sparkles className="h-7 w-7 text-[#B45309] mx-auto opacity-75" />
              <p className="text-sm font-semibold text-[#1C1917]">No matching dishes found</p>
              <p className="text-xs text-[#6B635B]">
                Adjust your category selection, status filter, or create a new dish.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filteredItems.map((item) => {
              const variantCount = item.variants?.length ?? 0;
              const modCount = item.modifierGroups?.length ?? 0;
              return (
                <Card
                  key={item.id}
                  className={`overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md ${
                    item.isSoldOut ? "opacity-85 border-red-200" : ""
                  }`}
                >
                  <div>
                    {item.imageUrl && (
                      <div className="relative">
                        <img
                          src={resolveAssetUrl(item.imageUrl)}
                          alt={item.name}
                          className="h-36 w-full object-cover border-b border-[#E6DCCF]"
                        />
                        {item.isPopular && (
                          <span className="absolute top-2 left-2 inline-flex items-center gap-1 rounded-full bg-amber-500 px-2.5 py-0.5 text-[10px] font-bold text-white shadow">
                            <Flame className="h-3 w-3" />
                            Popular
                          </span>
                        )}
                      </div>
                    )}
                    <div className="p-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Badge variant={item.isVeg ? "success" : "danger"}>
                            {item.dietaryTag.replace("_", " ")}
                          </Badge>
                          {!item.imageUrl && item.isPopular && (
                            <Badge variant="warning">Popular</Badge>
                          )}
                        </div>
                        <span className="text-xs font-medium text-[#6B635B]">
                          {item.category.name}
                        </span>
                      </div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-semibold text-base text-[#1C1917]">{item.name}</h3>
                        <span className="font-bold tabular-nums text-[#1C1917]">
                          {formatMoney(item.price)}
                        </span>
                      </div>
                      <p className="text-xs text-[#6B635B] line-clamp-2">
                        {item.description ?? "No description"}
                      </p>

                      {(variantCount > 0 || modCount > 0 || item.prepTimeMinutes) && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] text-[#6B635B]">
                          {item.prepTimeMinutes && (
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {item.prepTimeMinutes}m
                            </span>
                          )}
                          {(variantCount > 0 || modCount > 0) && (
                            <span className="inline-flex items-center gap-1 text-[#9A3412] font-medium">
                              <Layers className="h-3 w-3" />
                              {variantCount > 0 ? `${variantCount} sizes` : ""}
                              {variantCount > 0 && modCount > 0 ? " · " : ""}
                              {modCount > 0 ? `${modCount} modifier groups` : ""}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="px-4 pb-4 pt-2 border-t border-[#E6DCCF]/60 space-y-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={item.isAvailable}
                          onChange={(e) =>
                            void handleToggleItemFlag(item, "isAvailable", e.target.checked)
                          }
                        />
                        <span>Available</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer text-[#B91C1C]">
                        <input
                          type="checkbox"
                          checked={item.isSoldOut}
                          onChange={(e) =>
                            void handleToggleItemFlag(item, "isSoldOut", e.target.checked)
                          }
                        />
                        <span>Sold Out</span>
                      </label>
                    </div>

                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        className="flex-1"
                        onClick={() => openEditItemModal(item)}
                      >
                        Edit Dish & Modifiers
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Archive ${item.name}`}
                        onClick={() => setArchiveTarget(item)}
                      >
                        <Trash2 className="h-3.5 w-3.5 text-[#B91C1C]" />
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Category Modal */}
      <Dialog open={catModalOpen} onOpenChange={setCatModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Create Menu Category</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateCategory} className="space-y-4">
            <div>
              <Label htmlFor="cat-name">Category Name</Label>
              <Input
                id="cat-name"
                value={catName}
                onChange={(e) => setCatName(e.target.value)}
                placeholder="e.g., Tandoor Specials"
                required
              />
            </div>
            <div>
              <Label htmlFor="cat-desc">Description</Label>
              <Textarea
                id="cat-desc"
                value={catDesc}
                onChange={(e) => setCatDesc(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full">
              Save Category
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Item + Variants + Modifiers Modal */}
      <Dialog open={itemModalOpen} onOpenChange={setItemModalOpen}>
        <DialogContent className="max-w-2xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingItem ? "Edit Menu Dish" : "Add Menu Dish"}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSaveItem} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="item-cat">Category</Label>
                <select
                  id="item-cat"
                  value={itemForm.categoryId}
                  onChange={(e) => setItemForm({ ...itemForm, categoryId: e.target.value })}
                  className="h-10 w-full rounded-lg border border-[#E6DCCF] bg-white px-3 text-sm"
                  required
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <Label htmlFor="item-price">Base Price (INR)</Label>
                <Input
                  id="item-price"
                  type="number"
                  step="0.01"
                  value={itemForm.price}
                  onChange={(e) => setItemForm({ ...itemForm, price: e.target.value })}
                  required
                />
              </div>
            </div>

            <div>
              <Label htmlFor="item-name">Dish Name</Label>
              <Input
                id="item-name"
                value={itemForm.name}
                onChange={(e) => setItemForm({ ...itemForm, name: e.target.value })}
                required
              />
            </div>

            <div>
              <Label htmlFor="item-desc">Description</Label>
              <Textarea
                id="item-desc"
                value={itemForm.description}
                onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <Label htmlFor="item-diet">Dietary Tag</Label>
                <select
                  id="item-diet"
                  value={itemForm.dietaryTag}
                  onChange={(e) => setItemForm({ ...itemForm, dietaryTag: e.target.value })}
                  className="h-10 w-full rounded-lg border border-[#E6DCCF] bg-white px-2 text-sm"
                >
                  <option value="VEG">Veg</option>
                  <option value="NON_VEG">Non-Veg</option>
                  <option value="VEGAN">Vegan</option>
                  <option value="JAIN">Jain</option>
                  <option value="GLUTEN_FREE">Gluten Free</option>
                  <option value="EGG">Egg</option>
                </select>
              </div>
              <div>
                <Label htmlFor="item-spice">Spice Level</Label>
                <select
                  id="item-spice"
                  value={itemForm.spiceLevel}
                  onChange={(e) => setItemForm({ ...itemForm, spiceLevel: e.target.value })}
                  className="h-10 w-full rounded-lg border border-[#E6DCCF] bg-white px-2 text-sm"
                >
                  <option value="NONE">None</option>
                  <option value="MILD">Mild</option>
                  <option value="MEDIUM">Medium</option>
                  <option value="SPICY">Spicy</option>
                  <option value="EXTRA_SPICY">Extra Spicy</option>
                </select>
              </div>
              <div>
                <Label htmlFor="item-prep">Prep Mins</Label>
                <Input
                  id="item-prep"
                  type="number"
                  value={itemForm.prepTimeMinutes}
                  onChange={(e) => setItemForm({ ...itemForm, prepTimeMinutes: e.target.value })}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label htmlFor="item-ing">Ingredients</Label>
                <Input
                  id="item-ing"
                  value={itemForm.ingredients}
                  onChange={(e) => setItemForm({ ...itemForm, ingredients: e.target.value })}
                />
              </div>
              <div>
                <Label htmlFor="item-all">Allergens</Label>
                <Input
                  id="item-all"
                  value={itemForm.allergens}
                  onChange={(e) => setItemForm({ ...itemForm, allergens: e.target.value })}
                />
              </div>
            </div>

            <div>
              <Label htmlFor="item-upload">Food Image (Upload PNG/JPG/WebP or local path)</Label>
              <div className="flex gap-2 items-center">
                <Input
                  value={itemForm.imageUrl}
                  onChange={(e) => setItemForm({ ...itemForm, imageUrl: e.target.value })}
                  placeholder="/images/menu/dal-makhani.svg"
                />
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6DCCF] bg-[#FCF9F4] px-3 py-2 text-xs font-medium cursor-pointer hover:bg-[#F6EFE6] shrink-0">
                  <Upload className="h-3.5 w-3.5" />
                  {uploadingImage ? "..." : "Upload"}
                  <input
                    id="item-upload"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={handleImageUpload}
                  />
                </label>
              </div>
            </div>

            {/* Portion Variants Section */}
            <div className="rounded-xl border border-[#E6DCCF] bg-[#FCF9F4] p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#1C1917]">
                    Portion Variants (Optional)
                  </p>
                  <p className="text-[11px] text-[#6B635B]">
                    Add sizes like Half / Full or Regular / Large with price adjustments.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setVariantsDraft((prev) => [
                      ...prev,
                      { name: "", priceDelta: "0", isDefault: prev.length === 0 },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Variant
                </Button>
              </div>
              {variantsDraft.map((variant, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                  <Input
                    className="col-span-5 bg-white h-9 text-xs"
                    placeholder="e.g., Full Plate"
                    value={variant.name}
                    onChange={(e) =>
                      setVariantsDraft((prev) =>
                        prev.map((v, i) => (i === idx ? { ...v, name: e.target.value } : v)),
                      )
                    }
                  />
                  <Input
                    className="col-span-3 bg-white h-9 text-xs"
                    type="number"
                    step="0.01"
                    placeholder="+/- INR"
                    value={variant.priceDelta}
                    onChange={(e) =>
                      setVariantsDraft((prev) =>
                        prev.map((v, i) => (i === idx ? { ...v, priceDelta: e.target.value } : v)),
                      )
                    }
                  />
                  <label className="col-span-3 flex items-center gap-1 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={variant.isDefault}
                      onChange={(e) =>
                        setVariantsDraft((prev) =>
                          prev.map((v, i) => ({
                            ...v,
                            isDefault: i === idx ? e.target.checked : false,
                          })),
                        )
                      }
                    />
                    Default
                  </label>
                  <button
                    type="button"
                    aria-label="Remove variant"
                    onClick={() => setVariantsDraft((prev) => prev.filter((_, i) => i !== idx))}
                    className="col-span-1 text-[#B91C1C] hover:opacity-80 cursor-pointer flex justify-center"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            {/* Modifier Groups Section */}
            <div className="rounded-xl border border-[#E6DCCF] bg-[#FCF9F4] p-3 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold uppercase tracking-wider text-[#1C1917]">
                    Add-on Modifier Groups (Optional)
                  </p>
                  <p className="text-[11px] text-[#6B635B]">
                    Let guests pick extra toppings, bread styles, or accompaniments.
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setModifierGroupsDraft((prev) => [
                      ...prev,
                      {
                        name: "",
                        isRequired: false,
                        minSelections: "0",
                        maxSelections: "2",
                        options: [{ name: "", priceDelta: "0" }],
                      },
                    ])
                  }
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Group
                </Button>
              </div>
              {modifierGroupsDraft.map((group, gIdx) => (
                <div
                  key={gIdx}
                  className="rounded-lg border border-[#E6DCCF] bg-white p-2.5 space-y-2"
                >
                  <div className="grid grid-cols-12 gap-2 items-center">
                    <Input
                      className="col-span-5 h-8 text-xs"
                      placeholder="Group name (e.g., Extra Toppings)"
                      value={group.name}
                      onChange={(e) =>
                        setModifierGroupsDraft((prev) =>
                          prev.map((g, i) => (i === gIdx ? { ...g, name: e.target.value } : g)),
                        )
                      }
                    />
                    <Input
                      className="col-span-2 h-8 text-xs"
                      type="number"
                      min={0}
                      placeholder="Min"
                      value={group.minSelections}
                      onChange={(e) =>
                        setModifierGroupsDraft((prev) =>
                          prev.map((g, i) =>
                            i === gIdx ? { ...g, minSelections: e.target.value } : g,
                          ),
                        )
                      }
                    />
                    <Input
                      className="col-span-2 h-8 text-xs"
                      type="number"
                      min={1}
                      placeholder="Max"
                      value={group.maxSelections}
                      onChange={(e) =>
                        setModifierGroupsDraft((prev) =>
                          prev.map((g, i) =>
                            i === gIdx ? { ...g, maxSelections: e.target.value } : g,
                          ),
                        )
                      }
                    />
                    <label className="col-span-2 flex items-center gap-1 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={group.isRequired}
                        onChange={(e) =>
                          setModifierGroupsDraft((prev) =>
                            prev.map((g, i) =>
                              i === gIdx ? { ...g, isRequired: e.target.checked } : g,
                            ),
                          )
                        }
                      />
                      Req.
                    </label>
                    <button
                      type="button"
                      aria-label="Remove modifier group"
                      onClick={() =>
                        setModifierGroupsDraft((prev) => prev.filter((_, i) => i !== gIdx))
                      }
                      className="col-span-1 text-[#B91C1C] cursor-pointer flex justify-center"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="pl-2 space-y-1.5 border-l-2 border-[#E6DCCF]">
                    {group.options.map((opt, oIdx) => (
                      <div key={oIdx} className="grid grid-cols-12 gap-2 items-center">
                        <Input
                          className="col-span-7 h-8 text-xs"
                          placeholder="Option (e.g., Extra Cheese)"
                          value={opt.name}
                          onChange={(e) =>
                            setModifierGroupsDraft((prev) =>
                              prev.map((g, i) =>
                                i === gIdx
                                  ? {
                                      ...g,
                                      options: g.options.map((o, j) =>
                                        j === oIdx ? { ...o, name: e.target.value } : o,
                                      ),
                                    }
                                  : g,
                              ),
                            )
                          }
                        />
                        <Input
                          className="col-span-4 h-8 text-xs"
                          type="number"
                          step="0.01"
                          placeholder="+INR"
                          value={opt.priceDelta}
                          onChange={(e) =>
                            setModifierGroupsDraft((prev) =>
                              prev.map((g, i) =>
                                i === gIdx
                                  ? {
                                      ...g,
                                      options: g.options.map((o, j) =>
                                        j === oIdx ? { ...o, priceDelta: e.target.value } : o,
                                      ),
                                    }
                                  : g,
                              ),
                            )
                          }
                        />
                        <button
                          type="button"
                          aria-label="Remove option"
                          onClick={() =>
                            setModifierGroupsDraft((prev) =>
                              prev.map((g, i) =>
                                i === gIdx
                                  ? { ...g, options: g.options.filter((_, j) => j !== oIdx) }
                                  : g,
                              ),
                            )
                          }
                          className="col-span-1 text-[#6B635B] hover:text-[#B91C1C] cursor-pointer flex justify-center"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setModifierGroupsDraft((prev) =>
                          prev.map((g, i) =>
                            i === gIdx
                              ? { ...g, options: [...g.options, { name: "", priceDelta: "0" }] }
                              : g,
                          ),
                        )
                      }
                      className="text-[11px] font-semibold text-[#9A3412] hover:underline cursor-pointer"
                    >
                      + Add option
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <label className="flex items-center gap-2 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={itemForm.isPopular}
                onChange={(e) => setItemForm({ ...itemForm, isPopular: e.target.checked })}
              />
              <span>Mark as Popular Dish (Featured in 3D Room & Chef&apos;s Picks)</span>
            </label>

            <Button type="submit" className="w-full" disabled={savingItem}>
              {savingItem ? "Saving..." : editingItem ? "Save Changes" : "Create Dish"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onOpenChange={(o) => !o && setArchiveTarget(null)}
        title={`Archive "${archiveTarget?.name ?? ""}"?`}
        description="Archived items are hidden from new customer orders while preserving historical order records."
        confirmLabel="Archive"
        destructive
        onConfirm={handleArchiveItem}
      />
    </DashboardShell>
  );
}
