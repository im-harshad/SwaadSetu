import type { Prisma } from "@prisma/client";
import { prisma } from "../config/prisma.js";

export async function recordAuditLog(params: {
  restaurantId?: string | null;
  actorUserId?: string | null;
  actorRole: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}): Promise<void> {
  await prisma.auditLog.create({
    data: {
      restaurantId: params.restaurantId ?? null,
      actorUserId: params.actorUserId ?? null,
      actorRole: params.actorRole,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId,
      detailsJson: (params.details ?? undefined) as Prisma.InputJsonValue | undefined,
      ipAddress: params.ipAddress ?? null,
    },
  });
}
