import { request } from "../../shared/api/client";

export type FulfillmentStatus = "HELD" | "ISSUED" | "CANCELLED";
export type TaskStatus =
  | "PENDING"
  | "ASSIGNED"
  | "IN_PROGRESS"
  | "READY"
  | "BLOCKED"
  | "ISSUED"
  | "CANCELLED";
export type TaskAction =
  "assign" | "start" | "ready" | "report" | "resume" | "issue";

export interface FulfillmentItem {
  id: string;
  order_item_id: string;
  product_code: string;
  product_name: string;
  quantity: number;
  unit: string;
}

export interface FulfillmentTask {
  id: string;
  status: TaskStatus;
  assignee_id: string | null;
  assignee_name: string | null;
  version?: number;
  reason: string | null;
}

export interface FulfillmentAllocation {
  id: string;
  order_id: string;
  order_code: string;
  warehouse_id: string;
  warehouse_code: string;
  warehouse_name: string;
  status: FulfillmentStatus;
  items: FulfillmentItem[];
  task: FulfillmentTask;
}

export interface FulfillmentStaff {
  id: string;
  full_name: string;
  email: string;
  warehouse_id: string | null;
}

export interface AllocationPlanLine {
  order_item_id: string;
  warehouse_id: string;
  quantity: number;
}

export const fulfillmentApi = {
  list: (orderId?: string) =>
    request<{ items: FulfillmentAllocation[] }>(
      `/api/fulfillment${orderId ? `?order_id=${encodeURIComponent(orderId)}` : ""}`,
    ),
  listStaff: (query = "") =>
    request<{ items: FulfillmentStaff[] }>(
      `/api/fulfillment/staff${query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ""}`,
    ),
  assignStaffWarehouse: (staffId: string, warehouseId: string) =>
    request<FulfillmentStaff>(
      `/api/fulfillment/staff/${encodeURIComponent(staffId)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ warehouse_id: warehouseId }),
      },
    ),
  approve: (orderId: string, lines: AllocationPlanLine[]) =>
    request<{ items: FulfillmentAllocation[] }>(
      `/api/fulfillment/orders/${encodeURIComponent(orderId)}/approve`,
      { method: "POST", body: JSON.stringify({ lines }) },
    ),
  reassignTask: (taskId: string, payload: { expected_version: number; assignee_id: string; reason: string }) =>
    request<{ task_id: string; version: number }>(
      `/api/fulfillment/tasks/${encodeURIComponent(taskId)}/reassign`,
      { method: "POST", body: JSON.stringify(payload) },
    ),
  updateTask: (
    taskId: string,
    payload: { action: TaskAction; assignee_id?: string; reason?: string },
  ) =>
    request<FulfillmentAllocation>(
      `/api/fulfillment/tasks/${encodeURIComponent(taskId)}`,
      { method: "PATCH", body: JSON.stringify(payload) },
    ),
};
