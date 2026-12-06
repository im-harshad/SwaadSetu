"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Lock, UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { ApiClientError, apiRequest } from "@/lib/api";

interface LoginResponse {
  user: {
    id: string;
    email: string;
    name: string;
    platformRole: "USER" | "SUPER_ADMIN";
  };
  memberships: Array<{
    id: string;
    role: "OWNER" | "MANAGER" | "STAFF" | "KITCHEN";
    restaurant: { id: string; name: string; slug: string; status: string };
  }>;
}

export default function LoginPage() {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiRequest<LoginResponse>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });
      await refreshAuth();
      toast.success(`Welcome back, ${res.user.name}`);

      if (res.user.platformRole === "SUPER_ADMIN") {
        router.push("/platform-admin");
        return;
      }

      const firstMembership = res.memberships[0];
      if (firstMembership?.role === "KITCHEN") {
        router.push("/kitchen");
        return;
      }
      router.push("/restaurant");
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Failed to log in";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FCF9F4] flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-5">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6B635B] hover:text-[#9A3412]"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to SwaadSetu
        </Link>

        <Card>
          <CardHeader className="space-y-2">
            <div className="flex items-center gap-2 text-[#9A3412]">
              <UtensilsCrossed className="h-5 w-5" />
              <span className="font-bold text-[#1C1917]">SwaadSetu Partner Portal</span>
            </div>
            <CardTitle className="text-2xl">Sign in to your account</CardTitle>
            <CardDescription>
              Access your Restaurant Owner, Front-Desk Staff, Kitchen Staff, or Super Admin
              workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <Label htmlFor="login-email">Email</Label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@restaurant.in"
                  required
                />
              </div>
              <div>
                <Label htmlFor="login-password">Password</Label>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                <Lock className="h-4 w-4" />
                {submitting ? "Signing in..." : "Sign In"}
              </Button>
            </form>

            <p className="text-center text-sm text-[#6B635B]">
              New restaurant partner?{" "}
              <Link href="/register" className="font-semibold text-[#9A3412] hover:underline">
                Register Restaurant
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
