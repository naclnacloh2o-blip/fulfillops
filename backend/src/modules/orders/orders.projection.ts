import {
  CoordinatorOrderItemResponse,
  CoordinatorOrderListItemResponse,
  CoordinatorOrderResponse,
  MinimalOrderItemResponse,
  MinimalOrderListItemResponse,
  MinimalOrderResponse,
  OrderDetailResponse,
  OrderItemRecord,
  OrderListItemResponse,
  OrderRecord,
  OrderSummaryRecord,
  RoleForProjection,
} from "./orders.types";

export function canEditContact(order: Pick<OrderRecord, "status" | "closedShortAt" | "_count">) {
  return order.status === "CONFIRMED" && !order.closedShortAt && order._count?.allocations === 0;
}

export function formatWeightKg(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  if (
    typeof value === "object" &&
    "toFixed" in value &&
    typeof (value as { toFixed: unknown }).toFixed === "function"
  ) {
    return (value as { toFixed(digits: number): string }).toFixed(3);
  }
  if (typeof value === "number") {
    return value.toFixed(3);
  }
  if (typeof value === "string") {
    const num = Number(value);
    return Number.isFinite(num) ? num.toFixed(3) : value;
  }
  return null;
}

export function calculateLineTotalVnd(
  unitPriceVndSnapshot: bigint,
  quantity: number,
): bigint {
  return unitPriceVndSnapshot * BigInt(quantity);
}

export function calculateOrderTotalVnd(items: readonly OrderItemRecord[]): string {
  let sum = 0n;
  for (const item of items) {
    sum += calculateLineTotalVnd(item.unitPriceVndSnapshot, item.quantity);
  }
  return sum.toString(10);
}

function formatOrderTotalVnd(
  value: OrderSummaryRecord["orderTotalVnd"],
): string {
  if (value === null || value === undefined) return "0";
  if (
    typeof value === "object" &&
    "toFixed" in value &&
    typeof (value as { toFixed?: unknown }).toFixed === "function"
  ) {
    return (value as { toFixed(digits: number): string }).toFixed(0);
  }
  if (typeof value === "number") return value.toFixed(0);
  return value.toString();
}

function toCoordinatorOrder(order: OrderRecord): CoordinatorOrderResponse {
  let orderTotal = 0n;
  const mappedItems: CoordinatorOrderItemResponse[] = order.items.map((item) => {
    const lineTotal = calculateLineTotalVnd(
      item.unitPriceVndSnapshot,
      item.quantity,
    );
    orderTotal += lineTotal;
    return {
      id: item.id,
      product_id: item.productId,
      product_code_snapshot: item.productCodeSnapshot,
      product_name_snapshot: item.productNameSnapshot,
      unit_snapshot: item.unitSnapshot,
      quantity: item.quantity,
      unit_price_vnd_snapshot: item.unitPriceVndSnapshot.toString(10),
      unit_weight_kg_snapshot: formatWeightKg(item.unitWeightKgSnapshot),
      line_total_vnd: lineTotal.toString(10),
    };
  });

  return {
    id: order.id,
    can_edit_contact: canEditContact(order),
    order_code: order.orderCode,
    recipient_name: order.recipientName,
    delivery_address: order.deliveryAddress,
    recipient_phone: order.recipientPhone ?? null,
    expected_delivery_at: order.expectedDeliveryAt?.toISOString() ?? null,
    status: order.status,
    created_by: order.createdById,
    confirmed_at: order.confirmedAt ? order.confirmedAt.toISOString() : null,
    cancelled_at: order.cancelledAt ? order.cancelledAt.toISOString() : null,
    created_at: order.createdAt.toISOString(),
    updated_at: order.updatedAt.toISOString(),
    source: order.source ?? null,
    import_batch_id: order.importBatchId ?? null,
    version: order.version ?? 1,
    updated_by: order.updatedById ?? null,
    confirmed_by: order.confirmedById ?? null,
    cancelled_by: order.cancelledById ?? null,
    cancel_reason: order.cancelReason ?? null,
    item_type_count: mappedItems.length,
    order_total_vnd: orderTotal.toString(10),
    items: mappedItems,
  };
}

function toMinimalOrder(order: OrderRecord): MinimalOrderResponse {
  const mappedItems: MinimalOrderItemResponse[] = order.items.map((item) => ({
    product_code_snapshot: item.productCodeSnapshot,
    product_name_snapshot: item.productNameSnapshot,
    unit_snapshot: item.unitSnapshot,
    quantity: item.quantity,
  }));

  return {
    id: order.id,
    order_code: order.orderCode,
    status: order.status,
    item_type_count: mappedItems.length,
    items: mappedItems,
  };
}

export function projectOrderDetail(
  order: OrderRecord,
  role: RoleForProjection,
): OrderDetailResponse {
  if (role === "COORDINATOR") {
    return toCoordinatorOrder(order);
  }
  return toMinimalOrder(order);
}

export function projectOrderListItem(
  order: OrderSummaryRecord,
  role: RoleForProjection,
): OrderListItemResponse {
  if (role === "COORDINATOR") {
    const listItem: CoordinatorOrderListItemResponse = {
      id: order.id,
      order_code: order.orderCode,
      recipient_name: order.recipientName,
      delivery_address: order.deliveryAddress,
      recipient_phone: order.recipientPhone ?? null,
      expected_delivery_at: order.expectedDeliveryAt?.toISOString() ?? null,
      status: order.status,
      created_by: order.createdById,
      confirmed_at: order.confirmedAt?.toISOString() ?? null,
      cancelled_at: order.cancelledAt?.toISOString() ?? null,
      created_at: order.createdAt.toISOString(),
      updated_at: order.updatedAt.toISOString(),
      source: order.source ?? null,
      import_batch_id: order.importBatchId ?? null,
      version: order.version ?? 1,
      updated_by: order.updatedById ?? null,
      confirmed_by: order.confirmedById ?? null,
      cancelled_by: order.cancelledById ?? null,
      cancel_reason: order.cancelReason ?? null,
      item_type_count:
        order.itemTypeCount ??
        ("items" in order && Array.isArray(order.items)
          ? order.items.length
          : 0),
      order_total_vnd: formatOrderTotalVnd(order.orderTotalVnd),
    };
    return listItem;
  }

  const listItem: MinimalOrderListItemResponse = {
    id: order.id,
    order_code: order.orderCode,
    status: order.status,
    item_type_count:
      order.itemTypeCount ??
      ("items" in order && Array.isArray(order.items) ? order.items.length : 0),
  };
  return listItem;
}
