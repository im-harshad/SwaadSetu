"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/layout/DashboardShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { ApiClientError, apiRequest } from "@/lib/api";

interface TableDto {
  id: string;
  tableNumber: string;
  label: string;
  capacity: number;
  qrVersion: number;
  qrRevokedAt: string | null;
  isActive: boolean;
  _count: { sessions: number; orders: number };
}

interface QrPayload {
  tableId: string;
  tableNumber: string;
  label: string;
  qrVersion: number;
  qrUrl: string;
  qrDataUrl: string;
}

export default function RestaurantTablesPage() {
  const { activeRestaurantId } = useAuth();
  const [tables, setTables] = useState<TableDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [tableNumber, setTableNumber] = useState("");
  const [tableLabel, setTableLabel] = useState("");
  const [capacity, setCapacity] = useState("4");

  const [qrModal, setQrModal] = useState<QrPayload | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{
    type: "regenerate" | "revoke";
    table: TableDto;
  } | null>(null);

  const fetchTables = useCallback(async () => {
    if (!activeRestaurantId) return;
    setLoading(true);
    try {
      const data = await apiRequest<TableDto[]>(`/restaurants/${activeRestaurantId}/tables`);
      setTables(data);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to load tables");
    } finally {
      setLoading(false);
    }
  }, [activeRestaurantId]);

  useEffect(() => {
    void fetchTables();
  }, [fetchTables]);

  const handleCreateTable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRestaurantId) return;
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/tables`, {
        method: "POST",
        body: JSON.stringify({
          tableNumber,
          label: tableLabel,
          capacity: Number(capacity),
        }),
      });
      toast.success("Dining table created with unique QR token.");
      setTableNumber("");
      setTableLabel("");
      setCreateOpen(false);
      await fetchTables();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not create table");
    }
  };

  const handleToggleActive = async (table: TableDto) => {
    if (!activeRestaurantId) return;
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/tables/${table.id}`, {
        method: "PATCH",
        body: JSON.stringify({ isActive: !table.isActive }),
      });
      toast.success(`Table ${table.tableNumber} ${table.isActive ? "deactivated" : "activated"}.`);
      await fetchTables();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Failed to update table");
    }
  };

  const handleViewQr = async (tableId: string) => {
    if (!activeRestaurantId) return;
    try {
      const qr = await apiRequest<QrPayload>(
        `/restaurants/${activeRestaurantId}/tables/${tableId}/qr`,
      );
      setCopiedUrl(false);
      setQrModal(qr);
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Could not load QR code");
    }
  };

  const handleCopyQrUrl = async () => {
    if (!qrModal) return;
    try {
      await navigator.clipboard.writeText(qrModal.qrUrl);
      setCopiedUrl(true);
      toast.success("Table QR URL copied to clipboard.");
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      toast.error("Could not copy automatically. Select the URL manually.");
    }
  };

  const handleConfirmQrAction = async () => {
    if (!activeRestaurantId || !confirmAction) return;
    const { type, table } = confirmAction;
    try {
      await apiRequest(`/restaurants/${activeRestaurantId}/tables/${table.id}/qr/${type}`, {
        method: "POST",
      });
      toast.success(
        type === "regenerate"
          ? `New QR code issued for ${table.tableNumber}; previous QR is now invalid.`
          : `QR code for ${table.tableNumber} has been revoked.`,
      );
      setConfirmAction(null);
      await fetchTables();
    } catch (err) {
      toast.error(err instanceof ApiClientError ? err.message : "Action failed");
    }
  };

  const floorStats = useMemo(() => {
    const active = tables.filter((t) => t.isActive);
    const occupied = active.filter((t) => t._count.sessions > 0 || t._count.orders > 0).length;
    const seats = active.reduce((sum, t) => sum + t.capacity, 0);
    return {
      total: tables.length,
      occupied,
      free: Math.max(0, active.length - occupied),
      seats,
    };
  }, [tables]);

  return (
    <DashboardShell>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1C1917]">Floor & QR Studio</h1>
            <p className="text-sm text-[#6B635B]">
              Monitor live table occupancy and print revocable cryptographically bound QR table
              tents.
            </p>
          </div>
          <Button onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            Add Table
          </Button>
        </div>

        {/* Floor Capacity Telemetry */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="rounded-xl border border-[#E6DCCF] bg-white px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B635B]">
              Floor Tables
            </p>
            <p className="text-2xl font-bold text-[#1C1917] tabular-nums">{floorStats.total}</p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
              Occupied Now
            </p>
            <p className="text-2xl font-bold text-amber-950 tabular-nums">{floorStats.occupied}</p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
              Free & Ready
            </p>
            <p className="text-2xl font-bold text-emerald-950 tabular-nums">{floorStats.free}</p>
          </div>
          <div className="rounded-xl border border-[#E6DCCF] bg-white px-4 py-3 flex items-center justify-between">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B635B]">
                Active Seats
              </p>
              <p className="text-2xl font-bold text-[#1C1917] tabular-nums">{floorStats.seats}</p>
            </div>
            <Users className="h-5 w-5 text-[#9A3412]" />
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-[#6B635B]">Loading floor layout...</p>
        ) : tables.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-sm text-[#6B635B]">
              No tables configured yet. Create your first table to generate a QR code.
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tables.map((t) => {
              const occupied = t._count.sessions > 0 || t._count.orders > 0;
              return (
                <Card
                  key={t.id}
                  className={
                    !t.isActive
                      ? "opacity-70 bg-[#FAF6F0]"
                      : occupied
                        ? "border-amber-300 bg-amber-50/20"
                        : "border-emerald-200/80"
                  }
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${
                            !t.isActive
                              ? "bg-stone-400"
                              : occupied
                                ? "bg-amber-500 animate-pulse"
                                : "bg-emerald-500"
                          }`}
                        />
                        <CardTitle>{t.tableNumber}</CardTitle>
                      </div>
                      <div className="flex gap-1.5">
                        <Badge variant={!t.isActive ? "neutral" : occupied ? "warning" : "success"}>
                          {!t.isActive ? "Inactive" : occupied ? "Occupied" : "Available"}
                        </Badge>
                        {t.qrRevokedAt && <Badge variant="danger">QR Revoked</Badge>}
                      </div>
                    </div>
                    <p className="text-sm text-[#6B635B]">
                      {t.label} · Seats {t.capacity} · QR v{t.qrVersion}
                    </p>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-2 gap-2 rounded-lg border border-[#EFE7DB] bg-[#FCF9F4] p-2.5 text-xs">
                      <div>
                        <span className="text-[#6B635B] block">Active Guests</span>
                        <span className="font-bold text-[#1C1917] tabular-nums">
                          {t._count.sessions} sessions
                        </span>
                      </div>
                      <div>
                        <span className="text-[#6B635B] block">Open Tickets</span>
                        <span className="font-bold text-[#1C1917] tabular-nums">
                          {t._count.orders} orders
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        disabled={Boolean(t.qrRevokedAt)}
                        onClick={() => void handleViewQr(t.id)}
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        View QR
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setConfirmAction({ type: "regenerate", table: t })}
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        Regenerate
                      </Button>
                      {!t.qrRevokedAt && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setConfirmAction({ type: "revoke", table: t })}
                        >
                          <ShieldAlert className="h-3.5 w-3.5 text-[#B91C1C]" />
                          Revoke
                        </Button>
                      )}
                      <Button size="sm" variant="ghost" onClick={() => void handleToggleActive(t)}>
                        {t.isActive ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Table Dialog */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Dining Table</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateTable} className="space-y-4">
            <div>
              <Label htmlFor="tbl-num">Table Number</Label>
              <Input
                id="tbl-num"
                value={tableNumber}
                onChange={(e) => setTableNumber(e.target.value)}
                placeholder="T-06"
                required
              />
            </div>
            <div>
              <Label htmlFor="tbl-label">Label</Label>
              <Input
                id="tbl-label"
                value={tableLabel}
                onChange={(e) => setTableLabel(e.target.value)}
                placeholder="Garden Corner 6"
                required
              />
            </div>
            <div>
              <Label htmlFor="tbl-cap">Seating Capacity</Label>
              <Input
                id="tbl-cap"
                type="number"
                value={capacity}
                onChange={(e) => setCapacity(e.target.value)}
                min={1}
                max={50}
                required
              />
            </div>
            <Button type="submit" className="w-full">
              Create Table & Generate QR
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Executive Print-Ready Table Tent QR Dialog */}
      <Dialog open={Boolean(qrModal)} onOpenChange={(o) => !o && setQrModal(null)}>
        <DialogContent className="max-w-md text-center">
          {qrModal && (
            <>
              <DialogHeader>
                <DialogTitle>
                  Table {qrModal.tableNumber} — {qrModal.label}
                </DialogTitle>
                <DialogDescription>
                  QR Version {qrModal.qrVersion} · Print-ready table tent card
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <div className="mx-auto w-full max-w-xs rounded-2xl border-2 border-[#9A3412]/30 bg-gradient-to-b from-[#FFFDF9] to-[#FCF5EB] p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-widest text-[#9A3412]">
                    <span>SwaadSetu</span>
                    <span>Table {qrModal.tableNumber}</span>
                  </div>
                  <div className="mx-auto w-fit rounded-xl border border-[#E6DCCF] bg-white p-3">
                    <img
                      src={qrModal.qrDataUrl}
                      alt={`QR code for ${qrModal.tableNumber}`}
                      className="h-48 w-48"
                    />
                  </div>
                  <p className="text-xs font-semibold text-[#1C1917]">
                    Scan to Explore 3D Dining Room & Order
                  </p>
                  <p className="text-[10px] text-[#6B635B]">
                    Zero app install · Live kitchen tracking
                  </p>
                </div>

                <div className="flex items-center gap-2 rounded-lg border border-[#E6DCCF] bg-[#FCF9F4] p-2 text-left">
                  <p className="text-[11px] break-all text-[#6B635B] flex-1 line-clamp-2">
                    {qrModal.qrUrl}
                  </p>
                  <Button size="sm" variant="outline" onClick={() => void handleCopyQrUrl()}>
                    {copiedUrl ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedUrl ? "Copied" : "Copy"}
                  </Button>
                </div>

                <div className="flex flex-wrap justify-center gap-2">
                  <a href={qrModal.qrDataUrl} download={`swaadsetu-${qrModal.tableNumber}.png`}>
                    <Button size="sm">
                      <Download className="h-4 w-4" />
                      Download PNG
                    </Button>
                  </a>
                  <Button size="sm" variant="outline" onClick={() => window.print()}>
                    <Printer className="h-4 w-4" />
                    Print Tent
                  </Button>
                  <a href={qrModal.qrUrl} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="secondary">
                      <ExternalLink className="h-4 w-4" />
                      Open Guest View
                    </Button>
                  </a>
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        onOpenChange={(o) => !o && setConfirmAction(null)}
        title={
          confirmAction?.type === "regenerate"
            ? `Regenerate QR for ${confirmAction.table.tableNumber}?`
            : `Revoke QR for ${confirmAction?.table.tableNumber ?? ""}?`
        }
        description="Existing printed QR codes and active guest sessions on this table will be invalidated immediately."
        confirmLabel={confirmAction?.type === "regenerate" ? "Regenerate QR" : "Revoke QR"}
        destructive
        onConfirm={handleConfirmQrAction}
      />
    </DashboardShell>
  );
}
