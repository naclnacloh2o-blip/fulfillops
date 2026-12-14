import { request } from "../../shared/api/client";

export interface ReconciliationLine {
  order_item_id: string;
  product_id: string;
  product_code: string;
  product_name: string;
  ordered_quantity: number;
  delivered_quantity: number;
  missing_quantity: number;
  supplemental_in_process_quantity: number;
  supplemental_available_quantity: number;
}

export interface ReconciliationOrder {
  order_id: string;
  order_code: string;
  order_status: string;
  fulfillment_outcome: "OPEN" | "DELIVERED" | "CLOSED_SHORT";
  closed_short_at: string | null;
  items: ReconciliationLine[];
  lots: Array<{
    allocation_id: string;
    origin_allocation_id: string | null;
    warehouse_id: string;
    warehouse_code: string;
    status: string;
    shipment: { tracking_code: string } | null;
    lines: Array<{
      allocation_item_id: string;
      order_item_id: string;
      product_code: string;
      allocated_quantity: number;
      delivered_quantity: number;
      returned_eligible_quantity: number;
      returned_damaged_quantity: number;
      returned_total_quantity: number;
      return_receipts: Array<{
        return_receipt_id: string;
        eligible_quantity: number;
        damaged_quantity: number;
        damage_reason: string | null;
        confirmed_at: string;
      }>;
      lost_quantity: number;
      warehouse_held_quantity: number;
      in_transit_quantity: number;
      outside_warehouse_quantity: number;
    }>;
  }>;
}

export interface EligibleReturn {
  delivery_attempt_id: string;
  allocation_id: string;
  tracking_code?: string;
  order_code: string;
  warehouse_code: string;
  lines: Array<{
    allocation_item_id: string;
    product_code: string;
    product_name: string;
    outstanding_quantity: number;
  }>;
}

export interface DeliveryResult {
  delivery_attempt_id: string;
  shipment_status: string;
  outcome: "DELIVERED" | "PARTIAL" | "FAILED";
  reported_at: string;
}

function commandKey() {
  return globalThis.crypto.randomUUID();
}

export const reconciliationApi = {
  recordResult: (
    shipmentId: string,
    lines: Array<{
      allocation_item_id: string;
      delivered_quantity: number;
      reason?: string;
    }>,
  ) =>
    request<DeliveryResult>(
      `/api/reconciliation/shipments/${encodeURIComponent(shipmentId)}/results`,
      {
        method: "POST",
        headers: { "Idempotency-Key": commandKey() },
        body: JSON.stringify({ lines }),
      },
    ),
  eligibleReturns: () =>
    request<{ items: EligibleReturn[] }>(
      "/api/reconciliation/returns/eligible",
    ),
  recordReturn: (payload: {
    delivery_attempt_id: string;
    lines: Array<{
      allocation_item_id: string;
      eligible_quantity: number;
      damaged_quantity: number;
      damage_reason?: string;
    }>;
    reason?: string;
  }, key: string) =>
    request<{ return_receipt_id: string }>("/api/reconciliation/returns", {
      method: "POST",
      headers: { "Idempotency-Key": key },
      body: JSON.stringify(payload),
    }),
  order: (id: string) =>
    request<ReconciliationOrder>(
      `/api/reconciliation/orders/${encodeURIComponent(id)}`,
    ),
  supplement: (
    orderId: string,
    payload: {
      warehouse_id: string;
      lines: Array<{ order_item_id: string; quantity: number }>;
      reason: string;
    },
  ) =>
    request<{ allocation_id: string; status: "HELD" }>(
      `/api/reconciliation/orders/${encodeURIComponent(orderId)}/supplements`,
      { method: "POST", body: JSON.stringify(payload) },
    ),
  cancelSupplement: (orderId: string, allocationId: string, reason: string) =>
    request<ReconciliationOrder>(
      `/api/reconciliation/orders/${encodeURIComponent(orderId)}/supplements/${encodeURIComponent(allocationId)}/cancel`,
      { method: "POST", body: JSON.stringify({ reason }) },
    ),
  closeShort: (
    orderId: string,
    payload: {
      reason: string;
      losses?: Array<{
        allocation_item_id: string;
        quantity: number;
        reason: string;
        evidence: string;
      }>;
    },
  ) =>
    request<ReconciliationOrder>(
      `/api/reconciliation/orders/${encodeURIComponent(orderId)}/close-short`,
      { method: "POST", body: JSON.stringify(payload) },
    ),
};
