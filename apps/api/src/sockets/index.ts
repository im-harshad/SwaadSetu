import type { Server as HttpServer } from "node:http";
import type { OrderStatus } from "@swaadsetu/shared";
import { Server as SocketIOServer, type Socket } from "socket.io";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { prisma } from "../config/prisma.js";
import { resolveValidTableSession, verifyAccessJwt } from "../middleware/auth.js";

export interface SocketOrderPayload {
  orderId: string;
  orderNumber: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  status: OrderStatus;
  totalAmount: string;
  estimatedPrepMinutes: number | null;
  rejectionReason?: string | null;
  cancellationReason?: string | null;
  updatedAt: string;
}

let ioInstance: SocketIOServer | null = null;

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = decodeURIComponent(part.slice(idx + 1).trim());
    if (key) result[key] = val;
  }
  return result;
}

export function initSocketServer(httpServer: HttpServer): SocketIOServer {
  const io = new SocketIOServer(httpServer, {
    cors: {
      origin: env.CORS_ORIGIN.split(",").map((s) => s.trim()),
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const auth = socket.handshake.auth as {
        token?: unknown;
        tableSessionToken?: unknown;
      };

      const accessToken =
        typeof auth?.token === "string" && auth.token.length > 0
          ? auth.token
          : cookies.swaadsetu_access;

      const tableSessionToken =
        typeof auth?.tableSessionToken === "string" && auth.tableSessionToken.length > 0
          ? auth.tableSessionToken
          : cookies.swaadsetu_table_session;

      if (accessToken) {
        const payload = verifyAccessJwt(accessToken);
        const memberships = await prisma.restaurantMember.findMany({
          where: {
            userId: payload.sub,
            isActive: true,
            restaurant: { status: { not: "SUSPENDED" } },
          },
          select: {
            restaurantId: true,
            role: true,
          },
        });
        socket.data.userId = payload.sub;
        socket.data.platformRole = payload.platformRole;
        socket.data.memberships = memberships;
        next();
        return;
      }

      if (tableSessionToken) {
        const session = await resolveValidTableSession(tableSessionToken);
        socket.data.tableSession = session;
        next();
        return;
      }

      next(new Error("Socket authentication required"));
    } catch (err) {
      logger.warn({ err }, "Rejected unauthenticated socket connection");
      next(new Error("Socket authentication failed"));
    }
  });

  io.on("connection", (socket: Socket) => {
    const memberships = socket.data.memberships as
      Array<{ restaurantId: string; role: string }> | undefined;

    if (memberships && memberships.length > 0) {
      for (const m of memberships) {
        socket.join(`restaurant:${m.restaurantId}`);
        if (m.role === "KITCHEN" || m.role === "OWNER" || m.role === "MANAGER") {
          socket.join(`kitchen:${m.restaurantId}`);
        }
      }
    }

    const tableSession = socket.data.tableSession as
      { id: string; restaurantId: string; tableId: string } | undefined;

    if (tableSession) {
      socket.join(`session:${tableSession.id}`);
    }

    // Customers explicitly subscribe to an order room after server verifies ownership
    socket.on("order:subscribe", async (orderId: unknown, ack?: (res: { ok: boolean }) => void) => {
      try {
        if (typeof orderId !== "string" || !orderId) {
          ack?.({ ok: false });
          return;
        }

        const order = await prisma.order.findUnique({
          where: { id: orderId },
          select: { id: true, restaurantId: true, tableSessionId: true, tableId: true },
        });

        if (!order) {
          ack?.({ ok: false });
          return;
        }

        const hasMembership = memberships?.some((m) => m.restaurantId === order.restaurantId);
        const ownsSession =
          tableSession &&
          tableSession.restaurantId === order.restaurantId &&
          (order.tableSessionId === tableSession.id || order.tableId === tableSession.tableId);

        if (!hasMembership && !ownsSession) {
          ack?.({ ok: false });
          return;
        }

        await socket.join(`order:${order.id}`);
        ack?.({ ok: true });
      } catch {
        ack?.({ ok: false });
      }
    });
  });

  ioInstance = io;
  return io;
}

export function getIO(): SocketIOServer | null {
  return ioInstance;
}

export function emitOrderLifecycleEvent(eventName: string, payload: SocketOrderPayload): void {
  if (!ioInstance) return;

  // Broadcast to authenticated restaurant staff of that specific restaurant ONLY
  ioInstance.to(`restaurant:${payload.restaurantId}`).emit(eventName, payload);

  // Kitchen room receives confirmed/preparing/ready/cancelled updates
  if (
    payload.status === "CONFIRMED" ||
    payload.status === "PREPARING" ||
    payload.status === "READY" ||
    payload.status === "CANCELLED"
  ) {
    ioInstance.to(`kitchen:${payload.restaurantId}`).emit(eventName, payload);
  }

  // Broadcast to verified customer tracking room for this order
  ioInstance.to(`order:${payload.orderId}`).emit(eventName, payload);
}

export function emitRestaurantNotification(
  restaurantId: string,
  notification: { id: string; type: string; title: string; message: string; createdAt: string },
): void {
  if (!ioInstance) return;
  ioInstance.to(`restaurant:${restaurantId}`).emit("notification:new", notification);
}
