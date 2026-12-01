import type { Prisma } from "../../generated/prisma/client";
import { projectOrderDetail } from "./orders.projection";
import { apiError } from "../auth/api-error";

export const carrierOrderInclude = {
  items: { orderBy: [{ productCodeSnapshot: "asc" }, { id: "asc" }] },
  allocations: {
    where: { status: { not: "CANCELLED" } },
    orderBy: { id: "asc" },
    include: {
      warehouse: { select: { warehouseCode: true } },
      task: { select: { id: true, status: true } },
      shipments: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: { carrier: { select: { name: true } } },
      },
      deliveryAttempts: {
        orderBy: [{ reportedAt: "asc" }, { sequence: "asc" }, { id: "asc" }],
        include: { lines: true },
      },
      returnReceipts: {
        orderBy: [{ confirmedAt: "asc" }, { id: "asc" }],
        include: { lines: true },
      },
      tripMemberships: {
        include: {
          trip: {
            select: { id: true, tripCode: true, startedAt: true, status: true },
          },
        },
      },
      items: true,
    },
  },
} satisfies Prisma.OrderInclude;

export type CarrierOrder = Prisma.OrderGetPayload<{
  include: typeof carrierOrderInclude;
}>;

export function replacementQuantities(
  items: { id: string; quantity: number }[],
  allocations: {
    status: string;
    originAllocationId: string | null;
    recallCompletedAt: Date | null;
    items: { orderItemId: string; quantity: number }[];
  }[],
) {
  const roots = allocations.filter(
    (allocation) =>
      !allocation.originAllocationId && allocation.status !== "CANCELLED",
  );
  if (!roots.some((allocation) => allocation.recallCompletedAt))
    return new Map<string, number>();
  const quantities = new Map(items.map((item) => [item.id, item.quantity]));
  for (const lot of roots.filter(
    (allocation) => !allocation.recallCompletedAt,
  )) {
    for (const line of lot.items) {
      quantities.set(
        line.orderItemId,
        (quantities.get(line.orderItemId) ?? 0) - line.quantity,
      );
    }
  }
  return quantities;
}

export function lotBalances(lot: CarrierOrder["allocations"][number]) {
  const shipment = lot.shipments.find((row) => row.status !== "CANCELLED");
  const dispatched =
    lot.deliveryAttempts.some((attempt) => attempt.tripId !== null) ||
    lot.tripMemberships.some((membership) => {
      const start = membership.trip.startedAt;
      return (
        start &&
        membership.addedAt <= start &&
        (!membership.removedAt || membership.removedAt >= start)
      );
    });
  return lot.items.map((item) => {
    const results = lot.deliveryAttempts.flatMap((attempt) =>
      attempt.lines.filter((line) => line.allocationItemId === item.id),
    );
    const returns = lot.returnReceipts.flatMap((receipt) =>
      receipt.lines.filter((line) => line.allocationItemId === item.id),
    );
    const delivered = results.reduce(
      (sum, line) => sum + line.deliveredQuantity,
      0,
    );
    const eligible = returns.reduce((sum, line) => sum + line.quantity, 0);
    const ineligible = returns.reduce(
      (sum, line) => sum + line.notEligibleQuantity,
      0,
    );
    const missingAtRecall = returns.reduce(
      (sum, line) => sum + line.missingQuantity,
      0,
    );
    const remaining =
      item.quantity - delivered - eligible - ineligible - missingAtRecall;
    if (remaining < 0)
      throw apiError(
        409,
        "DELIVERY_TOTAL_INCONSISTENT",
        "Số lượng giao hoặc hoàn cần đối soát.",
      );
    return {
      item,
      shipment,
      dispatched,
      delivered,
      eligible,
      ineligible,
      remaining,
      failed:
        shipment?.status === "RESULT_RECORDED" &&
        results.some((line) => line.outcome !== "FULL")
          ? remaining
          : 0,
      recalling:
        lot.recallRequestedAt && !lot.recallCompletedAt ? remaining : 0,
      waiting:
        lot.status === "ISSUED" &&
        !lot.recallRequestedAt &&
        !dispatched &&
        (!shipment || shipment.status === "DRAFT")
          ? item.quantity
          : 0,
      delivering: shipment?.status === "HANDED_OVER" ? item.quantity : 0,
    };
  });
}

export function carrierProgress(order: CarrierOrder, now: Date) {
  const lots = order.allocations.map((lot) => ({
    lot,
    lines: lotBalances(lot),
  }));
  const replaceable = replacementQuantities(order.items, order.allocations);
  const items = order.items.map((item) => {
    const progress = {
      ordered_quantity: item.quantity,
      allocated_quantity: 0,
      issued_quantity: 0,
      awaiting_handover_quantity: 0,
      recall_pending_quantity: 0,
      replacement_quantity: order.closedShortAt
        ? 0
        : Math.max(0, replaceable.get(item.id) ?? 0),
      delivering_quantity: 0,
      delivered_quantity: 0,
      missing_quantity: 0,
      failed_quantity: 0,
      eligible_returned_quantity: 0,
      ineligible_returned_quantity: 0,
    };
    for (const { lot, lines } of lots) {
      for (const line of lines.filter(
        (line) => line.item.orderItemId === item.id,
      )) {
        if (!lot.originAllocationId && !lot.recallCompletedAt) {
          progress.allocated_quantity += line.item.quantity;
          if (lot.status === "ISSUED")
            progress.issued_quantity += line.item.quantity;
        }
        progress.awaiting_handover_quantity += line.waiting;
        progress.recall_pending_quantity += line.recalling;
        progress.delivering_quantity += line.delivering;
        progress.delivered_quantity += line.delivered;
        progress.failed_quantity += order.closedShortAt ? 0 : line.failed;
        progress.eligible_returned_quantity += line.eligible;
        progress.ineligible_returned_quantity += line.ineligible;
      }
    }
    progress.missing_quantity = item.quantity - progress.delivered_quantity;
    if (progress.missing_quantity < 0)
      throw apiError(
        409,
        "DELIVERY_TOTAL_INCONSISTENT",
        "Số lượng đã giao vượt số lượng đặt.",
      );
    return { id: item.id, delivery_progress: progress };
  });
  const shortItemCount = items.filter(
    (item) => item.delivery_progress.missing_quantity > 0,
  ).length;
  const outcome = order.closedShortAt
    ? "CLOSED_SHORT"
    : order.status === "CANCELLED"
      ? "CANCELLED"
      : shortItemCount === 0 && items.length
        ? "DELIVERED"
        : "OPEN";
  const deadline = !order.expectedDeliveryAt
    ? "UNSET"
    : outcome !== "OPEN"
      ? "RESOLVED"
      : now > order.expectedDeliveryAt
        ? "OVERDUE"
        : "ON_TIME";
  return {
    summary: {
      evaluation_instant: now.toISOString(),
      fulfillment_outcome: outcome,
      closed_short_at: order.closedShortAt?.toISOString() ?? null,
      delivery_overdue: deadline === "OVERDUE",
      delivery_deadline_status: deadline,
      short_item_count: shortItemCount,
      has_pending_recall: items.some(
        (item) => item.delivery_progress.recall_pending_quantity > 0,
      ),
      has_unresolved_failure: items.some(
        (item) => item.delivery_progress.failed_quantity > 0,
      ),
    },
    items,
    allocations: lots.map(({ lot, lines }) => ({
      id: lot.id,
      warehouse_id: lot.warehouseId,
      warehouse_code: lot.warehouse.warehouseCode,
      status: lot.status,
      task_id: lot.task?.id ?? null,
      retry_no: lot.retryNo,
      recall_requested_at: lot.recallRequestedAt?.toISOString() ?? null,
      recall_completed_at: lot.recallCompletedAt?.toISOString() ?? null,
      root_allocation_id: lot.originAllocationId ?? lot.id,
      lines: lines.map((line) => ({
        allocation_item_id: line.item.id,
        order_item_id: line.item.orderItemId,
        quantity: line.item.quantity,
        delivered_quantity: line.delivered,
        eligible_returned_quantity: line.eligible,
        ineligible_returned_quantity: line.ineligible,
        recall_pending_quantity: line.recalling,
        unreconciled_quantity: order.closedShortAt ? 0 : line.failed,
        carrier_custody_quantity: order.closedShortAt
          ? 0
          : line.delivering + line.failed,
      })),
      shipments: lot.shipments.map((s) => ({
        id: s.id,
        tracking_code: s.trackingCode,
        status: s.status,
        carrier_name: s.carrier.name,
        handed_over_at: s.handedOverAt?.toISOString() ?? null,
        handover_due_at: s.handoverDueAt.toISOString(),
      })),
      attempts: lot.deliveryAttempts.map((attempt) => ({
        id: attempt.id,
        source: attempt.source,
        carrier_shipment_id: attempt.carrierShipmentId,
        trip_id: attempt.tripId,
        reported_at: attempt.reportedAt.toISOString(),
        lines: attempt.lines.map((l) => ({
          allocation_item_id: l.allocationItemId,
          outcome: l.outcome,
          delivered_quantity: l.deliveredQuantity,
          reason: l.reason,
        })),
      })),
      receipts: lot.returnReceipts.map((r) => ({
        id: r.id,
        delivery_attempt_id: r.deliveryAttemptId,
        pre_handover_recall: r.preHandoverRecall,
        confirmed_at: r.confirmedAt.toISOString(),
        lines: r.lines.map((l) => ({
          allocation_item_id: l.allocationItemId,
          eligible_quantity: l.quantity,
          not_eligible_quantity: l.notEligibleQuantity,
          condition_reason: l.conditionReason,
          missing_quantity: l.missingQuantity,
          evidence: l.evidence,
        })),
      })),
    })),
    lots,
  };
}

export function carrierOrderDetail(order: CarrierOrder, now: Date) {
  const detail = projectOrderDetail(order, "COORDINATOR");
  const progress = carrierProgress(order, now);
  return {
    ...detail,
    ...progress.summary,
    items: detail.items.map((item, index) => ({
      ...item,
      delivery_progress: progress.items[index].delivery_progress,
    })),
    allocations: progress.allocations,
  };
}

export async function allocationShortages(
  tx: Prisma.TransactionClient,
  orders: CarrierOrder[],
) {
  const unallocated = orders.filter(
    (order) =>
      order.status === "CONFIRMED" &&
      !order.closedShortAt &&
      !order.allocations.length,
  );
  if (!unallocated.length) return new Map<string, boolean | null>();
  const productIds = [
    ...new Set(
      unallocated.flatMap((order) => order.items.map((item) => item.productId)),
    ),
  ];
  const warehouses = await tx.warehouse.count({ where: { active: true } });
  const stocks = await tx.inventory.findMany({
    where: { warehouse: { active: true }, productId: { in: productIds } },
    select: { productId: true, quantity: true, reservedQuantity: true },
  });
  const byProduct = new Map<string, { available: number; known: number }>();
  for (const stock of stocks) {
    const prior = byProduct.get(stock.productId) ?? { available: 0, known: 0 };
    byProduct.set(stock.productId, {
      available: prior.available + stock.quantity - stock.reservedQuantity,
      known: prior.known + 1,
    });
  }
  return new Map(
    unallocated.map((order) => {
      const missing = order.items.filter(
        (item) =>
          (byProduct.get(item.productId)?.available ?? 0) < item.quantity,
      );
      const shortage = missing.some(
        (item) => (byProduct.get(item.productId)?.known ?? 0) === warehouses,
      )
        ? true
        : missing.length
          ? null
          : false;
      return [order.id, shortage];
    }),
  );
}
