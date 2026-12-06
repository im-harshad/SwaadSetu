"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ORDER_STATUS_META, type OrderStatus } from "@swaadsetu/shared";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Printer,
  Receipt,
  RefreshCw,
  Star,
  Wifi,
  WifiOff,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { loadTableSession } from "@/features/customer/sessionStorage";
import type { OrderDetailDto } from "@/features/customer/types";
import { ApiClientError, apiRequest } from "@/lib/api";
import { createCustomerSocket } from "@/lib/socket";
import { formatDateTime, formatMoney } from "@/lib/utils";

const PRIMARY_STAGES: OrderStatus[] = [
  "PENDING_APPROVAL",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "SERVED",
];

export default function CustomerOrderTrackingPage() {
  const params = useParams<{ restaurantSlug: string; orderId: string }>();
  const { restaurantSlug, orderId } = params;

  const [order, setOrder] = useState<OrderDetailDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [copiedOrderNo, setCopiedOrderNo] = useState(false);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submittingReview, setSubmittingReview] = useState(false);

  const fetchOrder = useCallback(async () => {
    const session = loadTableSession(restaurantSlug);
    try {
      const data = await apiRequest<OrderDetailDto>(`/orders/${orderId}`, {
        tableSessionToken: session?.sessionToken,
      });
      setOrder(data);
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : "Could not load order tracking details.",
      );
    } finally {
      setLoading(false);
    }
  }, [orderId, restaurantSlug]);

  useEffect(() => {
    void fetchOrder();
  }, [fetchOrder]);

  useEffect(() => {
    const session = loadTableSession(restaurantSlug);
    if (!session?.sessionToken) return;

    const socket = createCustomerSocket(session.sessionToken);
    socket.on("connect", () => {
      setSocketConnected(true);
      socket.emit("order:subscribe", orderId);
      void fetchOrder();
    });
    socket.on("disconnect", () => {
      setSocketConnected(false);
    });

    const onUpdate = (payload: { orderId: string }) => {
      if (payload.orderId === orderId) {
        void fetchOrder();
      }
    };

    socket.on("order:approved", onUpdate);
    socket.on("order:confirmed", onUpdate);
    socket.on("order:preparing", onUpdate);
    socket.on("order:ready", onUpdate);
    socket.on("order:served", onUpdate);
    socket.on("order:rejected", onUpdate);
    socket.on("order:cancelled", onUpdate);

    return () => {
      socket.disconnect();
    };
  }, [orderId, restaurantSlug, fetchOrder]);

  const handleCopyOrderNumber = async () => {
    if (!order) return;
    try {
      await navigator.clipboard.writeText(order.orderNumber);
      setCopiedOrderNo(true);
      toast.success(`Copied ${order.orderNumber}`);
      setTimeout(() => setCopiedOrderNo(false), 2000);
    } catch {
      toast.info(`Order Number: ${order.orderNumber}`);
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const session = loadTableSession(restaurantSlug);
    setSubmittingReview(true);
    try {
      await apiRequest(`/orders/${orderId}/review`, {
        method: "POST",
        tableSessionToken: session?.sessionToken,
        body: JSON.stringify({ rating, comment: comment.trim() || undefined }),
      });
      toast.success("Thank you for your feedback!");
      await fetchOrder();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to submit feedback");
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FCF9F4] p-4 sm:p-8">
        <div className="mx-auto max-w-2xl space-y-4">
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  if (errorMsg || !order) {
    return (
      <div className="min-h-screen bg-[#FCF9F4] flex items-center justify-center p-4">
        <Card className="max-w-md w-full">
          <CardContent className="p-6 text-center space-y-4">
            <h1 className="text-xl font-bold">Order Not Accessible</h1>
            <p className="text-sm text-[#6B635B]">{errorMsg ?? "Order not found."}</p>
            <Link href={`/r/${restaurantSlug}/menu`}>
              <Button variant="outline">Back to Menu</Button>
            </Link>
          </CardContent>
        </Card>
      </div>
    );
  }

  const meta = ORDER_STATUS_META[order.status];
  const isTerminalFailure = order.status === "REJECTED" || order.status === "CANCELLED";
  const progressPercent = Math.min(100, Math.max(15, ((meta.stepIndex + 1) / 5) * 100));

  return (
    <div className="min-h-screen bg-[#FCF9F4] pb-16">
      <header className="border-b border-[#E6DCCF] bg-white">
        <div className="mx-auto max-w-3xl px-4 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href={`/r/${restaurantSlug}/menu`}
              className="rounded-lg border border-[#E6DCCF] p-2 hover:bg-[#FCF9F4]"
              aria-label="Back to Menu"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold text-[#1C1917]">Order {order.orderNumber}</h1>
                <button
                  type="button"
                  onClick={() => void handleCopyOrderNumber()}
                  className="inline-flex items-center gap-1 rounded-md border border-[#E6DCCF] bg-[#FCF9F4] px-2 py-0.5 text-[11px] text-[#57534E] hover:bg-[#F3ECE1] cursor-pointer"
                  title="Copy Order Number"
                >
                  {copiedOrderNo ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  {copiedOrderNo ? "Copied" : "Copy"}
                </button>
              </div>
              <p className="text-xs text-[#6B635B]">
                {order.restaurant?.name ?? restaurantSlug} · Table {order.table.tableNumber}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Badge variant={socketConnected ? "success" : "warning"}>
              {socketConnected ? (
                <>
                  <Wifi className="h-3 w-3" /> Live
                </>
              ) : (
                <>
                  <WifiOff className="h-3 w-3" /> Reconnecting
                </>
              )}
            </Badge>
            <Button variant="outline" size="sm" onClick={() => void fetchOrder()}>
              <RefreshCw className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-6 space-y-6">
        {/* Live Status Card */}
        <Card className="overflow-hidden">
          {!isTerminalFailure && (
            <div className="h-1.5 w-full bg-[#EFE7DB]">
              <div
                className="h-full bg-gradient-to-r from-[#9A3412] via-[#D97706] to-[#15803D] transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          )}
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <CardTitle className="text-xl">{meta.label}</CardTitle>
              <Badge
                variant={
                  isTerminalFailure
                    ? "danger"
                    : order.status === "SERVED" || order.status === "READY"
                      ? "success"
                      : "warning"
                }
              >
                {order.status.replace("_", " ")}
              </Badge>
            </div>
            <p className="text-sm text-[#57534E]">{meta.description}</p>
          </CardHeader>
          <CardContent className="space-y-5">
            {isTerminalFailure ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 flex items-start gap-3 text-sm text-[#B91C1C]">
                <XCircle className="h-5 w-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    {order.status === "REJECTED" ? "Order Rejected" : "Order Cancelled"}
                  </p>
                  <p className="text-xs mt-1">
                    Reason: {order.rejectionReason ?? order.cancellationReason ?? "Not specified"}
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {PRIMARY_STAGES.map((stage, idx) => {
                  const stageMeta = ORDER_STATUS_META[stage];
                  const reached = meta.stepIndex >= idx;
                  const current = order.status === stage;
                  return (
                    <div key={stage} className="flex items-start gap-3">
                      <div
                        className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-bold shrink-0 transition-all ${
                          reached
                            ? "bg-[#15803D] border-[#15803D] text-white"
                            : "bg-white border-[#E6DCCF] text-[#9A9086]"
                        } ${current && stage !== "SERVED" ? "ring-4 ring-amber-500/20" : ""}`}
                      >
                        {reached ? <CheckCircle2 className="h-4 w-4" /> : idx + 1}
                      </div>
                      <div className="flex-1 pt-0.5">
                        <p
                          className={`text-sm font-semibold ${
                            current
                              ? "text-[#9A3412]"
                              : reached
                                ? "text-[#1C1917]"
                                : "text-[#9A9086]"
                          }`}
                        >
                          {stageMeta.label}
                        </p>
                        <p className="text-xs text-[#6B635B]">{stageMeta.description}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {order.estimatedPrepMinutes && !isTerminalFailure && order.status !== "SERVED" && (
              <div className="flex items-center gap-2 rounded-lg bg-[#FCF9F4] border border-[#E6DCCF] px-3.5 py-2.5 text-xs text-[#57534E]">
                <Clock className="h-4 w-4 text-[#9A3412] shrink-0" />
                <span>
                  Estimated preparation time: ~{order.estimatedPrepMinutes} mins (approximate guide,
                  not guaranteed).
                </span>
              </div>
            )}

            {/* Status Timestamps */}
            <div className="border-t border-[#E6DCCF] pt-3 space-y-1.5 text-xs text-[#6B635B]">
              <p className="font-semibold text-[#1C1917]">Timeline History</p>
              {order.statusHistory.map((h) => (
                <div key={h.id} className="flex justify-between gap-2">
                  <span>
                    {ORDER_STATUS_META[h.toStatus].label}
                    {h.reason ? ` — ${h.reason}` : ""}
                  </span>
                  <span className="tabular-nums shrink-0">{formatDateTime(h.createdAt)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Itemized Bill */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center gap-2">
                <Receipt className="h-5 w-5 text-[#9A3412]" />
                <CardTitle>Order Bill & Summary</CardTitle>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={order.paymentStatus === "PAID" ? "success" : "warning"}>
                  {order.paymentMethod.replaceAll("_", " ")} · {order.paymentStatus}
                </Badge>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => window.print()}
                  className="print:hidden"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print Bill
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="divide-y divide-[#E6DCCF]">
              {order.items.map((item) => (
                <div key={item.id} className="py-3 flex justify-between gap-4 text-sm">
                  <div>
                    <p className="font-medium text-[#1C1917]">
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
                      <p className="text-xs italic text-[#9A3412]">
                        Note: {item.specialInstructions}
                      </p>
                    )}
                  </div>
                  <span className="font-semibold tabular-nums shrink-0">
                    {formatMoney(item.lineTotal, order.currency)}
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-[#FCF9F4] border border-[#E6DCCF] p-4 space-y-1.5 text-sm">
              <div className="flex justify-between text-[#57534E]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatMoney(order.subtotal, order.currency)}</span>
              </div>
              {Number(order.discountAmount) > 0 && (
                <div className="flex justify-between text-[#15803D]">
                  <span>Discount</span>
                  <span className="tabular-nums">
                    -{formatMoney(order.discountAmount, order.currency)}
                  </span>
                </div>
              )}
              <div className="flex justify-between text-[#57534E]">
                <span>Tax ({Number(order.taxRatePercent)}%)</span>
                <span className="tabular-nums">{formatMoney(order.taxAmount, order.currency)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E6DCCF] pt-2 font-bold text-base text-[#1C1917]">
                <span>Total Amount</span>
                <span className="tabular-nums">
                  {formatMoney(order.totalAmount, order.currency)}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Post-Service Review */}
        {order.status === "SERVED" && (
          <Card>
            <CardHeader>
              <CardTitle>Share Your Dining Feedback</CardTitle>
            </CardHeader>
            <CardContent>
              {order.review ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 space-y-1.5">
                  <div className="flex items-center gap-1 text-[#15803D]">
                    {Array.from({ length: order.review.rating }).map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-current" />
                    ))}
                    <span className="ml-2 text-xs font-semibold">
                      Submitted ({order.review.rating}/5)
                    </span>
                  </div>
                  {order.review.comment && (
                    <p className="text-sm text-[#166534]">{order.review.comment}</p>
                  )}
                </div>
              ) : (
                <form onSubmit={handleReviewSubmit} className="space-y-4">
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Rate ${star} stars`}
                        onClick={() => setRating(star)}
                        className="p-1 cursor-pointer transition-transform hover:scale-110"
                      >
                        <Star
                          className={`h-7 w-7 ${
                            star <= rating ? "text-[#D97706] fill-[#D97706]" : "text-stone-300"
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                  <Textarea
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="How were the flavors, temperature, and service?"
                  />
                  <Button type="submit" disabled={submittingReview}>
                    {submittingReview ? "Submitting..." : "Submit Feedback"}
                  </Button>
                </form>
              )}
            </CardContent>
          </Card>
        )}
      </main>
    </div>
  );
}
