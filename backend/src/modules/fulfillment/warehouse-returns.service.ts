import { Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import { DatabaseService } from "../../database/database.service";
import type { Prisma } from "../../generated/prisma/client";
import { apiError } from "../auth/api-error";
import { writeAuditLog } from "../orders/order-write";
import { isCarrierMode } from "../shared/carrier-mode";
import {
  commandBody,
  commandId,
  commandLines,
  commandQuantity,
  commandText,
} from "../shared/carrier-command";
import { recordInventoryReturn } from "../inventory/inventory-return";
import {
  validateReturnBody,
  validateReturnKey,
} from "./warehouse-returns.validation";

type ReturnInputLine = {
  allocation_item_id: string;
  quantity: number;
  notEligibleQuantity?: number;
  conditionReason?: string;
  missingQuantity?: number;
  evidence?: string;
};

const RECEIPT_INCLUDE = {
  confirmedBy: { select: { fullName: true, username: true } },
  lines: {
    include: {
      allocationItem: {
        include: { orderItem: { select: { productCodeSnapshot: true } } },
      },
    },
    orderBy: [{ id: "asc" }],
  },
} satisfies Prisma.ReturnReceiptInclude;
type ReceiptRecord = Prisma.ReturnReceiptGetPayload<{
  include: typeof RECEIPT_INCLUDE;
}>;

@Injectable()
export class WarehouseReturnsService {
  constructor(private readonly db: DatabaseService) {}

  async eligible(actorId: string) {
    const actor = await this.db.user.findUnique({
      where: { id: actorId },
      select: { active: true, warehouseId: true },
    });
    if (!actor?.active || !actor.warehouseId) return { items: [] };
    const carrier = isCarrierMode();
    const allocations = await this.db.allocation.findMany({
      where: {
        warehouseId: actor.warehouseId,
        status: "ISSUED",
        ...(carrier
          ? {
              order: { closedShortAt: null },
              OR: [
                { shipments: { some: { status: "RESULT_RECORDED" } } },
                { recallRequestedAt: { not: null }, recallCompletedAt: null },
              ],
            }
          : {
              tripMemberships: {
                some: { removedAt: null, trip: { status: "COMPLETED" } },
              },
            }),
      },
      include: {
        order: { select: { orderCode: true } },
        shipments: {
          where: { status: "RESULT_RECORDED" },
          include: { deliveryAttempt: { select: { id: true } } },
        },
        warehouse: { select: { warehouseCode: true } },
        tripMemberships: {
          where: { removedAt: null, trip: { status: "COMPLETED" } },
          include: { trip: { select: { tripCode: true, completedAt: true } } },
          orderBy: [{ trip: { completedAt: "desc" } }],
        },
        items: {
          include: {
            orderItem: true,
            deliveryResultLines: true,
            returnReceiptLines: true,
          },
          orderBy: [{ id: "asc" }],
        },
      },
      orderBy: [{ issuedAt: "asc" }, { id: "asc" }],
    });
    const items = allocations
      .map((allocation) => ({
        allocation_id: allocation.id,
        order_code: allocation.order.orderCode,
        warehouse_id: allocation.warehouseId,
        warehouse_code: allocation.warehouse.warehouseCode,
        trip_code: allocation.tripMemberships[0]?.trip.tripCode ?? null,
        ...(carrier
          ? {
              ...(allocation.recallRequestedAt
                ? { pre_handover_recall: true }
                : {}),
              tracking_code: allocation.shipments[0]?.trackingCode,
              carrier_shipment_id: allocation.shipments[0]?.id,
              delivery_attempt_id: allocation.shipments[0]?.deliveryAttempt?.id,
            }
          : {}),
        lines: allocation.items.map((item) => {
          const delivered = item.deliveryResultLines.reduce(
            (sum, row) => sum + row.deliveredQuantity,
            0,
          );
          const returned = item.returnReceiptLines.reduce(
            (sum, row) => sum + row.quantity,
            0,
          );
          const excluded = item.returnReceiptLines.reduce(
            (sum, row) => sum + row.notEligibleQuantity,
            0,
          );
          const missing = item.returnReceiptLines.reduce(
            (sum, row) => sum + row.missingQuantity,
            0,
          );
          return {
            allocation_item_id: item.id,
            product_code: item.orderItem.productCodeSnapshot,
            product_name: item.orderItem.productNameSnapshot,
            issued_quantity: item.quantity,
            delivered_quantity: delivered,
            returned_quantity: returned,
            returnable_quantity:
              item.quantity - delivered - returned - excluded - missing,
            ...(carrier && allocation.recallRequestedAt
              ? { missing_quantity: missing }
              : {}),
            ...(carrier
              ? { eligible_quantity: returned, not_eligible_quantity: excluded }
              : {}),
            can_reconcile:
              item.deliveryResultLines.length > 0 ||
              (carrier && allocation.recallRequestedAt !== null),
          };
        }),
      }))
      .map((allocation) => ({
        ...allocation,
        lines: allocation.lines
          .filter((line) => line.can_reconcile && line.returnable_quantity > 0)
          .map(({ can_reconcile: _canReconcile, ...line }) => line),
      }))
      .filter((allocation) => allocation.lines.length > 0);
    return { items };
  }

  async confirm(
    raw: unknown,
    rawKey: string | string[] | undefined,
    actorId: string,
  ) {
    const carrier = isCarrierMode();
    const input = carrier
      ? await this.parseCarrierReturn(raw)
      : {
          ...validateReturnBody(raw),
          deliveryAttemptId: undefined,
          preHandoverRecall: undefined,
        };
    const key = validateReturnKey(rawKey);
    if (carrier && (key !== rawKey || !/^[\x21-\x7e]{8,100}$/.test(key)))
      throw apiError(400, "VALIDATION_ERROR", "Idempotency-Key không hợp lệ.");
    const canonical = {
      ...input,
      lines: [...input.lines].sort((a, b) =>
        a.allocation_item_id.localeCompare(b.allocation_item_id),
      ),
    };
    const hash = createHash("sha256")
      .update(JSON.stringify(canonical))
      .digest("hex");
    const preliminary = await this.db.allocation.findUnique({
      where: { id: input.allocation_id },
      select: { orderId: true, warehouseId: true },
    });
    if (!preliminary)
      throw apiError(404, "TARGET_NOT_FOUND", "Không tìm thấy Allocation.");
    const receipt = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "orders" WHERE id = ${preliminary.orderId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "allocations" WHERE id = ${input.allocation_id}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${actorId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtextextended(${`${preliminary.warehouseId}:${key}`}, 0))`;
      const [actor, allocation] = await Promise.all([
        tx.user.findUnique({
          where: { id: actorId },
          select: { role: true, active: true, warehouseId: true },
        }),
        tx.allocation.findUnique({
          where: { id: input.allocation_id },
          include: {
            order: { select: { closedShortAt: true } },
            items: {
              include: {
                orderItem: true,
                deliveryResultLines: true,
                returnReceiptLines: true,
              },
            },
            tripMemberships: {
              where: { removedAt: null, trip: { status: "COMPLETED" } },
              select: { id: true },
            },
          },
        }),
      ]);
      if (
        !actor ||
        actor.role !== "WAREHOUSE_STAFF" ||
        !actor.active ||
        actor.warehouseId !== preliminary.warehouseId
      )
        throw apiError(
          carrier ? 403 : 409,
          "RETURN_WAREHOUSE_MISMATCH",
          "Nhân viên không thuộc kho gốc của Allocation.",
        );
      if (
        !allocation ||
        allocation.status !== "ISSUED" ||
        (!carrier && allocation.tripMemberships.length === 0)
      )
        throw apiError(
          404,
          "TARGET_NOT_FOUND",
          "Allocation chưa đủ điều kiện nhận hàng trả.",
        );
      const prior = await tx.returnReceipt.findUnique({
        where: {
          warehouseId_idempotencyKey: {
            warehouseId: preliminary.warehouseId,
            idempotencyKey: key,
          },
        },
        include: RECEIPT_INCLUDE,
      });
      if (prior) {
        if (prior.payloadHash !== hash)
          throw apiError(
            409,
            "IDEMPOTENCY_CONFLICT",
            "Idempotency-Key đã dùng cho payload khác.",
          );
        return prior;
      }
      if (carrier && allocation.order.closedShortAt)
        throw apiError(
          409,
          "FULFILLMENT_ALREADY_CLOSED",
          "Đơn đã kết thúc xử lý.",
        );
      if (
        input.preHandoverRecall &&
        (!allocation.recallRequestedAt || allocation.recallCompletedAt)
      )
        throw apiError(
          409,
          "RECALL_NOT_PENDING",
          "Lô không chờ kho đối soát thu hồi.",
        );
      const itemMap = new Map(allocation.items.map((item) => [item.id, item]));
      const remaining = new Map(
        allocation.items.map((item) => [
          item.id,
          item.quantity -
            item.deliveryResultLines.reduce(
              (sum, row) => sum + row.deliveredQuantity,
              0,
            ) -
            item.returnReceiptLines.reduce(
              (sum, row) =>
                sum +
                row.quantity +
                row.notEligibleQuantity +
                row.missingQuantity,
              0,
            ),
        ]),
      );
      for (const itemId of input.lines
        .map((line) => line.allocation_item_id)
        .sort())
        await tx.$queryRaw`SELECT id FROM "allocation_items" WHERE id = ${itemId}::uuid FOR UPDATE`;
      const inventoryKeys: Array<{
        productId: string;
        quantity: number;
        allocationItemId: string;
      }> = [];
      for (const line of input.lines as ReturnInputLine[]) {
        const item = itemMap.get(line.allocation_item_id);
        if (
          !item ||
          (!input.preHandoverRecall && item.deliveryResultLines.length === 0)
        )
          throw apiError(
            400,
            "INVALID_RETURN_QUANTITY",
            "Dòng return không thuộc lô hoặc chưa có kết quả giao.",
          );
        const accounted =
          line.quantity +
          (line.notEligibleQuantity ?? 0) +
          (line.missingQuantity ?? 0);
        const outstanding = remaining.get(item.id)!;
        if (accounted > outstanding)
          throw apiError(
            409,
            "RETURN_EXCEEDS_OUTSTANDING",
            "Số lượng đối soát vượt phần còn lại của lô.",
          );
        remaining.set(item.id, outstanding - accounted);
        if (line.quantity > 0)
          inventoryKeys.push({
            productId: item.orderItem.productId,
            quantity: line.quantity,
            allocationItemId: item.id,
          });
      }
      for (const item of [...inventoryKeys].sort((a, b) =>
        a.productId.localeCompare(b.productId),
      ))
        await tx.$queryRaw`SELECT id FROM "inventories" WHERE warehouse_id = ${preliminary.warehouseId}::uuid AND product_id = ${item.productId}::uuid FOR UPDATE`;
      const saved = await tx.returnReceipt.create({
        data: {
          allocationId: input.allocation_id,
          deliveryAttemptId: input.deliveryAttemptId,
          preHandoverRecall: input.preHandoverRecall,
          warehouseId: preliminary.warehouseId,
          idempotencyKey: key,
          payloadHash: hash,
          reason: input.reason,
          confirmedById: actorId,
          lines: {
            create: (input.lines as ReturnInputLine[]).map((line) => ({
              allocationItemId: line.allocation_item_id,
              quantity: line.quantity,
              notEligibleQuantity: line.notEligibleQuantity,
              conditionReason: line.conditionReason,
              missingQuantity: line.missingQuantity,
              evidence: line.evidence,
            })),
          },
        },
        include: RECEIPT_INCLUDE,
      });
      for (const line of inventoryKeys) {
        await recordInventoryReturn(tx, {
          warehouseId: preliminary.warehouseId,
          productId: line.productId,
          quantity: line.quantity,
          receiptId: saved.id,
          actorId,
          reason:
            input.reason ??
            (input.preHandoverRecall
              ? "Thực nhận thu hồi trước bàn giao"
              : "Xác nhận hàng trả về kho"),
        });
      }
      const recallCompleted =
        input.preHandoverRecall &&
        [...remaining.values()].every((quantity) => quantity === 0);
      if (recallCompleted) {
        const completedAt = new Date(
          Math.max(Date.now(), allocation.recallRequestedAt!.getTime()),
        );
        await tx.allocation.update({
          where: { id: allocation.id },
          data: { recallCompletedAt: completedAt },
        });
      }
      await writeAuditLog(tx, {
        actorId,
        action: input.preHandoverRecall
          ? "PRE_HANDOVER_RECALL_RECEIPT_CONFIRMED"
          : "RETURN_RECEIPT_CONFIRMED",
        entityType: "ALLOCATION",
        entityId: allocation.id,
        afterState: {
          return_receipt_id: saved.id,
          warehouse_id: preliminary.warehouseId,
          lines: input.lines,
          ...(input.preHandoverRecall
            ? { recall_completed: recallCompleted ?? false }
            : {}),
        },
        reason: input.reason,
      });
      return saved;
    });
    return this.project(receipt);
  }

  private async parseCarrierReturn(raw: unknown) {
    const body = commandBody(raw, [
      "delivery_attempt_id",
      "recall_allocation_id",
      "lines",
    ]);
    const recall = Object.hasOwn(body, "recall_allocation_id");
    if (recall && Object.hasOwn(body, "delivery_attempt_id"))
      throw apiError(
        422,
        "VALIDATION_FAILED",
        "Chỉ chọn một nguồn hàng trả hoặc thu hồi.",
      );
    const deliveryAttemptId = recall
      ? undefined
      : commandId(body.delivery_attempt_id);
    let allocationId: string;
    if (deliveryAttemptId) {
      const attempt = await this.db.deliveryAttempt.findUnique({
        where: { id: deliveryAttemptId },
        select: { allocationId: true, carrierShipmentId: true },
      });
      if (!attempt?.carrierShipmentId)
        throw apiError(
          404,
          "TARGET_NOT_FOUND",
          "Không tìm thấy kết quả vận đơn.",
        );
      allocationId = attempt.allocationId;
    } else {
      allocationId = commandId(body.recall_allocation_id);
    }
    const lines = commandLines(body.lines, (rawLine) => {
      const line = commandBody(rawLine, [
        "allocation_item_id",
        "eligible_quantity",
        "not_eligible_quantity",
        "condition_reason",
        ...(recall ? ["missing_quantity", "evidence"] : []),
      ]);
      const id = commandId(line.allocation_item_id);
      const quantity = commandQuantity(line.eligible_quantity, 0);
      const notEligibleQuantity = commandQuantity(
        line.not_eligible_quantity,
        0,
      );
      const missingQuantity = recall
        ? commandQuantity(line.missing_quantity, 0)
        : undefined;
      if (!quantity && !notEligibleQuantity && !missingQuantity)
        throw apiError(422, "VALIDATION_FAILED", "Cần số lượng đối soát.");
      const discrepant = notEligibleQuantity > 0 || (missingQuantity ?? 0) > 0;
      const conditionReason = discrepant
        ? commandText(line.condition_reason, "Lý do")
        : undefined;
      const evidence =
        recall && discrepant
          ? commandText(line.evidence, "Chứng cứ")
          : undefined;
      return {
        id,
        allocation_item_id: id,
        quantity,
        notEligibleQuantity,
        conditionReason,
        missingQuantity,
        evidence,
      };
    });
    return {
      deliveryAttemptId,
      allocation_id: allocationId,
      preHandoverRecall: recall ? true : undefined,
      lines,
      reason: undefined,
    };
  }

  private project(receipt: ReceiptRecord) {
    return {
      id: receipt.id,
      allocation_id: receipt.allocationId,
      warehouse_id: receipt.warehouseId,
      status: receipt.status,
      ...(receipt.deliveryAttemptId
        ? { delivery_attempt_id: receipt.deliveryAttemptId }
        : {}),
      ...(receipt.preHandoverRecall ? { pre_handover_recall: true } : {}),
      lines: receipt.lines.map((line) => ({
        id: line.id,
        allocation_item_id: line.allocationItemId,
        quantity: line.quantity,
        ...(receipt.deliveryAttemptId || receipt.preHandoverRecall
          ? {
              eligible_quantity: line.quantity,
              not_eligible_quantity: line.notEligibleQuantity,
              condition_reason: line.conditionReason,
            }
          : {}),
        ...(receipt.preHandoverRecall
          ? {
              missing_quantity: line.missingQuantity,
              evidence: line.evidence,
            }
          : {}),
        product_code: line.allocationItem.orderItem.productCodeSnapshot,
      })),
      reason: receipt.reason,
      confirmed_by: receipt.confirmedById,
      confirmed_at: receipt.confirmedAt.toISOString(),
      version: receipt.version,
    };
  }
}
