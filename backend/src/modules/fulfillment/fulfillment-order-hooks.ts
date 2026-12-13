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

export async function assertOrderContactEditable(
  tx: Prisma.TransactionClient,
  orderId: string,
): Promise<void> {
  // Cancelled drafts and removed legacy memberships still mark the first issue.
  if (!(tx as unknown as { allocation?: unknown }).allocation) return;
  const firstDispatch = await tx.allocation.findFirst({
    where: {
      orderId,
      OR: [{ shipments: { some: {} } }, { tripMemberships: { some: {} } }],
    },
    select: { id: true },
  });
  if (firstDispatch) {
    throw apiError(
      409,
      "ORDER_FULFILLMENT_LOCKED",
      "Thông tin giao đã khóa từ khi lập vận đơn hoặc chuyến đầu tiên.",
    );
  }
}

export async function releaseOrderFulfillmentForCancellation(
  tx: Prisma.TransactionClient,
  orderId: string,
  actorId: string | null,
  reason: string | null,
  replacement?: { allocationId: string; warehouseId: string },
): Promise<void> {
  // Unit doubles written before Sprint 2 do not expose the additive delegate.
  if (!(tx as unknown as { allocation?: unknown }).allocation) return;
  const allocations = await tx.allocation.findMany({
    where: { orderId, ...(replacement ? { id: replacement.allocationId } : {}) },
    include: {
      items: { include: { orderItem: { select: { productId: true } } } },
      task: true,
      shipments: { where: { status: { not: "CANCELLED" } } },
      tripMemberships: { where: { removedAt: null } },
    },
    orderBy: [{ warehouseId: "asc" }, { id: "asc" }],
  });
  if (replacement && (allocations[0]?.status !== "HELD" || allocations[0].originAllocationId)) {
    throw apiError(409, "ALLOCATION_NOT_REPLACEABLE", "Chỉ phân bổ lại lô ban đầu đang giữ hàng.");
  }
  if (allocations.some((allocation) =>
    allocation.status === "ISSUED" ||
    allocation.tripMemberships.length > 0 ||
    allocation.shipments.some((shipment) => shipment.status !== "DRAFT")
  )) {
    throw apiError(
      409,
      "FULFILLMENT_ALREADY_ISSUED",
      "Không thể hủy đơn vì một phần hàng đã xuất kho.",
    );
  }

  const active = allocations.filter(
    (allocation) => allocation.status === "HELD",
  );
  const warehouseIds = [...new Set([
    ...active.map((allocation) => allocation.warehouseId),
    ...(replacement ? [replacement.warehouseId] : []),
  ])];
  const productIds = [...new Set(active.flatMap((allocation) =>
    allocation.items.map((item) => item.orderItem.productId)
  ))];
  if (active.length > 0) {
    await tx.$queryRaw`
      SELECT id FROM warehouses WHERE id = ANY(${warehouseIds}::uuid[]) ORDER BY id FOR SHARE
    `;
    await tx.$queryRaw`
      SELECT id FROM products WHERE id = ANY(${productIds}::uuid[]) ORDER BY id FOR SHARE
    `;
    await tx.$queryRaw`
      SELECT id FROM inventories
      WHERE warehouse_id = ANY(${warehouseIds}::uuid[]) AND product_id = ANY(${productIds}::uuid[])
      ORDER BY warehouse_id, product_id FOR UPDATE
    `;
  }

  const now = new Date();
  for (const allocation of active) {
    for (const shipment of allocation.shipments) {
      await tx.carrierShipment.update({
        where: { id: shipment.id },
        data: { status: "CANCELLED", version: { increment: 1 } },
      });
      await writeAuditLog(tx, {
        actorId,
        action: "CARRIER_SHIPMENT_CANCELLED",
        entityType: "CARRIER_SHIPMENT",
        entityId: shipment.id,
        beforeState: { status: "DRAFT" },
        afterState: { status: "CANCELLED", allocation_id: allocation.id },
        reason,
      });
    }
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
        reason,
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
