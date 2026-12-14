import type {
  CoordinatorOrderDetail,
  OrderAvailability,
} from "../orders/orders-api";

export interface DraftLine {
  key: number;
  orderItemId: string;
  warehouseId: string;
  quantity: string;
}

export function suggestAllocationDraft(
  items: CoordinatorOrderDetail["items"],
  warehouses: OrderAvailability["warehouses"],
): DraftLine[] {
  const draft: DraftLine[] = [];

  for (const item of items) {
    const stockByWarehouse = warehouses.map((warehouse) => ({
      warehouseId: warehouse.warehouse_id,
      available: warehouse.items.find(
        (stock) => stock.product_code === item.product_code_snapshot,
      )?.available_quantity ?? 0,
    }));
    const singleWarehouse = stockByWarehouse.find(
      (stock) => stock.available >= item.quantity,
    );
    const candidates = singleWarehouse ? [singleWarehouse] : stockByWarehouse;
    let remaining = item.quantity;

    for (const stock of candidates) {
      const quantity = Math.min(remaining, stock.available);
      if (quantity <= 0) continue;
      draft.push({
        key: draft.length + 1,
        orderItemId: item.id,
        warehouseId: stock.warehouseId,
        quantity: String(quantity),
      });
      remaining -= quantity;
      if (remaining === 0) break;
    }
  }

  return draft;
}
