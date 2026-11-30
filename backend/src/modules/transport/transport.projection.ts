import type { Prisma } from "../../generated/prisma/client";

export const TRIP_INCLUDE = {
  warehouse: { select: { warehouseCode: true } },
  driver: { select: { fullName: true, username: true } },
  vehicle: true,
  allocations: {
    where: { removedAt: null },
    orderBy: [{ addedAt: "asc" }, { id: "asc" }],
    include: {
      allocation: {
        include: {
          order: {
            select: {
              id: true,
              orderCode: true,
              recipientName: true,
              recipientPhone: true,
              deliveryAddress: true,
              expectedDeliveryAt: true,
            },
          },
          items: {
            orderBy: [{ id: "asc" }],
            include: {
              orderItem: true,
              deliveryResultLines: {
                include: { attempt: { select: { sequence: true } } },
                orderBy: [{ attempt: { sequence: "asc" } }, { id: "asc" }],
              },
            },
          },
        },
      },
    },
  },
} satisfies Prisma.TripInclude;

export type TripRecord = Prisma.TripGetPayload<{
  include: typeof TRIP_INCLUDE;
}>;

export function weightGrams(
  value: { toString(): string } | null,
): bigint | null {
  if (value === null) return null;
  const text = value.toString();
  const [whole, fraction = ""] = text.split(".");
  if (!/^\d+$/.test(whole) || !/^\d*$/.test(fraction) || fraction.length > 3)
    return null;
  return BigInt(whole) * 1000n + BigInt((fraction + "000").slice(0, 3));
}

export function tripPayloadGrams(row: TripRecord): bigint {
  let total = 0n;
  for (const membership of row.allocations) {
    for (const item of membership.allocation.items) {
      const grams = weightGrams(item.orderItem.unitWeightKgSnapshot);
      if (grams !== null) total += grams * BigInt(item.quantity);
    }
  }
  return total;
}

export function projectTrip(row: TripRecord) {
  return {
    id: row.id,
    trip_code: row.tripCode,
    warehouse_id: row.warehouseId,
    warehouse_code: row.warehouse.warehouseCode,
    driver_user_id: row.driverUserId,
    driver_name: row.driver.fullName ?? row.driver.username,
    vehicle_id: row.vehicleId,
    vehicle_code: row.vehicle.vehicleCode,
    plate_number: row.vehicle.plateNumber,
    max_payload_grams: row.vehicle.maxPayloadGrams.toString(10),
    payload_grams: tripPayloadGrams(row).toString(10),
    scheduled_start_at: row.scheduledStartAt.toISOString(),
    scheduled_end_at: row.scheduledEndAt.toISOString(),
    status: row.status,
    version: row.version,
    started_at: row.startedAt?.toISOString() ?? null,
    completed_at: row.completedAt?.toISOString() ?? null,
    allocations: row.allocations.map(({ allocation }) => ({
      id: allocation.id,
      order_id: allocation.orderId,
      order_code: allocation.order.orderCode,
      recipient_name: allocation.order.recipientName,
      recipient_phone: allocation.order.recipientPhone,
      delivery_address: allocation.order.deliveryAddress,
      expected_delivery_at:
        allocation.order.expectedDeliveryAt?.toISOString() ?? null,
      items: allocation.items.map((item) => {
        const delivered = item.deliveryResultLines.reduce(
          (sum, line) => sum + line.deliveredQuantity,
          0,
        );
        const last = item.deliveryResultLines.at(-1);
        return {
          id: item.id,
          product_code: item.orderItem.productCodeSnapshot,
          product_name: item.orderItem.productNameSnapshot,
          unit: item.orderItem.unitSnapshot,
          quantity: item.quantity,
          delivered_quantity: delivered,
          remaining_quantity: item.quantity - delivered,
          last_outcome: last?.outcome ?? null,
          last_reason: last?.reason ?? null,
        };
      }),
    })),
  };
}
