import { request } from "../../shared/api/client";

export interface Page<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
}

export interface EligibleAllocationLine {
  allocation_item_id: string;
  order_item_id: string;
  product_code: string;
  product_name: string;
  unit: string;
  quantity: number;
}

export interface EligibleAllocation {
  id: string;
  allocation_id: string;
  order_id: string;
  order_code: string;
  order_expected_delivery_at: string | null;
  warehouse_id: string;
  warehouse_code: string;
  issued_at: string | null;
  lines: EligibleAllocationLine[];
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

export type ShipmentStatus =
  | "DRAFT"
  | "HANDED_OVER"
  | "RESULT_RECORDED"
  | "CANCELLED";

export interface ShipmentLine {
  allocation_item_id: string;
  order_item_id: string;
  product_code: string;
  product_name: string;
  unit: string;
  quantity: number;
}

export interface ShipmentAuditEntry {
  action: string;
  actor_id: string | null;
  reason: string | null;
  created_at: string;
}

export interface CarrierShipment {
  recipient_phone?: string | null;
  delivery_address?: string;
  id: string;
  tracking_code: string;
  allocation_id: string;
  order_id: string;
  order_code: string;
  warehouse_id: string;
  warehouse_code: string;
  carrier_id: string;
  carrier_code: string;
  carrier_name: string;
  status: ShipmentStatus;
  delivery_note: string | null;
  version: number;
  created_at: string;
  handover_due_at: string;
  handover_overdue: boolean;
  evaluation_instant: string;
  order_expected_delivery_at: string | null;
  handed_over_at: string | null;
  demo: true;
  lines: ShipmentLine[];
  audit?: ShipmentAuditEntry[];
}

function buildQuery(
  values: Record<string, string | number | boolean | undefined>,
) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}

function idempotencyKey() {
  return globalThis.crypto.randomUUID();
}

export const carrierShipmentApi = {
  eligibleAllocations: (
    filters: { q?: string; page?: number; page_size?: number } = {},
  ) =>
    request<Page<EligibleAllocation>>(
      `/api/carrier-demo/eligible-allocations${buildQuery({
        page: filters.page ?? 1,
        page_size: filters.page_size ?? 100,
        q: filters.q,
      })}`,
    ),
  eligibleCarriers: (handoverDueAt: string) =>
    request<
      Page<CarrierChoice> & {
        eligible_total: number;
        ineligible_total: number;
        overall_reason?: string;
        business_date: string;
      }
    >(
      `/api/carrier-demo/carriers/eligible${buildQuery({
        handover_due_at: handoverDueAt,
        page: 1,
        page_size: 100,
      })}`,
    ),
  listShipments: (filters: Record<string, string> = {}) =>
    request<Page<CarrierShipment>>(
      `/api/carrier-demo/shipments${buildQuery({
        page: 1,
        page_size: 100,
        ...filters,
      })}`,
    ),
  getShipment: (id: string) =>
    request<CarrierShipment>(
      `/api/carrier-demo/shipments/${encodeURIComponent(id)}`,
    ),
  createShipment: (payload: {
    allocation_id: string;
    carrier_id: string;
    handover_due_at: string;
    delivery_note?: string | null;
  }) =>
    request<CarrierShipment>("/api/carrier-demo/shipments", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey() },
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
    request<CarrierShipment>(
      `/api/carrier-demo/shipments/${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify(payload),
      },
    ),
  cancelShipment: (id: string, expected_version: number, reason: string) =>
    request<CarrierShipment>(
      `/api/carrier-demo/shipments/${encodeURIComponent(id)}/cancel`,
      {
        method: "POST",
        body: JSON.stringify({ expected_version, reason }),
      },
    ),
  handover: (
    id: string,
    payload: {
      expected_version: number;
      lines: { allocation_item_id: string; actual_quantity: number }[];
      evidence: string;
    },
  ) =>
    request<CarrierShipment>(
      `/api/carrier-demo/shipments/${encodeURIComponent(id)}/handover`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    ),
  rejectHandover: (
    id: string,
    payload: {
      expected_version: number;
      reason: string;
      lines: { allocation_item_id: string; actual_quantity: number }[];
    },
  ) =>
    request<CarrierShipment>(
      `/api/carrier-demo/shipments/${encodeURIComponent(id)}/handover-rejections`,
      {
        method: "POST",
        body: JSON.stringify(payload),
      },
    ),
};
