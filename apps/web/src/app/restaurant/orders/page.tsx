"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  ChefHat,
  Clock,
  IndianRupee,
  Receipt,
  RefreshCw,
  Search,
  Sparkles,
  Utensils,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import type { OrderDetailDto } from "@/features/customer/types";
import { ApiClientError, apiRequest } from "@/lib/api";
import { createStaffSocket } from "@/lib/socket";
import { formatDateTime, formatMoney } from "@/lib/utils";

interface OrdersListResponse {
  orders: OrderDetailDto[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

const STATUS_TABS = [
  { value: "", label: "All Orders" },
  { value: "PENDING_APPROVAL", label: "Pending Approval" },
  { value: "CONFIRMED", label: "Confirmed" },
  { value: "PREPARING", label: "Preparing" },
  { value: "READY", label: "Ready to Serve" },
  { value: "SERVED", label: "Served" },
  { value: "REJECTED", label: "Rejected" },
  { value: "CANCELLED", label: "Cancelled" },
] as const;

const PIPELINE_STEPS = [
  { key: "PENDING_APPROVAL", label: "Pending" },
  { key: "CONFIRMED", label: "Approved" },
  { key: "PREPARING", label: "Cooking" },
  { key: "READY", label: "Ready" },
  { key: "SERVED", label: "Served" },
] as const;

function getElapsedMinutes(isoDate: string): number {
  const diff = Date.now() - new Date(isoDate).getTime();
  return Math.max(0, Math.floor(diff / 60000));
}

function getPipelineIndex(status: string): number {
  const idx = PIPELINE_STEPS.findIndex((s) => s.key === status);
  return idx;
}

export default function RestaurantOrdersPage() {
  const { activeRestaurantId } = useAuth();
  const [orders, setOrders] = useState<OrderDetailDto[]>([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [, setTick] = useState(0);

  const [selectedOrder, setSelectedOrder] = useState<OrderDetailDto | null>(null);
  const [rejectOrderTarget, setRejectOrderTarget] = useState<OrderDetailDto | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [cancelTarget, setCancelTarget] = useState<OrderDetailDto | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchOrders = useCallback(
    async (page = 1) => {
      if (!activeRestaurantId) return;
      setLoading(true);
      try {
        const qs = new URLSearchParams({
          page: String(page),
          pageSize: "20",
          ...(statusFilter ? { status: statusFilter } : {}),
          ...(search.trim() ? { search: search.trim() } : {}),
        });
        const res = await apiRequest<OrdersListResponse>(
          `/restaurants/${activeRestaurantId}/orders?${qs.toString()}`,
        );
        setOrders(res.orders);
        setPagination(res.pagination);
        setSelectedOrder((prev) =>
          prev ? (res.orders.find((o) => o.id === prev.id) ?? prev) : null,
        );
      } catch (err) {
        toast.error(err instanceof ApiClientError ? err.message : "Failed to load orders");
      } finally {
        setLoading(false);
      }
    },
    [activeRestaurantId, statusFilter, search],
  );

  useEffect(() => {
    void fetchOrders(1);
  }, [fetchOrders]);

  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 30000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!activeRestaurantId) return;
    const socket = createStaffSocket();
    const refresh = () => void fetchOrders(pagination.page);
    socket.on("order:created", (p: { orderNumber?: string }) => {
      toast.info(`New order received: ${p.orderNumber ?? ""}`);
      refresh();
    });
    socket.on("order:preparing", refresh);
    socket.on("order:ready", refresh);
    socket.on("order:served", refresh);
    socket.on("order:rejected", refresh);
    socket.on("order:cancelled", refresh);
    return () => {
      socket.disconnect();
    };
  }, [activeRestaurantId, pagination.page, fetchOrders]);

  const handleApprove = async (orderId: string) => {
    if (!activeRestaurantId) return;
    setActionLoading(true);
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/orders/${orderId}/approve`, {
        method: "POST",
      });
      toast.success("Order approved and sent to kitchen!");
      await fetchOrders(pagination.page);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to approve order");
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!activeRestaurantId || !rejectOrderTarget) return;
    if (rejectReason.trim().length < 3) {
      toast.error("Please provide a rejection reason (at least 3 characters).");
      return;
    }
    setActionLoading(true);
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/orders/${rejectOrderTarget.id}/reject`, {
        method: "POST",
        body: JSON.stringify({ reason: rejectReason.trim() }),
      });
      toast.success("Order rejected.");
      setRejectOrderTarget(null);
      setRejectReason("");
      await fetchOrders(pagination.page);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to reject order");
    } finally {
      setActionLoading(false);
    }
  };

  const handleServe = async (orderId: string) => {
    if (!activeRestaurantId) return;
    setActionLoading(true);
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/orders/${orderId}/serve`, {
        method: "POST",
      });
      toast.success("Order marked as served.");
      await fetchOrders(pagination.page);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to mark served");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!activeRestaurantId || !cancelTarget) return;
    setActionLoading(true);
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/orders/${cancelTarget.id}/cancel`, {
        method: "POST",
        body: JSON.stringify({ reason: "Cancelled by restaurant staff" }),
      });
      toast.success("Order cancelled.");
      setCancelTarget(null);
      await fetchOrders(pagination.page);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to cancel order");
    } finally {
      setActionLoading(false);
    }
  };

  const handleMarkPaid = async (orderId: string) => {
    if (!activeRestaurantId) return;
    setActionLoading(true);
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/orders/${orderId}/payment`, {
        method: "POST",
        body: JSON.stringify({ status: "PAID" }),
      });
      toast.success("Cash payment recorded as PAID.");
      await fetchOrders(pagination.page);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to record payment");
    } finally {
      setActionLoading(false);
    }
  };

  const quickStats = useMemo(() => {
    const pending = orders.filter((o) => o.status === "PENDING_APPROVAL").length;
    const inKitchen = orders.filter(
      (o) => o.status === "CONFIRMED" || o.status === "PREPARING",
    ).length;
    const ready = orders.filter((o) => o.status === "READY").length;
    const unpaid = orders.filter(
      (o) => o.paymentStatus === "PENDING" && o.status !== "REJECTED" && o.status !== "CANCELLED",
    ).length;
    return { pending, inKitchen, ready, unpaid };
  }, [orders]);

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1C1917]">Orders Desk</h1>
            <p className="text-sm text-[#6B635B]">
              Approve incoming QR table tickets, monitor kitchen handoffs, and settle counter bills.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => void fetchOrders(pagination.page)}>
            <RefreshCw className="h-4 w-4" />
            Sync Orders
          </Button>
        </div>

        {/* Live Shift Telemetry Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                Needs Approval
              </p>
              <p className="text-2xl font-bold text-amber-950 tabular-nums">{quickStats.pending}</p>
            </div>
            <Clock className="h-5 w-5 text-amber-600" />
          </div>
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-800">
                In Kitchen
              </p>
              <p className="text-2xl font-bold text-blue-950 tabular-nums">
                {quickStats.inKitchen}
              </p>
            </div>
            <ChefHat className="h-5 w-5 text-blue-600" />
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                Ready for Runner
              </p>
              <p className="text-2xl font-bold text-emerald-950 tabular-nums">{quickStats.ready}</p>
            </div>
            <Utensils className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="rounded-xl border border-[#E6DCCF] bg-white px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B635B]">
                Unpaid Counter
              </p>
              <p className="text-2xl font-bold text-[#1C1917] tabular-nums">{quickStats.unpaid}</p>
            </div>
            <IndianRupee className="h-5 w-5 text-[#B45309]" />
          </div>
        </div>

        {/* Filter Bar + Quick Status Pills */}
        <Card>
          <CardContent className="p-4 space-y-3">
            <div
              className="flex flex-wrap gap-1.5"
              role="tablist"
              aria-label="Order status filters"
            >
              {STATUS_TABS.map((tab) => {
                const active = statusFilter === tab.value;
                return (
                  <button
                    key={tab.value || "all"}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setStatusFilter(tab.value)}
                    className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                      active
                        ? "bg-[#9A3412] text-white shadow-sm"
                        : "bg-[#F6F0E6] text-[#575049] hover:bg-[#EDE4D7]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="h-4 w-4 text-[#6B635B] absolute left-3 top-1/2 -translate-y-1/2" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void fetchOrders(1)}
                  placeholder="Search by order number, guest name, or phone..."
                  className="pl-9"
                />
              </div>
              <Button variant="secondary" onClick={() => void fetchOrders(1)}>
                Search
              </Button>
            </div>
          </CardContent>
        </Card>

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : orders.length === 0 ? (
          <Card>
            <CardContent className="p-10 text-center space-y-2">
              <Sparkles className="h-8 w-8 text-[#B45309] mx-auto opacity-70" />
              <p className="text-sm font-semibold text-[#1C1917]">No orders match this view</p>
              <p className="text-xs text-[#6B635B]">
                Try switching back to All Orders or clearing your search query.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => {
              const elapsed = getElapsedMinutes(order.createdAt);
              const pipeIdx = getPipelineIndex(order.status);
              const isTerminalNegative =
                order.status === "REJECTED" || order.status === "CANCELLED";

              return (
                <Card
                  key={order.id}
                  className={
                    order.status === "PENDING_APPROVAL"
                      ? "border-amber-300 bg-amber-50/20 shadow-sm"
                      : order.status === "READY"
                        ? "border-emerald-300 bg-emerald-50/20 shadow-sm"
                        : ""
                  }
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-base text-[#1C1917]">
                            {order.orderNumber}
                          </span>
                          <Badge variant="neutral">Table {order.table.tableNumber}</Badge>
                          <Badge
                            variant={
                              order.status === "SERVED" || order.status === "READY"
                                ? "success"
                                : isTerminalNegative
                                  ? "danger"
                                  : "warning"
                            }
                          >
                            {order.status.replace("_", " ")}
                          </Badge>
                          <Badge variant={order.paymentStatus === "PAID" ? "success" : "neutral"}>
                            {order.paymentStatus}
                          </Badge>
                          {!isTerminalNegative && order.status !== "SERVED" && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                elapsed >= 15
                                  ? "bg-red-100 text-red-700"
                                  : elapsed >= 6
                                    ? "bg-amber-100 text-amber-800"
                                    : "bg-[#F3ECE1] text-[#6B635B]"
                              }`}
                            >
                              <Clock className="h-3 w-3" />
                              {elapsed === 0 ? "Just now" : `${elapsed}m ago`}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#6B635B]">
                          {order.customerName} ({order.customerPhone}) ·{" "}
                          {formatDateTime(order.createdAt)}
                        </p>
                        <p className="text-xs font-medium text-[#44403C] truncate">
                          {order.items
                            .map((i) => `${i.quantity}x ${i.itemNameSnapshot}`)
                            .join(" · ")}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span className="font-bold text-base text-[#1C1917] tabular-nums mr-2">
                          {formatMoney(order.totalAmount, order.currency)}
                        </span>

                        <Button variant="outline" size="sm" onClick={() => setSelectedOrder(order)}>
                          <Receipt className="h-3.5 w-3.5" />
                          Details
                        </Button>

                        {order.status === "PENDING_APPROVAL" && (
                          <>
                            <Button
                              size="sm"
                              variant="success"
                              disabled={actionLoading}
                              onClick={() => void handleApprove(order.id)}
                            >
                              <Check className="h-3.5 w-3.5" />
                              Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              disabled={actionLoading}
                              onClick={() => setRejectOrderTarget(order)}
                            >
                              <X className="h-3.5 w-3.5" />
                              Reject
                            </Button>
                          </>
                        )}

                        {order.status === "READY" && (
                          <Button
                            size="sm"
                            variant="success"
                            disabled={actionLoading}
                            onClick={() => void handleServe(order.id)}
                          >
                            Mark Served
                          </Button>
                        )}

                        {order.paymentStatus === "PENDING" && !isTerminalNegative && (
                          <Button
                            size="sm"
                            variant="secondary"
                            disabled={actionLoading}
                            onClick={() => void handleMarkPaid(order.id)}
                          >
                            <IndianRupee className="h-3.5 w-3.5" />
                            Mark Paid
                          </Button>
                        )}

                        {(order.status === "PENDING_APPROVAL" ||
                          order.status === "CONFIRMED" ||
                          order.status === "PREPARING") && (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={actionLoading}
                            onClick={() => setCancelTarget(order)}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    </div>

                    {/* Visual 5-Stage Progress Strip */}
                    {!isTerminalNegative && (
                      <div className="pt-2 border-t border-[#EFE7DB] grid grid-cols-5 gap-1.5">
                        {PIPELINE_STEPS.map((step, i) => {
                          const completed = i <= pipeIdx;
                          const isCurrent = i === pipeIdx;
                          return (
                            <div key={step.key} className="space-y-1">
                              <div
                                className={`h-1.5 rounded-full transition-colors ${
                                  completed
                                    ? isCurrent
                                      ? "bg-[#9A3412]"
                                      : "bg-emerald-500"
                                    : "bg-[#EAE0D3]"
                                }`}
                              />
                              <p
                                className={`text-[10px] font-medium truncate ${
                                  isCurrent
                                    ? "text-[#9A3412] font-semibold"
                                    : completed
                                      ? "text-emerald-700"
                                      : "text-[#8A8077]"
                                }`}
                              >
                                {step.label}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-between pt-2">
                <span className="text-xs text-[#6B635B]">
                  Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pagination.page <= 1}
                    onClick={() => void fetchOrders(pagination.page - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => void fetchOrders(pagination.page + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Order Details Dialog */}
      <Dialog open={Boolean(selectedOrder)} onOpenChange={(o) => !o && setSelectedOrder(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          {selectedOrder && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center justify-between pr-6">
                  <span>Order {selectedOrder.orderNumber}</span>
                  <Badge variant={selectedOrder.paymentStatus === "PAID" ? "success" : "neutral"}>
                    {selectedOrder.paymentStatus}
                  </Badge>
                </DialogTitle>
                <DialogDescription>
                  Table {selectedOrder.table.tableNumber} ({selectedOrder.table.label}) ·{" "}
                  {selectedOrder.customerName} ({selectedOrder.customerPhone})
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4 text-sm">
                <div className="space-y-2">
                  {selectedOrder.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex justify-between gap-3 rounded-lg border border-[#E6DCCF] bg-[#FCF9F4] p-3"
                    >
                      <div>
                        <p className="font-semibold text-[#1C1917]">
                          {item.quantity}x {item.itemNameSnapshot}
                          {item.variantNameSnapshot ? ` (${item.variantNameSnapshot})` : ""}
                        </p>
                        {item.modifiers.length > 0 && (
                          <p className="text-xs text-[#6B635B]">
                            {item.modifiers
                              .map(
                                (m) =>
                                  `${m.modifierGroupNameSnapshot}: ${m.modifierOptionNameSnapshot}`,
                              )
                              .join(" · ")}
                          </p>
                        )}
                        {item.specialInstructions && (
                          <p className="text-xs italic text-[#9A3412] mt-0.5">
                            Note: {item.specialInstructions}
                          </p>
                        )}
                      </div>
                      <span className="font-semibold tabular-nums">
                        {formatMoney(item.lineTotal, selectedOrder.currency)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="rounded-lg border border-[#E6DCCF] bg-white p-3 space-y-1 text-xs">
                  <div className="flex justify-between text-[#6B635B]">
                    <span>Subtotal</span>
                    <span className="tabular-nums">
                      {formatMoney(selectedOrder.subtotal, selectedOrder.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#6B635B]">
                    <span>Taxes & GST</span>
                    <span className="tabular-nums">
                      {formatMoney(selectedOrder.taxAmount, selectedOrder.currency)}
                    </span>
                  </div>
                  <div className="flex justify-between font-bold text-sm text-[#1C1917] pt-1 border-t border-[#EFE7DB]">
                    <span>Total Bill</span>
                    <span className="tabular-nums">
                      {formatMoney(selectedOrder.totalAmount, selectedOrder.currency)}
                    </span>
                  </div>
                </div>

                {selectedOrder.customerNotes && (
                  <p className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-900">
                    Guest Note: {selectedOrder.customerNotes}
                  </p>
                )}

                <div className="rounded-lg border border-[#E6DCCF] p-3 space-y-1.5 text-xs">
                  <p className="font-semibold text-[#1C1917]">Audit Timeline</p>
                  {selectedOrder.statusHistory.map((h) => (
                    <div key={h.id} className="flex justify-between text-[#6B635B]">
                      <span>
                        {h.toStatus} ({h.changedByRole}){h.reason ? ` — ${h.reason}` : ""}
                      </span>
                      <span>{formatDateTime(h.createdAt)}</span>
                    </div>
                  ))}
                </div>

                {selectedOrder.paymentStatus === "PENDING" &&
                  selectedOrder.status !== "REJECTED" &&
                  selectedOrder.status !== "CANCELLED" && (
                    <Button
                      className="w-full"
                      variant="secondary"
                      disabled={actionLoading}
                      onClick={() => void handleMarkPaid(selectedOrder.id)}
                    >
                      <IndianRupee className="h-4 w-4" />
                      Collect Counter Cash & Mark Paid
                    </Button>
                  )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Reject Order Dialog */}
      <Dialog
        open={Boolean(rejectOrderTarget)}
        onOpenChange={(o) => !o && setRejectOrderTarget(null)}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Reject Order {rejectOrderTarget?.orderNumber}</DialogTitle>
            <DialogDescription>
              Provide a clear reason for rejecting this order. The customer will see this reason on
              their tracking page.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div>
              <Label htmlFor="reject-reason">Rejection Reason</Label>
              <Textarea
                id="reject-reason"
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Kitchen closing for the night / ingredient unavailable"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setRejectOrderTarget(null)}>
                Cancel
              </Button>
              <Button variant="destructive" onClick={handleReject} disabled={actionLoading}>
                Confirm Reject
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onOpenChange={(o) => !o && setCancelTarget(null)}
        title={`Cancel Order ${cancelTarget?.orderNumber ?? ""}?`}
        description="This action cannot be undone and notifies the customer and kitchen immediately."
        confirmLabel="Cancel Order"
        destructive
        loading={actionLoading}
        onConfirm={handleCancel}
      />
    </DashboardShell>
  );
}
