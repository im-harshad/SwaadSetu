"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  LogOut,
  Search,
  Shield,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ApiClientError, apiRequest } from "@/lib/api";
import { formatDateTime, formatMoney } from "@/lib/utils";

interface PlatformAnalyticsDto {
  totalRestaurants: number;
  activeRestaurants: number;
  pendingRestaurants: number;
  suspendedRestaurants: number;
  totalOrders: number;
  platformGrossOrderVolume: number;
}

interface AdminRestaurantDto {
  id: string;
  name: string;
  slug: string;
  status: "PENDING" | "ACTIVE" | "SUSPENDED";
  planName: string;
  onboardingFeeAmount: string;
  onboardingPaymentStatus: "UNPAID" | "SUBMITTED" | "VERIFIED";
  onboardingPaymentRef: string | null;
  suspensionReason: string | null;
  createdAt: string;
  members: Array<{ user: { name: string; email: string } }>;
  _count: { tables: number; menuItems: number; orders: number };
}

interface AuditLogDto {
  id: string;
  action: string;
  actorRole: string;
  targetType: string;
  createdAt: string;
  actorUser: { name: string; email: string } | null;
  restaurant: { name: string; slug: string } | null;
}

type TenantFilter = "ALL" | "PENDING" | "ACTIVE" | "SUSPENDED";

export default function PlatformAdminPage() {
  const router = useRouter();
  const { user, loading: authLoading, logout } = useAuth();
  const [analytics, setAnalytics] = useState<PlatformAnalyticsDto | null>(null);
  const [restaurants, setRestaurants] = useState<AdminRestaurantDto[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [statusFilter, setStatusFilter] = useState<TenantFilter>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [suspendTarget, setSuspendTarget] = useState<AdminRestaurantDto | null>(null);
  const [suspendReason, setSuspendReason] = useState("");

  useEffect(() => {
    if (!authLoading && (!user || user.platformRole !== "SUPER_ADMIN")) {
      router.replace("/login");
    }
  }, [authLoading, user, router]);

  const fetchData = useCallback(async () => {
    if (!user || user.platformRole !== "SUPER_ADMIN") return;
    setLoading(true);
    try {
      const [stats, rests, logs] = await Promise.all([
        apiRequest<PlatformAnalyticsDto>("/platform-admin/analytics"),
        apiRequest<AdminRestaurantDto[]>("/platform-admin/restaurants"),
        apiRequest<AuditLogDto[]>("/platform-admin/audit-logs"),
      ]);
      setAnalytics(stats);
      setRestaurants(rests);
      setAuditLogs(logs);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load admin console");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const handleApprove = async (restaurantId: string) => {
    try {
      await apiRequest(`/platform-admin/restaurants/${restaurantId}/approve`, {
        method: "POST",
      });
      toast.success("Restaurant approved and activated.");
      await fetchData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Approve failed");
    }
  };

  const handleSuspend = async () => {
    if (!suspendTarget) return;
    try {
      await apiRequest(`/platform-admin/restaurants/${suspendTarget.id}/suspend`, {
        method: "POST",
        body: JSON.stringify({
          reason: suspendReason.trim() || "Suspended by platform administrator",
        }),
      });
      toast.success("Restaurant suspended.");
      setSuspendTarget(null);
      setSuspendReason("");
      await fetchData();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Suspend failed");
    }
  };

  const submittedPaymentsCount = useMemo(
    () =>
      restaurants.filter((r) => r.status === "PENDING" && r.onboardingPaymentStatus === "SUBMITTED")
        .length,
    [restaurants],
  );

  const filteredRestaurants = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return restaurants.filter((r) => {
      if (statusFilter !== "ALL" && r.status !== statusFilter) return false;
      if (!q) return true;
      const hay =
        `${r.name} ${r.slug} ${r.members[0]?.user.name ?? ""} ${r.members[0]?.user.email ?? ""} ${r.onboardingPaymentRef ?? ""}`.toLowerCase();
      return hay.includes(q);
    });
  }, [restaurants, statusFilter, searchQuery]);

  return (
    <div className="min-h-screen bg-[#FCF9F4] text-[#1C1917]">
      <header className="border-b border-[#E6DCCF] bg-white px-4 sm:px-8 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#9A3412] text-white">
            <Shield className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold">SwaadSetu Platform Admin</h1>
            <p className="text-xs text-[#6B635B]">
              Multi-Tenant Verification, Onboarding Billing & Audit Console
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/">
            <Button variant="outline" size="sm">
              <ArrowLeft className="h-4 w-4" />
              Public Site
            </Button>
          </Link>
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await logout();
              router.push("/login");
            }}
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 sm:px-8 py-8 space-y-8">
        {loading || !analytics ? (
          <p className="text-sm text-[#6B635B]">Loading platform administration...</p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase text-[#6B635B]">
                    Total Restaurants
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold tabular-nums">{analytics.totalRestaurants}</p>
                  <p className="text-xs text-[#6B635B]">
                    {analytics.activeRestaurants} active · {analytics.pendingRestaurants} pending
                  </p>
                </CardContent>
              </Card>
              <Card className={submittedPaymentsCount > 0 ? "border-amber-300 bg-amber-50/40" : ""}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase text-[#6B635B] flex items-center justify-between">
                    <span>Payment Verification Queue</span>
                    <CreditCard className="h-4 w-4 text-amber-700" />
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold tabular-nums text-amber-900">
                    {submittedPaymentsCount}
                  </p>
                  <p className="text-xs text-[#6B635B]">
                    {analytics.suspendedRestaurants} suspended tenants
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase text-[#6B635B]">
                    Platform Orders
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold tabular-nums">{analytics.totalOrders}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase text-[#6B635B]">
                    Gross Order Volume
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-2xl font-bold tabular-nums">
                    {formatMoney(analytics.platformGrossOrderVolume)}
                  </p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <CardTitle>Registered Restaurants ({filteredRestaurants.length})</CardTitle>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        { id: "ALL", label: `All (${restaurants.length})` },
                        {
                          id: "PENDING",
                          label: `Pending (${restaurants.filter((r) => r.status === "PENDING").length})`,
                        },
                        {
                          id: "ACTIVE",
                          label: `Active (${restaurants.filter((r) => r.status === "ACTIVE").length})`,
                        },
                        {
                          id: "SUSPENDED",
                          label: `Suspended (${restaurants.filter((r) => r.status === "SUSPENDED").length})`,
                        },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setStatusFilter(tab.id)}
                        className={`rounded-full px-3 py-1 text-xs font-semibold transition-all cursor-pointer ${
                          statusFilter === tab.id
                            ? "bg-[#9A3412] text-white"
                            : "bg-[#F6F0E6] text-[#575049] hover:bg-[#EDE4D7]"
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="relative max-w-md">
                  <Search className="h-4 w-4 text-[#6B635B] absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by restaurant name, slug, owner email, or UTR ref..."
                    className="pl-9"
                  />
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {filteredRestaurants.length === 0 ? (
                  <p className="text-sm text-[#6B635B] py-4 text-center">
                    No restaurants match this filter.
                  </p>
                ) : (
                  filteredRestaurants.map((r) => (
                    <div
                      key={r.id}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border p-4 ${
                        r.status === "PENDING" && r.onboardingPaymentStatus === "SUBMITTED"
                          ? "border-amber-300 bg-amber-50/50"
                          : "border-[#E6DCCF] bg-[#FCF9F4]"
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold">{r.name}</span>
                          <span className="text-xs text-[#6B635B]">/{r.slug}</span>
                          <Badge
                            variant={
                              r.status === "ACTIVE"
                                ? "success"
                                : r.status === "PENDING"
                                  ? "warning"
                                  : "danger"
                            }
                          >
                            {r.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-[#6B635B]">
                          Owner: {r.members[0]?.user.name ?? "—"} ({r.members[0]?.user.email ?? "—"}
                          ) · {r._count.tables} tables · {r._count.menuItems} dishes ·{" "}
                          {r._count.orders} orders
                        </p>
                        <p className="text-xs text-[#44403C]">
                          Plan: <strong>{r.planName}</strong> ({formatMoney(r.onboardingFeeAmount)})
                          · Payment:{" "}
                          <Badge
                            variant={
                              r.onboardingPaymentStatus === "VERIFIED"
                                ? "success"
                                : r.onboardingPaymentStatus === "SUBMITTED"
                                  ? "warning"
                                  : "neutral"
                            }
                          >
                            {r.onboardingPaymentStatus}
                          </Badge>
                          {r.onboardingPaymentRef ? ` · Ref: ${r.onboardingPaymentRef}` : ""}
                        </p>
                        {r.suspensionReason && (
                          <p className="text-xs text-[#B91C1C]">Reason: {r.suspensionReason}</p>
                        )}
                      </div>

                      <div className="flex gap-2">
                        {r.status !== "ACTIVE" && (
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => void handleApprove(r.id)}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Verify Payment & Approve
                          </Button>
                        )}
                        {r.status !== "SUSPENDED" && (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => setSuspendTarget(r)}
                          >
                            <ShieldAlert className="h-3.5 w-3.5" />
                            Suspend
                          </Button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Recent Security & Governance Audit Logs</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs">
                {auditLogs.slice(0, 20).map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 border-b border-[#E6DCCF]/60 py-2"
                  >
                    <div>
                      <span className="font-semibold text-[#1C1917]">{log.action}</span> ·{" "}
                      <span className="text-[#6B635B]">
                        {log.actorUser?.email ?? "System"} ({log.actorRole})
                        {log.restaurant ? ` @ ${log.restaurant.name}` : ""}
                      </span>
                    </div>
                    <span className="text-[#6B635B] tabular-nums">
                      {formatDateTime(log.createdAt)}
                    </span>
                  </div>
                ))}
              </CardContent>
            </Card>
          </>
        )}
      </main>

      <Dialog open={Boolean(suspendTarget)} onOpenChange={(o) => !o && setSuspendTarget(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Suspend {suspendTarget?.name}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="suspend-reason">Suspension Reason</Label>
              <Textarea
                id="suspend-reason"
                value={suspendReason}
                onChange={(e) => setSuspendReason(e.target.value)}
                placeholder="Reason for suspending this tenant account..."
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setSuspendTarget(null)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleSuspend}>
                Confirm Suspend
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
