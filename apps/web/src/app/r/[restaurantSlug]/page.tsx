"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  Clock,
  MapPin,
  QrCode,
  Star,
  UtensilsCrossed,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { loadTableSession, saveTableSession } from "@/features/customer/sessionStorage";
import type { ActiveTableSession, PublicRestaurant } from "@/features/customer/types";
import { ApiClientError, apiRequest, resolveAssetUrl } from "@/lib/api";

export default function RestaurantWelcomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FCF9F4] p-4 sm:p-8">
          <div className="mx-auto max-w-2xl space-y-4">
            <Skeleton className="h-48 w-full rounded-2xl" />
            <Skeleton className="h-32 w-full rounded-2xl" />
          </div>
        </div>
      }
    >
      <RestaurantWelcomeContent />
    </Suspense>
  );
}

function RestaurantWelcomeContent() {
  const params = useParams<{ restaurantSlug: string }>();
  const searchParams = useSearchParams();
  const slug = params.restaurantSlug;
  const qrToken = searchParams.get("t");

  const [restaurant, setRestaurant] = useState<PublicRestaurant | null>(null);
  const [tableSession, setTableSession] = useState<ActiveTableSession | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      setLoading(true);
      setErrorMsg(null);
      try {
        const rest = await apiRequest<PublicRestaurant>(`/public/restaurants/${slug}`);
        if (cancelled) return;
        setRestaurant(rest);

        if (qrToken) {
          // Resolve and establish verified backend table session
          const session = await apiRequest<ActiveTableSession>("/table-sessions", {
            method: "POST",
            body: JSON.stringify({
              restaurantSlug: slug,
              qrToken,
            }),
          });
          if (cancelled) return;
          saveTableSession(slug, session);
          setTableSession(session);
        } else {
          const existing = loadTableSession(slug);
          setTableSession(existing);
        }
      } catch (err) {
        if (cancelled) return;
        setErrorMsg(
          err instanceof ApiClientError
            ? err.message
            : "Unable to load restaurant or verify table QR code.",
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void init();
    return () => {
      cancelled = true;
    };
  }, [slug, qrToken]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FCF9F4] p-4 sm:p-8">
        <div className="mx-auto max-w-2xl space-y-4">
          <Skeleton className="h-48 w-full rounded-2xl" />
          <Skeleton className="h-32 w-full rounded-2xl" />
          <Skeleton className="h-14 w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (errorMsg || !restaurant) {
    return (
      <div className="min-h-screen bg-[#FCF9F4] flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-6 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-[#B91C1C]">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-[#1C1917]">Table Verification Failed</h1>
            <p className="text-sm text-[#57534E]">
              {errorMsg ?? "This restaurant or table QR link is no longer active."}
            </p>
            <Link href="/">
              <Button variant="outline">Return to SwaadSetu Home</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FCF9F4] text-[#1C1917]">
      {/* Cover Banner */}
      <div className="relative h-48 sm:h-64 w-full overflow-hidden bg-[#431407]">
        {restaurant.coverImageUrl && (
          <img
            src={resolveAssetUrl(restaurant.coverImageUrl)}
            alt={`${restaurant.name} ambience`}
            className="h-full w-full object-cover"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
        <div className="absolute top-4 left-4 right-4 flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-full bg-black/45 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-xs hover:bg-black/65"
          >
            <UtensilsCrossed className="h-3.5 w-3.5" />
            SwaadSetu
          </Link>
          <Badge variant={restaurant.settings?.isAcceptingOrders ? "success" : "warning"}>
            {restaurant.settings?.isAcceptingOrders ? "Open & Accepting Orders" : "Paused"}
          </Badge>
        </div>
      </div>

      {/* Main Card */}
      <div className="mx-auto max-w-2xl px-4 pb-16 -mt-12 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <Card className="overflow-hidden shadow-md">
            <CardContent className="p-6 space-y-6">
              {/* Brand Header */}
              <div className="flex items-start gap-4">
                {restaurant.logoUrl ? (
                  <img
                    src={resolveAssetUrl(restaurant.logoUrl)}
                    alt={`${restaurant.name} logo`}
                    className="h-16 w-16 rounded-2xl border border-[#E6DCCF] bg-white object-cover shrink-0"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#9A3412] text-white shrink-0">
                    <UtensilsCrossed className="h-7 w-7" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-2xl font-bold tracking-tight text-[#1C1917]">
                      {restaurant.name}
                    </h1>
                    {restaurant.ratingSummary.averageRating !== null && (
                      <Badge variant="success">
                        <Star className="h-3 w-3 fill-current" />
                        {restaurant.ratingSummary.averageRating} (
                        {restaurant.ratingSummary.totalReviews})
                      </Badge>
                    )}
                  </div>
                  {restaurant.cuisineType && (
                    <p className="text-sm font-medium text-[#9A3412] mt-0.5">
                      {restaurant.cuisineType}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-3 text-xs text-[#6B635B]">
                    {restaurant.address && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" />
                        {restaurant.address}
                      </span>
                    )}
                    {restaurant.settings?.openingHoursText && (
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {restaurant.settings.openingHoursText}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Verified Table Banner */}
              {tableSession ? (
                <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
                  <div className="flex items-center gap-3">
                    <QrCode className="h-5 w-5 text-[#15803D]" />
                    <div>
                      <p className="text-sm font-semibold text-[#15803D]">
                        Verified Table: {tableSession.tableNumber}
                      </p>
                      <p className="text-xs text-[#166534]">{tableSession.tableLabel}</p>
                    </div>
                  </div>
                  <Badge variant="success">Active Session</Badge>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-[#B45309] space-y-1">
                  <p className="font-semibold">No active table QR session detected.</p>
                  <p>
                    You can browse the menu, or scan your dining table QR code to place an order.
                  </p>
                </div>
              )}

              {/* Welcome Message */}
              <div className="rounded-xl border border-[#E6DCCF] bg-[#FCF9F4] p-4 space-y-2">
                <p className="text-sm leading-relaxed text-[#44403C]">
                  {restaurant.welcomeMessage ??
                    restaurant.description ??
                    `Welcome to ${restaurant.name}. Browse our menu and place your order directly from your table.`}
                </p>
              </div>

              {/* Virtual Waiter Intro */}
              <div className="flex items-start gap-3 rounded-xl border border-[#E6DCCF] bg-white p-4">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F6EFE6] text-[#9A3412] shrink-0">
                  <Bot className="h-5 w-5" />
                </div>
                <div className="text-sm">
                  <p className="font-semibold text-[#1C1917]">Meet Your Virtual Waiter</p>
                  <p className="text-xs text-[#6B635B] mt-0.5">
                    Need help choosing between veg, Jain, spicy, or quick-prep dishes? Our virtual
                    waiter uses live menu records to guide you—or skip straight to the menu.
                  </p>
                </div>
              </div>

              {/* Actions */}
              <div className="grid gap-3 sm:grid-cols-2 pt-1">
                <Link href={`/r/${slug}/menu?waiter=1`} className="w-full">
                  <Button variant="outline" size="lg" className="w-full">
                    <Bot className="h-4 w-4 text-[#9A3412]" />
                    Ask Virtual Waiter
                  </Button>
                </Link>
                <Link href={`/r/${slug}/menu`} className="w-full">
                  <Button size="lg" className="w-full">
                    Enter 3D Dining Room & Menu
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              </div>
            </CardContent>
          </Card>
        </motion.div>
      </div>
    </div>
  );
}
