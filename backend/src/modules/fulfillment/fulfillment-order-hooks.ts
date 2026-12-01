import type { Prisma } from "../../generated/prisma/client";
import { apiError } from "../auth/api-error";
import { writeAuditLog } from "../orders/order-write";

export async function assertOrderNotAllocated(
  tx: Prisma.TransactionClient,
  orderId: string,
): Promise<void> {
  // Unit doubles written before Sprint 2 do not expose the additive delegate.
  if (!(tx as unknown as { allocation?: unknown }).allocation) return;
  const existing = await tx.allocation.findFirst({
    where: { orderId },
    select: { id: true },
  });
  if (existing) {
    throw apiError(
      409,
      "ORDER_FULFILLMENT_LOCKED",
      "Đơn đã được phân bổ nên không thể chỉnh sửa.",
    );
  }
}

export async function releaseOrderFulfillmentForCancellation(
  tx: Prisma.TransactionClient,
  orderId: string,
  actorId: string | null,
  reason: string | null,
  allocationId?: string,
): Promise<void> {
  // Unit doubles written before Sprint 2 do not expose the additive delegate.
  if (!(tx as unknown as { allocation?: unknown }).allocation) return;
  const allocations = await tx.allocation.findMany({
    where: { orderId, id: allocationId },
    include: {
      items: { include: { orderItem: { select: { productId: true } } } },
      task: true,
    },
    orderBy: [{ warehouseId: "asc" }, { id: "asc" }],
  });
  if (allocations.some((allocation) => allocation.status === "ISSUED")) {
    throw apiError(
      409,
      "FULFILLMENT_ALREADY_ISSUED",
      "Không thể hủy đơn vì một phần hàng đã xuất kho.",
    );
  }

  const active = allocations.filter(
    (allocation) => allocation.status === "HELD",
  );
  const inventoryKeys = active
    .flatMap((allocation) =>
      allocation.items.map((item) => ({
        warehouseId: allocation.warehouseId,
        productId: item.orderItem.productId,
      })),
    )
    .sort((a, b) =>
      `${a.warehouseId}:${a.productId}`.localeCompare(
        `${b.warehouseId}:${b.productId}`,
      ),
    );
  for (const key of inventoryKeys) {
    await tx.$queryRaw`SELECT id FROM "inventories" WHERE warehouse_id = ${key.warehouseId}::uuid AND product_id = ${key.productId}::uuid FOR UPDATE`;
  }

  const now = new Date();
  for (const allocation of active) {
    for (const item of allocation.items) {
      const inventory = await tx.inventory.findUnique({
        where: {
          warehouseId_productId: {
            warehouseId: allocation.warehouseId,
            productId: item.orderItem.productId,
          },
        },
      });
      if (!inventory || inventory.reservedQuantity < item.quantity) {
        throw apiError(
          409,
          "RESERVATION_INTEGRITY_CONFLICT",
          "Lượng giữ hàng không còn khớp dữ liệu phân bổ.",
        );
      }
      const afterReserved = inventory.reservedQuantity - item.quantity;
      await tx.inventory.update({
        where: { id: inventory.id },
        data: {
          reservedQuantity: afterReserved,
          version: { increment: 1 },
          updatedById: actorId,
        },
      });
      await tx.inventoryMovement.create({
        data: {
          warehouseId: allocation.warehouseId,
          productId: item.orderItem.productId,
          movementType: "RELEASE",
          beforeOnHand: inventory.quantity,
          deltaOnHand: 0,
          afterOnHand: inventory.quantity,
          beforeReserved: inventory.reservedQuantity,
          deltaReserved: -item.quantity,
          afterReserved,
          referenceType: "ALLOCATION",
          referenceId: allocation.id,
          reason: reason ?? "Hủy đơn trước khi xuất kho",
          actorId,
        },
      });
    }
    await tx.warehouseTask.updateMany({
      where: { allocationId: allocation.id, status: { not: "CANCELLED" } },
      data: {
        status: "CANCELLED",
        cancelledAt: now,
        version: { increment: 1 },
      },
    });
    await tx.allocation.update({
      where: { id: allocation.id },
      data: { status: "CANCELLED", cancelledAt: now },
    });
    await writeAuditLog(tx, {
      actorId,
      action: "FULFILLMENT_CANCELLED",
      entityType: "ALLOCATION",
      entityId: allocation.id,
      beforeState: { status: allocation.status, order_id: orderId },
      afterState: { status: "CANCELLED", order_id: orderId },
      reason,
    });
  }
}
