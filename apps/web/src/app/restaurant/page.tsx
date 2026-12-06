"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SUBSCRIPTION_PLANS, type SubscriptionPlanId } from "@swaadsetu/shared";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChefHat,
  ClipboardList,
  Clock,
  CreditCard,
  ExternalLink,
  IndianRupee,
  QrCode,
  RefreshCw,
  UtensilsCrossed,
} from "lucide-react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiClientError, apiRequest } from "@/lib/api";
import { createStaffSocket } from "@/lib/socket";
import { formatDateTime, formatMoney } from "@/lib/utils";

interface OverviewData {
  timezone: string;
  currency: string;
  todayDate: string;
  todayOrderCount: number;
  pendingApprovals: number;
  confirmedCount: number;
  preparingCount: number;
  readyCount: number;
  completedCount: number;
  todaySales: number;
  averageOrderValue: number;
  popularItems: Array<{ name: string; quantity: number; revenue: number }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    status: string;
    totalAmount: string;
    createdAt: string;
    table: { tableNumber: string };
  }>;
}

interface TablePulseDto {
  id: string;
  tableNumber: string;
  label: string;
  isActive: boolean;
  qrToken: string;
  qrRevokedAt: string | null;
  _count: { sessions: number; orders: number };
}

export default function RestaurantOverviewPage() {
  const router = useRouter();
  const { user, activeRestaurantId, memberships, refreshAuth, logout } = useAuth();
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [tables, setTables] = useState<TablePulseDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const activeMembership = memberships.find((m) => m.restaurant.id === activeRestaurantId);
  const isPending = activeMembership?.restaurant.status === "PENDING";

  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlanId>("STARTER");
  const [paymentRef, setPaymentRef] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [submittingPayment, setSubmittingPayment] = useState(false);

  useEffect(() => {
    if (activeMembership?.restaurant.planName?.includes("Pro")) {
      setSelectedPlan("PRO");
    } else {
      setSelectedPlan("STARTER");
    }
  }, [activeMembership]);

  const fetchOverview = useCallback(async () => {
    if (!activeRestaurantId || isPending) {
      setLoading(false);
      return;
    }
    try {
      const [data, tbls] = await Promise.all([
        apiRequest<OverviewData>(`/restaurants/${activeRestaurantId}/analytics/overview`),
        apiRequest<TablePulseDto[]>(`/restaurants/${activeRestaurantId}/tables`),
      ]);
      setOverview(data);
      setTables(tbls);
    } finally {
      setLoading(false);
    }
  }, [activeRestaurantId, isPending]);

  useEffect(() => {
    void fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    if (!activeRestaurantId || isPending) return;
    const socket = createStaffSocket();
    const onOrderEvent = () => void fetchOverview();
    socket.on("order:created", onOrderEvent);
    socket.on("order:approved", onOrderEvent);
    socket.on("order:preparing", onOrderEvent);
    socket.on("order:ready", onOrderEvent);
    socket.on("order:served", onOrderEvent);
    socket.on("order:rejected", onOrderEvent);
    socket.on("order:cancelled", onOrderEvent);
    return () => {
      socket.disconnect();
    };
  }, [activeRestaurantId, isPending, fetchOverview]);

  const handleQuickApprove = async (orderId: string) => {
    if (!activeRestaurantId) return;
    setApprovingId(orderId);
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/orders/${orderId}/approve`, {
        method: "POST",
      });
      toast.success("Order approved and dispatched to kitchen!");
      await fetchOverview();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not approve order");
    } finally {
      setApprovingId(null);
    }
  };

  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurantId) return;
    setSubmittingPayment(true);
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/onboarding-payment`, {
        method: "POST",
        body: JSON.stringify({
          planId: selectedPlan,
          paymentReference: paymentRef.trim(),
          paymentNotes: paymentNotes.trim() || undefined,
        }),
      });
      await refreshAuth();
      toast.success("Onboarding payment submitted! Awaiting Super Admin verification.");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to submit payment details");
    } finally {
      setSubmittingPayment(false);
    }
  };

  if (isPending && activeMembership) {
    const rest = activeMembership.restaurant;
    const paymentStatus = rest.onboardingPaymentStatus ?? "UNPAID";

    return (
      <DashboardShell>
        <div className="max-w-2xl mx-auto space-y-6">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div>
              <Badge variant="warning">Pending Super Admin Approval</Badge>
              <h1 className="mt-2 text-2xl font-bold">{rest.name} — Onboarding Activation</h1>
              <p className="text-sm text-[#6B635B]">
                Once your onboarding payment is verified by a SwaadSetu Super Admin, your Restaurant
                Owner, Front-Desk Staff, and Kitchen Staff tools unlock automatically.
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={() => void refreshAuth()}>
              <RefreshCw className="h-4 w-4" />
              Check Status
            </Button>
          </div>

          {paymentStatus === "SUBMITTED" ? (
            <Card className="border-emerald-200 bg-emerald-50/50">
              <CardHeader>
                <div className="flex items-center gap-2 text-[#15803D]">
                  <CheckCircle2 className="h-5 w-5" />
                  <CardTitle>Payment Reference Submitted</CardTitle>
                </div>
                <CardDescription>
                  Your onboarding payment is under review by the SwaadSetu Super Admin team.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p>
                  <strong>Plan:</strong> {rest.planName ?? "SwaadSetu Starter"}
                </p>
                <p>
                  <strong>Amount:</strong> {formatMoney(rest.onboardingFeeAmount ?? 1999, "INR")}
                </p>
                <p>
                  <strong>Submitted Reference:</strong>{" "}
                  <span className="font-mono">{rest.onboardingPaymentRef}</span>
                </p>
                <p className="text-xs text-[#6B635B] pt-2">
                  Click &ldquo;Check Status&rdquo; above after the Super Admin approves your
                  account.
                </p>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <div className="flex items-center gap-2 text-[#9A3412]">
                  <CreditCard className="h-5 w-5" />
                  <CardTitle>Step 2 of 2: Submit Onboarding Payment</CardTitle>
                </div>
                <CardDescription>
                  Confirm your selected plan and enter your UPI / NEFT / Bank transaction reference
                  after completing payment to SwaadSetu.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handlePaymentSubmit} className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(["STARTER", "PRO"] as const).map((id) => {
                      const p = SUBSCRIPTION_PLANS[id];
                      const active = selectedPlan === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setSelectedPlan(id)}
                          className={`rounded-xl border p-3 text-left cursor-pointer ${
                            active ? "border-[#9A3412] bg-[#F6EFE6]" : "border-[#E6DCCF] bg-white"
                          }`}
                        >
                          <p className="text-sm font-bold">{p.name}</p>
                          <p className="text-base font-bold text-[#9A3412] tabular-nums">
                            ₹{p.feeInr.toLocaleString("en-IN")}
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <Label htmlFor="pay-ref">Payment / UTR / Transaction Reference</Label>
                    <Input
                      id="pay-ref"
                      value={paymentRef}
                      onChange={(e) => setPaymentRef(e.target.value)}
                      placeholder="e.g., UTR432198765432"
                      required
                    />
                  </div>
                  <div>
                    <Label htmlFor="pay-notes">Payment Notes (Optional)</Label>
                    <Textarea
                      id="pay-notes"
                      value={paymentNotes}
                      onChange={(e) => setPaymentNotes(e.target.value)}
                      placeholder="Paid via UPI / bank transfer..."
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={submittingPayment}>
                    {submittingPayment
                      ? "Submitting..."
                      : "Submit Payment for Super Admin Approval"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </div>
      </DashboardShell>
    );
  }

  const firstActiveTable = tables.find((t) => t.isActive && !t.qrRevokedAt);
  const guest3dUrl =
    activeMembership && firstActiveTable
      ? `/r/${activeMembership.restaurant.slug}?t=${encodeURIComponent(firstActiveTable.qrToken)}`
      : null;

  const pendingOrders = overview?.recentOrders.filter((o) => o.status === "PENDING_APPROVAL") ?? [];

  return (
    <DashboardShell>
      <div className="space-y-6">
        {/* Executive Shift Header */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 rounded-2xl border border-[#E6DCCF] bg-white p-5 shadow-xs">
          <div>
            <div className="flex items-center gap-2">
              <Badge>Command Center</Badge>
              <span className="text-xs text-[#6B635B]">
                Timezone: {overview?.timezone ?? "Asia/Kolkata"}
              </span>
            </div>
            <h1 className="mt-1.5 text-2xl font-bold tracking-tight">
              {activeMembership?.restaurant.name ?? "Restaurant"} Operations
            </h1>
            <p className="text-sm text-[#6B635B]">
              Real-time shift metrics, floor table pulse, and instant order approvals.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {guest3dUrl && (
              <a href={guest3dUrl} target="_blank" rel="noreferrer">
                <Button variant="secondary" size="sm">
                  <ExternalLink className="h-4 w-4" />
                  Open Guest 3D Room ({firstActiveTable?.tableNumber})
                </Button>
              </a>
            )}
            <Link href="/restaurant/orders">
              <Button size="sm">
                Orders Desk
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link href="/kitchen">
              <Button variant="outline" size="sm">
                <ChefHat className="h-4 w-4" />
                Kitchen Display
              </Button>
            </Link>
          </div>
        </div>

        {activeMembership?.restaurant.status === "SUSPENDED" && (
          <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-3 text-sm text-[#B91C1C]">
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Restaurant Account Suspended</p>
              <p className="text-xs mt-0.5">
                Mutations and customer ordering are paused. Contact SwaadSetu platform support.
              </p>
            </div>
          </div>
        )}

        {!activeRestaurantId ? (
          user?.platformRole === "SUPER_ADMIN" ? (
            <Card>
              <CardHeader>
                <CardTitle>Signed in as Platform Super Admin</CardTitle>
                <CardDescription>
                  You are currently logged in as <strong>{user.email}</strong>. Because browser
                  cookies are shared across tabs on localhost, logging in as Super Admin replaced
                  the cafe owner session.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-wrap gap-3">
                <Link href="/platform-admin">
                  <Button>Open Platform Admin</Button>
                </Link>
                <Button
                  variant="outline"
                  onClick={async () => {
                    await logout();
                    router.push("/login");
                  }}
                >
                  Sign Out &amp; Sign In as Cafe Owner
                </Button>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="p-8 text-center text-sm text-[#6B635B]">
                You do not belong to a restaurant yet.
              </CardContent>
            </Card>
          )
        ) : loading || !overview ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : (
          <>
            {/* Pending Approval Action Queue */}
            {pendingOrders.length > 0 && (
              <Card className="border-amber-300 bg-amber-50/60">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-[#B45309]">
                      <Clock className="h-5 w-5" />
                      <CardTitle className="text-base">
                        Immediate Action: {overview.pendingApprovals} Order(s) Awaiting Approval
                      </CardTitle>
                    </div>
                    <Link href="/restaurant/orders?status=PENDING_APPROVAL">
                      <Button size="sm" variant="outline">
                        Open Full Queue
                      </Button>
                    </Link>
                  </div>
                </CardHeader>
                <CardContent className="grid gap-2.5 sm:grid-cols-2">
                  {pendingOrders.slice(0, 4).map((ord) => (
                    <div
                      key={ord.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 bg-white p-3 text-sm"
                    >
                      <div>
                        <p className="font-bold">
                          {ord.orderNumber} · Table {ord.table.tableNumber}
                        </p>
                        <p className="text-xs text-[#6B635B]">
                          {ord.customerName} ·{" "}
                          <span className="font-semibold text-[#1C1917]">
                            {formatMoney(ord.totalAmount, overview.currency)}
                          </span>
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="success"
                        disabled={approvingId === ord.id}
                        onClick={() => void handleQuickApprove(ord.id)}
                      >
                        <Check className="h-3.5 w-3.5" />
                        {approvingId === ord.id ? "..." : "Approve"}
                      </Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}

            {/* KPI Row */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-medium text-[#6B635B] uppercase">
                    Today&apos;s Orders
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex items-baseline justify-between">
                  <span className="text-3xl font-bold tabular-nums">
                    {overview.todayOrderCount}
                  </span>
                  <ClipboardList className="h-5 w-5 text-[#9A3412]" />
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-medium text-[#6B635B] uppercase">
                    Pending Approvals
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex items-baseline justify-between">
                  <span className="text-3xl font-bold tabular-nums text-[#B45309]">
                    {overview.pendingApprovals}
                  </span>
                  <Badge variant={overview.pendingApprovals > 0 ? "warning" : "success"}>
                    {overview.pendingApprovals > 0 ? "Needs Desk" : "Clear"}
                  </Badge>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-medium text-[#6B635B] uppercase">
                    Kitchen Pipeline
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex items-baseline justify-between">
                  <span className="text-3xl font-bold tabular-nums">
                    {overview.confirmedCount + overview.preparingCount}
                  </span>
                  <span className="text-xs text-[#6B635B]">
                    {overview.readyCount} ready · {overview.completedCount} served
                  </span>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs font-medium text-[#6B635B] uppercase">
                    Today&apos;s Revenue
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-bold tabular-nums">
                      {formatMoney(overview.todaySales, overview.currency)}
                    </span>
                    <IndianRupee className="h-4 w-4 text-[#15803D]" />
                  </div>
                  <p className="text-xs text-[#6B635B] tabular-nums">
                    Avg Order: {formatMoney(overview.averageOrderValue, overview.currency)}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* Live Floor Pulse + Quick Actions */}
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Live Floor Table Pulse</CardTitle>
                    <CardDescription>Real-time table sessions and open orders</CardDescription>
                  </div>
                  <Link href="/restaurant/tables">
                    <Button variant="outline" size="sm">
                      Manage Tables &amp; QR
                    </Button>
                  </Link>
                </CardHeader>
                <CardContent>
                  {tables.length === 0 ? (
                    <p className="text-sm text-[#6B635B]">
                      No tables created yet. Add tables to generate printable QR codes.
                    </p>
                  ) : (
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      {tables.map((t) => {
                        const busy = t._count.orders > 0 || t._count.sessions > 0;
                        return (
                          <div
                            key={t.id}
                            className={`rounded-xl border p-3 text-xs space-y-1 ${
                              !t.isActive
                                ? "border-stone-200 bg-stone-50 opacity-60"
                                : busy
                                  ? "border-[#9A3412]/40 bg-[#F6EFE6]"
                                  : "border-[#E6DCCF] bg-[#FCF9F4]"
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-bold text-sm">{t.tableNumber}</span>
                              <Badge
                                variant={busy ? "warning" : t.isActive ? "success" : "neutral"}
                              >
                                {busy ? "Occupied" : t.isActive ? "Free" : "Off"}
                              </Badge>
                            </div>
                            <p className="text-[#6B635B] truncate">{t.label}</p>
                            <p className="text-[11px] text-[#57534E]">
                              {t._count.sessions} session · {t._count.orders} open
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>Quick Workspace Shortcuts</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2.5 sm:grid-cols-2">
                  <Link href="/restaurant/menu">
                    <div className="rounded-xl border border-[#E6DCCF] bg-[#FCF9F4] p-3.5 hover:border-[#9A3412] transition-colors">
                      <UtensilsCrossed className="h-4 w-4 text-[#9A3412]" />
                      <p className="mt-2 font-semibold text-sm">Menu Studio</p>
                      <p className="text-[11px] text-[#6B635B]">Dishes, variants &amp; stock</p>
                    </div>
                  </Link>
                  <Link href="/restaurant/tables">
                    <div className="rounded-xl border border-[#E6DCCF] bg-[#FCF9F4] p-3.5 hover:border-[#9A3412] transition-colors">
                      <QrCode className="h-4 w-4 text-[#9A3412]" />
                      <p className="mt-2 font-semibold text-sm">QR Tent Cards</p>
                      <p className="text-[11px] text-[#6B635B]">Print &amp; revoke QRs</p>
                    </div>
                  </Link>
                  <Link href="/restaurant/analytics">
                    <div className="rounded-xl border border-[#E6DCCF] bg-[#FCF9F4] p-3.5 hover:border-[#9A3412] transition-colors">
                      <BarChart3 className="h-4 w-4 text-[#9A3412]" />
                      <p className="mt-2 font-semibold text-sm">Sales Analytics</p>
                      <p className="text-[11px] text-[#6B635B]">Revenue &amp; top items</p>
                    </div>
                  </Link>
                  <Link href="/kitchen">
                    <div className="rounded-xl border border-[#E6DCCF] bg-[#1C1917] text-white p-3.5 hover:bg-stone-800 transition-colors">
                      <ChefHat className="h-4 w-4 text-amber-300" />
                      <p className="mt-2 font-semibold text-sm">Kitchen Expo</p>
                      <p className="text-[11px] text-stone-300">Live prep queue</p>
                    </div>
                  </Link>
                </CardContent>
              </Card>
            </div>

            {/* Recent Orders + Popular Items */}
            <div className="grid gap-6 lg:grid-cols-12">
              <Card className="lg:col-span-7">
                <CardHeader>
                  <CardTitle>Recent Orders</CardTitle>
                </CardHeader>
                <CardContent>
                  {overview.recentOrders.length === 0 ? (
                    <p className="text-sm text-[#6B635B] py-4">No orders placed yet.</p>
                  ) : (
                    <div className="divide-y divide-[#E6DCCF]">
                      {overview.recentOrders.map((ord) => (
                        <div
                          key={ord.id}
                          className="py-3 flex items-center justify-between gap-3 text-sm"
                        >
                          <div>
                            <p className="font-semibold text-[#1C1917]">
                              {ord.orderNumber} · Table {ord.table.tableNumber}
                            </p>
                            <p className="text-xs text-[#6B635B]">
                              {ord.customerName} ·{" "}
                              {formatDateTime(ord.createdAt, overview.timezone)}
                            </p>
                          </div>
                          <div className="text-right space-y-1">
                            <p className="font-semibold tabular-nums">
                              {formatMoney(ord.totalAmount, overview.currency)}
                            </p>
                            <Badge
                              variant={
                                ord.status === "SERVED" || ord.status === "READY"
                                  ? "success"
                                  : ord.status === "REJECTED" || ord.status === "CANCELLED"
                                    ? "danger"
                                    : "warning"
                              }
                            >
                              {ord.status.replace("_", " ")}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-5">
                <CardHeader>
                  <CardTitle>Today&apos;s Popular Menu Items</CardTitle>
                </CardHeader>
                <CardContent>
                  {overview.popularItems.length === 0 ? (
                    <p className="text-sm text-[#6B635B] py-4">No dishes ordered today yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {overview.popularItems.map((item) => (
                        <div
                          key={item.name}
                          className="flex items-center justify-between rounded-lg border border-[#E6DCCF] bg-[#FCF9F4] px-3.5 py-2.5 text-sm"
                        >
                          <div>
                            <p className="font-medium text-[#1C1917]">{item.name}</p>
                            <p className="text-xs text-[#6B635B]">{item.quantity} ordered</p>
                          </div>
                          <span className="font-semibold tabular-nums">
                            {formatMoney(item.revenue, overview.currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>
    </DashboardShell>
  );
}
