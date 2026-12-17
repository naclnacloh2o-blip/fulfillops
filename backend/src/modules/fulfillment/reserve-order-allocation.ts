import type { Prisma } from "../../generated/prisma/client";
import { apiError } from "../auth/api-error";
import { writeAuditLog } from "../orders/order-write";

type ReservationLine = { id: string; productId: string; quantity: number };

export async function reserveOrderAllocation(
  tx: Prisma.TransactionClient,
  input: {
    orderId: string;
    warehouseId: string;
    actorId: string;
    items: ReservationLine[];
    originAllocationId?: string;
    reason?: string;
  },
): Promise<string> {
  const { orderId, warehouseId, actorId, items, originAllocationId } = input;
  const reason = input.reason ?? "Xác nhận đơn và giữ hàng";
  if (items.length === 0) {
    throw apiError(400, "VALIDATION_ERROR", "Danh sách mặt hàng giữ tồn không được rỗng.");
  }
  if (items.some((item) => !Number.isSafeInteger(item.quantity) || item.quantity <= 0)) {
    throw apiError(400, "VALIDATION_ERROR", "Số lượng giữ hàng phải là số nguyên dương.");
  }

  await tx.$queryRaw`SELECT id FROM warehouses WHERE id = ${warehouseId}::uuid FOR SHARE`;
  const warehouse = await tx.warehouse.findUnique({ where: { id: warehouseId } });
  if (!warehouse) {
    throw apiError(404, "WAREHOUSE_NOT_FOUND", "Không tìm thấy kho được chọn.");
  }
  if (!warehouse.active) {
    throw apiError(409, "WAREHOUSE_INACTIVE", "Kho được chọn đã ngừng hoạt động.");
  }

  const productIds = Array.from(new Set(items.map((item) => item.productId))).sort();
  await tx.$queryRaw`
    SELECT id FROM products WHERE id = ANY(${productIds}::uuid[]) ORDER BY id FOR SHARE
  `;
  const activeProductCount = await tx.product.count({
    where: { id: { in: productIds }, active: true },
  });
  if (activeProductCount !== productIds.length) {
    throw apiError(409, "PRODUCT_INACTIVE", "Có sản phẩm đã ngừng hoạt động.");
  }

  await tx.$queryRaw`
    SELECT id FROM inventories
    WHERE warehouse_id = ${warehouseId}::uuid AND product_id = ANY(${productIds}::uuid[])
    ORDER BY product_id FOR UPDATE
  `;
  const rows = await tx.inventory.findMany({
    where: { warehouseId, productId: { in: productIds } },
  });
  const byProduct = new Map(rows.map((row) => [row.productId, row]));
  const runningReserved = new Map(rows.map((row) => [row.productId, row.reservedQuantity]));
  const changes = items.map((item) => {
    const stock = byProduct.get(item.productId);
    const beforeReserved = runningReserved.get(item.productId);
    if (!stock || beforeReserved === undefined || stock.quantity - beforeReserved < item.quantity) {
      throw apiError(409, "INSUFFICIENT_AVAILABLE_STOCK", "Kho không đủ tồn khả dụng cho toàn bộ lô.", [{
        product_id: item.productId,
        requested: item.quantity,
        available: stock && beforeReserved !== undefined ? stock.quantity - beforeReserved : null,
      }]);
    }
    const afterReserved = beforeReserved + item.quantity;
    runningReserved.set(item.productId, afterReserved);
    return { item, stock, beforeReserved, afterReserved };
  });

  const latest = await tx.allocation.aggregate({ where: { orderId }, _max: { generation: true } });
  const allocation = await tx.allocation.create({
    data: {
      orderId,
      warehouseId,
      generation: (latest._max.generation ?? 0) + 1,
      approvedById: actorId,
      originAllocationId,
      items: { create: items.map((item) => ({ orderItemId: item.id, quantity: item.quantity })) },
      task: { create: {} },
    },
  });
  for (const { item, stock, beforeReserved, afterReserved } of changes) {
    await tx.inventory.update({
      where: { id: stock.id },
      data: { reservedQuantity: afterReserved, version: { increment: 1 }, updatedById: actorId },
    });
    await tx.inventoryMovement.create({
      data: {
        warehouseId,
        productId: item.productId,
        movementType: "RESERVE",
        beforeOnHand: stock.quantity,
        deltaOnHand: 0,
        afterOnHand: stock.quantity,
        beforeReserved,
        deltaReserved: item.quantity,
        afterReserved,
        referenceType: "ALLOCATION",
        referenceId: allocation.id,
        actorId,
        reason,
      },
    });
  }
  await writeAuditLog(tx, {
    actorId,
    action: "ALLOCATION_RESERVED",
    entityType: "ORDER",
    entityId: orderId,
    afterState: { allocation_id: allocation.id, warehouse_id: warehouseId, status: "HELD" },
    reason,
  });
  return allocation.id;
}
