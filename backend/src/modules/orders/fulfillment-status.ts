import type { Prisma } from "../../generated/prisma/client";

export const outcomeSelect = {
  status: true, closedShortAt: true,
  items: { select: { id: true, quantity: true } },
  allocations: {
    where: { status: { not: "CANCELLED" } },
    select: {
      status: true,
      task: { select: { status: true } },
      shipments: { select: { status: true } },
      tripMemberships: { where: { removedAt: null }, select: { trip: { select: { status: true } } } },
      items: { select: { orderItemId: true, deliveryResultLines: { select: { deliveredQuantity: true, outcome: true } } } },
    },
  },
} satisfies Prisma.OrderSelect;

export function fulfillmentStatus(order: Prisma.OrderGetPayload<{ select: typeof outcomeSelect }>) {
    const activeAllocations = order.allocations;
    const delivered = new Map<string, number>();
    for (const allocation of activeAllocations) {
      for (const item of allocation.items) {
        const quantity = item.deliveryResultLines.reduce((sum, line) => sum + line.deliveredQuantity, 0);
        delivered.set(item.orderItemId, (delivered.get(item.orderItemId) ?? 0) + quantity);
      }
    }
    const items = order.items.map(item => ({
      ordered_quantity: item.quantity, delivered_quantity: delivered.get(item.id) ?? 0,
    }));
    const deliveredTotal = items.reduce(
      (sum, item) => sum + item.delivered_quantity,
      0,
    );
    const hasFailed = activeAllocations.some((allocation) =>
      allocation.items.some((allocated) =>
        allocated.deliveryResultLines.some((line) => line.outcome === "FAILED"),
      ),
    );
    let fulfillment = "UNALLOCATED";
    if (order.status === "CANCELLED") fulfillment = "CANCELLED";
    else if (order.closedShortAt) fulfillment = "CLOSED_SHORT";
    else if (
      items.length > 0 &&
      items.every((item) => item.delivered_quantity === item.ordered_quantity)
    )
      fulfillment = "DELIVERED";
    else if (
      activeAllocations.some((allocation) =>
        allocation.shipments.some((shipment) => shipment.status === "HANDED_OVER") || allocation.tripMemberships.some(
          (membership) => membership.trip.status === "IN_TRANSIT",
        ),
      )
    )
      fulfillment = "IN_TRANSIT";
    else if (deliveredTotal > 0) fulfillment = "PARTIALLY_DELIVERED";
    else if (
      hasFailed ||
      activeAllocations.some(
        (allocation) => allocation.task?.status === "BLOCKED",
      )
    )
      fulfillment = "EXCEPTION";
    else if (
      activeAllocations.length > 0 &&
      activeAllocations.every((allocation) => allocation.task?.status === "READY" || allocation.status === "ISSUED")
    )
      fulfillment = "READY_FOR_TRANSPORT";
    else if (activeAllocations.length > 0) fulfillment = "PREPARING";
    return fulfillment;
}
