import { replacementQuantities } from "../orders/carrier-progress";
import { commandActor } from "../shared/carrier-command";
import { Injectable } from "@nestjs/common";
import type { Prisma } from "../../generated/prisma/client";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import type { UserRole } from "../auth/auth.types";
import { writeAuditLog } from "../orders/order-write";
import { deliveryRetryLimit, isCarrierMode } from "../shared/carrier-mode";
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
  validateTaskReassignment,
} from "./fulfillment.validation";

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
    let warehouseId: string | undefined;
    if (role === "WAREHOUSE_STAFF") {
      const user = await this.database.user.findUnique({
        where: { id: actorId },
        select: { warehouseId: true, active: true },
      });
      if (!user?.active || !user.warehouseId) return { items: [] };
      warehouseId = user.warehouseId;
    }
    const rows = await this.database.allocation.findMany({
      where: {
        ...(query.order_id ? { orderId: query.order_id } : {}),
        ...(warehouseId ? { warehouseId } : {}),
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
      if (isCarrierMode()) {
        await commandActor(tx, actorId, "COORDINATOR");
        if (order.closedShortAt)
          throw apiError(409, "FULFILLMENT_ALREADY_CLOSED", "Đơn đã kết thúc xử lý.");
      }
      if (order.status !== "CONFIRMED") {
        throw apiError(
          409,
          "ORDER_STATE_CONFLICT",
          "Chỉ đơn CONFIRMED mới được duyệt phân bổ.",
        );
      }
      let coverage = new Map(order.items.map((item) => [item.id, item.quantity]));
      let generation = 1;
      const existing = await tx.allocation.findFirst({ where: { orderId }, select: { id: true } });
      if (existing) {
        if (isCarrierMode()) {
          const allocations = await tx.allocation.findMany({ where: { orderId }, include: { items: true } });
          coverage = replacementQuantities(order.items, allocations);
          generation = Math.max(...allocations.map((allocation) => allocation.generation)) + 1;
        }
        if (!isCarrierMode() || ![...coverage.values()].some((quantity) => quantity > 0))
          throw apiError(409, "ORDER_ALREADY_ALLOCATED", "Đơn không có phần cần duyệt phân bổ lại.");
      }

      const seenPairs = new Set<string>();
      for (const line of input.lines) {
        const key = `${line.order_item_id}:${line.warehouse_id}`;
        if (seenPairs.has(key)) {
          throw apiError(
            409,
            "DUPLICATE_ALLOCATION_LINE",
            "Mỗi cặp dòng đơn và kho chỉ được khai báo một lần.",
          );
        }
        seenPairs.add(key);
      }
      const orderItemMap = new Map(order.items.map((item) => [item.id, item]));
      const totals = new Map<string, number>();
      for (const line of input.lines) {
        if (!orderItemMap.has(line.order_item_id)) {
          throw apiError(
            409,
            "ALLOCATION_COVERAGE_MISMATCH",
            "Phân bổ chứa dòng không thuộc đơn hàng.",
          );
        }
        totals.set(
          line.order_item_id,
          (totals.get(line.order_item_id) ?? 0) + line.quantity,
        );
      }
      if (order.items.some((item) => (totals.get(item.id) ?? 0) !== coverage.get(item.id))) {
        throw apiError(
          409,
          "ALLOCATION_COVERAGE_MISMATCH",
          "Phân bổ phải bao phủ đúng lượng cần phân bổ của từng dòng đơn.",
        );
      }

      const warehouseIds = [
        ...new Set(input.lines.map((line) => line.warehouse_id)),
      ].sort();
      for (const warehouseId of warehouseIds) {
        await tx.$queryRaw`SELECT id FROM "warehouses" WHERE id = ${warehouseId}::uuid FOR SHARE`;
      }
      const warehouses = await tx.warehouse.findMany({
        where: { id: { in: warehouseIds } },
        select: { id: true, active: true },
      });
      const warehouseMap = new Map(
        warehouses.map((warehouse) => [warehouse.id, warehouse]),
      );
      for (const id of warehouseIds) {
        const warehouse = warehouseMap.get(id);
        if (!warehouse)
          throw apiError(
            404,
            "WAREHOUSE_NOT_FOUND",
            "Không tìm thấy kho trong phương án.",
          );
        if (!warehouse.active)
          throw apiError(
            409,
            "WAREHOUSE_INACTIVE",
            "Phương án chứa kho ngừng hoạt động.",
          );
      }

      const inventoryRequests = input.lines
        .map((line) => ({
          ...line,
          productId: orderItemMap.get(line.order_item_id)!.productId,
        }))
        .sort((a, b) =>
          `${a.warehouse_id}:${a.productId}`.localeCompare(
            `${b.warehouse_id}:${b.productId}`,
          ),
        );
      for (const line of inventoryRequests) {
        await tx.$queryRaw`SELECT id FROM "inventories" WHERE warehouse_id = ${line.warehouse_id}::uuid AND product_id = ${line.productId}::uuid FOR UPDATE`;
      }
      const inventoryByKey = new Map<
        string,
        { id: string; quantity: number; reservedQuantity: number }
      >();
      for (const line of inventoryRequests) {
        const key = `${line.warehouse_id}:${line.productId}`;
        if (inventoryByKey.has(key)) continue;
        const inventory = await tx.inventory.findUnique({
          where: {
            warehouseId_productId: {
              warehouseId: line.warehouse_id,
              productId: line.productId,
            },
          },
          select: { id: true, quantity: true, reservedQuantity: true },
        });
        if (!inventory)
          throw apiError(
            409,
            "INSUFFICIENT_AVAILABLE_STOCK",
            "Kho không có bản ghi tồn cho sản phẩm phân bổ.",
          );
        inventoryByKey.set(key, inventory);
      }
      const requestedByInventory = new Map<string, number>();
      for (const line of inventoryRequests) {
        const key = `${line.warehouse_id}:${line.productId}`;
        requestedByInventory.set(
          key,
          (requestedByInventory.get(key) ?? 0) + line.quantity,
        );
      }
      for (const [key, requested] of requestedByInventory) {
        const inventory = inventoryByKey.get(key)!;
        if (inventory.quantity - inventory.reservedQuantity < requested) {
          throw apiError(
            409,
            "INSUFFICIENT_AVAILABLE_STOCK",
            "Tồn khả dụng không đủ cho phương án phân bổ.",
            [
              {
                inventory: key,
                requested,
                available: inventory.quantity - inventory.reservedQuantity,
              },
            ],
          );
        }
      }

      const createdIds: string[] = [];
      for (const warehouseId of warehouseIds) {
        const lines = inventoryRequests.filter(
          (line) => line.warehouse_id === warehouseId,
        );
        const allocation = await tx.allocation.create({
          data: {
            orderId,
            warehouseId,
            generation,
            status: "HELD",
            approvedById: actorId,
            items: {
              create: lines.map((line) => ({
                orderItemId: line.order_item_id,
                quantity: line.quantity,
              })),
            },
            task: { create: { status: "PENDING" } },
          },
        });
        createdIds.push(allocation.id);
        for (const line of lines) {
          const key = `${warehouseId}:${line.productId}`;
          const before = inventoryByKey.get(key)!;
          const afterReserved = before.reservedQuantity + line.quantity;
          await tx.inventory.update({
            where: { id: before.id },
            data: {
              reservedQuantity: afterReserved,
              version: { increment: 1 },
              updatedById: actorId,
            },
          });
          await tx.inventoryMovement.create({
            data: {
              warehouseId,
              productId: line.productId,
              movementType: "RESERVE",
              beforeOnHand: before.quantity,
              deltaOnHand: 0,
              afterOnHand: before.quantity,
              beforeReserved: before.reservedQuantity,
              deltaReserved: line.quantity,
              afterReserved,
              referenceType: "ALLOCATION",
              referenceId: allocation.id,
              reason: "Duyệt phân bổ đơn hàng",
              actorId,
            },
          });
          inventoryByKey.set(key, {
            ...before,
            reservedQuantity: afterReserved,
          });
        }
        await writeAuditLog(tx, {
          actorId,
          action: "ALLOCATION_RESERVED",
          entityType: "ORDER",
          entityId: orderId,
          afterState: {
            allocation_id: allocation.id,
            warehouse_id: warehouseId,
            status: "HELD",
          },
        });
      }
      const rows = await tx.allocation.findMany({
        where: { id: { in: createdIds } },
        include: FULFILLMENT_INCLUDE,
        orderBy: [{ warehouseId: "asc" }, { id: "asc" }],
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
      input.action === "assign" || input.action === "resume";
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
      select: { allocation: { select: { orderId: true, originAllocationId: true } } },
    });
    if (!preliminary)
      throw apiError(404, "TASK_NOT_FOUND", "Không tìm thấy công việc kho.");

    return this.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "orders" WHERE id = ${preliminary.allocation.orderId}::uuid FOR UPDATE`;
      if (isCarrierMode() && preliminary.allocation.originAllocationId) {
        await tx.$queryRaw`SELECT id FROM "allocations" WHERE id = ${preliminary.allocation.originAllocationId}::uuid FOR UPDATE`;
      }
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
      if (isCarrierMode()) {
        if (role === "WAREHOUSE_STAFF") await commandActor(tx, actorId, role, task.allocation.warehouseId);
        if (role === "COORDINATOR") await commandActor(tx, actorId, role);
      }
      if (role === "WAREHOUSE_STAFF") {
        const actor = await tx.user.findUnique({
          where: { id: actorId },
          select: { warehouseId: true, active: true },
        });
        if (
          !actor?.active ||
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
      if (input.action === "assign") {
        if (task.status !== "PENDING" && task.status !== "ASSIGNED")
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
          status: "ASSIGNED",
          assignee: { connect: { id: input.assignee_id! } },
          assignedAt: now,
          reason: null,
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
        if (
          task.status !== "READY" ||
          task.allocation.status !== "HELD" ||
          task.allocation.order.status === "CANCELLED"
        )
          throw this.taskConflict();
        if (isCarrierMode() && task.allocation.order.closedShortAt) {
          throw apiError(
            409,
            "FULFILLMENT_ALREADY_CLOSED",
            "Đơn đã kết thúc xử lý.",
          );
        }
        if (
          isCarrierMode() &&
          task.allocation.retryNo !== null &&
          task.allocation.retryNo > deliveryRetryLimit()
        ) {
          throw apiError(
            409,
            "REISSUE_LIMIT_EXCEEDED",
            "Lô giao lại vượt giới hạn hiện tại và chưa thể xuất.",
          );
        }
        const lines = task.allocation.items
          .map((item) => ({
            productId: item.orderItem.productId,
            quantity: item.quantity,
          }))
          .sort((a, b) => a.productId.localeCompare(b.productId));
        for (const line of lines) {
          await tx.$queryRaw`SELECT id FROM "inventories" WHERE warehouse_id = ${task.allocation.warehouseId}::uuid AND product_id = ${line.productId}::uuid FOR UPDATE`;
        }
        for (const line of lines) {
          const inventory = await tx.inventory.findUnique({
            where: {
              warehouseId_productId: {
                warehouseId: task.allocation.warehouseId,
                productId: line.productId,
              },
            },
          });
          if (
            !inventory ||
            inventory.quantity < line.quantity ||
            inventory.reservedQuantity < line.quantity
          ) {
            throw apiError(
              409,
              "RESERVATION_INTEGRITY_CONFLICT",
              "Số dư tồn không còn khớp lượng đã giữ.",
            );
          }
          const afterOnHand = inventory.quantity - line.quantity;
          const afterReserved = inventory.reservedQuantity - line.quantity;
          await tx.inventory.update({
            where: { id: inventory.id },
            data: {
              quantity: afterOnHand,
              reservedQuantity: afterReserved,
              version: { increment: 1 },
              updatedById: actorId,
            },
          });
          await tx.inventoryMovement.create({
            data: {
              warehouseId: task.allocation.warehouseId,
              productId: line.productId,
              movementType: "DEDUCT",
              beforeOnHand: inventory.quantity,
              deltaOnHand: -line.quantity,
              afterOnHand,
              beforeReserved: inventory.reservedQuantity,
              deltaReserved: -line.quantity,
              afterReserved,
              referenceType: "ALLOCATION",
              referenceId: task.allocation.id,
              reason: "Xuất hàng theo phân bổ",
              actorId,
            },
          });
        }
        await tx.allocation.update({
          where: { id: task.allocation.id },
          data: { status: "ISSUED", issuedAt: now },
        });
        update = { status: "ISSUED", issuedAt: now, version: { increment: 1 } };
      }
      await tx.warehouseTask.update({ where: { id: taskId }, data: update });
      await writeAuditLog(tx, {
        actorId,
        action: `WAREHOUSE_TASK_${input.action.toUpperCase()}`,
        entityType: "ALLOCATION",
        entityId: task.allocation.id,
        beforeState: { task_id: task.id, task_status: beforeStatus },
        afterState: {
          task_id: task.id,
          task_status: {
            assign: "ASSIGNED",
            start: "IN_PROGRESS",
            ready: "READY",
            report: "BLOCKED",
            resume: "ASSIGNED",
            issue: "ISSUED",
          }[input.action],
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

  async reassignTask(rawTaskId: string, rawBody: unknown, actorId: string) {
    const taskId = fulfillmentUuid(rawTaskId, "task_id");
    const input = validateTaskReassignment(rawBody);
    return this.database.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "warehouse_tasks" WHERE id = ${taskId}::uuid FOR UPDATE`;
      const task = await tx.warehouseTask.findUnique({
        where: { id: taskId },
        select: {
          id: true,
          status: true,
          assigneeId: true,
          version: true,
          allocationId: true,
          allocation: { select: { warehouseId: true } },
        },
      });
      if (!task)
        throw apiError(404, "TASK_NOT_FOUND", "Không tìm thấy công việc kho.");
      if (task.version !== input.expected_version) {
        throw apiError(
          409,
          "CONCURRENT_UPDATE",
          "Công việc đã thay đổi. Hãy tải lại dữ liệu mới nhất.",
        );
      }
      if (task.status === "ISSUED" || task.status === "CANCELLED") {
        throw apiError(
          409,
          "TASK_TERMINAL",
          "Công việc đã kết thúc và không thể bàn giao.",
        );
      }
      const activeStatuses = [
        "ASSIGNED",
        "IN_PROGRESS",
        "READY",
        "BLOCKED",
      ] as const;
      if (
        !activeStatuses.includes(
          task.status as (typeof activeStatuses)[number],
        )
      ) {
        throw this.taskConflict();
      }
      if (!task.assigneeId) throw this.taskConflict();

      await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${input.assignee_id}::uuid FOR UPDATE`;
      const assignee = await tx.user.findUnique({
        where: { id: input.assignee_id },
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

      const now = new Date();
      const saved = await tx.warehouseTask.updateMany({
        where: { id: taskId, version: input.expected_version },
        data: {
          status: "ASSIGNED",
          assigneeId: input.assignee_id,
          assignedAt: now,
          reason: input.reason,
          version: { increment: 1 },
        },
      });
      if (saved.count !== 1) {
        throw apiError(
          409,
          "CONCURRENT_UPDATE",
          "Công việc đã thay đổi. Hãy tải lại dữ liệu mới nhất.",
        );
      }
      await writeAuditLog(tx, {
        actorId,
        action: "WAREHOUSE_TASK_REASSIGNED",
        entityType: "ALLOCATION",
        entityId: task.allocationId,
        beforeState: {
          task_id: task.id,
          assignee_id: task.assigneeId,
          status: task.status,
          version: task.version,
        },
        afterState: {
          task_id: task.id,
          assignee_id: input.assignee_id,
          status: "ASSIGNED",
          version: task.version + 1,
          reservation_preserved: true,
        },
        reason: input.reason,
      });
      return {
        task_id: task.id,
        previous_assignee_id: task.assigneeId,
        assignee_id: input.assignee_id,
        status: "ASSIGNED" as const,
        reservation_preserved: true,
        previous_status: task.status,
        reason: input.reason,
        version: task.version + 1,
      };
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
