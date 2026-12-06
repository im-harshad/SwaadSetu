"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChefHat,
  Clock,
  Flame,
  LogOut,
  RefreshCw,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { OrderDetailDto } from "@/features/customer/types";
import { ApiClientError, apiRequest } from "@/lib/api";
import { createStaffSocket } from "@/lib/socket";

function minutesSince(iso: string | null): number {
  if (!iso) return 0;
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
}

function playTicketChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.setValueAtTime(880, now + 0.11);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.33);
  } catch {
    // Browser autoplay or headless browser may block audio cleanly
  }
}

export default function KitchenDisplayPage() {
  const router = useRouter();
  const {
    user,
    memberships,
    activeRestaurantId,
    setActiveRestaurantId,
    loading: authLoading,
    logout,
  } = useAuth();

  const [orders, setOrders] = useState<OrderDetailDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [socketConnected, setSocketConnected] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [chimeEnabled, setChimeEnabled] = useState(true);
  const chimeRef = useRef(chimeEnabled);
  chimeRef.current = chimeEnabled;
  const [, setTick] = useState(0);

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(id);
  }, []);

  const fetchKitchenOrders = useCallback(async () => {
    if (!activeRestaurantId) {
      setLoading(false);
      return;
    }
    try {
      const data = await apiRequest<OrderDetailDto[]>(`/kitchen/${activeRestaurantId}/orders`);
      setOrders(data);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load kitchen queue");
    } finally {
      setLoading(false);
    }
  }, [activeRestaurantId]);

  useEffect(() => {
    void fetchKitchenOrders();
  }, [fetchKitchenOrders]);

  useEffect(() => {
    if (!activeRestaurantId) return;
    const socket = createStaffSocket();
    socket.on("connect", () => {
      setSocketConnected(true);
      void fetchKitchenOrders();
    });
    socket.on("disconnect", () => {
      setSocketConnected(false);
    });

    const onKitchenUpdate = () => void fetchKitchenOrders();
    socket.on("order:confirmed", (p: { orderNumber?: string }) => {
      toast.info(`Kitchen ticket confirmed: ${p.orderNumber ?? ""}`);
      if (chimeRef.current) {
        playTicketChime();
      }
      onKitchenUpdate();
    });
    socket.on("order:preparing", onKitchenUpdate);
    socket.on("order:ready", onKitchenUpdate);
    socket.on("order:served", onKitchenUpdate);
    socket.on("order:cancelled", onKitchenUpdate);

    return () => {
      socket.disconnect();
    };
  }, [activeRestaurantId, fetchKitchenOrders]);

  const handleAction = async (orderId: string, action: "start" | "ready") => {
    if (!activeRestaurantId) return;
    setBusyId(orderId);
    try {
      await apiRequest(`/kitchen/${activeRestaurantId}/orders/${orderId}/${action}`, {
        method: "POST",
      });
      toast.success(action === "start" ? "Preparation started" : "Order marked Ready!");
      await fetchKitchenOrders();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Kitchen action failed");
    } finally {
      setBusyId(null);
    }
  };

  const activeMembership =
    memberships.find((m) => m.restaurant.id === activeRestaurantId) ?? memberships[0];

  const newOrders = orders.filter((o) => o.status === "CONFIRMED");
  const preparingOrders = orders.filter((o) => o.status === "PREPARING");
  const readyOrders = orders.filter((o) => o.status === "READY");

  const kdsLoadSummary = useMemo(() => {
    const totalDishes = orders
      .filter((o) => o.status === "CONFIRMED" || o.status === "PREPARING")
      .reduce((sum, ord) => sum + ord.items.reduce((itemSum, i) => itemSum + i.quantity, 0), 0);
    const overdueTickets = orders.filter(
      (o) =>
        (o.status === "CONFIRMED" || o.status === "PREPARING") &&
        minutesSince(o.confirmedAt ?? o.createdAt) >= 18,
    ).length;
    return { totalDishes, overdueTickets };
  }, [orders]);

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-stone-950 p-6">
        <Skeleton className="h-20 w-full bg-stone-800" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#181513] text-[#FCF9F4] flex flex-col">
      <header className="border-b border-stone-800 bg-stone-900/95 px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#9A3412] text-white shadow-sm">
            <ChefHat className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight">
                Kitchen Display System
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 rounded-full bg-stone-800 border border-stone-700 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
                <Flame className="h-3 w-3" />
                {kdsLoadSummary.totalDishes} dishes in queue
              </span>
              {kdsLoadSummary.overdueTickets > 0 && (
                <span className="inline-flex items-center rounded-full bg-red-600/20 border border-red-500/40 px-2.5 py-0.5 text-[11px] font-semibold text-red-300">
                  {kdsLoadSummary.overdueTickets} overdue
                </span>
              )}
            </div>
            <p className="text-xs text-stone-400">
              {activeMembership?.restaurant.name ?? "Select Restaurant"} · Real-Time Expo & Hot-Pass
              Board
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {memberships.length > 1 && (
            <select
              aria-label="Select restaurant"
              value={activeRestaurantId ?? ""}
              onChange={(e) => setActiveRestaurantId(e.target.value)}
              className="h-9 rounded-lg border border-stone-700 bg-stone-800 px-3 text-xs text-white"
            >
              {memberships.map((m) => (
                <option key={m.id} value={m.restaurant.id}>
                  {m.restaurant.name}
                </option>
              ))}
            </select>
          )}

          <Badge variant={socketConnected ? "success" : "danger"}>
            {socketConnected ? (
              <>
                <Wifi className="h-3 w-3" /> Live Connected
              </>
            ) : (
              <>
                <WifiOff className="h-3 w-3" /> Reconnecting
              </>
            )}
          </Badge>

          <Button
            size="sm"
            variant="outline"
            className="border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700"
            onClick={() => setChimeEnabled((v) => !v)}
            title={chimeEnabled ? "Mute new-ticket sound chime" : "Enable sound chime"}
          >
            {chimeEnabled ? (
              <Volume2 className="h-4 w-4 text-emerald-400" />
            ) : (
              <VolumeX className="h-4 w-4 text-stone-400" />
            )}
            <span className="hidden sm:inline">{chimeEnabled ? "Chime On" : "Muted"}</span>
          </Button>

          <Button
            size="sm"
            variant="outline"
            className="border-stone-700 bg-stone-800 text-white hover:bg-stone-700"
            onClick={() => void fetchKitchenOrders()}
          >
            <RefreshCw className="h-4 w-4" />
            Sync
          </Button>

          {activeMembership?.role !== "KITCHEN" && (
            <Link href="/restaurant">
              <Button
                size="sm"
                variant="outline"
                className="border-stone-700 bg-stone-800 text-white hover:bg-stone-700"
              >
                <ArrowLeft className="h-4 w-4" />
                Dashboard
              </Button>
            </Link>
          )}

          <Button
            size="sm"
            variant="ghost"
            className="text-stone-300 hover:bg-stone-800 hover:text-white"
            onClick={async () => {
              await logout();
              router.push("/login");
            }}
          >
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </header>

      <main className="flex-1 p-4 sm:p-6 grid gap-5 lg:grid-cols-3">
        {[
          {
            title: "New Confirmed",
            count: newOrders.length,
            accent: "border-amber-500/60",
            badgeVariant: "warning" as const,
            items: newOrders,
            actionLabel: "Start Preparation",
            actionType: "start" as const,
          },
          {
            title: "Preparing",
            count: preparingOrders.length,
            accent: "border-orange-500/60",
            badgeVariant: "default" as const,
            items: preparingOrders,
            actionLabel: "Mark Ready",
            actionType: "ready" as const,
          },
          {
            title: "Ready for Pickup",
            count: readyOrders.length,
            accent: "border-emerald-500/60",
            badgeVariant: "success" as const,
            items: readyOrders,
            actionLabel: null,
            actionType: null,
          },
        ].map((col) => (
          <section
            key={col.title}
            className={`rounded-2xl border ${col.accent} bg-stone-900/95 p-4 flex flex-col gap-4`}
          >
            <div className="flex items-center justify-between border-b border-stone-800 pb-3">
              <h2 className="text-lg font-bold tracking-tight">{col.title}</h2>
              <Badge variant={col.badgeVariant}>{col.count}</Badge>
            </div>

            {loading ? (
              <Skeleton className="h-32 bg-stone-800" />
            ) : col.items.length === 0 ? (
              <div className="py-12 text-center text-sm text-stone-500">
                No tickets in {col.title.toLowerCase()}.
              </div>
            ) : (
              <div className="space-y-4">
                {col.items.map((ord) => {
                  const elapsed = minutesSince(ord.confirmedAt ?? ord.createdAt);
                  const urgencyBadge =
                    ord.status === "READY"
                      ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/40"
                      : elapsed >= 18
                        ? "bg-red-500/25 text-red-200 border-red-500/50 animate-pulse"
                        : elapsed >= 10
                          ? "bg-amber-500/20 text-amber-200 border-amber-500/40"
                          : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";

                  return (
                    <Card
                      key={ord.id}
                      className="bg-stone-800/95 border-stone-700 text-white shadow-md"
                    >
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="text-lg font-bold text-white">
                            Table {ord.table.tableNumber}
                          </CardTitle>
                          <span className="text-xs font-mono text-orange-300 bg-stone-900 px-2 py-0.5 rounded">
                            {ord.orderNumber}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-semibold ${urgencyBadge}`}
                          >
                            <Clock className="h-3 w-3" />
                            {elapsed}m elapsed
                          </span>
                          {ord.estimatedPrepMinutes && (
                            <span className="text-stone-400">
                              Target ~{ord.estimatedPrepMinutes}m
                            </span>
                          )}
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        <div className="space-y-2.5 border-t border-stone-700 pt-3">
                          {ord.items.map((item) => (
                            <div key={item.id} className="flex items-start gap-2.5 text-sm">
                              <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-md bg-stone-900 px-1.5 text-xs font-bold text-amber-300 border border-stone-700 shrink-0">
                                {item.quantity}x
                              </span>
                              <div className="min-w-0">
                                <p className="font-semibold text-base leading-tight">
                                  {item.itemNameSnapshot}
                                  {item.variantNameSnapshot ? ` (${item.variantNameSnapshot})` : ""}
                                </p>
                                {item.modifiers.length > 0 && (
                                  <p className="text-xs text-amber-300 mt-0.5">
                                    {item.modifiers
                                      .map(
                                        (m) =>
                                          `${m.modifierGroupNameSnapshot}: ${m.modifierOptionNameSnapshot}`,
                                      )
                                      .join(" · ")}
                                  </p>
                                )}
                                {item.specialInstructions && (
                                  <p className="text-xs font-semibold text-red-300 mt-0.5">
                                    Note: {item.specialInstructions}
                                  </p>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>

                        {ord.customerNotes && (
                          <div className="rounded-lg bg-stone-900 p-2.5 text-xs text-amber-200 border border-amber-500/30">
                            Order Note: {ord.customerNotes}
                          </div>
                        )}

                        {col.actionLabel && col.actionType && (
                          <Button
                            size="lg"
                            className="w-full h-12 text-base font-bold"
                            variant={col.actionType === "ready" ? "success" : "default"}
                            disabled={busyId === ord.id}
                            onClick={() => void handleAction(ord.id, col.actionType!)}
                          >
                            {busyId === ord.id ? "Updating..." : col.actionLabel}
                          </Button>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </main>
    </div>
  );
}
