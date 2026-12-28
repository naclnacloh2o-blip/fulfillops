import type { Prisma } from "../../generated/prisma/client";

export const FULFILLMENT_INCLUDE = {
  order: { select: { orderCode: true } },
  warehouse: { select: { warehouseCode: true, name: true } },
  items: {
    include: { orderItem: true },
    orderBy: [{ orderItem: { productCodeSnapshot: "asc" } }, { id: "asc" }],
  },
  task: {
    include: {
      assignee: { select: { fullName: true, username: true, active: true } },
    },
  },
} satisfies Prisma.AllocationInclude;

export type FulfillmentRecord = Prisma.AllocationGetPayload<{
  include: typeof FULFILLMENT_INCLUDE;
}>;

export function projectFulfillment(row: FulfillmentRecord) {
  return {
    id: row.id,
    order_id: row.orderId,
    order_code: row.order.orderCode,
    warehouse_id: row.warehouseId,
    warehouse_code: row.warehouse.warehouseCode,
    warehouse_name: row.warehouse.name,
    status: row.status,
    generation: row.generation,
    items: row.items.map((item) => ({
      id: item.id,
      order_item_id: item.orderItemId,
      product_code: item.orderItem.productCodeSnapshot,
      product_name: item.orderItem.productNameSnapshot,
      quantity: item.quantity,
      unit: item.orderItem.unitSnapshot,
    })),
    task: row.task
      ? {
          id: row.task.id,
          status: row.task.status,
          assignee_id: row.task.assigneeId,
          assignee_name: row.task.assignee
            ? (row.task.assignee.fullName ?? row.task.assignee.username)
            : null,
          assignee_username: row.task.assignee?.username ?? null,
          assignee_active: row.task.assignee?.active ?? null,
          reason: row.task.reason,
          version: row.task.version,
        }
      : null,
  };
}
