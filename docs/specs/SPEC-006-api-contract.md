# SPEC-006 · Hợp đồng API/Response Types

> Hợp đồng của phương án điều hành đã thử nghiệm. Xem [mục lục đặc tả](README.md) để tra API theo phạm vi hiện hành.

- **Version:** `1.0`
- **Status:** Hợp đồng nghiệm thu Sprint 4, đối chiếu [kết quả thực thi](../testing/acceptance-report-sprint-4.md)
- **Nghiệp vụ SSOT:** [SPEC-006](SPEC-006-exceptions-control.md)
- **Hợp đồng phụ thuộc:** [SPEC-004](SPEC-004-warehouse-fulfillment.md), [SPEC-005](SPEC-005-transport.md), [SPEC-005 API](SPEC-005-api-contract.md)

Tài liệu này khóa shape dữ liệu để backend/frontend/test dùng chung. Control Plane không tự viết bảng Allocation/Task/Trip/Delivery; approval dispatch command của module sở hữu và trả projection của module đó.

## 1. Quy ước chung

- Timestamps là ISO-8601 UTC; input time phải có timezone.
- Quantity là integer an toàn dương/không âm theo trường; gram BigInt serialize thành chuỗi chữ số.
- List response là `{items, page, page_size, total}`; `page >= 1`, `1 <= page_size <= 100`.
- Command có optimistic lock nhận `expected_version`.
- Coordinator-only trừ endpoint return dành cho Warehouse Staff đúng kho. Alert/Recommendation evidence không trả phone, address, giá, session metadata.
- Phone/deadline của Order dùng đúng contract `SPEC-005-api-contract`; assigned Driver chỉ nhận qua scoped Trip projection.

## 2. Alert

```ts
type AlertRuleCode =
  | "ORDER_ALLOCATION_SHORTAGE"
  | "TASK_BLOCKED"
  | "TASK_OVERDUE"
  | "TRIP_DEPARTURE_OVERDUE"
  | "ORDER_DELIVERY_OVERDUE"
  | "DELIVERY_FAILED_OR_PARTIAL"
  | "TRANSPORT_DATA_MISSING";

type AlertStatus = "OPEN" | "ACKNOWLEDGED" | "RESOLVED";
type AlertSeverity = "MEDIUM" | "HIGH" | "CRITICAL";

interface OperationalAlert {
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
```

`TASK_OVERDUE` evidence phải gồm `created_at`, `assigned_at`, `effective_task_due_at`, `status`, `version`; `effective_task_due_at = COALESCE(assigned_at, created_at) + 4 hours` và không phải field mutable trong Sprint 2.

| Endpoint | Request | Response |
|---|---|---|
| `POST /api/control/alerts/evaluate` | `{evaluation_instant?: ISODate}`; field chỉ bật trong test/demo, production scheduler dùng server clock | `200 {evaluated_at, opened_count, refreshed_count, auto_resolved_count}` |
| `GET /api/control/alerts` | Query `status,severity,rule_code,entity_type,entity_id,page,page_size` | Paginated `OperationalAlert` |
| `PATCH /api/control/alerts/:id` | `{expected_version, action:"ACKNOWLEDGE"|"RESOLVE", reason}` | `200 OperationalAlert` |

## 2.1 Notification center

Notification được tạo cùng transaction khi một Alert occurrence mới được mở sau khi triển khai, gửi tới mọi Coordinator đang active tại thời điểm đó. Không backfill alert đang mở trước thời điểm triển khai. Việc đánh dấu đã đọc chỉ áp dụng cho tài khoản hiện tại; evaluator refresh không tạo notification lặp.

```ts
interface UserNotification {
  id: string;
  created_at: string;
  read_at: string | null;
  alert: Pick<OperationalAlert,
    "id" | "rule_code" | "entity_type" | "entity_id" |
    "severity" | "status" | "first_detected_at">;
}
```

| Endpoint | Request | Response |
|---|---|---|
| `GET /api/control/notifications` | Query `page,page_size` | Paginated notification list with `unread_count` |
| `GET /api/control/notifications/unread-count` | None | `{unread_count}` |
| `PATCH /api/control/notifications/:id/read` | None | Updated `UserNotification`; idempotent |
| `POST /api/control/notifications/read-all` | None | `{updated_count}` |

## 3. Recommendation và candidate

```ts
type RecommendationType =
  | "ALLOCATION_REPLACEMENT"
  | "TRIP_REASSIGNMENT"
  | "DELIVERY_RECOVERY";
type RecommendationStatus =
  | "READY"
  | "NO_FEASIBLE_OPTION"
  | "APPROVED"
  | "REJECTED"
  | "STALE";

interface InputVersionRef {
  entity_type: string;
  entity_id: string;
  version: number;
}

interface AllocationPlanLine {
  order_item_id: string;
  warehouse_id: string;
  quantity: number;
}

type ProposedChanges =
  | {
      type: "ALLOCATION_REPLACEMENT";
      order_id: string;
      source_allocation_ids: string[];
      lines: AllocationPlanLine[];
    }
  | {
      type: "TRIP_REASSIGNMENT";
      trip_id: string;
      destination_trip_id?: string;
      driver_user_id: string;
      vehicle_id: string;
      scheduled_start_at: string;
      scheduled_end_at: string;
      allocation_ids: string[];
    }
  | {
      type: "DELIVERY_RECOVERY";
      origin_allocation_id: string;
      returned_receipt_ids: string[];
      lines: AllocationPlanLine[];
    };

interface RecommendationCandidate {
  id: string;
  rank: number;
  feasible: true;
  hard_constraints: Array<{code: string; passed: true; detail: string}>;
  rank_components: Record<string, string | number>;
  canonical_signature: string;
  proposed_changes: ProposedChanges;
}

interface Recommendation {
  id: string;
  alert_id: string | null;
  type: RecommendationType;
  target_id: string;
  status: RecommendationStatus;
  input_versions: InputVersionRef[];
  generated_at: string;
  no_feasible_reasons: Array<{code: string; entity_id?: string}>;
  candidates: RecommendationCandidate[];
  decided_by: string | null;
  decided_at: string | null;
  decision_reason: string | null;
  version: number;
}
```

Candidate allocation `rank_components` bắt buộc có `warehouse_count`, `changed_allocation_line_count`, `minimum_availability_slack_bps`, `open_task_count_at_candidate_warehouses`. Candidate Trip có `vehicle_capacity_slack_grams` dạng chuỗi và `driver_active_trip_count_in_window`. Tie-break cuối là canonical fields/IDs trong `SPEC-006`; không dùng generated time.

| Endpoint | Request | Response |
|---|---|---|
| `POST /api/control/recommendations` | `{alert_id?:string,type:RecommendationType,target_id:string,scheduled_start_at?:ISODate,scheduled_end_at?:ISODate,destination_trip_id?:string}`. Hai thời điểm chỉ nhận cùng nhau khi type là TRIP_REASSIGNMENT. Có thể gửi destination_trip_id để chuyển toàn bộ lô còn thuộc chuyến nguồn sang chuyến nhận đã có. Dùng lịch của chuyến nhận, vì vậy không gửi lịch thay thế cùng lúc. | `201 Recommendation`; `NO_FEASIBLE_OPTION` vẫn là response thành công có reasons |
| `GET /api/control/recommendations` | Query tùy chọn `target_id,page,page_size` | `200 {items,page,page_size,total}`, sắp xếp lần tạo mới trước |
| `GET /api/control/recommendations/:id` | — | `200 Recommendation` |
| `POST /api/control/recommendations/:id/approve` | `{expected_version, candidate_id, reason}` | `200 {recommendation, result}`; `result` là projection plan/Trip/recovery Allocation từ service sở hữu |
| `POST /api/control/recommendations/:id/reject` | `{expected_version, reason}` | `200 Recommendation` |

Với `destination_trip_id`, hai chuyến phải cùng kho và còn DRAFT/READY. Ứng viên tính tải chung và kiểm tra lịch của chuyến nhận. Phê duyệt khóa hai chuyến theo ID tăng dần, gỡ membership cũ, tạo lượt mới ở chuyến nhận và hủy chuyến nguồn khi đã chuyển hết hàng. Kết quả trả projection chuyến nhận. Audit nối hai chuyến với danh sách lô đã dời.

Approve phải kiểm tra lại toàn bộ `input_versions`; mismatch trả `409 RECOMMENDATION_STALE`. `APPROVED/REJECTED/STALE` là terminal và không approve lần hai.

## 4. Confirmed return

```ts
interface ReturnReceiptLine {
  id: string;
  allocation_item_id: string;
  quantity: number;
  product_code: string;
}

interface ReturnReceipt {
  id: string;
  allocation_id: string;
  warehouse_id: string;
  status: "CONFIRMED";
  lines: ReturnReceiptLine[];
  reason: string | null;
  confirmed_by: string;
  confirmed_at: string;
  version: number;
}
```

`POST /api/control/returns` dành cho Warehouse Staff đúng kho, header `Idempotency-Key`, body:

```json
{
  "allocation_id": "uuid",
  "lines": [{"allocation_item_id": "uuid", "quantity": 2}],
  "reason": "Hàng giao không thành công đã về kho"
}
```

`GET /api/control/returns/eligible` trả `200 {items}` chỉ trong kho được gán của nhân viên. Mỗi item chứa `allocation_id,order_code,warehouse_id,warehouse_code,trip_code,lines:[{allocation_item_id,product_code,product_name,issued_quantity,delivered_quantity,returned_quantity,returnable_quantity}]`. Chỉ liệt kê lô có kết quả giao và chuyến đã hoàn tất, với ít nhất một dòng còn hàng chưa giao chưa trả. Số hiển thị được kiểm tra lại trong giao dịch ghi receipt.

Lần đầu trả `201 ReturnReceipt`. Retry cùng key + canonical payload trả cùng receipt và không ghi tồn lần hai; cùng key + payload khác trả `409 IDEMPOTENCY_CONFLICT`. `returnable_remaining = issued - delivered - confirmed_returned` được kiểm tra trên row đã khóa.

## 5. Dashboard

```ts
interface DashboardMetric {
  code:
    | "confirmed_order_count"
    | "allocation_lead_time_seconds_avg"
    | "warehouse_task_on_time_rate"
    | "trip_on_time_departure_rate"
    | "first_attempt_full_delivery_rate"
    | "delivery_line_fill_rate"
    | "active_alert_age_seconds_max"
    | "deadline_data_completeness_rate";
  numerator: string;
  denominator: string;
  value: string | null;
  unit: "count" | "seconds" | "ratio";
  drill_down_url: string;
}

interface OperationsDashboard {
  from: string;
  to: string;
  timezone: "UTC";
  generated_at: string;
  metrics: DashboardMetric[];
}
```

`GET /api/control/dashboard?from=<ISO>&to=<ISO>` trả `200 OperationsDashboard`. Window là `[from,to)`. Giá trị số là chuỗi thập phân, làm tròn tối đa sáu chữ số sau dấu phẩy. Tỷ lệ dùng khoảng `0..1`. Chỉ số đếm dùng mẫu số 1 để cửa sổ rỗng trả 0. Denominator `"0"` thì `value = null`. Drill-down dùng cùng window/filter và trả các source IDs đã tham gia tử số/mẫu số.

`GET /api/control/dashboard/:code/records?from=<ISO>&to=<ISO>` trả `{code,from,to,numerator_ids,denominator_ids}`. ID thuộc thực thể nguồn của cùng metric. Chỉ số tổng hoặc thời gian sử dụng cùng record tham gia thành phần số liệu. Cửa sổ phải hợp lệ và không dài hơn 366 ngày.

`warehouse_task_on_time_rate` dùng `effective_task_due_at = COALESCE(assigned_at, created_at) + 4 hours`, cùng công thức với Alert evaluator.

## 6. Error codes bắt buộc

| HTTP | Code | Trường hợp |
|---|---|---|
| 400 | `VALIDATION_ERROR`, `INVALID_TIME_WINDOW`, `INVALID_RETURN_QUANTITY` | Shape/time/quantity sai |
| 401/403 | `UNAUTHENTICATED`, `FORBIDDEN` | Thiếu phiên, sai role/kho scope |
| 404 | `ALERT_NOT_FOUND`, `RECOMMENDATION_NOT_FOUND`, `TARGET_NOT_FOUND` | Không tồn tại/ngoài scope |
| 409 | `CONCURRENT_UPDATE`, `ALERT_STATE_CONFLICT` | Stale/state sai |
| 409 | `RECOMMENDATION_STALE`, `RECOMMENDATION_ALREADY_DECIDED` | Candidate không còn hiệu lực/terminal |
| 409 | `REALLOCATION_AFTER_ISSUE_FORBIDDEN`, `TRIP_ALREADY_DEPARTED` | Vượt ranh giới an toàn |
| 409 | `INSUFFICIENT_AVAILABLE_QUANTITY`, `RESOURCE_SCHEDULE_CONFLICT`, `VEHICLE_CAPACITY_EXCEEDED` | Revalidation thất bại |
| 409 | `RETURN_EXCEEDS_OUTSTANDING`, `RETURN_WAREHOUSE_MISMATCH`, `IDEMPOTENCY_CONFLICT` | Return/custody/idempotency sai |

Error response tuân format API chung, không lộ SQL/stack/PII. Mọi `409/500` trong command transaction phải giữ entity nguồn, movement, audit và Control row ở trạng thái trước request.
