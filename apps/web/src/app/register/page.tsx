"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SUBSCRIPTION_PLANS, type SubscriptionPlanId } from "@swaadsetu/shared";
import { ArrowLeft, UtensilsCrossed } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label } from "@/components/ui/input";
import { ApiClientError, apiRequest } from "@/lib/api";

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#FCF9F4]" />}>
      <RegisterContent />
    </Suspense>
  );
}

function RegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAuth } = useAuth();

  const initialPlan = searchParams.get("plan") === "PRO" ? "PRO" : "STARTER";
  const [planId, setPlanId] = useState<SubscriptionPlanId>(initialPlan);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [restaurantName, setRestaurantName] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await apiRequest("/auth/register", {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          phone: phone.trim() || undefined,
          restaurantName: restaurantName.trim(),
          planId,
          password,
        }),
      });
      await refreshAuth();
      toast.success(
        "Restaurant registered! Complete onboarding payment to request Super Admin approval.",
      );
      router.push("/restaurant");
    } catch (err) {
      const msg = err instanceof ApiClientError ? err.message : "Registration failed";
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FCF9F4] flex flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-lg space-y-5">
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
              <span className="font-bold text-[#1C1917]">SwaadSetu Partner Onboarding</span>
            </div>
            <CardTitle className="text-2xl">Register your restaurant</CardTitle>
            <CardDescription>
              Step 1 of 2: Create your Restaurant Owner account and choose your plan. Next, submit
              onboarding payment for Super Admin verification.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label>Select Onboarding Plan</Label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {(["STARTER", "PRO"] as const).map((id) => {
                    const p = SUBSCRIPTION_PLANS[id];
                    const active = planId === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPlanId(id)}
                        className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                          active
                            ? "border-[#9A3412] bg-[#F6EFE6]"
                            : "border-[#E6DCCF] bg-white hover:border-[#9A3412]/50"
                        }`}
                      >
                        <p className="text-sm font-bold text-[#1C1917]">{p.name}</p>
                        <p className="text-base font-bold text-[#9A3412] tabular-nums">
                          ₹{p.feeInr.toLocaleString("en-IN")}
                        </p>
                        <p className="text-[11px] text-[#6B635B] mt-1">{p.summary}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <Label htmlFor="reg-name">Owner Full Name</Label>
                <Input
                  id="reg-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Priya Sharma"
                  required
                />
              </div>
              <div>
                <Label htmlFor="reg-restaurant">Restaurant Name</Label>
                <Input
                  id="reg-restaurant"
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                  placeholder="Spice Courtyard"
                  required
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <Label htmlFor="reg-email">Work Email</Label>
                  <Input
                    id="reg-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="priya@spicecourtyard.in"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="reg-phone">Phone (Optional)</Label>
                  <Input
                    id="reg-phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+919876543210"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="reg-password">Password</Label>
                <Input
                  id="reg-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 8 chars, upper, lower, number"
                  required
                />
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? "Creating Account..." : "Continue to Onboarding Payment"}
              </Button>
            </form>

            <p className="text-center text-sm text-[#6B635B]">
              Already registered?{" "}
              <Link href="/login" className="font-semibold text-[#9A3412] hover:underline">
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
