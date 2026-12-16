import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import { validateNotificationList } from "./notifications.validation";

const NOTIFICATION_SELECT = {
  id: true,
  createdAt: true,
  readAt: true,
  alert: {
    select: {
      id: true,
      ruleCode: true,
      entityType: true,
      entityId: true,
      severity: true,
      status: true,
      firstDetectedAt: true,
    },
  },
} satisfies Prisma.UserNotificationSelect;

type NotificationRow = Prisma.UserNotificationGetPayload<{
  select: typeof NOTIFICATION_SELECT;
}>;

@Injectable()
export class NotificationsService {
  constructor(private readonly database: DatabaseService) {}

  private serialize(row: NotificationRow) {
    return {
      id: row.id,
      created_at: row.createdAt.toISOString(),
      read_at: row.readAt?.toISOString() ?? null,
      alert: {
        id: row.alert.id,
        rule_code: row.alert.ruleCode,
        entity_type: row.alert.entityType,
        entity_id: row.alert.entityId,
        severity: row.alert.severity,
        status: row.alert.status,
        first_detected_at: row.alert.firstDetectedAt.toISOString(),
      },
    };
  }

  async list(userId: string, raw: Record<string, unknown>) {
    const query = validateNotificationList(raw);
    const where = { userId };
    const [total, unreadCount, rows] = await this.database.$transaction([
      this.database.userNotification.count({ where }),
      this.database.userNotification.count({ where: { userId, readAt: null } }),
      this.database.userNotification.findMany({
        where,
        select: NOTIFICATION_SELECT,
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        skip: (query.page - 1) * query.page_size,
        take: query.page_size,
      }),
    ]);
    return {
      items: rows.map((row) => this.serialize(row)),
      page: query.page,
      page_size: query.page_size,
      total,
      unread_count: unreadCount,
    };
  }

  async unreadCount(userId: string) {
    const unreadCount = await this.database.userNotification.count({
      where: { userId, readAt: null },
    });
    return { unread_count: unreadCount };
  }

  async markRead(id: string, userId: string) {
    const current = await this.database.userNotification.findFirst({
      where: { id, userId },
      select: NOTIFICATION_SELECT,
    });
    if (!current) {
      throw apiError(
        404,
        "NOTIFICATION_NOT_FOUND",
        "Không tìm thấy thông báo.",
      );
    }
    if (current.readAt) return this.serialize(current);

    await this.database.userNotification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt: new Date() },
    });
    const updated = await this.database.userNotification.findFirst({
      where: { id, userId },
      select: NOTIFICATION_SELECT,
    });
    if (!updated) {
      throw apiError(
        404,
        "NOTIFICATION_NOT_FOUND",
        "Không tìm thấy thông báo.",
      );
    }
    return this.serialize(updated);
  }

  async markAllRead(userId: string) {
    const result = await this.database.userNotification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { updated_count: result.count };
  }
}
