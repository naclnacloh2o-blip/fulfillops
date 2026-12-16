import { request } from "../../shared/api/client";

export type AlertStatus = "OPEN" | "ACKNOWLEDGED" | "RESOLVED";
export type AlertSeverity = "MEDIUM" | "HIGH" | "CRITICAL";
export type AlertRuleCode =
  | "ORDER_ALLOCATION_SHORTAGE"
  | "TASK_BLOCKED"
  | "TASK_OVERDUE"
  | "TRIP_DEPARTURE_OVERDUE"
  | "ORDER_DELIVERY_OVERDUE"
  | "DELIVERY_FAILED_OR_PARTIAL"
  | "TRANSPORT_DATA_MISSING";
export type RecommendationType =
  "ALLOCATION_REPLACEMENT" | "TRIP_REASSIGNMENT" | "DELIVERY_RECOVERY";
export type RecommendationStatus =
  "READY" | "NO_FEASIBLE_OPTION" | "APPROVED" | "REJECTED" | "STALE";

export interface Page<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
}

export interface OperationalAlert {
  id: string;
  rule_code: AlertRuleCode;
  entity_type: "WAREHOUSE_TASK" | "TRIP" | "ORDER" | "ALLOCATION";
  entity_id: string;
  severity: AlertSeverity;
  status: AlertStatus;
  evidence: Record<string, string | number | boolean | null>;
  first_detected_at: string;
  last_detected_at: string;
  acknowledged_by: string | null;
  acknowledged_at: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  resolution_reason: string | null;
  previous_occurrence_id: string | null;
  version: number;
}

export interface UserNotification {
  id: string;
  created_at: string;
  read_at: string | null;
  alert: Pick<
    OperationalAlert,
    | "id"
    | "rule_code"
    | "entity_type"
    | "entity_id"
    | "severity"
    | "status"
    | "first_detected_at"
  >;
}

export interface RecommendationCandidate {
  id: string;
  rank: number;
  feasible: true;
  hard_constraints: { code: string; passed: true; detail: string }[];
  rank_components: Record<string, string | number>;
  canonical_signature: string;
  proposed_changes: Record<string, unknown> & { type: RecommendationType };
}

export interface Recommendation {
  id: string;
  alert_id: string | null;
  type: RecommendationType;
  target_id: string;
  status: RecommendationStatus;
  input_versions: { entity_type: string; entity_id: string; version: number }[];
  generated_at: string;
  no_feasible_reasons: { code: string; entity_id?: string }[];
  candidates: RecommendationCandidate[];
  decided_by: string | null;
  decided_at: string | null;
  decision_reason: string | null;
  version: number;
}

export interface DashboardMetric {
  code: string;
  numerator: string;
  denominator: string;
  value: string | null;
  unit: "count" | "seconds" | "ratio";
  drill_down_url: string;
}

export interface OperationsDashboard {
  from: string;
  to: string;
  timezone: "UTC";
  generated_at: string;
  metrics: DashboardMetric[];
}

export interface EligibleReturnLine {
  allocation_item_id: string;
  product_code: string;
  product_name: string;
  issued_quantity: number;
  delivered_quantity: number;
  returned_quantity: number;
  returnable_quantity: number;
}

export interface EligibleReturn {
  allocation_id: string;
  order_code: string;
  warehouse_id: string;
  warehouse_code: string;
  trip_code: string;
  lines: EligibleReturnLine[];
}

export interface ReturnReceipt {
  id: string;
  allocation_id: string;
  warehouse_id: string;
  status: "CONFIRMED";
  lines: {
    id: string;
    allocation_item_id: string;
    quantity: number;
    product_code: string;
  }[];
  reason: string | null;
  confirmed_by: string;
  confirmed_at: string;
  version: number;
}

function query(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") search.set(key, String(value));
  });
  const value = search.toString();
  return value ? `?${value}` : "";
}

export const controlApi = {
  evaluateAlerts: (evaluationInstant?: string) =>
    request<{
      evaluated_at: string;
      opened_count: number;
      refreshed_count: number;
      auto_resolved_count: number;
    }>("/api/control/alerts/evaluate", {
      method: "POST",
      body: JSON.stringify(
        evaluationInstant ? { evaluation_instant: evaluationInstant } : {},
      ),
    }),
  listAlerts: (params: {
    status?: string;
    severity?: string;
    rule_code?: string;
    entity_type?: string;
    entity_id?: string;
    page?: number;
    page_size?: number;
  }) => request<Page<OperationalAlert>>(`/api/control/alerts${query(params)}`),
  listNotifications: (page = 1, pageSize = 20) =>
    request<
      Page<UserNotification> & {
        unread_count: number;
      }
    >(
      `/api/control/notifications${query({
        page,
        page_size: pageSize,
      })}`,
    ),
  markNotificationRead: (id: string) =>
    request<UserNotification>(
      `/api/control/notifications/${encodeURIComponent(id)}/read`,
      { method: "PATCH" },
    ),
  markAllNotificationsRead: () =>
    request<{ updated_count: number }>("/api/control/notifications/read-all", {
      method: "POST",
    }),
  updateAlert: (
    id: string,
    payload: {
      expected_version: number;
      action: "ACKNOWLEDGE" | "RESOLVE";
      reason: string;
    },
  ) =>
    request<OperationalAlert>(`/api/control/alerts/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  createRecommendation: (payload: {
    alert_id?: string;
    type: RecommendationType;
    target_id: string;
    scheduled_start_at?: string;
    scheduled_end_at?: string;
    destination_trip_id?: string;
  }) =>
    request<Recommendation>("/api/control/recommendations", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  listRecommendations: (params: {
    target_id?: string;
    page?: number;
    page_size?: number;
  }) =>
    request<Page<Recommendation>>(
      `/api/control/recommendations${query(params)}`,
    ),
  getRecommendation: (id: string) =>
    request<Recommendation>(
      `/api/control/recommendations/${encodeURIComponent(id)}`,
    ),
  approveRecommendation: (
    id: string,
    payload: { expected_version: number; candidate_id: string; reason: string },
  ) =>
    request<{ recommendation: Recommendation; result: unknown }>(
      `/api/control/recommendations/${encodeURIComponent(id)}/approve`,
      { method: "POST", body: JSON.stringify(payload) },
    ),
  rejectRecommendation: (
    id: string,
    payload: { expected_version: number; reason: string },
  ) =>
    request<Recommendation>(
      `/api/control/recommendations/${encodeURIComponent(id)}/reject`,
      { method: "POST", body: JSON.stringify(payload) },
    ),
  dashboard: (from: string, to: string) =>
    request<OperationsDashboard>(
      `/api/control/dashboard${query({ from, to })}`,
    ),
  dashboardRecords: (code: string, from: string, to: string) =>
    request<{
      code: string;
      from: string;
      to: string;
      numerator_ids: string[];
      denominator_ids: string[];
    }>(
      `/api/control/dashboard/${encodeURIComponent(code)}/records${query({ from, to })}`,
    ),
  eligibleReturns: () =>
    request<{ items: EligibleReturn[] }>("/api/control/returns/eligible"),
  confirmReturn: (
    idempotencyKey: string,
    payload: {
      allocation_id: string;
      lines: { allocation_item_id: string; quantity: number }[];
      reason: string;
    },
  ) =>
    request<ReturnReceipt>("/api/control/returns", {
      method: "POST",
      headers: { "Idempotency-Key": idempotencyKey },
      body: JSON.stringify(payload),
    }),
};
