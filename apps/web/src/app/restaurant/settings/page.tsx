"use client";

import React, { useEffect, useState } from "react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Label, Textarea } from "@/components/ui/input";
import { ApiClientError, apiRequest } from "@/lib/api";

interface RestaurantDetail {
  name: string;
  description: string | null;
  welcomeMessage: string | null;
  cuisineType: string | null;
  address: string | null;
  phone: string | null;
  settings: {
    timezone: string;
    currency: string;
    taxRatePercent: string;
    taxLabel: string;
    isAcceptingOrders: boolean;
    requireOtpForOrders: boolean;
    allowCashAtCounter: boolean;
    allowOnlinePayment: boolean;
    estimatedPrepBaseMins: number;
    openingHoursText: string | null;
  } | null;
}

export default function RestaurantSettingsPage() {
  const { activeRestaurantId } = useAuth();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [name, setName] = useState("");
  const [cuisineType, setCuisineType] = useState("");
  const [welcomeMessage, setWelcomeMessage] = useState("");
  const [address, setAddress] = useState("");

  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [taxRatePercent, setTaxRatePercent] = useState("5");
  const [taxLabel, setTaxLabel] = useState("GST");
  const [openingHoursText, setOpeningHoursText] = useState("");
  const [isAcceptingOrders, setIsAcceptingOrders] = useState(true);
  const [requireOtpForOrders, setRequireOtpForOrders] = useState(true);

  useEffect(() => {
    if (!activeRestaurantId) return;
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const data = await apiRequest<RestaurantDetail>(`/restaurants/${activeRestaurantId}`);
        if (cancelled) return;
        setName(data.name);
        setCuisineType(data.cuisineType ?? "");
        setWelcomeMessage(data.welcomeMessage ?? "");
        setAddress(data.address ?? "");
        if (data.settings) {
          setTimezone(data.settings.timezone);
          setTaxRatePercent(String(Number(data.settings.taxRatePercent)));
          setTaxLabel(data.settings.taxLabel);
          setOpeningHoursText(data.settings.openingHoursText ?? "");
          setIsAcceptingOrders(data.settings.isAcceptingOrders);
          setRequireOtpForOrders(data.settings.requireOtpForOrders);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [activeRestaurantId]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurantId) return;
    setSaving(true);
    try {
      await Promise.all([
        apiRequest(`/restaurants/${activeRestaurantId}`, {
          method: "PATCH",
          body: JSON.stringify({
            name,
            cuisineType: cuisineType || null,
            welcomeMessage: welcomeMessage || null,
            address: address || null,
          }),
        }),
        apiRequest(`/restaurants/${activeRestaurantId}/settings`, {
          method: "PATCH",
          body: JSON.stringify({
            timezone,
            taxRatePercent: Number(taxRatePercent),
            taxLabel,
            openingHoursText: openingHoursText || null,
            isAcceptingOrders,
            requireOtpForOrders,
          }),
        }),
      ]);
      toast.success("Restaurant profile and settings updated.");
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to save settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardShell>
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Restaurant Settings</h1>
          <p className="text-sm text-[#6B635B]">
            Configure public restaurant profile, tax rates, timezone, and ordering controls.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Profile & Operations</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-[#6B635B]">Loading settings...</p>
            ) : (
              <form onSubmit={handleSave} className="space-y-4">
                <div>
                  <Label htmlFor="set-name">Restaurant Name</Label>
                  <Input
                    id="set-name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="set-cuisine">Cuisine Type</Label>
                  <Input
                    id="set-cuisine"
                    value={cuisineType}
                    onChange={(e) => setCuisineType(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="set-welcome">Welcome Message</Label>
                  <Textarea
                    id="set-welcome"
                    value={welcomeMessage}
                    onChange={(e) => setWelcomeMessage(e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="set-addr">Address</Label>
                  <Input
                    id="set-addr"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                  />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <Label htmlFor="set-tz">Timezone</Label>
                    <Input
                      id="set-tz"
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="set-tax-label">Tax Label</Label>
                    <Input
                      id="set-tax-label"
                      value={taxLabel}
                      onChange={(e) => setTaxLabel(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="set-tax">Tax Rate (%)</Label>
                    <Input
                      id="set-tax"
                      type="number"
                      step="0.01"
                      value={taxRatePercent}
                      onChange={(e) => setTaxRatePercent(e.target.value)}
                    />
                  </div>
                </div>
                <div>
                  <Label htmlFor="set-hours">Opening Hours Display</Label>
                  <Input
                    id="set-hours"
                    value={openingHoursText}
                    onChange={(e) => setOpeningHoursText(e.target.value)}
                  />
                </div>

                <div className="space-y-2 pt-2">
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAcceptingOrders}
                      onChange={(e) => setIsAcceptingOrders(e.target.checked)}
                    />
                    <span>Accepting new customer orders</span>
                  </label>
                  <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={requireOtpForOrders}
                      onChange={(e) => setRequireOtpForOrders(e.target.checked)}
                    />
                    <span>Require phone OTP verification before order submission</span>
                  </label>
                </div>

                <Button type="submit" disabled={saving}>
                  {saving ? "Saving..." : "Save Settings"}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardShell>
  );
}
