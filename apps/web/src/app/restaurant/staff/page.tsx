"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { ApiClientError, apiRequest } from "@/lib/api";

interface StaffMemberDto {
  id: string;
  role: "OWNER" | "MANAGER" | "STAFF" | "KITCHEN";
  isActive: boolean;
  user: {
    id: string;
    name: string;
    email: string;
    phone: string | null;
    isActive: boolean;
  };
}

export default function RestaurantStaffPage() {
  const { activeRestaurantId, memberships } = useAuth();
  const [staff, setStaff] = useState<StaffMemberDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [inviteOpen, setInviteOpen] = useState(false);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"STAFF" | "KITCHEN">("STAFF");

  const roleDisplay = (r: string) => {
    if (r === "OWNER") return "Restaurant Owner";
    if (r === "STAFF") return "Front-Desk Staff";
    if (r === "KITCHEN") return "Kitchen Staff";
    return r;
  };
  const [tempPassword, setTempPassword] = useState("");

  const myRole = memberships.find((m) => m.restaurant.id === activeRestaurantId)?.role;
  const isOwner = myRole === "OWNER";

  const fetchStaff = useCallback(async () => {
    if (!activeRestaurantId) return;
    setLoading(true);
    try {
      const data = await apiRequest<StaffMemberDto[]>(`/restaurants/${activeRestaurantId}/staff`);
      setStaff(data);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load staff");
    } finally {
      setLoading(false);
    }
  }, [activeRestaurantId]);

  useEffect(() => {
    void fetchStaff();
  }, [fetchStaff]);

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurantId) return;
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/staff`, {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          role,
          temporaryPassword: tempPassword,
        }),
      });
      toast.success("Staff member added.");
      setName("");
      setEmail("");
      setTempPassword("");
      setInviteOpen(false);
      await fetchStaff();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not add staff member");
    }
  };

  const handleToggleActive = async (member: StaffMemberDto) => {
    if (!activeRestaurantId) return;
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/staff/${member.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !member.isActive }),
      });
      toast.success(`Updated ${member.user.name}`);
      await fetchStaff();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update member");
    }
  };

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Staff & Role Management</h1>
            <p className="text-sm text-[#6B635B]">
              Manage Front-Desk Staff and Kitchen Staff access once your restaurant is approved.
            </p>
          </div>
          {isOwner && (
            <Button onClick={() => setInviteOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Staff Member
            </Button>
          )}
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Team Members ({staff.length})</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-[#6B635B]">Loading team...</p>
            ) : (
              <div className="divide-y divide-[#E6DCCF]">
                {staff.map((m) => (
                  <div
                    key={m.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F6EFE6] text-[#9A3412]">
                        <UserCheck className="h-4 w-4" />
                      </div>
                      <div>
                        <p className="font-semibold text-sm">{m.user.name}</p>
                        <p className="text-xs text-[#6B635B]">{m.user.email}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge>{roleDisplay(m.role)}</Badge>
                      <Badge variant={m.isActive ? "success" : "danger"}>
                        {m.isActive ? "Active" : "Inactive"}
                      </Badge>
                      {isOwner && m.role !== "OWNER" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void handleToggleActive(m)}
                        >
                          {m.isActive ? "Deactivate" : "Activate"}
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Restaurant Staff</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleInvite} className="space-y-4">
            <div>
              <Label htmlFor="staff-name">Full Name</Label>
              <Input
                id="staff-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="staff-email">Email</Label>
              <Input
                id="staff-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div>
              <Label htmlFor="staff-role">Role</Label>
              <select
                id="staff-role"
                value={role}
                onChange={(e) => setRole(e.target.value as "STAFF" | "KITCHEN")}
                className="h-10 w-full rounded-lg border border-[#E6DCCF] bg-white px-3 text-sm"
              >
                <option value="STAFF">Front-Desk Staff</option>
                <option value="KITCHEN">Kitchen Staff</option>
              </select>
            </div>
            <div>
              <Label htmlFor="staff-pw">Temporary Password (min 8 chars)</Label>
              <Input
                id="staff-pw"
                type="password"
                value={tempPassword}
                onChange={(e) => setTempPassword(e.target.value)}
                minLength={8}
                required
              />
            </div>
            <Button type="submit" className="w-full">
              Add Staff Account
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </DashboardShell>
  );
}
