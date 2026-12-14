import { request } from "../../shared/api/client";

export type TripStatus =
  "DRAFT" | "READY" | "IN_TRANSIT" | "COMPLETED" | "CANCELLED";
export type DeliveryOutcome = "FULL" | "PARTIAL" | "FAILED";

export interface BusyInterval {
  trip_id: string;
  scheduled_start_at: string;
  scheduled_end_at: string;
  status: TripStatus;
}

export interface Vehicle {
  id: string;
  vehicle_code: string;
  plate_number: string;
  max_payload_grams: string;
  active: boolean;
  version: number;
  busy_intervals: BusyInterval[];
}

export interface Driver {
  id: string;
  full_name: string;
  username: string;
  license_number: string | null;
  active: boolean;
  version: number;
  busy_intervals: BusyInterval[];
}

export interface EligibleAllocationItem {
  id: string;
  product_code: string;
  product_name: string;
  quantity: number;
  unit: string;
  unit_weight_grams: string | null;
}

export interface EligibleAllocation {
  id: string;
  order_id: string;
  order_code: string;
  warehouse_id: string;
  warehouse_code: string;
  items: EligibleAllocationItem[];
}

export interface TripItem {
  id: string;
  product_code: string;
  product_name: string;
  unit: string;
  quantity: number;
  delivered_quantity: number;
  remaining_quantity: number;
  last_outcome: DeliveryOutcome | null;
  last_reason: string | null;
}

export interface TripAllocation {
  id: string;
  order_id: string;
  order_code: string;
  recipient_name: string;
  recipient_phone: string | null;
  delivery_address: string;
  expected_delivery_at: string | null;
  items: TripItem[];
}

export interface Trip {
  id: string;
  trip_code: string;
  warehouse_id: string;
  warehouse_code: string;
  driver_user_id: string;
  driver_name: string;
  vehicle_id: string;
  vehicle_code: string;
  plate_number: string;
  max_payload_grams: string;
  payload_grams: string;
  scheduled_start_at: string;
  scheduled_end_at: string;
  status: TripStatus;
  version: number;
  started_at: string | null;
  completed_at: string | null;
  allocations: TripAllocation[];
}

export interface TripInput {
  warehouse_id: string;
  driver_user_id: string;
  vehicle_id: string;
  scheduled_start_at: string;
  scheduled_end_at: string;
  allocation_ids: string[];
}

function query(params: Record<string, string | undefined>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value) search.set(key, value);
  });
  const encoded = search.toString();
  return encoded ? `?${encoded}` : "";
}

export const transportApi = {
  resources: () =>
    request<{ vehicles: Vehicle[]; drivers: Driver[] }>(
      "/api/transport/resources",
    ),
  createVehicle: (payload: {
    vehicle_code: string;
    plate_number: string;
    max_payload_grams: string;
  }) =>
    request<Vehicle>("/api/transport/vehicles", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateVehicle: (
    id: string,
    payload: {
      expected_version: number;
      vehicle_code?: string;
      plate_number?: string;
      max_payload_grams?: string;
      active?: boolean;
    },
  ) =>
    request<Vehicle>(`/api/transport/vehicles/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  updateDriver: (
    id: string,
    payload: {
      expected_version: number;
      license_number?: string | null;
      active?: boolean;
    },
  ) =>
    request<Driver>(`/api/transport/drivers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  eligibleAllocations: (warehouseId: string, tripId?: string) =>
    request<{ items: EligibleAllocation[] }>(
      `/api/transport/eligible-allocations${query({ warehouse_id: warehouseId, trip_id: tripId })}`,
    ),
  listTrips: (
    params: {
      status?: string;
      warehouse_id?: string;
      scheduled_from?: string;
      scheduled_to?: string;
    } = {},
  ) => request<{ items: Trip[] }>(`/api/transport/trips${query(params)}`),
  getTrip: (id: string) =>
    request<Trip>(`/api/transport/trips/${encodeURIComponent(id)}`),
  createTrip: (payload: TripInput) =>
    request<Trip>("/api/transport/trips", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateTrip: (id: string, payload: TripInput & { expected_version: number }) =>
    request<Trip>(`/api/transport/trips/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  readyTrip: (id: string, expectedVersion: number) =>
    request<Trip>(`/api/transport/trips/${encodeURIComponent(id)}/ready`, {
      method: "POST",
      body: JSON.stringify({ expected_version: expectedVersion }),
    }),
  cancelTrip: (id: string, expectedVersion: number, reason: string) =>
    request<Trip>(`/api/transport/trips/${encodeURIComponent(id)}/cancel`, {
      method: "POST",
      body: JSON.stringify({ expected_version: expectedVersion, reason }),
    }),
  startTrip: (id: string, expectedVersion: number) =>
    request<Trip>(`/api/transport/trips/${encodeURIComponent(id)}/start`, {
      method: "POST",
      body: JSON.stringify({ expected_version: expectedVersion }),
    }),
  reportDelivery: (
    id: string,
    idempotencyKey: string,
    payload: {
      allocation_id: string;
      lines: {
        allocation_item_id: string;
        outcome: DeliveryOutcome;
        delivered_quantity: number;
        reason?: string;
      }[];
    },
  ) =>
    request<{ attempt_id: string; trip: Trip }>(
      `/api/transport/trips/${encodeURIComponent(id)}/delivery-attempts`,
      {
        method: "POST",
        headers: { "Idempotency-Key": idempotencyKey },
        body: JSON.stringify(payload),
      },
    ),
  completeTrip: (id: string, expectedVersion: number) =>
    request<Trip>(`/api/transport/trips/${encodeURIComponent(id)}/complete`, {
      method: "POST",
      body: JSON.stringify({ expected_version: expectedVersion }),
    }),
};
