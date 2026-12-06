"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import type { DietaryTag, PaymentMethod } from "@swaadsetu/shared";
import {
  ArrowLeft,
  Bot,
  Box,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { DiningRoom3D } from "@/features/customer/DiningRoom3D";
import { ItemCustomizationModal } from "@/features/customer/ItemCustomizationModal";
import { VirtualWaiterPanel } from "@/features/customer/VirtualWaiterPanel";
import {
  clearCart,
  loadCart,
  loadTableSession,
  saveCart,
} from "@/features/customer/sessionStorage";
import type {
  ActiveTableSession,
  LocalCartItem,
  PublicMenuCategory,
  PublicMenuItem,
  PublicRestaurant,
  ServerCartPreview,
} from "@/features/customer/types";
import { ApiClientError, apiRequest, resolveAssetUrl } from "@/lib/api";
import { formatMoney } from "@/lib/utils";

export default function CustomerMenuPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FCF9F4] p-4 sm:p-8">
          <div className="mx-auto max-w-5xl space-y-4">
            <Skeleton className="h-14 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        </div>
      }
    >
      <CustomerMenuContent />
    </Suspense>
  );
}

function CustomerMenuContent() {
  const params = useParams<{ restaurantSlug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const slug = params.restaurantSlug;

  const [restaurant, setRestaurant] = useState<PublicRestaurant | null>(null);
  const [categories, setCategories] = useState<PublicMenuCategory[]>([]);
  const [tableSession, setTableSession] = useState<ActiveTableSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategoryId, setActiveCategoryId] = useState<string>("ALL");
  const [dietaryFilter, setDietaryFilter] = useState<DietaryTag | "ALL">("ALL");
  const [viewMode, setViewMode] = useState<"3d" | "grid">("3d");
  const [focused3dCategoryId, setFocused3dCategoryId] = useState<string | null>(null);

  const [waiterOpen, setWaiterOpen] = useState(searchParams.get("waiter") === "1");
  const [modalItem, setModalItem] = useState<PublicMenuItem | null>(null);
  const [editingCartItem, setEditingCartItem] = useState<LocalCartItem | null>(null);

  const [cart, setCart] = useState<LocalCartItem[]>([]);
  const [cartDrawerOpen, setCartDrawerOpen] = useState(false);
  const [serverPreview, setServerPreview] = useState<ServerCartPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  // Checkout + OTP state
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerNotes, setCustomerNotes] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH_AT_COUNTER");

  const [otpVerificationId, setOtpVerificationId] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [otpVerified, setOtpVerified] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState<string>(() =>
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `ord-${Date.now()}-${Math.random().toString(36).slice(2)}`,
  );

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const [rest, menuData] = await Promise.all([
          apiRequest<PublicRestaurant>(`/public/restaurants/${slug}`),
          apiRequest<{ restaurantId: string; categories: PublicMenuCategory[] }>(
            `/public/restaurants/${slug}/menu`,
          ),
        ]);
        if (cancelled) return;
        setRestaurant(rest);
        setCategories(menuData.categories);
        setTableSession(loadTableSession(slug));
        setCart(loadCart(slug));
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(err instanceof ApiClientError ? err.message : "Failed to load restaurant menu");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const updateCart = useCallback(
    (next: LocalCartItem[]) => {
      setCart(next);
      saveCart(slug, next);
      // Generate a fresh idempotency key whenever cart contents change
      const nextKey =
        typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `ord-${Date.now()}-${Math.random().toString(36).slice(2)}`;
      setIdempotencyKey(nextKey);
    },
    [slug],
  );

  const syncServerPreview = useCallback(async (itemsToSync: LocalCartItem[], restId: string) => {
    if (itemsToSync.length === 0) {
      setServerPreview(null);
      return;
    }
    setPreviewLoading(true);
    try {
      const preview = await apiRequest<ServerCartPreview>("/cart/preview", {
        method: "POST",
        body: JSON.stringify({
          restaurantId: restId,
          items: itemsToSync.map((c) => ({
            menuItemId: c.menuItem.id,
            variantId: c.variantId,
            modifierOptionIds: c.modifierOptionIds,
            quantity: c.quantity,
            specialInstructions: c.specialInstructions || undefined,
          })),
        }),
      });
      setServerPreview(preview);
    } catch (err) {
      if (err instanceof ApiClientError) {
        toast.error(err.message);
      }
    } finally {
      setPreviewLoading(false);
    }
  }, []);

  useEffect(() => {
    if (restaurant) {
      void syncServerPreview(cart, restaurant.id);
    }
  }, [cart, restaurant, syncServerPreview]);

  const handleSaveCartItem = (line: LocalCartItem, replacingKey?: string) => {
    const base = replacingKey ? cart.filter((c) => c.cartKey !== replacingKey) : [...cart];
    const existingIdx = base.findIndex((c) => c.cartKey === line.cartKey);
    if (existingIdx >= 0) {
      const updated = [...base];
      const existing = updated[existingIdx]!;
      updated[existingIdx] = { ...existing, quantity: existing.quantity + line.quantity };
      updateCart(updated);
    } else {
      updateCart([...base, line]);
    }
    toast.success(`${line.menuItem.name} added to cart`);
  };

  const handleChangeCartQuantity = (cartKey: string, delta: number) => {
    const next = cart
      .map((c) => (c.cartKey === cartKey ? { ...c, quantity: c.quantity + delta } : c))
      .filter((c) => c.quantity > 0);
    updateCart(next);
  };

  const handleRequestOtp = async () => {
    if (!restaurant) return;
    if (!/^\+?[0-9]{10,15}$/.test(customerPhone.trim())) {
      toast.error("Please enter a valid 10-15 digit phone number.");
      return;
    }
    setOtpSending(true);
    try {
      const res = await apiRequest<{ verificationId: string; mode: string }>("/otp/request", {
        method: "POST",
        tableSessionToken: tableSession?.sessionToken,
        body: JSON.stringify({
          restaurantId: restaurant.id,
          phone: customerPhone.trim(),
          tableSessionToken: tableSession?.sessionToken,
        }),
      });
      setOtpVerificationId(res.verificationId);
      setOtpVerified(false);
      toast.success(
        res.mode === "dev-log"
          ? "6-digit OTP generated! Check the API server console logs (dev mode)."
          : "OTP sent to your phone.",
      );
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to request OTP");
    } finally {
      setOtpSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otpVerificationId) {
      toast.error("Please request an OTP first.");
      return;
    }
    setOtpVerifying(true);
    try {
      await apiRequest("/otp/verify", {
        method: "POST",
        body: JSON.stringify({
          verificationId: otpVerificationId,
          phone: customerPhone.trim(),
          otp: otpCode.trim(),
        }),
      });
      setOtpVerified(true);
      toast.success("Phone verified! Ready to place your order.");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "OTP verification failed");
    } finally {
      setOtpVerifying(false);
    }
  };

  const handlePlaceOrder = async () => {
    if (!restaurant || !tableSession) {
      toast.error("Active table session required. Please scan your table QR code.");
      return;
    }
    if (!customerName.trim()) {
      toast.error("Please enter your name.");
      return;
    }
    if (restaurant.settings?.requireOtpForOrders && (!otpVerificationId || !otpVerified)) {
      toast.error("Please complete phone OTP verification before placing your order.");
      return;
    }

    setSubmittingOrder(true);
    try {
      const res = await apiRequest<{
        deduplicated: boolean;
        order: { id: string; orderNumber: string };
      }>("/orders", {
        method: "POST",
        tableSessionToken: tableSession.sessionToken,
        body: JSON.stringify({
          restaurantId: restaurant.id,
          tableSessionToken: tableSession.sessionToken,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          otpVerificationId: otpVerificationId ?? "otp-not-required",
          paymentMethod,
          customerNotes: customerNotes.trim() || undefined,
          idempotencyKey,
          items: cart.map((c) => ({
            menuItemId: c.menuItem.id,
            variantId: c.variantId,
            modifierOptionIds: c.modifierOptionIds,
            quantity: c.quantity,
            specialInstructions: c.specialInstructions || undefined,
          })),
        }),
      });

      clearCart(slug);
      setCart([]);
      setCheckoutOpen(false);
      setCartDrawerOpen(false);
      toast.success(`Order ${res.order.orderNumber} submitted!`);
      router.push(`/r/${slug}/track/${res.order.id}`);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not place order");
    } finally {
      setSubmittingOrder(false);
    }
  };

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return categories
      .filter((c) => activeCategoryId === "ALL" || c.id === activeCategoryId)
      .map((c) => ({
        ...c,
        items: c.items.filter((item) => {
          if (dietaryFilter !== "ALL") {
            if (dietaryFilter === "VEG") {
              if (
                !item.isVeg &&
                item.dietaryTag !== "VEG" &&
                item.dietaryTag !== "JAIN" &&
                item.dietaryTag !== "VEGAN"
              ) {
                return false;
              }
            } else if (item.dietaryTag !== dietaryFilter) {
              return false;
            }
          }
          if (q) {
            return (
              item.name.toLowerCase().includes(q) ||
              (item.description ?? "").toLowerCase().includes(q)
            );
          }
          return true;
        }),
      }))
      .filter((c) => c.items.length > 0);
  }, [categories, activeCategoryId, dietaryFilter, searchQuery]);

  const totalCartQty = cart.reduce((sum, c) => sum + c.quantity, 0);
  const currency = restaurant?.settings?.currency ?? "INR";

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FCF9F4] p-4 sm:p-8">
        <div className="mx-auto max-w-5xl space-y-4">
          <Skeleton className="h-14 w-full" />
          <div className="grid gap-4 sm:grid-cols-2">
            <Skeleton className="h-40 w-full" />
            <Skeleton className="h-40 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (errorMsg || !restaurant) {
    return (
      <div className="min-h-screen bg-[#FCF9F4] flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-6 text-center space-y-4">
            <h1 className="text-xl font-bold">Menu Unavailable</h1>
            <p className="text-sm text-[#6B635B]">
              {errorMsg ?? "Restaurant could not be loaded."}
            </p>
            <Link href={`/r/${slug}`}>
              <Button variant="outline">Back to Welcome Screen</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FCF9F4] pb-28">
      {/* Top Sticky Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E6DCCF] bg-[#FCF9F4]/95 backdrop-blur-sm">
        <div className="mx-auto max-w-6xl px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Link
              href={`/r/${slug}`}
              className="rounded-lg border border-[#E6DCCF] bg-white p-2 hover:bg-[#F6EFE6]"
              aria-label="Back to restaurant welcome"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-base sm:text-lg font-bold text-[#1C1917]">
                {restaurant.name}
              </h1>
              <p className="text-xs text-[#6B635B] truncate">
                {tableSession
                  ? `Table ${tableSession.tableNumber} · ${tableSession.tableLabel}`
                  : "Browse Mode (Scan table QR to order)"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="inline-flex rounded-lg border border-[#E6DCCF] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("3d")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  viewMode === "3d" ? "bg-[#9A3412] text-white" : "text-[#44403C]"
                }`}
              >
                <Box className="h-3.5 w-3.5" />
                3D Room
              </button>
              <button
                type="button"
                onClick={() => setViewMode("grid")}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                  viewMode === "grid" ? "bg-[#9A3412] text-white" : "text-[#44403C]"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                Menu Grid
              </button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setWaiterOpen(true)}
              className="gap-1.5"
            >
              <Bot className="h-4 w-4 text-[#9A3412]" />
              <span className="hidden sm:inline">Virtual Waiter</span>
              <span className="sm:hidden">Waiter</span>
            </Button>
            <Button
              size="sm"
              onClick={() => setCartDrawerOpen(true)}
              className="gap-1.5"
              aria-label="Open Cart"
            >
              <ShoppingBag className="h-4 w-4" />
              <span>Cart ({totalCartQty})</span>
            </Button>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="mx-auto max-w-6xl px-4 pb-3 space-y-2.5">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="h-4 w-4 text-[#6B635B] absolute left-3 top-1/2 -translate-y-1/2" />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dishes, curries, breads..."
                className="pl-9 bg-white"
              />
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              {(["ALL", "VEG", "NON_VEG", "JAIN", "VEGAN"] as const).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setDietaryFilter(tag)}
                  className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-medium border cursor-pointer ${
                    dietaryFilter === tag
                      ? "bg-[#9A3412] text-white border-[#9A3412]"
                      : "bg-white text-[#44403C] border-[#E6DCCF]"
                  }`}
                >
                  {tag === "ALL" ? "All" : tag.replace("_", " ")}
                </button>
              ))}
            </div>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveCategoryId("ALL")}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                activeCategoryId === "ALL"
                  ? "bg-[#1C1917] text-white"
                  : "bg-[#F6EFE6] text-[#44403C]"
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setActiveCategoryId(cat.id);
                  setFocused3dCategoryId(cat.id);
                }}
                className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  activeCategoryId === cat.id
                    ? "bg-[#1C1917] text-white"
                    : "bg-[#F6EFE6] text-[#44403C]"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Menu Content: Interactive 3D Dining Room or Classic Grid */}
      <main className="mx-auto max-w-6xl px-4 py-6 space-y-8">
        {viewMode === "3d" ? (
          <DiningRoom3D
            restaurantName={restaurant.name}
            currency={currency}
            categories={categories}
            dietaryFilter={dietaryFilter}
            searchQuery={searchQuery}
            focusedCategoryId={focused3dCategoryId}
            onOpenWaiter={() => setWaiterOpen(true)}
            onSelectItem={(item) => {
              setEditingCartItem(null);
              setModalItem(item);
            }}
          />
        ) : filteredCategories.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center space-y-2">
              <p className="font-semibold text-[#1C1917]">No dishes matched your filters</p>
              <p className="text-sm text-[#6B635B]">
                Try clearing your search or dietary filter to view the full menu.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery("");
                  setDietaryFilter("ALL");
                  setActiveCategoryId("ALL");
                }}
              >
                Reset Filters
              </Button>
            </CardContent>
          </Card>
        ) : (
          filteredCategories.map((cat) => (
            <section key={cat.id} className="space-y-4">
              <div>
                <h2 className="text-xl font-bold text-[#1C1917]">{cat.name}</h2>
                {cat.description && <p className="text-sm text-[#6B635B]">{cat.description}</p>}
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {cat.items.map((item) => {
                  const unavailable = !item.isAvailable || item.isSoldOut;
                  return (
                    <Card
                      key={item.id}
                      className={`overflow-hidden flex flex-col justify-between ${
                        unavailable ? "opacity-75" : ""
                      }`}
                    >
                      <div>
                        {item.imageUrl && (
                          <div className="relative h-40 w-full bg-[#F6EFE6]">
                            <img
                              src={resolveAssetUrl(item.imageUrl)}
                              alt={item.name}
                              className="h-full w-full object-cover"
                              loading="lazy"
                            />
                            {unavailable && (
                              <div className="absolute inset-0 bg-black/45 flex items-center justify-center">
                                <Badge variant="danger">
                                  {item.isSoldOut ? "Sold Out" : "Unavailable"}
                                </Badge>
                              </div>
                            )}
                          </div>
                        )}
                        <div className="p-4 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <Badge variant={item.isVeg ? "success" : "danger"}>
                              {item.dietaryTag.replace("_", " ")}
                            </Badge>
                            {item.isPopular && (
                              <Badge>
                                <Sparkles className="h-3 w-3" />
                                Popular
                              </Badge>
                            )}
                          </div>
                          <h3 className="font-semibold text-base text-[#1C1917]">{item.name}</h3>
                          <p className="text-xs text-[#6B635B] line-clamp-2">
                            {item.description ?? "No description provided by the restaurant."}
                          </p>
                        </div>
                      </div>

                      <div className="px-4 pb-4 pt-2 flex items-center justify-between border-t border-[#E6DCCF]/50">
                        <div>
                          <p className="text-base font-bold text-[#1C1917] tabular-nums">
                            {formatMoney(item.price, currency)}
                          </p>
                          {item.prepTimeMinutes && (
                            <p className="text-[11px] text-[#6B635B] inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />~{item.prepTimeMinutes}m prep
                            </p>
                          )}
                        </div>
                        <Button
                          size="sm"
                          disabled={unavailable}
                          onClick={() => {
                            setEditingCartItem(null);
                            setModalItem(item);
                          }}
                        >
                          {unavailable
                            ? item.isSoldOut
                              ? "Sold Out"
                              : "Unavailable"
                            : item.variants.length > 0 || item.modifierGroups.length > 0
                              ? "Customize"
                              : "Add"}
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </main>

      {/* Floating Bottom Cart Bar */}
      {totalCartQty > 0 && (
        <div className="fixed bottom-4 left-4 right-4 z-30 mx-auto max-w-3xl">
          <div className="flex items-center justify-between rounded-2xl bg-[#1C1917] px-5 py-3.5 text-white shadow-xl">
            <div>
              <p className="text-xs text-stone-300">
                {totalCartQty} {totalCartQty === 1 ? "item" : "items"} in cart
              </p>
              <p className="text-base font-bold tabular-nums">
                {serverPreview
                  ? `${formatMoney(serverPreview.totalAmount, currency)} (incl. ${serverPreview.taxLabel})`
                  : "Calculating total..."}
              </p>
            </div>
            <Button onClick={() => setCartDrawerOpen(true)}>View Cart & Checkout</Button>
          </div>
        </div>
      )}

      {/* Virtual Waiter Panel */}
      <VirtualWaiterPanel
        open={waiterOpen}
        onClose={() => setWaiterOpen(false)}
        restaurantName={restaurant.name}
        currency={currency}
        categories={categories}
        cartItemIds={cart.map((c) => c.menuItem.id)}
        onSelectCategory={(catId) => {
          setActiveCategoryId(catId);
          setFocused3dCategoryId(catId);
        }}
        onSelectDietaryFilter={(tag) => setDietaryFilter(tag)}
        onOpenItem={(item) => {
          setEditingCartItem(null);
          setModalItem(item);
        }}
      />

      {/* Item Customization Modal */}
      <ItemCustomizationModal
        item={modalItem}
        currency={currency}
        initialCartItem={editingCartItem}
        onClose={() => {
          setModalItem(null);
          setEditingCartItem(null);
        }}
        onSave={handleSaveCartItem}
      />

      {/* Cart Drawer */}
      <Dialog open={cartDrawerOpen} onOpenChange={setCartDrawerOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Your Table Cart</DialogTitle>
            <DialogDescription>
              {tableSession
                ? `Table ${tableSession.tableNumber} · Prices verified by server`
                : "Scan your table QR code to enable order placement."}
            </DialogDescription>
          </DialogHeader>

          {cart.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <ShoppingBag className="mx-auto h-10 w-10 text-[#9A9086]" />
              <p className="text-sm text-[#6B635B]">Your cart is empty.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
                {cart.map((line, idx) => {
                  const previewLine = serverPreview?.items[idx];
                  return (
                    <div
                      key={line.cartKey}
                      className="rounded-xl border border-[#E6DCCF] bg-[#FCF9F4] p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-semibold text-sm text-[#1C1917]">
                            {line.menuItem.name}
                          </p>
                          {line.variantName && (
                            <p className="text-xs text-[#6B635B]">Portion: {line.variantName}</p>
                          )}
                          {line.modifierNames.length > 0 && (
                            <p className="text-xs text-[#6B635B]">
                              {line.modifierNames.join(" · ")}
                            </p>
                          )}
                          {line.specialInstructions && (
                            <p className="text-xs italic text-[#9A3412]">
                              Note: {line.specialInstructions}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          aria-label={`Remove ${line.menuItem.name}`}
                          onClick={() => updateCart(cart.filter((c) => c.cartKey !== line.cartKey))}
                          className="text-[#6B635B] hover:text-[#B91C1C] p-1 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-7 w-7"
                            onClick={() => handleChangeCartQuantity(line.cartKey, -1)}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="text-sm font-semibold tabular-nums w-5 text-center">
                            {line.quantity}
                          </span>
                          <Button
                            size="icon"
                            variant="outline"
                            className="h-7 w-7"
                            onClick={() => handleChangeCartQuantity(line.cartKey, 1)}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="h-7 text-xs px-2"
                            onClick={() => {
                              setEditingCartItem(line);
                              setModalItem(line.menuItem);
                            }}
                          >
                            Edit
                          </Button>
                        </div>
                        <span className="font-semibold text-sm tabular-nums">
                          {previewLine ? formatMoney(previewLine.lineTotal, currency) : "—"}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Server-calculated Price Breakdown */}
              <div className="rounded-xl border border-[#E6DCCF] bg-white p-4 space-y-2 text-sm">
                <div className="flex justify-between text-[#57534E]">
                  <span>Subtotal</span>
                  <span className="tabular-nums">
                    {serverPreview ? formatMoney(serverPreview.subtotal, currency) : "—"}
                  </span>
                </div>
                <div className="flex justify-between text-[#57534E]">
                  <span>
                    {serverPreview?.taxLabel ?? "Tax"} ({serverPreview?.taxRatePercent ?? 5}%)
                  </span>
                  <span className="tabular-nums">
                    {serverPreview ? formatMoney(serverPreview.taxAmount, currency) : "—"}
                  </span>
                </div>
                <div className="flex justify-between border-t border-[#E6DCCF] pt-2 font-bold text-base text-[#1C1917]">
                  <span>Payable Total</span>
                  <span className="tabular-nums">
                    {previewLoading
                      ? "Syncing..."
                      : serverPreview
                        ? formatMoney(serverPreview.totalAmount, currency)
                        : "—"}
                  </span>
                </div>
              </div>

              <Button
                className="w-full"
                size="lg"
                disabled={!tableSession || previewLoading || !serverPreview}
                onClick={() => {
                  setCartDrawerOpen(false);
                  setCheckoutOpen(true);
                }}
              >
                {tableSession ? "Proceed to Verification & Checkout" : "Scan Table QR to Checkout"}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Checkout & OTP Verification Dialog */}
      <Dialog open={checkoutOpen} onOpenChange={setCheckoutOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Confirm Order & Verify Phone</DialogTitle>
            <DialogDescription>
              {restaurant.name} · Table {tableSession?.tableNumber}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="cust-name">Your Name</Label>
              <Input
                id="cust-name"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="e.g., Ananya Rao"
                required
              />
            </div>

            <div>
              <Label htmlFor="cust-phone">Mobile Number (for OTP verification)</Label>
              <div className="flex gap-2">
                <Input
                  id="cust-phone"
                  value={customerPhone}
                  onChange={(e) => {
                    setCustomerPhone(e.target.value);
                    setOtpVerified(false);
                  }}
                  placeholder="+919876543210"
                  required
                />
                {restaurant.settings?.requireOtpForOrders && (
                  <Button
                    variant="outline"
                    onClick={handleRequestOtp}
                    disabled={otpSending}
                    className="shrink-0"
                  >
                    {otpSending ? "Sending..." : otpVerificationId ? "Resend OTP" : "Send OTP"}
                  </Button>
                )}
              </div>
            </div>

            {restaurant.settings?.requireOtpForOrders && otpVerificationId && (
              <div className="rounded-xl border border-[#E6DCCF] bg-[#FCF9F4] p-3.5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="cust-otp" className="mb-0">
                    Enter 6-Digit OTP
                  </Label>
                  {otpVerified && (
                    <Badge variant="success">
                      <CheckCircle2 className="h-3 w-3" /> Verified
                    </Badge>
                  )}
                </div>
                <div className="flex gap-2">
                  <Input
                    id="cust-otp"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    placeholder="123456"
                    maxLength={6}
                    disabled={otpVerified}
                  />
                  <Button
                    variant="secondary"
                    onClick={handleVerifyOtp}
                    disabled={otpVerifying || otpVerified}
                  >
                    {otpVerifying ? "Checking..." : otpVerified ? "Verified" : "Verify"}
                  </Button>
                </div>
                <p className="text-[11px] text-[#6B635B]">
                  In development mode, the generated 6-digit OTP is printed in the API server
                  terminal logs.
                </p>
              </div>
            )}

            <div>
              <Label htmlFor="cust-notes">Order Notes (Optional)</Label>
              <Textarea
                id="cust-notes"
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                placeholder="Any allergy alert or serving preference..."
                className="min-h-[60px]"
              />
            </div>

            <div>
              <Label>Payment Method</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("CASH_AT_COUNTER")}
                  className={`rounded-lg border p-3 text-left text-xs cursor-pointer ${
                    paymentMethod === "CASH_AT_COUNTER"
                      ? "border-[#9A3412] bg-[#F6EFE6]"
                      : "border-[#E6DCCF] bg-white"
                  }`}
                >
                  <p className="font-semibold text-[#1C1917]">Cash / Pay at Counter</p>
                  <p className="text-[#6B635B]">Settle bill after dining</p>
                </button>
                <button
                  type="button"
                  disabled={!restaurant.settings?.allowOnlinePayment}
                  onClick={() => setPaymentMethod("ONLINE")}
                  className="rounded-lg border border-[#E6DCCF] bg-stone-50 p-3 text-left text-xs opacity-60 cursor-not-allowed"
                >
                  <p className="font-semibold text-[#1C1917]">Online Payment</p>
                  <p className="text-[#6B635B]">
                    {restaurant.settings?.allowOnlinePayment
                      ? "Pay securely online"
                      : "Disabled by restaurant config"}
                  </p>
                </button>
              </div>
            </div>

            {serverPreview && (
              <div className="rounded-xl border border-[#E6DCCF] bg-[#FCF9F4] p-3.5 text-xs space-y-1">
                <div className="flex justify-between font-semibold text-sm text-[#1C1917]">
                  <span>Total Payable</span>
                  <span className="tabular-nums">
                    {formatMoney(serverPreview.totalAmount, currency)}
                  </span>
                </div>
                <p className="text-[#6B635B]">
                  Estimated preparation time: ~{serverPreview.estimatedPrepMinutes} mins (estimate
                  only, not guaranteed).
                </p>
              </div>
            )}

            <Button
              size="lg"
              className="w-full"
              disabled={
                submittingOrder || (restaurant.settings?.requireOtpForOrders && !otpVerified)
              }
              onClick={handlePlaceOrder}
            >
              <ShieldCheck className="h-4 w-4" />
              {submittingOrder ? "Submitting Order..." : "Confirm & Place Order"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
