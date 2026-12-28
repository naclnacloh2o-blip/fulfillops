import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import type { UserRole } from "../auth/auth.types";
import { writeAuditLog } from "../orders/order-write";
import {
  FULFILLMENT_INCLUDE,
  projectFulfillment,
} from "./fulfillment.projection";
import {
  fulfillmentUuid,
  validateApproval,
  validateFulfillmentListQuery,
  validateStaffAssignment,
  validateStaffQuery,
  validateTaskAction,
} from "./fulfillment.validation";
import { reserveOrderAllocation } from "./reserve-order-allocation";

function projectStaff(staff: {
  id: string;
  fullName: string | null;
  username: string;
  warehouseId: string | null;
}) {
  return {
    id: staff.id,
    full_name: staff.fullName ?? staff.username,
    email: staff.username,
    warehouse_id: staff.warehouseId,
  };
}

@Injectable()
export class FulfillmentService {
  constructor(private readonly database: DatabaseService) {}

  async listStaff(rawQuery: Record<string, unknown>) {
    const query = validateStaffQuery(rawQuery);
    const staff = await this.database.user.findMany({
      where: {
        role: "WAREHOUSE_STAFF",
        active: true,
        ...(query.q
          ? {
              OR: [
                {
                  username: { contains: query.q, mode: "insensitive" as const },
                },
                {
                  fullName: { contains: query.q, mode: "insensitive" as const },
                },
              ],
            }
          : {}),
      },
      select: { id: true, fullName: true, username: true, warehouseId: true },
      orderBy: [{ fullName: "asc" }, { username: "asc" }, { id: "asc" }],
    });
    return { items: staff.map(projectStaff) };
  }

  async assignStaff(rawId: string, rawBody: unknown, actorId: string) {
    const id = fulfillmentUuid(rawId);
    const input = validateStaffAssignment(rawBody);
    return this.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${id}::uuid FOR UPDATE`;
      const staff = await tx.user.findUnique({ where: { id } });
      if (!staff || staff.role !== "WAREHOUSE_STAFF" || !staff.active) {
        throw apiError(
          404,
          "STAFF_NOT_FOUND",
          "Không tìm thấy nhân viên kho đang hoạt động.",
        );
      }
      if (staff.warehouseId === input.warehouse_id) {
        return projectStaff(staff);
      }
      const activeTask = await tx.warehouseTask.findFirst({
        where: {
          assigneeId: id,
          status: { in: ["ASSIGNED", "IN_PROGRESS", "READY", "BLOCKED"] },
        },
        select: { id: true },
      });
      if (activeTask) {
        throw apiError(
          409,
          "STAFF_HAS_ACTIVE_TASKS",
          "Không thể đổi kho khi nhân viên còn công việc chưa kết thúc.",
        );
      }
      if (input.warehouse_id) {
        await tx.$queryRaw`SELECT id FROM "warehouses" WHERE id = ${input.warehouse_id}::uuid FOR SHARE`;
        const warehouse = await tx.warehouse.findUnique({
          where: { id: input.warehouse_id },
          select: { active: true },
        });
        if (!warehouse)
          throw apiError(404, "WAREHOUSE_NOT_FOUND", "Không tìm thấy kho.");
        if (!warehouse.active)
          throw apiError(
            409,
            "WAREHOUSE_INACTIVE",
            "Không thể gán nhân viên vào kho ngừng hoạt động.",
          );
      }
      const saved = await tx.user.update({
        where: { id },
        data: { warehouseId: input.warehouse_id },
        select: { id: true, fullName: true, username: true, warehouseId: true },
      });
      await writeAuditLog(tx, {
        actorId,
        action: "WAREHOUSE_STAFF_ASSIGNED",
        entityType: "USER",
        entityId: id,
        beforeState: { warehouse_id: staff.warehouseId },
        afterState: { warehouse_id: saved.warehouseId },
      });
      return projectStaff(saved);
    });
  }

  async listFulfillment(
    role: UserRole,
    actorId: string,
    rawQuery: Record<string, unknown>,
  ) {
    const query = validateFulfillmentListQuery(rawQuery);
    const rows = await this.database.allocation.findMany({
      where: {
        ...(query.order_id ? { orderId: query.order_id } : {}),
        ...(role === "WAREHOUSE_STAFF" ? {
          status: { not: "CANCELLED" },
          task: { assigneeId: actorId },
          warehouse: {
            staffMembers: { some: { id: actorId, role: "WAREHOUSE_STAFF", active: true } },
          },
        } : {}),
      },
      include: FULFILLMENT_INCLUDE,
      orderBy: [{ createdAt: "desc" }, { warehouseId: "asc" }, { id: "asc" }],
    });
    return { items: rows.map(projectFulfillment) };
  }

  async approveOrder(rawOrderId: string, rawBody: unknown, actorId: string) {
    const orderId = fulfillmentUuid(rawOrderId, "order_id");
    const input = validateApproval(rawBody);
    return this.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "orders" WHERE id = ${orderId}::uuid FOR UPDATE`;
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true },
      });
      if (!order)
        throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
      if (order.status !== "CONFIRMED") {
        throw apiError(
          409,
          "ORDER_STATE_CONFLICT",
          "Chỉ đơn CONFIRMED mới được duyệt phân bổ.",
        );
      }
      if (
        await tx.allocation.findFirst({
          where: { orderId },
          select: { id: true },
        })
      ) {
        throw apiError(
          409,
          "ORDER_ALREADY_ALLOCATED",
          "Đơn hàng đã có phương án phân bổ.",
        );
      }

      const warehouseIds = new Set(
        input.lines.map((line) => line.warehouse_id),
      );
      if (warehouseIds.size !== 1) {
        throw apiError(
          409,
          "SINGLE_WAREHOUSE_REQUIRED",
          "Đơn phải được giữ đủ toàn bộ tại đúng một kho.",
        );
      }
      const orderItemMap = new Map(order.items.map((item) => [item.id, item]));
      const requested = new Map<string, number>();
      for (const line of input.lines) {
        const item = orderItemMap.get(line.order_item_id);
        if (!item || requested.has(line.order_item_id)) {
          throw apiError(
            409,
            "ALLOCATION_COVERAGE_MISMATCH",
            "Phân bổ phải chứa đúng một dòng cho mỗi dòng đơn hàng.",
          );
        }
        requested.set(line.order_item_id, line.quantity);
      }
      if (
        order.items.length !== input.lines.length ||
        order.items.some((item) => requested.get(item.id) !== item.quantity)
      ) {
        throw apiError(
          409,
          "ALLOCATION_COVERAGE_MISMATCH",
          "Phân bổ phải bao phủ đúng toàn bộ số lượng từng dòng đơn.",
        );
      }
      const allocationId = await reserveOrderAllocation(tx, {
        orderId,
        warehouseId: input.lines[0].warehouse_id,
        actorId,
        items: order.items.map((item) => ({
          id: item.id,
          productId: item.productId,
          quantity: item.quantity,
        })),
        reason: "Duyệt phân bổ đơn hàng xác nhận lịch sử",
      });
      const rows = await tx.allocation.findMany({
        where: { id: allocationId },
        include: FULFILLMENT_INCLUDE,
      });
      return { items: rows.map(projectFulfillment) };
    });
  }

  async updateTask(
    rawTaskId: string,
    rawBody: unknown,
    actorId: string,
    role: UserRole,
  ) {
    const taskId = fulfillmentUuid(rawTaskId, "task_id");
    const input = validateTaskAction(rawBody);
    const coordinatorAction =
      input.action === "assign" ||
      input.action === "transfer" ||
      input.action === "resume";
    if (coordinatorAction && role !== "COORDINATOR")
      throw apiError(
        403,
        "FORBIDDEN",
        "Thao tác này chỉ dành cho điều phối viên.",
      );
    if (!coordinatorAction && role !== "WAREHOUSE_STAFF")
      throw apiError(
        403,
        "FORBIDDEN",
        "Thao tác này chỉ dành cho nhân viên kho được giao.",
      );

    const preliminary = await this.database.warehouseTask.findUnique({
      where: { id: taskId },
      select: { allocation: { select: { orderId: true } } },
    });
    if (!preliminary)
      throw apiError(404, "TASK_NOT_FOUND", "Không tìm thấy công việc kho.");

    return this.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "orders" WHERE id = ${preliminary.allocation.orderId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "warehouse_tasks" WHERE id = ${taskId}::uuid FOR UPDATE`;
      const task = await tx.warehouseTask.findUnique({
        where: { id: taskId },
        include: {
          allocation: {
            include: { order: true, items: { include: { orderItem: true } } },
          },
        },
      });
      if (!task)
        throw apiError(404, "TASK_NOT_FOUND", "Không tìm thấy công việc kho.");
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${actorId}::uuid FOR SHARE`;
      const actor = await tx.user.findUnique({
        where: { id: actorId },
        select: { warehouseId: true, active: true, role: true },
      });
      if (!actor?.active || actor.role !== role) {
        throw apiError(403, "FORBIDDEN", "Tài khoản không còn quyền xử lý nhiệm vụ.");
      }
      if (role === "WAREHOUSE_STAFF") {
        if (
          actor.warehouseId !== task.allocation.warehouseId ||
          task.assigneeId !== actorId
        ) {
          throw apiError(
            404,
            "TASK_NOT_FOUND",
            "Không tìm thấy công việc trong phạm vi của bạn.",
          );
        }
      }
      const beforeStatus = task.status;
      const now = new Date();
      let update: Prisma.WarehouseTaskUpdateInput;
      if (input.action === "assign" || input.action === "transfer") {
        const isAssignment = input.action === "assign";
        const canAssign =
          task.status === "PENDING" && task.assigneeId === null;
        const canTransfer =
          ["ASSIGNED", "IN_PROGRESS", "READY", "BLOCKED"].includes(
            task.status,
          ) &&
          task.assigneeId !== null &&
          task.assigneeId !== input.assignee_id;
        if (isAssignment ? !canAssign : !canTransfer)
          throw this.taskConflict();
        await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${input.assignee_id!}::uuid FOR UPDATE`;
        const assignee = await tx.user.findUnique({
          where: { id: input.assignee_id! },
          select: { role: true, active: true, warehouseId: true },
        });
        if (
          !assignee ||
          assignee.role !== "WAREHOUSE_STAFF" ||
          !assignee.active ||
          assignee.warehouseId !== task.allocation.warehouseId
        ) {
          throw apiError(
            409,
            "ASSIGNEE_WAREHOUSE_MISMATCH",
            "Nhân viên nhận task phải đang hoạt động và thuộc đúng kho.",
          );
        }
        update = {
          ...(input.action === "assign" ? { status: "ASSIGNED" as const } : {}),
          assignee: { connect: { id: input.assignee_id! } },
          // assignedAt is the SLA origin used by TASK_OVERDUE. A transfer only
          // changes responsibility, so resetting it would make an overdue task
          // appear on time again. Legacy null values must remain null so the
          // alert rule can continue to fall back to createdAt.
          ...(isAssignment ? { assignedAt: now } : {}),
          version: { increment: 1 },
        };
      } else if (input.action === "start") {
        if (task.status !== "ASSIGNED") throw this.taskConflict();
        update = {
          status: "IN_PROGRESS",
          startedAt: now,
          version: { increment: 1 },
        };
      } else if (input.action === "ready") {
        if (task.status !== "IN_PROGRESS") throw this.taskConflict();
        update = { status: "READY", readyAt: now, version: { increment: 1 } };
      } else if (input.action === "report") {
        if (task.status !== "IN_PROGRESS" && task.status !== "READY")
          throw this.taskConflict();
        update = {
          status: "BLOCKED",
          reason: input.reason!,
          version: { increment: 1 },
        };
      } else if (input.action === "resume") {
        if (task.status !== "BLOCKED") throw this.taskConflict();
        update = {
          status: "ASSIGNED",
          reason: input.reason!,
          version: { increment: 1 },
        };
      } else {
        throw this.taskConflict();
      }
      await tx.warehouseTask.update({ where: { id: taskId }, data: update });
      await writeAuditLog(tx, {
        actorId,
        action:
          input.action === "transfer"
            ? "WAREHOUSE_TASK_TRANSFERRED"
            : `WAREHOUSE_TASK_${input.action.toUpperCase()}`,
        entityType: "ALLOCATION",
        entityId: task.allocation.id,
        beforeState: {
          task_id: task.id,
          task_status: beforeStatus,
          ...(input.action === "transfer"
            ? {
                assignee_id: task.assigneeId,
                assigned_at: task.assignedAt?.toISOString() ?? null,
              }
            : {}),
        },
        afterState: {
          task_id: task.id,
          task_status: {
            assign: task.status === "PENDING" ? "ASSIGNED" : task.status,
            transfer: task.status,
            start: "IN_PROGRESS",
            ready: "READY",
            report: "BLOCKED",
            resume: "ASSIGNED",
          }[input.action],
          ...(input.action === "transfer"
            ? {
                assignee_id: input.assignee_id,
                assigned_at: task.assignedAt?.toISOString() ?? null,
                transferred_at: now.toISOString(),
              }
            : {}),
        },
        reason: input.reason,
      });
      const saved = await tx.allocation.findUniqueOrThrow({
        where: { id: task.allocation.id },
        include: FULFILLMENT_INCLUDE,
      });
      return projectFulfillment(saved);
    });
  }

  private taskConflict() {
    return apiError(
      409,
      "TASK_STATE_CONFLICT",
      "Trạng thái task không cho phép thao tác này.",
    );
  }
}
