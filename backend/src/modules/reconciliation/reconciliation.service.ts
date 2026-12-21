import { Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import type { Prisma } from "../../generated/prisma/client";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import { releaseOrderFulfillmentForCancellation } from "../fulfillment/fulfillment-order-hooks";
import { reserveOrderAllocation } from "../fulfillment/reserve-order-allocation";
import { writeAuditLog } from "../orders/order-write";
import {
  cancelSupplementBody,
  closeBody,
  idempotencyKey,
  resultBody,
  returnBody,
  supplementBody,
  uuid,
} from "./reconciliation.validation";

export const ORDER_INCLUDE = {
  items: { orderBy: [{ productCodeSnapshot: "asc" as const }, { id: "asc" as const }] },
  allocations: {
    where: { status: { not: "CANCELLED" as const } },
    orderBy: [{ generation: "asc" as const }, { id: "asc" as const }],
    include: {
      warehouse: { select: { id: true, warehouseCode: true, name: true } },
      task: { select: { id: true, status: true } },
      items: {
        orderBy: [{ id: "asc" as const }],
        include: {
          orderItem: true,
          deliveryResultLines: true,
          returnReceiptLines: {
            include: {
              receipt: { select: { id: true, confirmedAt: true } },
            },
          },
        },
      },
      shipments: {
        where: { status: { not: "CANCELLED" as const } },
        orderBy: [{ createdAt: "asc" as const }, { id: "asc" as const }],
        include: {
          carrier: { select: { code: true, name: true } },
          deliveryAttempt: { include: { lines: true } },
        },
      },
    },
  },
} satisfies Prisma.OrderInclude;

type OrderRecord = Prisma.OrderGetPayload<{ include: typeof ORDER_INCLUDE }>;

function hash(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function projectReconciliationOrder(order: OrderRecord) {
  const deliveredByOrderItem = new Map<string, number>();
  const processingByOrderItem = new Map<string, number>();
  const lots = order.allocations.map((allocation) => {
    const shipment = allocation.shipments[0];
    const allocationHasFinalResult = allocation.items.every(
      (item) => item.deliveryResultLines.length > 0,
    );
    const lines = allocation.items.map((item) => {
      const delivered = item.deliveryResultLines.reduce(
        (sum, line) => sum + line.deliveredQuantity,
        0,
      );
      const returned = item.returnReceiptLines.reduce(
        (sum, line) => sum + line.quantity,
        0,
      );
      const damaged = item.returnReceiptLines.reduce(
        (sum, line) => sum + line.notEligibleQuantity,
        0,
      );
      const returnReceipts = item.returnReceiptLines
        .map((line) => ({
          return_receipt_id: line.receipt.id,
          eligible_quantity: line.quantity,
          damaged_quantity: line.notEligibleQuantity,
          damage_reason: line.conditionReason,
          confirmed_at: line.receipt.confirmedAt.toISOString(),
        }))
        .sort((left, right) =>
          left.confirmed_at.localeCompare(right.confirmed_at) ||
          left.return_receipt_id.localeCompare(right.return_receipt_id),
        );
      const hasFinalResult = item.deliveryResultLines.length > 0;
      const warehouseHeld =
        !hasFinalResult && (!shipment || shipment.status === "DRAFT")
          ? item.quantity
          : 0;
      const inTransit =
        !hasFinalResult && shipment?.status === "HANDED_OVER"
          ? item.quantity
          : 0;
      const outside = hasFinalResult
        ? Math.max(0, item.quantity - delivered - returned - damaged)
        : 0;
      deliveredByOrderItem.set(
        item.orderItemId,
        (deliveredByOrderItem.get(item.orderItemId) ?? 0) + delivered,
      );
      if (allocation.originAllocationId && !allocationHasFinalResult) {
        processingByOrderItem.set(
          item.orderItemId,
          (processingByOrderItem.get(item.orderItemId) ?? 0) + item.quantity,
        );
      }
      return {
        allocation_item_id: item.id,
        order_item_id: item.orderItemId,
        product_code: item.orderItem.productCodeSnapshot,
        allocated_quantity: item.quantity,
        delivered_quantity: delivered,
        returned_eligible_quantity: returned,
        returned_damaged_quantity: damaged,
        returned_total_quantity: returned + damaged,
        return_receipts: returnReceipts,
        warehouse_held_quantity: warehouseHeld,
        in_transit_quantity: inTransit,
        // Closing requires evidence for the entire outstanding balance of each line.
        lost_quantity: order.closedShortAt ? outside : 0,
        outside_warehouse_quantity: order.closedShortAt ? 0 : outside,
      };
    });
    return {
      allocation_id: allocation.id,
      origin_allocation_id: allocation.originAllocationId,
      warehouse_id: allocation.warehouseId,
      warehouse_code: allocation.warehouse.warehouseCode,
      status: allocation.status,
      task: allocation.task,
      shipment: shipment
        ? {
            id: shipment.id,
            tracking_code: shipment.trackingCode,
            status: shipment.status,
            carrier_code: shipment.carrier.code,
            carrier_name: shipment.carrier.name,
            handed_over_at: shipment.handedOverAt?.toISOString() ?? null,
          }
        : null,
      lines,
    };
  });
  const items = order.items.map((item) => {
    const delivered = deliveredByOrderItem.get(item.id) ?? 0;
    const processing = processingByOrderItem.get(item.id) ?? 0;
    const missing = Math.max(0, item.quantity - delivered);
    return {
      order_item_id: item.id,
      product_id: item.productId,
      product_code: item.productCodeSnapshot,
      product_name: item.productNameSnapshot,
      ordered_quantity: item.quantity,
      delivered_quantity: delivered,
      missing_quantity: missing,
      supplemental_in_process_quantity: processing,
      supplemental_available_quantity: order.closedShortAt ? 0 : Math.max(0, missing - processing),
    };
  });
  const delivered = items.length > 0 && items.every((item) => item.missing_quantity === 0);
  return {
    order_id: order.id,
    order_code: order.orderCode,
    order_status: order.status,
    fulfillment_outcome: order.closedShortAt
      ? "CLOSED_SHORT"
      : delivered
        ? "DELIVERED"
        : "OPEN",
    closed_short_at: order.closedShortAt?.toISOString() ?? null,
    items,
    lots,
  };
}

@Injectable()
export class ReconciliationService {
  constructor(private readonly db: DatabaseService) {}

  private async actor(tx: Prisma.TransactionClient, actorId: string, role: "COORDINATOR" | "WAREHOUSE_STAFF") {
    const actor = await tx.user.findUnique({
      where: { id: actorId },
      select: { role: true, active: true, warehouseId: true },
    });
    if (!actor?.active || actor.role !== role)
      throw apiError(403, "FORBIDDEN", "Tài khoản không có quyền thực hiện thao tác.");
    return actor;
  }

  async recordResult(
    rawId: string,
    raw: unknown,
    rawKey: string | string[] | undefined,
    actorId: string,
  ) {
    const id = uuid(rawId);
    const input = resultBody(raw);
    const key = idempotencyKey(rawKey);
    const payloadHash = hash(input);
    const preliminary = await this.db.carrierShipment.findUnique({
      where: { id },
      select: { allocation: { select: { orderId: true } } },
    });
    if (!preliminary)
      throw apiError(404, "SHIPMENT_NOT_FOUND", "Không tìm thấy vận đơn.");
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${preliminary.allocation.orderId}::uuid FOR UPDATE`;
      await this.actor(tx, actorId, "COORDINATOR");
      await tx.$queryRaw`SELECT id FROM carrier_shipments WHERE id = ${id}::uuid FOR UPDATE`;
      const shipment = await tx.carrierShipment.findUnique({
        where: { id },
        include: {
          deliveryAttempt: { include: { lines: true } },
          allocation: { include: { items: { include: { orderItem: true } } } },
        },
      });
      if (!shipment)
        throw apiError(404, "SHIPMENT_NOT_FOUND", "Không tìm thấy vận đơn.");
      if (shipment.deliveryAttempt) {
        if (
          shipment.deliveryAttempt.idempotencyKey === key &&
          shipment.deliveryAttempt.payloadHash === payloadHash
        )
          return this.resultView(shipment.deliveryAttempt, shipment.status);
        throw apiError(409, "DELIVERY_RESULT_EXISTS", "Vận đơn đã có kết quả cuối cùng.");
      }
      if (shipment.status !== "HANDED_OVER")
        throw apiError(409, "SHIPMENT_NOT_HANDED_OVER", "Vận đơn chưa được bàn giao.");
      const byId = new Map(shipment.allocation.items.map((item) => [item.id, item]));
      if (input.lines.length !== byId.size)
        throw apiError(409, "DELIVERY_TOTAL_INCONSISTENT", "Kết quả phải có đủ từng dòng của lô.");
      const lines = input.lines.map((line) => {
        const item = byId.get(line.allocation_item_id);
        if (!item || line.delivered_quantity > item.quantity)
          throw apiError(409, "DELIVERY_TOTAL_INCONSISTENT", "Số giao không khớp lượng bàn giao.");
        const outcome =
          line.delivered_quantity === item.quantity
            ? ("FULL" as const)
            : line.delivered_quantity === 0
              ? ("FAILED" as const)
              : ("PARTIAL" as const);
        if (outcome !== "FULL" && !line.reason)
          throw apiError(400, "VALIDATION_ERROR", "Dòng giao thiếu hoặc thất bại cần lý do.");
        return { item, line, outcome };
      });
      for (const { item, line } of lines) {
        const prior = await tx.deliveryResultLine.aggregate({
          where: { allocationItem: { orderItemId: item.orderItemId } },
          _sum: { deliveredQuantity: true },
        });
        if ((prior._sum.deliveredQuantity ?? 0) + line.delivered_quantity > item.orderItem.quantity)
          throw apiError(409, "DELIVERY_EXCEEDS_ORDERED", "Tổng số giao vượt số lượng khách đặt.");
      }
      const attempt = await tx.deliveryAttempt.create({
        data: {
          carrierShipmentId: id,
          allocationId: shipment.allocationId,
          idempotencyKey: key,
          payloadHash,
          sequence: (await tx.deliveryAttempt.count({ where: { allocationId: shipment.allocationId } })) + 1,
          reportedById: actorId,
          lines: {
            create: lines.map(({ line, outcome }) => ({
              allocationItemId: line.allocation_item_id,
              outcome,
              deliveredQuantity: line.delivered_quantity,
              reason: line.reason,
            })),
          },
        },
        include: { lines: true },
      });
      await tx.carrierShipment.update({
        where: { id },
        data: { status: "RESULT_RECORDED", version: { increment: 1 } },
      });
      await writeAuditLog(tx, {
        actorId,
        action: "DELIVERY_RESULT_RECORDED",
        entityType: "CARRIER_SHIPMENT",
        entityId: id,
        afterState: { delivery_attempt_id: attempt.id, lines: input.lines },
      });
      return this.resultView(attempt, "RESULT_RECORDED");
    });
  }

  private resultView(
    attempt: { id: string; reportedAt: Date; lines: Array<{ allocationItemId: string; deliveredQuantity: number; outcome: string; reason: string | null }> },
    shipmentStatus: string,
  ) {
    const total = attempt.lines.reduce((sum, line) => sum + line.deliveredQuantity, 0);
    const outcome = attempt.lines.every((line) => line.outcome === "FULL")
      ? "DELIVERED"
      : total === 0
        ? "FAILED"
        : "PARTIAL";
    return {
      delivery_attempt_id: attempt.id,
      shipment_status: shipmentStatus,
      outcome,
      reported_at: attempt.reportedAt.toISOString(),
      lines: attempt.lines.map((line) => ({
        allocation_item_id: line.allocationItemId,
        delivered_quantity: line.deliveredQuantity,
        outcome: line.outcome,
        reason: line.reason,
      })),
    };
  }

  async eligibleReturns(actorId: string) {
    const actor = await this.db.user.findUnique({
      where: { id: actorId },
      select: { active: true, role: true, warehouseId: true },
    });
    if (!actor?.active || actor.role !== "WAREHOUSE_STAFF" || !actor.warehouseId)
      return { items: [] };
    const attempts = await this.db.deliveryAttempt.findMany({
      where: {
        carrierShipmentId: { not: null },
        allocation: { warehouseId: actor.warehouseId, order: { closedShortAt: null } },
      },
      orderBy: [{ reportedAt: "asc" }, { id: "asc" }],
      include: {
        carrierShipment: { select: { trackingCode: true } },
        allocation: {
          include: {
            order: { select: { orderCode: true } },
            warehouse: { select: { warehouseCode: true } },
            items: {
              include: { orderItem: true, deliveryResultLines: true, returnReceiptLines: true },
            },
          },
        },
      },
    });
    return {
      items: attempts
        .map((attempt) => ({
          delivery_attempt_id: attempt.id,
          allocation_id: attempt.allocationId,
          tracking_code: attempt.carrierShipment?.trackingCode,
          order_code: attempt.allocation.order.orderCode,
          warehouse_code: attempt.allocation.warehouse.warehouseCode,
          lines: attempt.allocation.items
            .map((item) => {
              const delivered = item.deliveryResultLines.reduce((sum, line) => sum + line.deliveredQuantity, 0);
              const reconciled = item.returnReceiptLines.reduce(
                (sum, line) => sum + line.quantity + line.notEligibleQuantity,
                0,
              );
              return {
                allocation_item_id: item.id,
                product_code: item.orderItem.productCodeSnapshot,
                product_name: item.orderItem.productNameSnapshot,
                outstanding_quantity: Math.max(0, item.quantity - delivered - reconciled),
              };
            })
            .filter((line) => line.outstanding_quantity > 0),
        }))
        .filter((attempt) => attempt.lines.length > 0),
    };
  }

  async recordReturn(
    raw: unknown,
    rawKey: string | string[] | undefined,
    actorId: string,
  ) {
    const input = returnBody(raw);
    const key = idempotencyKey(rawKey);
    const payloadHash = hash(input);
    const preliminary = await this.db.deliveryAttempt.findUnique({
      where: { id: input.delivery_attempt_id },
      select: { allocation: { select: { orderId: true, warehouseId: true } } },
    });
    if (!preliminary)
      throw apiError(404, "DELIVERY_RESULT_NOT_FOUND", "Không tìm thấy kết quả giao hàng.");
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${preliminary.allocation.orderId}::uuid FOR UPDATE`;
      const actor = await this.actor(tx, actorId, "WAREHOUSE_STAFF");
      if (actor.warehouseId !== preliminary.allocation.warehouseId)
        throw apiError(403, "RETURN_WAREHOUSE_MISMATCH", "Chỉ kho gốc được xác nhận hàng hoàn.");
      const prior = await tx.returnReceipt.findUnique({
        where: {
          warehouseId_idempotencyKey: {
            warehouseId: preliminary.allocation.warehouseId,
            idempotencyKey: key,
          },
        },
        include: { lines: true },
      });
      if (prior) {
        if (prior.payloadHash !== payloadHash)
          throw apiError(409, "IDEMPOTENCY_CONFLICT", "Idempotency-Key đã dùng cho dữ liệu khác.");
        return this.returnView(prior);
      }
      const order = await tx.order.findUniqueOrThrow({
        where: { id: preliminary.allocation.orderId },
        select: { closedShortAt: true },
      });
      if (order.closedShortAt)
        throw apiError(409, "RETURN_BLOCKED", "Đơn đã đóng giao thiếu, không thể ghi thêm hàng hoàn.");
      const attempt = await tx.deliveryAttempt.findUnique({
        where: { id: input.delivery_attempt_id },
        include: {
          allocation: {
            include: {
              items: { include: { orderItem: true, deliveryResultLines: true, returnReceiptLines: true } },
            },
          },
        },
      });
      if (!attempt?.carrierShipmentId)
        throw apiError(404, "DELIVERY_RESULT_NOT_FOUND", "Không tìm thấy kết quả vận đơn.");
      const byId = new Map(attempt.allocation.items.map((item) => [item.id, item]));
      const inventoryLines: Array<{ productId: string; quantity: number }> = [];
      for (const line of input.lines) {
        const item = byId.get(line.allocation_item_id);
        if (!item)
          throw apiError(400, "INVALID_RETURN_QUANTITY", "Dòng hàng hoàn không thuộc lô.");
        const delivered = item.deliveryResultLines.reduce((sum, result) => sum + result.deliveredQuantity, 0);
        const reconciled = item.returnReceiptLines.reduce(
          (sum, receipt) => sum + receipt.quantity + receipt.notEligibleQuantity,
          0,
        );
        if (line.eligible_quantity + line.damaged_quantity > item.quantity - delivered - reconciled)
          throw apiError(409, "RETURN_EXCEEDS_OUTSTANDING", "Số thực nhận vượt lượng còn ngoài kho.");
        if (line.eligible_quantity > 0)
          inventoryLines.push({ productId: item.orderItem.productId, quantity: line.eligible_quantity });
      }
      for (const productId of [...new Set(inventoryLines.map((line) => line.productId))].sort())
        await tx.$queryRaw`SELECT id FROM inventories WHERE warehouse_id = ${preliminary.allocation.warehouseId}::uuid AND product_id = ${productId}::uuid FOR UPDATE`;
      const receipt = await tx.returnReceipt.create({
        data: {
          allocationId: attempt.allocationId,
          deliveryAttemptId: attempt.id,
          warehouseId: preliminary.allocation.warehouseId,
          idempotencyKey: key,
          payloadHash,
          reason: input.reason,
          confirmedById: actorId,
          lines: {
            create: input.lines.map((line) => ({
              allocationItemId: line.allocation_item_id,
              quantity: line.eligible_quantity,
              notEligibleQuantity: line.damaged_quantity,
              conditionReason: line.damage_reason,
            })),
          },
        },
        include: { lines: true },
      });
      for (const line of inventoryLines) {
        const inventory = await tx.inventory.findUnique({
          where: {
            warehouseId_productId: {
              warehouseId: preliminary.allocation.warehouseId,
              productId: line.productId,
            },
          },
        });
        if (!inventory)
          throw apiError(409, "INVENTORY_NOT_FOUND", "Kho chưa có bản ghi tồn cho hàng hoàn.");
        const after = inventory.quantity + line.quantity;
        if (after > 2_147_483_647)
          throw apiError(409, "INVENTORY_LIMIT_EXCEEDED", "Tồn kho vượt giới hạn hệ thống.");
        await tx.inventory.update({
          where: { id: inventory.id },
          data: { quantity: after, version: { increment: 1 }, updatedById: actorId },
        });
        await tx.inventoryMovement.create({
          data: {
            warehouseId: preliminary.allocation.warehouseId,
            productId: line.productId,
            movementType: "RETURN",
            beforeOnHand: inventory.quantity,
            deltaOnHand: line.quantity,
            afterOnHand: after,
            beforeReserved: inventory.reservedQuantity,
            deltaReserved: 0,
            afterReserved: inventory.reservedQuantity,
            referenceType: "RETURN_RECEIPT",
            referenceId: receipt.id,
            reason: input.reason ?? "Xác nhận hàng hoàn đủ điều kiện nhập kho",
            actorId,
          },
        });
      }
      await writeAuditLog(tx, {
        actorId,
        action: "RETURN_RECEIPT_CONFIRMED",
        entityType: "DELIVERY_ATTEMPT",
        entityId: attempt.id,
        afterState: { return_receipt_id: receipt.id, lines: input.lines },
        reason: input.reason ?? "Xác nhận thực nhận hàng hoàn tại kho gốc",
      });
      return this.returnView(receipt);
    });
  }

  private returnView(receipt: { id: string; allocationId: string; deliveryAttemptId: string | null; warehouseId: string; confirmedAt: Date; lines: Array<{ allocationItemId: string; quantity: number; notEligibleQuantity: number; conditionReason: string | null }> }) {
    return {
      return_receipt_id: receipt.id,
      allocation_id: receipt.allocationId,
      delivery_attempt_id: receipt.deliveryAttemptId,
      warehouse_id: receipt.warehouseId,
      confirmed_at: receipt.confirmedAt.toISOString(),
      lines: receipt.lines.map((line) => ({
        allocation_item_id: line.allocationItemId,
        eligible_quantity: line.quantity,
        damaged_quantity: line.notEligibleQuantity,
        damage_reason: line.conditionReason,
      })),
    };
  }

  async order(rawId: string) {
    const id = uuid(rawId);
    const order = await this.db.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
    if (!order) throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
    return projectReconciliationOrder(order);
  }

  async supplement(rawId: string, raw: unknown, actorId: string) {
    const id = uuid(rawId);
    const input = supplementBody(raw);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
      await this.actor(tx, actorId, "COORDINATOR");
      const order = await tx.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
      if (!order) throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
      if (order.status !== "CONFIRMED" || order.closedShortAt)
        throw apiError(409, "SUPPLEMENT_BLOCKED", "Đơn không còn được giao bổ sung.");
      const progress = projectReconciliationOrder(order);
      const progressById = new Map(progress.items.map((item) => [item.order_item_id, item]));
      const orderById = new Map(order.items.map((item) => [item.id, item]));
      const reservation = input.lines.map((line) => {
        const item = orderById.get(line.order_item_id);
        const itemProgress = progressById.get(line.order_item_id);
        if (!item || !itemProgress || line.quantity > itemProgress.supplemental_available_quantity)
          throw apiError(409, "SUPPLEMENT_EXCEEDS_MISSING", "Lượng giao bổ sung vượt phần còn thiếu.");
        return { id: item.id, productId: item.productId, quantity: line.quantity };
      });
      const roots = order.allocations.filter(
        (allocation) => allocation.originAllocationId === null,
      );
      if (roots.length === 0)
        throw apiError(
          409,
          "SUPPLEMENT_BLOCKED",
          "Đơn chưa có lô gốc để đối soát giao bổ sung.",
        );
      const awaitingResult = roots.some((lot) =>
        lot.items.some((item) => item.deliveryResultLines.length === 0),
      );
      const awaitingReturn = progress.lots.some((lot) =>
        lot.lines.some((line) => line.outside_warehouse_quantity > 0),
      );
      if (awaitingResult || awaitingReturn)
        throw apiError(
          409,
          "SUPPLEMENT_ORIGIN_RECONCILIATION_PENDING",
          "Cần có kết quả giao và nhận đủ hàng hoàn tại kho gốc trước khi giao bù.",
        );
      const origin = roots.find(
        (allocation) =>
          allocation.warehouseId === input.warehouse_id &&
          reservation.every((requested) => {
            const item = allocation.items.find(
              (candidate) => candidate.orderItemId === requested.id,
            );
            if (!item) return false;
            const delivered = item.deliveryResultLines.reduce(
              (sum, result) => sum + result.deliveredQuantity,
              0,
            );
            return delivered < item.quantity;
          }),
      );
      if (!origin)
        throw apiError(
          409,
          "SUPPLEMENT_WAREHOUSE_MISMATCH",
          "Kho giao bổ sung phải là kho gốc của phần giao thiếu đã đối soát.",
        );
      const allocationId = await reserveOrderAllocation(tx, {
        orderId: id,
        warehouseId: input.warehouse_id,
        actorId,
        items: reservation,
        originAllocationId: origin.id,
        reason: input.reason,
      });
      await tx.order.update({
        where: { id },
        data: { version: { increment: 1 }, updatedById: actorId },
      });
      return { allocation_id: allocationId, order_id: id, status: "HELD" };
    });
  }

  async cancelSupplement(rawId: string, rawAllocationId: string, raw: unknown, actorId: string) {
    const id = uuid(rawId);
    const allocationId = uuid(rawAllocationId, "allocation_id");
    const { reason } = cancelSupplementBody(raw);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
      await this.actor(tx, actorId, "COORDINATOR");
      const order = await tx.order.findUnique({ where: { id } });
      if (!order) throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
      if (order.status !== "CONFIRMED" || order.closedShortAt)
        throw apiError(409, "SUPPLEMENT_BLOCKED", "Đơn không còn được xử lý giao bù.");
      await releaseOrderFulfillmentForCancellation(tx, id, actorId, reason, {
        allocationId,
        cancelSupplement: true,
      });
      const updated = await tx.order.update({
        where: { id },
        data: { version: { increment: 1 }, updatedById: actorId },
        include: ORDER_INCLUDE,
      });
      return projectReconciliationOrder(updated);
    });
  }

  async closeShort(rawId: string, raw: unknown, actorId: string) {
    const id = uuid(rawId);
    const input = closeBody(raw);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
      await this.actor(tx, actorId, "COORDINATOR");
      const order = await tx.order.findUnique({ where: { id }, include: ORDER_INCLUDE });
      if (!order) throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
      const progress = projectReconciliationOrder(order);
      if (
        order.status !== "CONFIRMED" ||
        order.closedShortAt ||
        progress.fulfillment_outcome === "DELIVERED"
      )
        throw apiError(409, "CLOSE_SHORT_BLOCKED", "Đơn đã kết thúc hoặc đã giao đủ.");
      const hasOpenWork = order.allocations.some((allocation) => {
        if (allocation.status === "HELD") return true;
        if (
          !allocation.task ||
          ["PENDING", "ASSIGNED", "IN_PROGRESS", "READY", "BLOCKED"].includes(
            allocation.task.status,
          )
        )
          return true;
        const shipment = allocation.shipments[0];
        if (shipment)
          return shipment.status === "DRAFT" || shipment.status === "HANDED_OVER";
        return allocation.items.some(
          (item) => item.deliveryResultLines.length === 0,
        );
      });
      const hasProvedShortResult = order.allocations.some((allocation) =>
        allocation.items.some((item) => {
          if (item.deliveryResultLines.length === 0) return false;
          const delivered = item.deliveryResultLines.reduce(
            (sum, result) => sum + result.deliveredQuantity,
            0,
          );
          return delivered < item.quantity;
        }),
      );
      const outside = progress.lots.flatMap((lot) =>
        lot.lines
          .filter((line) => line.outside_warehouse_quantity > 0)
          .map((line) => ({
            allocation_item_id: line.allocation_item_id,
            quantity: line.outside_warehouse_quantity,
          })),
      );
      const losses = new Map(input.losses.map((line) => [line.allocation_item_id, line.quantity]));
      const matchesLosses = outside.length === losses.size &&
        outside.every((line) => losses.get(line.allocation_item_id) === line.quantity);
      if (!hasProvedShortResult || hasOpenWork || !matchesLosses)
        throw apiError(
          409,
          "CLOSE_SHORT_BLOCKED",
          !matchesLosses
            ? "Số lượng mất phải khớp từng dòng chưa thu hồi. Nếu còn hàng đang về, hãy chờ kho nhận."
            : "Cần có kết quả giao thiếu và hoàn tất các công việc đang xử lý.",
          outside,
        );
      const now = new Date();
      await tx.order.update({
        where: { id },
        data: { closedShortAt: now, version: { increment: 1 }, updatedById: actorId },
      });
      const short = progress.items
        .filter((item) => item.missing_quantity > 0)
        .map((item) => ({ order_item_id: item.order_item_id, quantity: item.missing_quantity }));
      await writeAuditLog(tx, {
        actorId,
        action: "ORDER_CLOSED_SHORT",
        entityType: "ORDER",
        entityId: id,
        afterState: { closed_short_at: now.toISOString(), short, losses: input.losses },
        reason: input.reason,
      });
      return projectReconciliationOrder({ ...order, closedShortAt: now });
    });
  }
}
