import { Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import { DatabaseService } from "../../database/database.service";
import type { Prisma } from "../../generated/prisma/client";
import { apiError } from "../auth/api-error";
import { writeAuditLog } from "../orders/order-write";
import { validateReturnBody, validateReturnKey } from "./returns.validation";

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
export class ReturnsService {
  constructor(private readonly db: DatabaseService) {}

  async eligible(actorId: string) {
    const actor = await this.db.user.findUnique({
      where: { id: actorId },
      select: { active: true, warehouseId: true },
    });
    if (!actor?.active || !actor.warehouseId) return { items: [] };
    const allocations = await this.db.allocation.findMany({
      where: {
        warehouseId: actor.warehouseId,
        status: "ISSUED",
        tripMemberships: {
          some: { removedAt: null, trip: { status: "COMPLETED" } },
        },
      },
      include: {
        order: { select: { orderCode: true } },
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
        lines: allocation.items.map((item) => {
          const delivered = item.deliveryResultLines.reduce(
            (sum, row) => sum + row.deliveredQuantity,
            0,
          );
          const returned = item.returnReceiptLines.reduce(
            (sum, row) => sum + row.quantity,
            0,
          );
          return {
            allocation_item_id: item.id,
            product_code: item.orderItem.productCodeSnapshot,
            product_name: item.orderItem.productNameSnapshot,
            issued_quantity: item.quantity,
            delivered_quantity: delivered,
            returned_quantity: returned,
            returnable_quantity: item.quantity - delivered - returned,
            has_result: item.deliveryResultLines.length > 0,
          };
        }),
      }))
      .map((allocation) => ({
        ...allocation,
        lines: allocation.lines
          .filter((line) => line.has_result && line.returnable_quantity > 0)
          .map(({ has_result: _hasResult, ...line }) => line),
      }))
      .filter((allocation) => allocation.lines.length > 0);
    return { items };
  }

  async confirm(
    raw: unknown,
    rawKey: string | string[] | undefined,
    actorId: string,
  ) {
    const input = validateReturnBody(raw);
    const key = validateReturnKey(rawKey);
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
          409,
          "RETURN_WAREHOUSE_MISMATCH",
          "Nhân viên không thuộc kho gốc của Allocation.",
        );
      if (
        !allocation ||
        allocation.status !== "ISSUED" ||
        allocation.tripMemberships.length === 0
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
      const itemMap = new Map(allocation.items.map((item) => [item.id, item]));
      for (const itemId of input.lines
        .map((line) => line.allocation_item_id)
        .sort())
        await tx.$queryRaw`SELECT id FROM "allocation_items" WHERE id = ${itemId}::uuid FOR UPDATE`;
      const inventoryKeys: Array<{
        productId: string;
        quantity: number;
        allocationItemId: string;
      }> = [];
      for (const line of input.lines) {
        const item = itemMap.get(line.allocation_item_id);
        if (!item || item.deliveryResultLines.length === 0)
          throw apiError(
            400,
            "INVALID_RETURN_QUANTITY",
            "Dòng return không thuộc lô hoặc chưa có kết quả giao.",
          );
        const delivered = item.deliveryResultLines.reduce(
          (sum, row) => sum + row.deliveredQuantity,
          0,
        );
        const returned = item.returnReceiptLines.reduce(
          (sum, row) => sum + row.quantity,
          0,
        );
        if (line.quantity > item.quantity - delivered - returned)
          throw apiError(
            409,
            "RETURN_EXCEEDS_OUTSTANDING",
            "Số lượng trả vượt phần còn trong custody.",
          );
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
          warehouseId: preliminary.warehouseId,
          idempotencyKey: key,
          payloadHash: hash,
          reason: input.reason,
          confirmedById: actorId,
          lines: {
            create: input.lines.map((line) => ({
              allocationItemId: line.allocation_item_id,
              quantity: line.quantity,
            })),
          },
        },
        include: RECEIPT_INCLUDE,
      });
      for (const line of inventoryKeys) {
        const inventory = await tx.inventory.findUnique({
          where: {
            warehouseId_productId: {
              warehouseId: preliminary.warehouseId,
              productId: line.productId,
            },
          },
        });
        if (!inventory)
          throw apiError(
            409,
            "TARGET_NOT_FOUND",
            "Kho không có bản ghi tồn cho hàng trả.",
          );
        const after = inventory.quantity + line.quantity;
        if (after > 2_147_483_647)
          throw apiError(
            409,
            "RETURN_EXCEEDS_OUTSTANDING",
            "Số lượng tồn sau return vượt giới hạn hệ thống.",
          );
        await tx.inventory.update({
          where: { id: inventory.id },
          data: {
            quantity: after,
            version: { increment: 1 },
            updatedById: actorId,
          },
        });
        await tx.inventoryMovement.create({
          data: {
            warehouseId: preliminary.warehouseId,
            productId: line.productId,
            movementType: "RETURN",
            beforeOnHand: inventory.quantity,
            deltaOnHand: line.quantity,
            afterOnHand: after,
            beforeReserved: inventory.reservedQuantity,
            deltaReserved: 0,
            afterReserved: inventory.reservedQuantity,
            referenceType: "RETURN_RECEIPT",
            referenceId: saved.id,
            reason: input.reason ?? "Xác nhận hàng trả về kho",
            actorId,
          },
        });
      }
      await writeAuditLog(tx, {
        actorId,
        action: "RETURN_RECEIPT_CONFIRMED",
        entityType: "ALLOCATION",
        entityId: allocation.id,
        afterState: {
          return_receipt_id: saved.id,
          warehouse_id: preliminary.warehouseId,
          lines: input.lines,
        },
        reason: input.reason,
      });
      return saved;
    });
    return this.project(receipt);
  }

  private project(receipt: ReceiptRecord) {
    return {
      id: receipt.id,
      allocation_id: receipt.allocationId,
      warehouse_id: receipt.warehouseId,
      status: receipt.status,
      lines: receipt.lines.map((line) => ({
        id: line.id,
        allocation_item_id: line.allocationItemId,
        quantity: line.quantity,
        product_code: line.allocationItem.orderItem.productCodeSnapshot,
      })),
      reason: receipt.reason,
      confirmed_by: receipt.confirmedById,
      confirmed_at: receipt.confirmedAt.toISOString(),
      version: receipt.version,
    };
  }
}
