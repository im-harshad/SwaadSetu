"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  BarChart3,
  Bell,
  ChefHat,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  QrCode,
  Settings,
  Shield,
  Users,
  UtensilsCrossed,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { apiRequest } from "@/lib/api";
import { createStaffSocket } from "@/lib/socket";
import { formatDateTime } from "@/lib/utils";

interface NotificationDto {
  id: string;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

const NAV_ITEMS = [
  { href: "/restaurant", label: "Overview", icon: LayoutDashboard },
  { href: "/restaurant/orders", label: "Orders Desk", icon: ClipboardList },
  { href: "/restaurant/menu", label: "Menu Studio", icon: UtensilsCrossed },
  { href: "/restaurant/tables", label: "Floor & QR", icon: QrCode },
  { href: "/restaurant/staff", label: "Team Roles", icon: Users },
  { href: "/restaurant/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/restaurant/settings", label: "Settings", icon: Settings },
];

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, memberships, activeRestaurantId, setActiveRestaurantId, loading, logout } =
    useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [socketConnected, setSocketConnected] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  const activeMembership =
    memberships.find((m) => m.restaurant.id === activeRestaurantId) ?? memberships[0] ?? null;
  const isPendingApproval = activeMembership?.restaurant.status === "PENDING";
  const isActiveRestaurant = activeMembership?.restaurant.status === "ACTIVE";

  const fetchNotifications = useCallback(async () => {
    if (!activeRestaurantId || !isActiveRestaurant) return;
    try {
      const list = await apiRequest<NotificationDto[]>(
        `/restaurants/${activeRestaurantId}/notifications`,
      );
      setNotifications(list);
    } catch {
      // Ignore transient polling failures
    }
  }, [activeRestaurantId, isActiveRestaurant]);

  useEffect(() => {
    void fetchNotifications();
  }, [fetchNotifications]);

  useEffect(() => {
    if (!activeRestaurantId || !isActiveRestaurant) return;
    const socket = createStaffSocket();
    socket.on("connect", () => setSocketConnected(true));
    socket.on("disconnect", () => setSocketConnected(false));
    socket.on("notification:new", (n: NotificationDto) => {
      setNotifications((prev) => [{ ...n, isRead: false }, ...prev].slice(0, 30));
    });
    return () => {
      socket.disconnect();
    };
  }, [activeRestaurantId, isActiveRestaurant]);

  const markNotificationRead = async (id: string) => {
    if (!activeRestaurantId) return;
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/notifications/${id}/read`, {
        method: "POST",
      });
    } catch {
      // Non-blocking
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-[#FCF9F4] p-6">
        <div className="mx-auto max-w-6xl space-y-4">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      </div>
    );
  }

  const roleLabel = (role: string) => {
    if (role === "OWNER") return "Restaurant Owner";
    if (role === "STAFF") return "Front-Desk Staff";
    if (role === "KITCHEN") return "Kitchen Staff";
    return role;
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="min-h-screen bg-[#FCF9F4] text-[#1C1917] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex w-64 flex-col border-r border-[#E6DCCF] bg-white">
        <div className="border-b border-[#E6DCCF] p-5 space-y-3">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#9A3412] text-white shadow-xs">
              <UtensilsCrossed className="h-4 w-4" />
            </div>
            <div>
              <span className="font-bold text-base block leading-tight">SwaadSetu</span>
              <span className="text-[11px] text-[#6B635B]">Hospitality Suite</span>
            </div>
          </Link>

          {memberships.length > 0 && (
            <div className="space-y-1.5 pt-1">
              <label
                htmlFor="rest-select"
                className="text-[10px] font-bold uppercase tracking-wider text-[#6B635B]"
              >
                Workspace
              </label>
              <select
                id="rest-select"
                value={activeMembership?.restaurant.id ?? ""}
                onChange={(e) => setActiveRestaurantId(e.target.value)}
                className="w-full rounded-lg border border-[#E6DCCF] bg-[#FCF9F4] px-2.5 py-2 text-xs font-semibold"
              >
                {memberships.map((m) => (
                  <option key={m.id} value={m.restaurant.id}>
                    {m.restaurant.name} ({roleLabel(m.role)})
                  </option>
                ))}
              </select>
              {activeMembership && (
                <div className="flex items-center justify-between pt-0.5">
                  <Badge
                    variant={
                      activeMembership.restaurant.status === "ACTIVE"
                        ? "success"
                        : activeMembership.restaurant.status === "PENDING"
                          ? "warning"
                          : "danger"
                    }
                  >
                    {activeMembership.restaurant.status}
                  </Badge>
                  <span className="text-[11px] font-medium text-[#6B635B]">
                    {roleLabel(activeMembership.role)}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {(isPendingApproval ? NAV_ITEMS.slice(0, 1) : NAV_ITEMS).map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                  active
                    ? "bg-[#9A3412] text-white font-semibold shadow-xs"
                    : "text-[#44403C] hover:bg-[#FCF9F4] hover:text-[#1C1917]"
                }`}
              >
                <item.icon className="h-4 w-4" />
                {isPendingApproval ? "Onboarding & Payment" : item.label}
              </Link>
            );
          })}

          {!isPendingApproval && (
            <div className="pt-3 mt-3 border-t border-[#E6DCCF] space-y-1">
              <Link
                href="/kitchen"
                className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[#44403C] hover:bg-[#FCF9F4]"
              >
                <ChefHat className="h-4 w-4 text-[#9A3412]" />
                Kitchen Display
              </Link>
              {user.platformRole === "SUPER_ADMIN" && (
                <Link
                  href="/platform-admin"
                  className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium text-[#44403C] hover:bg-[#FCF9F4]"
                >
                  <Shield className="h-4 w-4 text-[#9A3412]" />
                  Platform Admin
                </Link>
              )}
            </div>
          )}
        </nav>

        <div className="border-t border-[#E6DCCF] p-4 space-y-2.5 bg-[#FCF9F4]/60">
          <div className="text-xs">
            <p className="font-semibold text-[#1C1917] truncate">{user.name}</p>
            <p className="text-[#6B635B] truncate">{user.email}</p>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full bg-white"
            onClick={async () => {
              await logout();
              router.push("/login");
            }}
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </Button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Utility Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E6DCCF] bg-white/95 backdrop-blur-sm px-4 sm:px-6 py-3">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="icon"
              className="lg:hidden"
              aria-label="Toggle navigation"
              onClick={() => setMobileNavOpen(!mobileNavOpen)}
            >
              {mobileNavOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#6B635B]">
              <span className="font-semibold text-[#1C1917]">
                {activeMembership?.restaurant.name ?? "SwaadSetu"}
              </span>
              {activeMembership && (
                <>
                  <span>·</span>
                  <span>{roleLabel(activeMembership.role)}</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 relative">
            {isActiveRestaurant && (
              <>
                <Badge variant={socketConnected ? "success" : "warning"}>
                  {socketConnected ? (
                    <>
                      <Wifi className="h-3 w-3" /> Live Sync
                    </>
                  ) : (
                    <>
                      <WifiOff className="h-3 w-3" /> Reconnecting
                    </>
                  )}
                </Badge>

                <button
                  type="button"
                  aria-label="Notifications"
                  onClick={() => setNotifOpen((o) => !o)}
                  className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#E6DCCF] bg-white hover:bg-[#FCF9F4] cursor-pointer"
                >
                  <Bell className="h-4 w-4 text-[#1C1917]" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#9A3412] px-1 text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>
              </>
            )}

            {notifOpen && (
              <div className="absolute right-0 top-11 z-50 w-80 max-h-96 overflow-y-auto rounded-2xl border border-[#E6DCCF] bg-white p-3 shadow-xl space-y-2">
                <div className="flex items-center justify-between px-1 pb-1 border-b border-[#E6DCCF]">
                  <span className="text-xs font-bold uppercase text-[#6B635B]">
                    Live Activity Feed
                  </span>
                  <button
                    type="button"
                    onClick={() => setNotifOpen(false)}
                    className="text-xs text-[#6B635B] hover:text-[#1C1917] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                {notifications.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#6B635B]">No notifications yet.</p>
                ) : (
                  notifications.map((n) => (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => void markNotificationRead(n.id)}
                      className={`w-full text-left rounded-xl border p-2.5 text-xs space-y-0.5 cursor-pointer ${
                        n.isRead
                          ? "border-[#E6DCCF]/60 bg-[#FCF9F4]/60 text-[#6B635B]"
                          : "border-[#9A3412]/30 bg-[#F6EFE6]/70 text-[#1C1917]"
                      }`}
                    >
                      <p className="font-semibold">{n.title}</p>
                      <p className="text-[11px]">{n.message}</p>
                      <p className="text-[10px] opacity-75">{formatDateTime(n.createdAt)}</p>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        </header>

        {mobileNavOpen && (
          <div className="lg:hidden border-b border-[#E6DCCF] bg-white p-4 space-y-1">
            {(isPendingApproval ? NAV_ITEMS.slice(0, 1) : NAV_ITEMS).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileNavOpen(false)}
                className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium ${
                  pathname === item.href ? "bg-[#9A3412] text-white" : "text-[#44403C]"
                }`}
              >
                <item.icon className="h-4 w-4" />
                {isPendingApproval ? "Onboarding & Payment" : item.label}
              </Link>
            ))}
            {!isPendingApproval && (
              <Link
                href="/kitchen"
                className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-[#44403C]"
              >
                <ChefHat className="h-4 w-4 text-[#9A3412]" />
                Kitchen Display
              </Link>
            )}
            <Button
              variant="outline"
              size="sm"
              className="w-full mt-2"
              onClick={async () => {
                await logout();
                router.push("/login");
              }}
            >
              Sign Out
            </Button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
