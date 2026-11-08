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
  RoleForProjection,
} from "./orders.types";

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
    order_code: order.orderCode,
    recipient_name: order.recipientName,
    delivery_address: order.deliveryAddress,
    status: order.status,
    created_by: order.createdById,
    confirmed_at: order.confirmedAt ? order.confirmedAt.toISOString() : null,
    cancelled_at: order.cancelledAt ? order.cancelledAt.toISOString() : null,
    created_at: order.createdAt.toISOString(),
    updated_at: order.updatedAt.toISOString(),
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
  order: OrderRecord,
  role: RoleForProjection,
): OrderListItemResponse {
  if (role === "COORDINATOR") {
    const full = toCoordinatorOrder(order);
    const listItem: CoordinatorOrderListItemResponse = {
      id: full.id,
      order_code: full.order_code,
      recipient_name: full.recipient_name,
      delivery_address: full.delivery_address,
      status: full.status,
      created_by: full.created_by,
      confirmed_at: full.confirmed_at,
      cancelled_at: full.cancelled_at,
      created_at: full.created_at,
      updated_at: full.updated_at,
      item_type_count: full.item_type_count,
      order_total_vnd: full.order_total_vnd,
    };
    return listItem;
  }

  const minimal = toMinimalOrder(order);
  const listItem: MinimalOrderListItemResponse = {
    id: minimal.id,
    order_code: minimal.order_code,
    status: minimal.status,
    item_type_count: minimal.item_type_count,
  };
  return listItem;
}