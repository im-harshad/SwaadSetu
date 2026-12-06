import http from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import request from "supertest";
import { io as ioClient } from "socket.io-client";
import { createApp } from "../../apps/api/src/app.js";
import { logger } from "../../apps/api/src/config/logger.js";
import { prisma } from "../../apps/api/src/config/prisma.js";
import { initSocketServer } from "../../apps/api/src/sockets/index.js";

describe("SwaadSetu API & Socket.IO Integration", () => {
  let server: http.Server;
  let baseUrl = "";

  let restAOwnerCookie = "";
  let restAOwnerToken = "";
  let restAStaffToken = "";
  let restAKitchenToken = "";
  let restAId = "";
  const restASlug = "the-swaad-house";
  let restATable1Qr = "";
  let restATable1Id = "";
  let validItemId = "";
  let soldOutItemId = "";
  let requiredModOptionId = "";

  let restBId = "";
  let restBOwnerToken = "";
  let adminToken = "";

  beforeAll(async () => {
    const app = createApp();
    server = http.createServer(app);
    initSocketServer(server);
    await new Promise<void>((resolve) => {
      server.listen(0, "127.0.0.1", () => resolve());
    });
    const addr = server.address();
    if (addr && typeof addr === "object") {
      baseUrl = `http://127.0.0.1:${addr.port}`;
    }

    // Log in seeded Restaurant A Owner, Staff, Kitchen & Super Admin
    const ownerRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "owner@swaadhouse.dev", password: "OwnerPass!2026" });
    expect(ownerRes.status).toBe(200);
    restAOwnerToken = ownerRes.body.data.accessToken;
    restAOwnerCookie = ownerRes.headers["set-cookie"]?.[0] ?? "";
    restAId = ownerRes.body.data.memberships[0].restaurant.id;

    const staffRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "staff@swaadhouse.dev", password: "StaffPass!2026" });
    restAStaffToken = staffRes.body.data.accessToken;

    const kitchenRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "kitchen@swaadhouse.dev", password: "KitchenPass!2026" });
    restAKitchenToken = kitchenRes.body.data.accessToken;

    const adminRes = await request(app)
      .post("/api/v1/auth/login")
      .send({ email: "admin@swaadsetu.dev", password: "AdminPass!2026" });
    adminToken = adminRes.body.data.accessToken;

    const tbl = await prisma.diningTable.findFirstOrThrow({
      where: { restaurantId: restAId, tableNumber: "T-01" },
    });
    restATable1Id = tbl.id;
    restATable1Qr = tbl.qrToken;

    const paneerTikka = await prisma.menuItem.findFirstOrThrow({
      where: { restaurantId: restAId, name: { contains: "Paneer Tikka" } },
      include: { modifierGroups: { include: { options: true } } },
    });
    validItemId = paneerTikka.id;
    requiredModOptionId = paneerTikka.modifierGroups[0]!.options[0]!.id;

    const prawn = await prisma.menuItem.findFirstOrThrow({
      where: { restaurantId: restAId, isSoldOut: true },
    });
    soldOutItemId = prawn.id;

    // Create isolated Restaurant B to test strict tenant isolation & paid onboarding gate
    const bEmail = `restb-${Date.now()}@test.dev`;
    const regB = await request(app)
      .post("/api/v1/auth/register")
      .send({
        name: "Tenant B Owner",
        email: bEmail,
        password: "TenantBPass!2026",
        restaurantName: `Tenant B Kitchen ${Date.now()}`,
        planId: "PRO",
      });
    expect(regB.status).toBe(201);
    restBOwnerToken = regB.body.data.accessToken;
    restBId = regB.body.data.restaurant.id;
    expect(regB.body.data.restaurant.status).toBe("PENDING");
    expect(regB.body.data.restaurant.onboardingPaymentStatus).toBe("UNPAID");

    // Pending restaurant is blocked from operating tables/orders until payment + Super Admin approval
    const blockedBeforeApproval = await request(app)
      .get(`/api/v1/restaurants/${restBId}/orders`)
      .set("Authorization", `Bearer ${restBOwnerToken}`);
    expect(blockedBeforeApproval.status).toBe(403);
    expect(blockedBeforeApproval.body.error.code).toBe("RESTAURANT_PENDING_APPROVAL");

    // Owner submits onboarding payment reference
    const paySubmit = await request(app)
      .post(`/api/v1/restaurants/${restBId}/onboarding-payment`)
      .set("Authorization", `Bearer ${restBOwnerToken}`)
      .send({
        planId: "PRO",
        paymentReference: `UTR-TEST-${Date.now()}`,
      });
    expect(paySubmit.status).toBe(200);
    expect(paySubmit.body.data.onboardingPaymentStatus).toBe("SUBMITTED");

    // Approve Restaurant B as Super Admin -> unlocks operations
    const approveB = await request(app)
      .post(`/api/v1/platform-admin/restaurants/${restBId}/approve`)
      .set("Authorization", `Bearer ${adminToken}`);
    expect(approveB.status).toBe(200);
    expect(approveB.body.data.status).toBe("ACTIVE");
    expect(approveB.body.data.onboardingPaymentStatus).toBe("VERIFIED");

    const unlockedAfterApproval = await request(app)
      .get(`/api/v1/restaurants/${restBId}/orders`)
      .set("Authorization", `Bearer ${restBOwnerToken}`);
    expect(unlockedAfterApproval.status).toBe(200);
  });

  afterAll(async () => {
    if (restBId) {
      await prisma.restaurant.delete({ where: { id: restBId } }).catch(() => {});
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await prisma.$disconnect();
  });

  it("enforces strict multi-tenant isolation across restaurants", async () => {
    // Restaurant B owner cannot read Restaurant A orders, menu, or tables
    const ordersRes = await request(server)
      .get(`/api/v1/restaurants/${restAId}/orders`)
      .set("Authorization", `Bearer ${restBOwnerToken}`);
    expect(ordersRes.status).toBe(403);

    const tablesRes = await request(server)
      .get(`/api/v1/restaurants/${restAId}/tables`)
      .set("Authorization", `Bearer ${restBOwnerToken}`);
    expect(tablesRes.status).toBe(403);

    // Non-super-admin cannot access platform-admin endpoints
    const adminCheck = await request(server)
      .get("/api/v1/platform-admin/restaurants")
      .set("Authorization", `Bearer ${restAOwnerToken}`);
    expect(adminCheck.status).toBe(403);
  });

  it("validates table QR tokens, rejects unavailable items, enforces OTP rules, and completes full order lifecycle", async () => {
    // 1. Resolve valid table QR
    const resolveRes = await request(server).get(
      `/api/v1/public/tables/resolve?slug=${restASlug}&token=${restATable1Qr}`,
    );
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.tableNumber).toBe("T-01");

    // 2. Create table session
    const sessRes = await request(server).post("/api/v1/table-sessions").send({
      restaurantSlug: restASlug,
      qrToken: restATable1Qr,
    });
    expect(sessRes.status).toBe(201);
    const sessionToken = sessRes.body.data.sessionToken as string;

    // 3. Reject unavailable/sold-out item in cart preview
    const soldOutPreview = await request(server)
      .post("/api/v1/cart/preview")
      .send({
        restaurantId: restAId,
        items: [{ menuItemId: soldOutItemId, quantity: 1, modifierOptionIds: [] }],
      });
    expect(soldOutPreview.status).toBe(400);
    expect(soldOutPreview.body.error.code).toBe("ITEM_UNAVAILABLE");

    // 4. Reject missing required modifier
    const missingModPreview = await request(server)
      .post("/api/v1/cart/preview")
      .send({
        restaurantId: restAId,
        items: [{ menuItemId: validItemId, quantity: 1, modifierOptionIds: [] }],
      });
    expect(missingModPreview.status).toBe(400);
    expect(missingModPreview.body.error.code).toBe("MISSING_REQUIRED_MODIFIER");

    // 5. Request OTP and capture dev-logged 6-digit OTP via logger spy
    let capturedOtp = "";
    const logSpy = vi.spyOn(logger, "info").mockImplementation((obj: unknown) => {
      if (obj && typeof obj === "object" && "otp" in obj) {
        capturedOtp = String((obj as { otp: string }).otp);
      }
      return logger;
    });

    const testPhone = `+919899${Math.floor(100000 + Math.random() * 899999)}`;
    const otpReq = await request(server)
      .post("/api/v1/otp/request")
      .set("x-table-session", sessionToken)
      .send({ restaurantId: restAId, phone: testPhone });
    logSpy.mockRestore();

    expect(otpReq.status).toBe(200);
    expect(capturedOtp).toMatch(/^[0-9]{6}$/);
    const verificationId = otpReq.body.data.verificationId as string;

    // Wrong OTP increments attempts and fails
    const badOtp = await request(server)
      .post("/api/v1/otp/verify")
      .send({
        verificationId,
        phone: testPhone,
        otp: capturedOtp === "000000" ? "111111" : "000000",
      });
    expect(badOtp.status).toBe(400);
    expect(badOtp.body.error.code).toBe("INVALID_OTP");

    // Valid OTP verifies cleanly
    const goodOtp = await request(server).post("/api/v1/otp/verify").send({
      verificationId,
      phone: testPhone,
      otp: capturedOtp,
    });
    expect(goodOtp.status).toBe(200);
    expect(goodOtp.body.data.verified).toBe(true);

    // 6. Connect Tenant B socket and Customer socket to verify isolation + live events
    const tenantBSocket = ioClient(baseUrl, {
      auth: { token: restBOwnerToken },
      transports: ["websocket"],
    });
    let tenantBReceivedEvent = false;
    tenantBSocket.on("order:created", () => {
      tenantBReceivedEvent = true;
    });

    const customerSocket = ioClient(baseUrl, {
      auth: { tableSessionToken: sessionToken },
      transports: ["websocket"],
    });
    await new Promise<void>((resolve) => {
      customerSocket.on("connect", () => resolve());
    });

    // 7. Place Order with idempotencyKey
    const idempotencyKey = `test-idem-${Date.now()}`;
    const orderPayload = {
      restaurantId: restAId,
      tableSessionToken: sessionToken,
      customerName: "Integration Tester",
      customerPhone: testPhone,
      otpVerificationId: verificationId,
      paymentMethod: "CASH_AT_COUNTER",
      idempotencyKey,
      items: [
        {
          menuItemId: validItemId,
          modifierOptionIds: [requiredModOptionId],
          quantity: 2,
        },
      ],
    };

    const createRes = await request(server)
      .post("/api/v1/orders")
      .set("x-table-session", sessionToken)
      .send(orderPayload);
    expect(createRes.status).toBe(201);
    const orderId = createRes.body.data.order.id as string;
    expect(createRes.body.data.order.status).toBe("PENDING_APPROVAL");

    // Subscribe customer socket to their own order
    const subAck = await new Promise<{ ok: boolean }>((resolve) => {
      customerSocket.emit("order:subscribe", orderId, (ack: { ok: boolean }) => resolve(ack));
    });
    expect(subAck.ok).toBe(true);

    // Duplicate idempotencyKey submission deduplicates without creating a second order
    const dupRes = await request(server)
      .post("/api/v1/orders")
      .set("x-table-session", sessionToken)
      .send(orderPayload);
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.deduplicated).toBe(true);
    expect(dupRes.body.data.order.id).toBe(orderId);

    // 8. Kitchen staff CANNOT approve pending order
    const illegalKitchenApprove = await request(server)
      .post(`/api/v1/restaurants/${restAId}/orders/${orderId}/approve`)
      .set("Authorization", `Bearer ${restAKitchenToken}`);
    expect(illegalKitchenApprove.status).toBe(403);

    // 9. Staff approves order -> CONFIRMED
    const liveStatuses: string[] = [];
    customerSocket.on("order:confirmed", (p: { status: string }) => liveStatuses.push(p.status));
    customerSocket.on("order:preparing", (p: { status: string }) => liveStatuses.push(p.status));
    customerSocket.on("order:ready", (p: { status: string }) => liveStatuses.push(p.status));
    customerSocket.on("order:served", (p: { status: string }) => liveStatuses.push(p.status));

    const approveRes = await request(server)
      .post(`/api/v1/restaurants/${restAId}/orders/${orderId}/approve`)
      .set("Authorization", `Bearer ${restAStaffToken}`);
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe("CONFIRMED");

    // 10. Kitchen starts prep & marks ready
    const startRes = await request(server)
      .post(`/api/v1/kitchen/${restAId}/orders/${orderId}/start`)
      .set("Authorization", `Bearer ${restAKitchenToken}`);
    expect(startRes.status).toBe(200);
    expect(startRes.body.data.status).toBe("PREPARING");

    const readyRes = await request(server)
      .post(`/api/v1/kitchen/${restAId}/orders/${orderId}/ready`)
      .set("Authorization", `Bearer ${restAKitchenToken}`);
    expect(readyRes.status).toBe(200);
    expect(readyRes.body.data.status).toBe("READY");

    // 11. Cannot review before SERVED
    const earlyReview = await request(server)
      .post(`/api/v1/orders/${orderId}/review`)
      .set("x-table-session", sessionToken)
      .send({ rating: 5, comment: "Too early" });
    expect(earlyReview.status).toBe(400);

    // 12. Staff marks SERVED
    const serveRes = await request(server)
      .post(`/api/v1/restaurants/${restAId}/orders/${orderId}/serve`)
      .set("Authorization", `Bearer ${restAStaffToken}`);
    expect(serveRes.status).toBe(200);
    expect(serveRes.body.data.status).toBe("SERVED");

    // 13. Submit review & block duplicate review
    const reviewRes = await request(server)
      .post(`/api/v1/orders/${orderId}/review`)
      .set("x-table-session", sessionToken)
      .send({ rating: 5, comment: "Excellent fresh paneer tikka!" });
    expect(reviewRes.status).toBe(201);

    const dupReview = await request(server)
      .post(`/api/v1/orders/${orderId}/review`)
      .set("x-table-session", sessionToken)
      .send({ rating: 4 });
    expect(dupReview.status).toBe(409);

    // Brief wait for Socket.IO delivery verification
    await new Promise((r) => setTimeout(r, 150));
    expect(liveStatuses).toEqual(["CONFIRMED", "PREPARING", "READY", "SERVED"]);
    expect(tenantBReceivedEvent).toBe(false);

    customerSocket.disconnect();
    tenantBSocket.disconnect();

    // Cleanup test order & OTP
    await prisma.order.delete({ where: { id: orderId } });
    await prisma.otpVerification.delete({ where: { id: verificationId } });
  });

  it("prevents revoked QR codes from opening sessions and blocks staff self-escalation", async () => {
    const tempTable = await prisma.diningTable.create({
      data: {
        restaurantId: restAId,
        tableNumber: "T-TEMP",
        label: "Temp Table",
        qrToken: `temp-qr-${Date.now()}`,
      },
    });

    const revokeRes = await request(server)
      .post(`/api/v1/restaurants/${restAId}/tables/${tempTable.id}/qr/revoke`)
      .set("Cookie", restAOwnerCookie)
      .set("Authorization", `Bearer ${restAOwnerToken}`);
    expect(revokeRes.status).toBe(200);

    const resolveRevoked = await request(server).get(
      `/api/v1/public/tables/resolve?slug=${restASlug}&token=${tempTable.qrToken}`,
    );
    expect(resolveRevoked.status).toBe(404);

    // Owner cannot invite someone with OWNER role
    const escalateRes = await request(server)
      .post(`/api/v1/restaurants/${restAId}/staff`)
      .set("Authorization", `Bearer ${restAOwnerToken}`)
      .send({
        name: "Fake Owner",
        email: "fakeowner@test.dev",
        role: "OWNER",
        temporaryPassword: "Password123",
      });
    expect(escalateRes.status).toBe(400);

    await prisma.diningTable.delete({ where: { id: tempTable.id } });
    expect(restATable1Id).toBeTruthy();
  });
});
