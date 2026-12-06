"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest } from "@/lib/api";
import { formatMoney } from "@/lib/utils";

interface SalesAnalyticsDto {
  days: number;
  currency: string;
  totalOrders: number;
  validOrderCount: number;
  totalRevenue: number;
  averageOrderValue: number;
  dailySeries: Array<{ date: string; orders: number; revenue: number }>;
  statusDistribution: Array<{ status: string; count: number }>;
}

interface ItemsAnalyticsDto {
  topItems: Array<{ name: string; quantity: number; revenue: number }>;
  categoryPerformance: Array<{ category: string; quantity: number; revenue: number }>;
}

const PIE_COLORS = ["#9A3412", "#B45309", "#15803D", "#0F766E", "#4338CA", "#B91C1C"];

export default function RestaurantAnalyticsPage() {
  const { activeRestaurantId } = useAuth();
  const [days, setDays] = useState(14);
  const [sales, setSales] = useState<SalesAnalyticsDto | null>(null);
  const [items, setItems] = useState<ItemsAnalyticsDto | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    if (!activeRestaurantId) return;
    setLoading(true);
    try {
      const [s, it] = await Promise.all([
        apiRequest<SalesAnalyticsDto>(
          `/restaurants/${activeRestaurantId}/analytics/sales?days=${days}`,
        ),
        apiRequest<ItemsAnalyticsDto>(
          `/restaurants/${activeRestaurantId}/analytics/items?days=${days}`,
        ),
      ]);
      setSales(s);
      setItems(it);
    } finally {
      setLoading(false);
    }
  }, [activeRestaurantId, days]);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Sales & Operations Analytics</h1>
            <p className="text-sm text-[#6B635B]">
              Aggregated directly from verified order and line-item database records.
            </p>
          </div>
          <select
            aria-label="Analytics time range"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="h-10 rounded-lg border border-[#E6DCCF] bg-white px-3 text-sm w-44"
          >
            <option value={7}>Last 7 Days</option>
            <option value={14}>Last 14 Days</option>
            <option value={30}>Last 30 Days</option>
            <option value={90}>Last 90 Days</option>
          </select>
        </div>

        {loading || !sales || !items ? (
          <div className="grid gap-4 sm:grid-cols-3">
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
            <Skeleton className="h-28" />
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase text-[#6B635B]">Total Revenue</CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold tabular-nums">
                    {formatMoney(sales.totalRevenue, sales.currency)}
                  </p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase text-[#6B635B]">
                    Completed / Active Orders
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold tabular-nums">{sales.validOrderCount}</p>
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-xs uppercase text-[#6B635B]">
                    Average Order Value
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-3xl font-bold tabular-nums">
                    {formatMoney(sales.averageOrderValue, sales.currency)}
                  </p>
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Revenue by Day</CardTitle>
                </CardHeader>
                <CardContent className="h-72">
                  {sales.dailySeries.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-sm text-[#6B635B]">
                      No order revenue recorded in this period.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={sales.dailySeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E6DCCF" />
                        <XAxis dataKey="date" fontSize={12} />
                        <YAxis fontSize={12} />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="revenue"
                          stroke="#9A3412"
                          strokeWidth={2.5}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Orders by Day</CardTitle>
                </CardHeader>
                <CardContent className="h-72">
                  {sales.dailySeries.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-sm text-[#6B635B]">
                      No orders recorded in this period.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={sales.dailySeries}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E6DCCF" />
                        <XAxis dataKey="date" fontSize={12} />
                        <YAxis fontSize={12} allowDecimals={false} />
                        <Tooltip />
                        <Bar dataKey="orders" fill="#B45309" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Top-Selling Menu Items</CardTitle>
                </CardHeader>
                <CardContent>
                  {items.topItems.length === 0 ? (
                    <p className="text-sm text-[#6B635B] py-6">No item sales yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {items.topItems.map((it) => (
                        <div
                          key={it.name}
                          className="flex items-center justify-between rounded-lg border border-[#E6DCCF] bg-[#FCF9F4] px-3.5 py-2.5 text-sm"
                        >
                          <div>
                            <p className="font-semibold">{it.name}</p>
                            <p className="text-xs text-[#6B635B]">{it.quantity} units sold</p>
                          </div>
                          <span className="font-bold tabular-nums">
                            {formatMoney(it.revenue, sales.currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Order Status Distribution</CardTitle>
                </CardHeader>
                <CardContent className="h-72">
                  {sales.statusDistribution.length === 0 ? (
                    <div className="h-full flex items-center justify-center text-sm text-[#6B635B]">
                      No order statuses recorded yet.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={sales.statusDistribution}
                          dataKey="count"
                          nameKey="status"
                          cx="50%"
                          cy="50%"
                          outerRadius={85}
                          label
                        >
                          {sales.statusDistribution.map((entry, idx) => (
                            <Cell key={entry.status} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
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
