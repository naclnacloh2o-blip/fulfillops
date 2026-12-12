import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import { hashPassword } from "../auth/password";
import { isUniqueConstraintError, writeAuditLog } from "../orders/order-write";
import {
  ACTIVE_WAREHOUSE_TASK_STATUSES,
  ADMIN_USER_INCLUDE,
  projectAdminUser,
} from "./admin-users.projection";
import {
  type AdminUserListQuery,
  type CreateAdminUserInput,
  type UpdateAdminUserInput,
} from "./admin-users.validation";

@Injectable()
export class AdminUsersService {
  constructor(private readonly database: DatabaseService) {}

  async list(query: AdminUserListQuery) {
    const where: Prisma.UserWhereInput = {
      ...(query.q
        ? {
            OR: [
              { username: { contains: query.q, mode: "insensitive" } },
              { fullName: { contains: query.q, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(query.role ? { role: query.role } : {}),
      ...(query.active !== undefined ? { active: query.active } : {}),
      ...(query.warehouse_id ? { warehouseId: query.warehouse_id } : {}),
    };
    const orderBy: Prisma.UserOrderByWithRelationInput[] =
      query.sort === "username_asc"
        ? [{ username: "asc" }, { id: "asc" }]
        : query.sort === "updated_at_desc"
          ? [{ updatedAt: "desc" }, { id: "asc" }]
          : [{ createdAt: "desc" }, { id: "asc" }];
    const [rows, total] = await Promise.all([
      this.database.user.findMany({
        where,
        include: ADMIN_USER_INCLUDE,
        orderBy,
        skip: (query.page - 1) * query.page_size,
        take: query.page_size,
      }),
      this.database.user.count({ where }),
    ]);
    return {
      items: rows.map(projectAdminUser),
      pagination: {
        page: query.page,
        page_size: query.page_size,
        total_items: total,
        total_pages: Math.ceil(total / query.page_size),
      },
    };
  }

  async get(id: string) {
    const row = await this.database.user.findUnique({
      where: { id },
      include: ADMIN_USER_INCLUDE,
    });
    if (!row)
      throw apiError(404, "USER_NOT_FOUND", "Không tìm thấy tài khoản.");
    return projectAdminUser(row);
  }

  async create(input: CreateAdminUserInput, actorId: string) {
    const passwordHash = await hashPassword(input.password);
    try {
      return await this.database.$transaction(async (tx) => {
        await this.assertAdminActor(tx, actorId);
        const duplicate = await tx.user.findFirst({
          where: { username: { equals: input.username, mode: "insensitive" } },
          select: { id: true },
        });
        if (duplicate) throw this.usernameConflict();
        const created = await tx.user.create({
          data: {
            username: input.username,
            fullName: input.full_name,
            passwordHash,
            role: input.role,
            active: true,
            warehouseId: null,
          },
          include: ADMIN_USER_INCLUDE,
        });
        await writeAuditLog(tx, {
          actorId,
          action: "ADMIN_USER_CREATED",
          entityType: "USER",
          entityId: created.id,
          afterState: this.auditState(created),
        });
        return projectAdminUser(created);
      });
    } catch (error) {
      if (isUniqueConstraintError(error)) throw this.usernameConflict();
      throw error;
    }
  }

  async update(id: string, input: UpdateAdminUserInput, actorId: string) {
    const nextPasswordHash = input.new_password
      ? await hashPassword(input.new_password)
      : undefined;
    return this.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM (SELECT pg_advisory_xact_lock(721900771)) AS lock`;
      await this.assertAdminActor(tx, actorId);
      await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${id}::uuid FOR UPDATE`;
      const current = await tx.user.findUnique({
        where: { id },
        include: ADMIN_USER_INCLUDE,
      });
      if (!current)
        throw apiError(404, "USER_NOT_FOUND", "Không tìm thấy tài khoản.");
      if (current.version !== input.expected_version) throw this.concurrent();
      if (current.role === "DRIVER") {
        throw apiError(
          409,
          "LEGACY_DRIVER_MANAGEMENT_DISABLED",
          "Tài khoản tài xế cũ chỉ được giữ để đọc lịch sử.",
        );
      }

      const nextRole = input.role ?? current.role;
      const nextActive = input.active ?? current.active;
      const removesActiveAdmin =
        current.role === "ADMIN" &&
        current.active &&
        (nextRole !== "ADMIN" || !nextActive);
      if (removesActiveAdmin) {
        const activeAdminCount = await tx.user.count({
          where: { role: "ADMIN", active: true },
        });
        if (activeAdminCount <= 1) {
          throw apiError(
            409,
            "LAST_ACTIVE_ADMIN_REQUIRED",
            "Hệ thống phải còn ít nhất một Admin đang hoạt động.",
          );
        }
      }

      if (current.role === "WAREHOUSE_STAFF" && nextRole !== current.role) {
        const [taskIds, total] = await Promise.all([
          tx.warehouseTask.findMany({
            where: {
              assigneeId: id,
              status: { in: [...ACTIVE_WAREHOUSE_TASK_STATUSES] },
            },
            select: { id: true },
            orderBy: { id: "asc" },
            take: 100,
          }),
          tx.warehouseTask.count({
            where: {
              assigneeId: id,
              status: { in: [...ACTIVE_WAREHOUSE_TASK_STATUSES] },
            },
          }),
        ]);
        if (total > 0) {
          throw apiError(
            409,
            "ACTIVE_TASK_HANDOFF_REQUIRED",
            "Cần bàn giao công việc kho đang mở trước khi đổi vai trò.",
            [{ task_ids: taskIds.map((task) => task.id), total }],
          );
        }
      }

      const roleChanged = nextRole !== current.role;
      const activeChanged = nextActive !== current.active;
      const updatedCount = await tx.user.updateMany({
        where: { id, version: input.expected_version },
        data: {
          ...(input.full_name !== undefined
            ? { fullName: input.full_name }
            : {}),
          ...(input.active !== undefined ? { active: input.active } : {}),
          ...(input.role !== undefined ? { role: input.role } : {}),
          ...(roleChanged ? { warehouseId: null } : {}),
          ...(nextPasswordHash ? { passwordHash: nextPasswordHash } : {}),
          version: { increment: 1 },
        },
      });
      if (updatedCount.count !== 1) throw this.concurrent();
      if (activeChanged || roleChanged || nextPasswordHash) {
        await tx.session.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }
      const saved = await tx.user.findUniqueOrThrow({
        where: { id },
        include: ADMIN_USER_INCLUDE,
      });
      await writeAuditLog(tx, {
        actorId,
        action: "ADMIN_USER_UPDATED",
        entityType: "USER",
        entityId: id,
        beforeState: this.auditState(current),
        afterState: {
          ...this.auditState(saved),
          password_changed: Boolean(nextPasswordHash),
          sessions_revoked:
            activeChanged || roleChanged || Boolean(nextPasswordHash),
        },
      });
      return projectAdminUser(saved);
    });
  }

  private auditState(row: {
    username: string;
    fullName: string | null;
    role: string;
    warehouseId: string | null;
    active: boolean;
    version: number;
  }): Prisma.InputJsonObject {
    return {
      username: row.username,
      full_name: row.fullName,
      role: row.role,
      warehouse_id: row.warehouseId,
      active: row.active,
      version: row.version,
    };
  }

  private async assertAdminActor(
    tx: Prisma.TransactionClient,
    actorId: string,
  ): Promise<void> {
    const rows = await tx.$queryRaw<{ role: string; active: boolean }[]>`
      SELECT role::text, active
      FROM users
      WHERE id = ${actorId}::uuid
      FOR SHARE
    `;
    if (!rows[0]?.active || rows[0].role !== "ADMIN") {
      throw apiError(403, "FORBIDDEN", "Tài khoản không có quyền quản trị.");
    }
  }

  private usernameConflict() {
    return apiError(
      409,
      "USERNAME_ALREADY_EXISTS",
      "Tên đăng nhập đã tồn tại.",
    );
  }

  private concurrent() {
    return apiError(
      409,
      "CONCURRENT_UPDATE",
      "Tài khoản đã thay đổi. Hãy tải lại dữ liệu mới nhất.",
    );
  }
}
