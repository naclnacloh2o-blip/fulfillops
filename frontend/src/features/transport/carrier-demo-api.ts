import { request } from "../../shared/api/client";

export interface Page<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
}
export interface CarrierChoice {
  id: string;
  code: string;
  name: string;
  active: boolean;
  daily_lot_limit: number | null;
  committed_count: number;
  remaining_capacity: number | null;
  eligible: boolean;
  exclusion_reasons: string[];
  business_date: string;
}
export interface EligibleAllocationLine {
  allocation_item_id: string;
  order_item_id?: string;
  product_code: string;
  product_name: string;
  quantity: number;
  unit?: string;
}
export interface EligibleAllocation {
  id: string;
  allocation_id?: string;
  order_id: string;
  order_code: string;
  warehouse_id: string;
  warehouse_code: string;
  issued_at: string;
  lines?: EligibleAllocationLine[];
  items?: EligibleAllocationLine[];
}
export interface ShipmentLine {
  allocation_item_id: string;
  order_item_id?: string;
  product_code: string;
  product_name: string;
  quantity: number;
  actual_quantity?: number;
  delivered_quantity?: number;
  outcome?: "FULL" | "PARTIAL" | "FAILED";
  reason?: string | null;
}
export type ShipmentStatus =
  "DRAFT" | "HANDED_OVER" | "RESULT_RECORDED" | "CANCELLED";
export interface Shipment {
  id: string;
  tracking_code: string;
  allocation_id: string;
  order_id: string;
  order_code: string;
  warehouse_id: string;
  warehouse_code?: string;
  carrier_id: string;
  carrier_code: string;
  carrier_name: string;
  status: ShipmentStatus;
  version: number;
  handover_due_at: string;
  handover_overdue: boolean;
  order_expected_delivery_at: string | null;
  handed_over_at: string | null;
  demo: true;
  lines?: ShipmentLine[];
  result?: unknown;
  audit?: {
    action: string;
    actor_id: string | null;
    reason: string | null;
    created_at: string;
  }[];
}

function query(values: Record<string, string | number | boolean | undefined>) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}
const key = () => globalThis.crypto.randomUUID();

export const carrierDemoApi = {
  eligibleAllocations: () =>
    request<Page<EligibleAllocation>>(
      "/api/carrier-demo/eligible-allocations?page=1&page_size=100",
    ),
  eligibleCarriers: (handoverDueAt: string) =>
    request<
      Page<CarrierChoice> & {
        eligible_total: number;
        ineligible_total: number;
        overall_reason?: string;
      }
    >(
      `/api/carrier-demo/carriers/eligible${query({ handover_due_at: handoverDueAt, page: 1, page_size: 100 })}`,
    ),
  listShipments: (filters: Record<string, string> = {}) =>
    request<Page<Shipment>>(
      `/api/carrier-demo/shipments${query({ page: 1, page_size: 100, ...filters })}`,
    ),
  getShipment: (id: string) =>
    request<Shipment>(`/api/carrier-demo/shipments/${encodeURIComponent(id)}`),
  createShipment: (payload: {
    allocation_id: string;
    carrier_id: string;
    handover_due_at: string;
    delivery_note?: string | null;
  }) =>
    request<Shipment>("/api/carrier-demo/shipments", {
      method: "POST",
      headers: { "Idempotency-Key": key() },
      body: JSON.stringify(payload),
    }),
  updateShipment: (
    id: string,
    payload: {
      expected_version: number;
      carrier_id?: string;
      handover_due_at?: string;
      delivery_note?: string | null;
      reason?: string;
    },
  ) =>
    request<Shipment>(`/api/carrier-demo/shipments/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  cancelShipment: (id: string, expected_version: number, reason: string) =>
    request<Shipment>(
      `/api/carrier-demo/shipments/${encodeURIComponent(id)}/cancel`,
      { method: "POST", body: JSON.stringify({ expected_version, reason }) },
    ),
  recallAllocation: (id: string, reason: string) =>
    request<{
      allocation_id: string;
      recall_requested_at: string;
      cancelled_shipment_id: string | null;
    }>(`/api/carrier-demo/allocations/${encodeURIComponent(id)}/recall`, {
      method: "POST",
      headers: { "Idempotency-Key": key() },
      body: JSON.stringify({ reason }),
    }),
  handover: (
    id: string,
    payload: {
      expected_version: number;
      lines: { allocation_item_id: string; actual_quantity: number }[];
      evidence: string;
    },
  ) =>
    request<Shipment>(
      `/api/carrier-demo/shipments/${encodeURIComponent(id)}/handover`,
      { method: "POST", body: JSON.stringify(payload) },
    ),
  rejectHandover: (
    id: string,
    payload: {
      expected_version: number;
      reason: string;
      lines: { allocation_item_id: string; actual_quantity: number }[];
    },
  ) =>
    request<Shipment>(
      `/api/carrier-demo/shipments/${encodeURIComponent(id)}/handover-rejections`,
      { method: "POST", body: JSON.stringify(payload) },
    ),
  recordResult: (
    id: string,
    expected_version: number,
    scenario: "FULL" | "PARTIAL" | "FAILED" | "DEMO_SPLIT_A",
  ) =>
    request<{ shipment: Shipment; attempt: unknown }>(
      `/api/carrier-demo/shipments/${encodeURIComponent(id)}/simulator/result`,
      {
        method: "POST",
        headers: { "Idempotency-Key": key() },
        body: JSON.stringify({ expected_version, scenario }),
      },
    ),
  expectReturn: (id: string, expected_version: number) =>
    request<unknown>(
      `/api/carrier-demo/shipments/${encodeURIComponent(id)}/simulator/return-expected`,
      {
        method: "POST",
        headers: { "Idempotency-Key": key() },
        body: JSON.stringify({ expected_version }),
      },
    ),
};
