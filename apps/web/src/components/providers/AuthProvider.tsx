"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import type {
  OnboardingPaymentStatus,
  PlatformRole,
  RestaurantRole,
  RestaurantStatus,
} from "@swaadsetu/shared";
import { apiRequest } from "@/lib/api";

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  phone?: string | null;
  platformRole: PlatformRole;
}

export interface AuthMembership {
  id: string;
  role: RestaurantRole;
  restaurant: {
    id: string;
    name: string;
    slug: string;
    status: RestaurantStatus;
    logoUrl?: string | null;
    planName?: string;
    onboardingFeeAmount?: string | number;
    onboardingPaymentStatus?: OnboardingPaymentStatus;
    onboardingPaymentRef?: string | null;
  };
}

interface AuthContextValue {
  user: AuthUser | null;
  memberships: AuthMembership[];
  activeRestaurantId: string | null;
  setActiveRestaurantId: (id: string) => void;
  loading: boolean;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [memberships, setMemberships] = useState<AuthMembership[]>([]);
  const [activeRestaurantId, setActiveRestaurantIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: AuthUser; memberships: AuthMembership[] }>("/auth/me");
      setUser(data.user);
      setMemberships(data.memberships);
      setActiveRestaurantIdState((prev) => {
        if (prev && data.memberships.some((m) => m.restaurant.id === prev)) {
          return prev;
        }
        const saved =
          typeof window !== "undefined"
            ? window.localStorage.getItem("swaadsetu_restaurant_id")
            : null;
        if (saved && data.memberships.some((m) => m.restaurant.id === saved)) {
          return saved;
        }
        return data.memberships[0]?.restaurant.id ?? null;
      });
    } catch {
      setUser(null);
      setMemberships([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const setActiveRestaurantId = useCallback((id: string) => {
    setActiveRestaurantIdState(id);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("swaadsetu_restaurant_id", id);
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiRequest("/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      setMemberships([]);
      setActiveRestaurantIdState(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        memberships,
        activeRestaurantId,
        setActiveRestaurantId,
        loading,
        refreshAuth,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
