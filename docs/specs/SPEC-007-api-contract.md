# SPEC-007 · Hợp đồng API đối tác giao hàng giả lập

- **Version:** `0.1`
- **Status:** `Specified`, chờ duyệt. Chưa triển khai và chưa kiểm thử.
- **Nghiệp vụ SSOT:** [SPEC-007](SPEC-007-carrier-demo.md)
- **Hợp đồng phụ thuộc:** [SPEC-001](SPEC-001-authentication-rbac.md), [SPEC-004](SPEC-004-warehouse-fulfillment.md), [SPEC-005](SPEC-005-transport.md), [SPEC-006](SPEC-006-exceptions-control.md)

Hợp đồng này dành cho Bước 2. Mọi route, type và mã lỗi mới chưa tồn tại ở baseline. Route Trip lịch sử giữ hợp đồng cũ cho transition được nêu tại mục 10.

## 1. Quy ước chung

- Prefix API là `/api`.
- Timestamps là ISO-8601 có timezone ở input và UTC ở response.
- ID là UUID. Quantity là integer an toàn không âm. Version là integer dương.
- Command nhận JSON, yêu cầu session cookie, Origin và CSRF theo `SPEC-001`.
- Create command có thể retry nhận header `Idempotency-Key`, từ 8 đến 100 ký tự ASCII. Canonical payload gồm body đã chuẩn hóa và target ID. Cùng scope, key và payload trả response cũ. Key cũ với payload khác trả `409 IDEMPOTENCY_CONFLICT`.
- Update và state command nhận `expected_version`. Version cũ trả `409 CONCURRENT_UPDATE` và response không tự retry.
- List response là `{items,page,page_size,total}`. `page >= 1`, `1 <= page_size <= 100`. Kết quả rỗng trả `200` với `items=[]` và `total=0`.
- Search trim khoảng trắng và match substring không phân biệt hoa thường. Nhiều filter kết hợp bằng AND.
- Default sort của list mới là `created_at desc, id asc`. Chỉ các trường sort được liệt kê mới hợp lệ.
- Error không lộ SQL, stack, password hash, token, session metadata, số điện thoại hoặc địa chỉ ngoài projection được cấp.
- Response CarrierShipment mới có `demo=true`. Frontend hiển thị nhãn “Vận chuyển giả lập” tại list, detail, command và progress.

### 1.1 Quyền

| Route group | ADMIN | COORDINATOR | WAREHOUSE_STAFF | DRIVER lịch sử |
| --- | --- | --- | --- | --- |
| `/api/admin/users`, `/api/admin/carriers` | Đọc và ghi | `403` | `403` | `403` |
| `/api/carrier-demo/*` | `403` mặc định | Đọc và ghi | `403` | `403` |
| `/api/control/returns` và `/api/control/returns/eligible` | `403` | `403` | Đọc eligible và ghi đúng kho | `403` |
| `/api/control/carrier-retries` | `403` mặc định | Ghi | `403` | `403` |
| Legacy Trip transition | `403` | Đọc, cancel DRAFT/READY và exception command | `403` | Chỉ đọc, report và complete active assigned IN_TRANSIT Trip |

Admin role không bao hàm quyền vận hành Coordinator hoặc Warehouse Staff. Nếu một người cần hai trách nhiệm, bản đầu yêu cầu hai tài khoản demo riêng để audit không mơ hồ.

## 2. Auth response và Admin User

### 2.1 Role và session

```ts
type UserRole = "ADMIN" | "COORDINATOR" | "WAREHOUSE_STAFF" | "DRIVER";

interface AuthResponse {
  user: {
    id: string;
    username: string;
    role: UserRole;
  };
  session_expires_at: string;
}
```

`GET /api/auth/me` và login giữ shape hiện hành, chỉ mở enum role thêm `ADMIN`. User inactive, session revoked hoặc role đã đổi phải đăng nhập lại. Guard đọc User active hiện hành trên mỗi request, không tin role cache từ frontend. Thiếu phiên tiếp tục trả `401 AUTHENTICATION_REQUIRED`, sai role trả `403 FORBIDDEN`, không tạo tên lỗi Auth mới.

### 2.2 User resource

```ts
interface AdminUser {
  id: string;
  username: string;
  full_name: string | null;
  role: UserRole;
  warehouse_id: string | null;
  warehouse_code: string | null;
  active: boolean;
  last_login_at: string | null;
  active_nonterminal_task_count: number;
  version: number;
  created_at: string;
  updated_at: string;
}
```

Password hash, session ID, token hash, IP và User-Agent không được trả.

| Endpoint | Request | Response và quy tắc |
| --- | --- | --- |
| `GET /api/admin/users` | Query `q,role,active,warehouse_id,page,page_size,sort`. `sort` nhận `created_at_desc`, `username_asc`, `updated_at_desc`. `q` match username hoặc full_name. | `200 Paginated<AdminUser>`. Filter role, active và warehouse dùng AND. |
| `POST /api/admin/users` | `{username,full_name?,password,role}` | `201 AdminUser`. Username trim/lowercase, 3..50 ký tự. Password 12..128 ký tự cho account do Admin tạo. Warehouse Staff mới có `warehouse_id=null` và chờ Coordinator gán qua Fulfillment. Sau cutover, role DRIVER bị `409 LEGACY_DRIVER_GRANT_DISABLED`. Username unique không phân biệt hoa thường. Có audit, không trả password. |
| `GET /api/admin/users/:id` | Không có body | `200 AdminUser`, gồm số task chưa kết thúc để Admin biết precondition đổi role. |
| `PATCH /api/admin/users/:id` | `{expected_version,full_name?,active?,role?,new_password?}` | `200 AdminUser`. Field vắng giữ nguyên. `full_name` cho phép null. Không đổi username hoặc warehouse scope. Password change revoke mọi session. Active hoặc role change cũng revoke mọi session. |

`PATCH` khóa target User. Nếu target là Admin cuối cùng active, `active=false` hoặc đổi role trả `409 LAST_ACTIVE_ADMIN_REQUIRED`. Nếu đổi ra khỏi Warehouse Staff khi còn task `ASSIGNED`, `IN_PROGRESS`, `READY` hoặc `BLOCKED`, trả `409 ACTIVE_TASK_HANDOFF_REQUIRED` kèm task IDs tối đa 100 phần tử và total. Admin có thể khóa ngay User đang có task. Lock không xóa `assigned_user_id` để giữ lịch sử.

Sau cutover, PATCH đổi bất kỳ account sang DRIVER trả `409 LEGACY_DRIVER_GRANT_DISABLED`. Driver lịch sử giữ role để drain. Đổi role hoặc khóa assigned Driver của Trip IN_TRANSIT thu hồi phiên trong cùng transaction, nhưng các attempt/complete còn lại phải đi Coordinator exception có evidence.

Sau khi Coordinator bàn giao hết task, role change khỏi Warehouse Staff xóa `warehouse_id`, revoke session và ghi audit trong cùng transaction. Role change vào Warehouse Staff để warehouse null cho đến khi Coordinator gán bằng quyền Fulfillment hiện hành. Warehouse Staff chưa được gán kho có thể đọc projection vốn không cần warehouse scope, nhưng nhận `403 WAREHOUSE_SCOPE_REQUIRED` cho mọi operational write. Hai update cùng version chỉ một request commit.

### 2.3 Bootstrap Admin demo

Bootstrap không phải public HTTP endpoint hoặc startup tự động. One-shot local operator command chỉ chạy khi truy vấn User và audit/bootstrap marker chứng minh database chưa từng có Admin. Nó đọc `DEMO_ADMIN_USERNAME` và `DEMO_ADMIN_PASSWORD`, hash password và tạo một Admin. Database nâng cấp có Coordinator, Warehouse Staff hoặc Driver vẫn bootstrap được, nhưng command không tự đổi role User cũ. Chạy lại sau lần thành công không thay đổi account. Log không in password. Giá trị ví dụ không dùng lại credential cá nhân hoặc production.

## 3. Task handoff khi tài khoản bị khóa

Hợp đồng bổ sung cho Fulfillment, do Coordinator gọi:

```ts
interface WarehouseTaskHandoff {
  task_id: string;
  previous_assignee_id: string;
  assignee_id: string;
  status: "ASSIGNED";
  reservation_preserved: true;
  previous_status: "ASSIGNED" | "IN_PROGRESS" | "READY" | "BLOCKED";
  reason: string;
  version: number;
}
```

`POST /api/fulfillment/tasks/:id/reassign` nhận:

```json
{
  "expected_version": 4,
  "assignee_id": "uuid",
  "reason": "Tài khoản nhân viên cũ đã bị khóa"
}
```

Chỉ Coordinator. Assignee mới phải active, role Warehouse Staff và có `warehouse_id` bằng warehouse của task. Task phải ở `ASSIGNED`, `IN_PROGRESS`, `READY` hoặc `BLOCKED`. Command đặt task về `ASSIGNED`, cập nhật `assigned_at`, giữ Allocation và reservation, tăng version, ghi actor, previous/new assignee, previous status và reason. Reason trim, 1..500 ký tự. Stale version trả `409 CONCURRENT_UPDATE`. Task ISSUED/CANCELLED trả `409 TASK_TERMINAL`.

## 4. Carrier directory

```ts
interface Carrier {
  id: string;
  code: string;
  name: string;
  accepting_new_shipments: boolean;
  demo: true;
  version: number;
  created_at: string;
  updated_at: string;
}
```

| Endpoint | Request | Response và quy tắc |
| --- | --- | --- |
| `GET /api/admin/carriers` | Query `q,accepting_new_shipments,page,page_size,sort`. `sort` nhận `created_at_desc`, `code_asc`, `name_asc`, `updated_at_desc`. | `200 Paginated<Carrier>`. `q` match code hoặc name. Carrier ngừng nhận vẫn tìm được. |
| `POST /api/admin/carriers` | `{code,name,accepting_new_shipments?}` | `201 Carrier`. Default `accepting_new_shipments=true`. Code trim/uppercase, 2..30 ký tự `[A-Z0-9_-]`, unique không phân biệt hoa thường. Name trim, 1..200 ký tự. |
| `GET /api/admin/carriers/:id` | Không có body | `200 Carrier`. |
| `PATCH /api/admin/carriers/:id` | `{expected_version,name?,accepting_new_shipments?}` | `200 Carrier`. Không đổi code, không xóa cứng. Có audit before/after. |

Coordinator không gọi route Admin. Eligible response tại mục 5 chỉ trả Carrier đang nhận việc. Tắt nhận việc không sửa shipment lịch sử. Handover đang cạnh tranh phải revalidate cờ khi khóa row.

## 5. Eligible Allocation và CarrierShipment

### 5.1 Types

```ts
type CarrierShipmentStatus =
  | "DRAFT"
  | "HANDED_OVER"
  | "IN_TRANSIT"
  | "RESULT_RECORDED"
  | "CANCELLED";

type CarrierEventType =
  | "CREATED"
  | "UPDATED"
  | "CANCELLED"
  | "HANDOVER_REJECTED"
  | "HANDED_OVER"
  | "IN_TRANSIT"
  | "RESULT_RECORDED";

type DeliveryEventSource =
  | "LEGACY_DRIVER"
  | "LEGACY_COORDINATOR"
  | "DEMO_SERVICE";

interface ShipmentLine {
  allocation_item_id: string;
  order_item_id: string;
  product_code: string;
  product_name: string;
  unit: string;
  issued_quantity: number;
  delivered_quantity: number;
  returned_quantity: number;
  remaining_quantity: number;
  last_outcome: "FULL" | "PARTIAL" | "FAILED" | null;
  last_reason: string | null;
}

interface CarrierShipmentEvent {
  id: string;
  sequence: number;
  type: CarrierEventType;
  source: "INTERNAL_USER" | "DEMO_SERVICE";
  requested_by: string | null;
  occurred_at: string;
  reason: string | null;
  demo: true;
}

interface CarrierShipment {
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
  status: CarrierShipmentStatus;
  expected_delivery_at: string | null;
  delivery_note: string | null;
  created_by: string;
  created_at: string;
  handed_over_by: string | null;
  handed_over_at: string | null;
  cancelled_by: string | null;
  cancelled_at: string | null;
  cancel_reason: string | null;
  lines: ShipmentLine[];
  events: CarrierShipmentEvent[];
  source_mode: "CARRIER_DEMO";
  version: number;
  demo: true;
}
```

List projection có thể bỏ `events` và chỉ trả `last_event`. Detail luôn trả event theo sequence tăng. Shipment response không trả giá, password, session metadata hoặc audit payload nội bộ.

### 5.2 Eligible lookup

`GET /api/carrier-demo/eligible-allocations` chỉ Coordinator. Query:

- `warehouse_id` tùy chọn UUID.
- `q` tùy chọn, match `order_code`, warehouse code, product code hoặc product name.
- `page`, `page_size`.
- `sort` là `issued_at_asc` hoặc `issued_at_desc`, default asc rồi Allocation ID asc.

Response `200 {items,page,page_size,total,carriers}`. Mỗi item có `allocation_id,order_id,order_code,warehouse_id,warehouse_code,issued_at,items`. Chỉ Allocation `ISSUED` chưa có shipment không CANCELLED, không có active TripAllocation và chưa có bằng chứng đã dispatch legacy. Dispatch được chứng minh khi có DeliveryAttempt hoặc membership đã có hiệu lực lúc Trip start. Membership DRAFT/READY đã release trước departure và không có attempt vẫn eligible. `carriers` chỉ gồm `{id,code,name,demo}` của Carrier có `accepting_new_shipments=true`. Kết quả là gợi ý đọc và được revalidate khi create.

### 5.3 Create, list và detail

| Endpoint | Request | Response và quy tắc |
| --- | --- | --- |
| `POST /api/carrier-demo/shipments` | Header Idempotency-Key. Body `{allocation_id,carrier_id,expected_delivery_at?,delivery_note?}` | `201 CarrierShipment`. Tracking code server sinh dạng `DEMO-<UTC date>-<sequence>`. Retry cùng payload trả lại `201` và cùng ID. |
| `GET /api/carrier-demo/shipments` | Query `q,status,carrier_id,warehouse_id,order_id,created_from,created_to,page,page_size,sort`. `sort` nhận `created_at_desc`, `created_at_asc`, `tracking_code_asc`, `expected_delivery_at_asc`. | `200 Paginated<CarrierShipmentListItem>`. `q` match tracking code, order code, carrier code/name. Window `created_at` là `[from,to)`, hai đầu phải cùng có và không quá 366 ngày. |
| `GET /api/carrier-demo/shipments/:id` | Không có body | `200 CarrierShipment`. Không tìm thấy trả `404 SHIPMENT_NOT_FOUND`. |
| `PATCH /api/carrier-demo/shipments/:id` | `{expected_version,carrier_id?,expected_delivery_at?,delivery_note?}` | `200 CarrierShipment`. Chỉ DRAFT. Carrier mới phải đang nhận việc. `expected_delivery_at` và `delivery_note` nhận null. Ghi event UPDATED và audit. |
| `POST /api/carrier-demo/shipments/:id/cancel` | `{expected_version,reason}` | `200 CarrierShipment`. Chỉ DRAFT. Reason 1..500. Event CANCELLED và audit. Không ghi Inventory. |

Create khóa Allocation, kiểm state ISSUED, lịch sử Trip và unique non-cancelled shipment. Active TripAllocation trả `409 ALLOCATION_CLAIMED_BY_LEGACY_TRIP`. DeliveryAttempt legacy hoặc membership đã có hiệu lực lúc Trip start trả `409 ALLOCATION_DISPATCHED_BY_LEGACY_TRIP`. Điều kiện membership là `added_at <= started_at` và `removed_at` null hoặc `removed_at >= started_at`. Equality hoặc dữ liệu thời gian thiếu/mơ hồ fail closed. Membership DRAFT/READY đã release trước departure và không có attempt được phép tiếp tục. Phần chưa giao sau dispatch phải qua receipt và recovery Allocation mới. Hai request đồng thời cho cùng Allocation chỉ một request thành công, kể cả khác idempotency key. Shipment CANCELLED cho phép create shipment thay thế. Shipment đã từng bàn giao không thể thay thế.

## 6. Handover nguyên lô

```ts
interface HandoverLineInput {
  allocation_item_id: string;
  actual_quantity: number;
}

interface HandoverEvidence {
  handed_over_at: string;
  handed_over_by_name: string;
  received_by_demo_name: string;
  note: string | null;
}
```

### 6.1 Thành công

`POST /api/carrier-demo/shipments/:id/handover` nhận:

```json
{
  "expected_version": 2,
  "handed_over_at": "2026-12-01T03:00:00Z",
  "handed_over_by_name": "Nhân viên kho A",
  "received_by_demo_name": "DEMO Carrier Receiver",
  "note": "Kiểm đủ nguyên lô",
  "lines": [
    {"allocation_item_id": "uuid", "actual_quantity": 6}
  ]
}
```

Response `200 CarrierShipment` ở trạng thái HANDED_OVER. Body phải có đúng một line cho mọi AllocationItem, không thiếu, thừa hoặc trùng, và actual quantity bằng issued quantity. Hệ thống dùng server time cho `event.occurred_at`, còn `handed_over_at` là business timestamp, không được ở tương lai quá 5 phút và không trước `issued_at`.

Carrier phải còn `accepting_new_shipments=true` tại thời điểm khóa. Allocation vẫn ISSUED. Handover ghi evidence, actor, event và audit cùng transaction. Không tạo InventoryMovement.

### 6.2 Từ chối bàn giao

`POST /api/carrier-demo/shipments/:id/handover-rejections` nhận `{expected_version,reason,lines}`. Reason 1..500. `lines` có thể chỉ gồm các dòng sai lệch, mỗi dòng có `allocation_item_id,actual_quantity`. actual quantity không âm. Response `200 CarrierShipment` vẫn DRAFT, tăng version và có event HANDOVER_REJECTED.

Route rejection được dùng khi kiểm đếm lệch hoặc Carrier từ chối. Nó không thay đổi Allocation, shipment carrier, custody hoặc Inventory. Sau khi xử lý vật lý, Coordinator dùng version mới để thử handover. Nếu `accepting_new_shipments=false` được phát hiện trong handover, API trả `409 CARRIER_NOT_ACCEPTING` và không tự tạo rejection event, vì transaction cạnh tranh không được diễn giải thành xác nhận nghiệp vụ của Coordinator.

## 7. Demo scenario và terminal result

### 7.1 Scenario catalog

```ts
interface DemoScenario {
  code: "FULL" | "DEMO_SPLIT_A" | "DEMO_SPLIT_B";
  version: "v1";
  label: string;
  demo: true;
}
```

`GET /api/carrier-demo/shipments/:id/scenarios` trả `200 {items:DemoScenario[]}`. Chỉ shipment HANDED_OVER chưa có terminal batch. Catalog là dữ liệu nội bộ cố định, có version và không gọi network. Danh sách chỉ gồm fixture áp dụng được với snapshot của shipment.

- `FULL/v1` áp dụng cho mọi shipment và sinh FULL bằng toàn bộ remaining của từng line.
- `DEMO_SPLIT_A/v1` chỉ áp dụng cho Allocation A của fixture X6,Y4. Nó sinh X FULL6 và Y PARTIAL2 với reason cố định.
- `DEMO_SPLIT_B/v1` chỉ áp dụng cho Allocation B của fixture X4. Nó sinh X FAILED0 với reason cố định.

### 7.2 Execute

`POST /api/carrier-demo/shipments/:id/scenarios/:scenario/execute` nhận Idempotency-Key và body:

```json
{
  "expected_version": 3,
  "fixture_version": "v1"
}
```

Browser không gửi outcome, quantity hoặc reason. Provider chọn output từ `scenario + fixture_version + shipment snapshot`. Fixture không khớp snapshot trả `409 DEMO_FIXTURE_NOT_APPLICABLE`. Version không được hỗ trợ trả `400 DEMO_FIXTURE_VERSION_UNSUPPORTED`.

Response lần đầu và replay là `201 {attempt,shipment,order_progress}`. Trong một transaction, provider:

1. khóa shipment và lines
2. ghi event IN_TRANSIT, chuyển state tương ứng
3. tạo đúng một DeliveryAttempt có `carrier_shipment_id`, `trip_id=null`, `source=DEMO_SERVICE`, `scenario_code`, `fixture_version`, `reported_by_id` là Coordinator gọi API. Projection suy `source_mode=CARRIER_DEMO` từ parent
4. ghi mọi DeliveryResultLine
5. ghi event RESULT_RECORDED và chuyển terminal state
6. tăng version và ghi audit

Transport kiểm output typed của provider trước khi ghi. Thiếu line, trùng line, outcome/quantity sai, vượt remaining, terminal batch đã tồn tại hoặc version cũ làm rollback toàn bộ. Test có thể inject provider nội bộ trả output malformed để chứng minh validation. Public API không có đường truyền arbitrary result. Hai event IN_TRANSIT và RESULT_RECORDED là hai bản ghi append-only có sequence riêng trong cùng atomic execute. Không tồn tại state IN_TRANSIT bị bỏ lại sau lỗi.

```ts
interface CarrierDeliveryAttempt {
  id: string;
  carrier_shipment_id: string;
  trip_id: null;
  source: "DEMO_SERVICE";
  source_mode: "CARRIER_DEMO";
  scenario_code: "FULL" | "DEMO_SPLIT_A" | "DEMO_SPLIT_B";
  fixture_version: "v1";
  reported_by_id: string;
  reported_at: string;
  idempotency_key: string;
  sequence: 1;
  aggregate_outcome: "FULL" | "PARTIAL" | "FAILED";
  lines: Array<{
    allocation_item_id: string;
    outcome: "FULL" | "PARTIAL" | "FAILED";
    delivered_quantity: number;
    reason: string | null;
  }>;
}
```

`aggregate_outcome` là FULL khi mọi line FULL, FAILED khi tổng delivered của batch bằng 0, và PARTIAL cho mọi batch hợp lệ còn lại. Đây là field tính từ lines và không phải nguồn số lượng riêng.

## 8. Tiến độ đơn dành cho mô hình Carrier

Route mới không thay enum `fulfillment_status` của Order API cũ. Nó cung cấp số lượng và cờ rõ nghĩa để UI mới không suy diễn từ status legacy.

`GET /api/carrier-demo/orders/:id/progress` chỉ Coordinator, trả:

```ts
interface CarrierOrderProgress {
  order_id: string;
  order_code: string;
  order_status: string;
  fulfillment_status_legacy: string;
  delivered_in_full: boolean;
  has_active_carrier_custody: boolean;
  has_delivery_exception: boolean;
  has_unconfirmed_return: boolean;
  has_recovery_in_progress: boolean;
  items: Array<{
    order_item_id: string;
    product_code: string;
    ordered_quantity: number;
    delivered_quantity: number;
    undelivered_quantity: number;
    confirmed_returned_quantity: number;
    recovery_allocated_quantity: number;
  }>;
  allocations: Array<{
    allocation_id: string;
    warehouse_id: string;
    allocation_status: string;
    shipment_id: string | null;
    shipment_status: CarrierShipmentStatus | null;
    source_mode: "LEGACY_TRIP" | "CARRIER_DEMO" | "NONE";
  }>;
  demo: true;
}
```

Tính từng `OrderItem` bằng tổng `delivered_quantity` qua mọi AllocationItem cùng OrderItem, bao gồm lineage giao lại và hai nguồn hợp lệ. Đếm đúng một lần mỗi DeliveryResultLine. `undelivered_quantity` bằng ordered trừ delivered. Khi tổng vượt ordered do dữ liệu sai, trả `409 DELIVERY_TOTAL_INCONSISTENT` và không gắn nhãn giao đủ. `delivered_in_full=true` chỉ khi Order chưa hủy và mọi dòng đã đạt ordered. `confirmed_returned_quantity` là tổng lịch sử phiếu trả xác nhận của dòng, còn `recovery_allocated_quantity` là tổng đã dùng cho lô giao lại chưa hủy. Hai trường lịch sử có thể vượt nhu cầu ban đầu khi cùng hàng đi qua nhiều vòng và không được cộng vào số giao thành công.

Các cờ được tính độc lập:

- `has_active_carrier_custody` khi vận đơn HANDED_OVER/IN_TRANSIT hoặc RESULT_RECORDED còn phần chưa giao, chưa có phiếu trả đủ.
- `has_unconfirmed_return` khi carrier terminal result hoặc chuyến legacy COMPLETED có dòng kết quả và còn `issued - delivered - confirmed_returned > 0`.
- `has_delivery_exception` khi có kết quả PARTIAL/FAILED còn hàng ngoài kho, lượng thực trả chưa cấp cho giao lại, hoặc Alert kết quả đang mở/chờ xử lý. Đóng Alert không làm biến mất phần ngoài kho.
- `has_recovery_in_progress` khi có lô giao lại đang HELD hoặc đã issue nhưng chưa có kết quả terminal hoặc đã có kết quả legacy mà chuyến vẫn đang giao.

`fulfillment_status_legacy` dùng cùng projector ở API Order và route này. Ưu tiên lần lượt CANCELLED, DELIVERED, IN_TRANSIT (Trip đang giao hoặc shipment HANDED_OVER/IN_TRANSIT), PARTIALLY_DELIVERED (đã giao một phần đơn), EXCEPTION (task BLOCKED hoặc ngoại lệ giao chưa xử lý), READY_FOR_TRANSPORT (còn phần hàng đã xuất tại điểm xuất và các lô xử lý hiện thời đã issue), PREPARING (còn phân bổ chưa hoàn tất) và UNALLOCATED (chưa có phân bổ hiệu lực). Hiển thị các cờ và từng lô để nhận biết ngoại lệ kể cả khi enum tổng ưu tiên trạng thái khác. `Order.status` vẫn do Orders quản lý.

Danh sách dòng theo OrderItem ID, allocations theo generation rồi Allocation ID. Với lô mới đã hủy vận đơn nháp, nếu chưa có vận đơn thay thế thì shipment hiện hành là null, lịch sử tra tại shipment list. Lô có chuyến legacy đang giữ hoặc từng dispatch dùng `LEGACY_TRIP`, shipment_id và shipment_status là null. Một membership đã giải phóng trước bàn giao hợp lệ không nhận là active source.

## 9. Return và recovery

### 9.1 Eligible return

`GET /api/control/returns/eligible` chỉ WAREHOUSE_STAFF đúng kho như hợp đồng cũ và bổ sung nguồn Carrier. Mỗi item mới có:

```ts
interface EligibleCarrierReturn {
  delivery_attempt_id: string;
  allocation_id: string;
  order_code: string;
  warehouse_id: string;
  warehouse_code: string;
  source_mode: "CARRIER_DEMO";
  tracking_code: string;
  lines: Array<{
    allocation_item_id: string;
    product_code: string;
    issued_quantity: number;
    delivered_quantity: number;
    returned_quantity: number;
    returnable_quantity: number;
  }>;
}
```

Chỉ terminal attempt có ít nhất một line `issued - delivered - confirmed_returned > 0` được liệt kê.

### 9.2 Confirm return

`POST /api/control/returns` tiếp tục dùng Idempotency-Key. Body mới:

```json
{
  "delivery_attempt_id": "uuid",
  "allocation_id": "uuid",
  "lines": [{"allocation_item_id": "uuid", "quantity": 2}],
  "reason": "Carrier đã trả hàng thực tế về kho"
}
```

`delivery_attempt_id` bắt buộc cho Carrier source. Dữ liệu và command legacy tiếp tục payload v1 không có field này. Legacy eligible yêu cầu Allocation `ISSUED`, active TripAllocation trong Trip `COMPLETED` và mỗi line xin nhận trả đã có ít nhất một DeliveryResultLine. `returnable_remaining = issued - SUM(delivered trên mọi attempt legacy) - SUM(confirmed return trên mọi receipt)` theo AllocationItem. Không suy một terminal attempt cho legacy và receipt legacy được giữ `delivery_attempt_id=null`. Carrier path yêu cầu đúng terminal attempt thuộc Allocation. Warehouse Staff phải thuộc kho Allocation.

Response lần đầu và replay là `201 ReturnReceipt`. Receipt, receipt lines, InventoryMovement tăng tồn, Inventory balance và audit commit cùng transaction. Key khác payload, sai kho, vượt outstanding hoặc attempt không terminal bị từ chối mà không tăng tồn.

### 9.3 Create recovery Allocation

`POST /api/control/carrier-retries` chỉ Coordinator, nhận Idempotency-Key:

```json
{
  "order_id": "uuid",
  "lines": [
    {
      "order_item_id": "uuid",
      "warehouse_id": "uuid",
      "quantity": 2,
      "receipt_sources": [
        {"return_receipt_line_id": "uuid", "quantity": 2}
      ]
    }
  ],
  "reason": "Duyệt giao lại phần đã nhận về"
}
```

Response `201 {recovery_allocation_ids,consumptions,audit_id}`. Mỗi receipt source phải thuộc đúng OrderItem, warehouse và Order. Tổng source của line bằng quantity. Tổng consumption trước và trong command không vượt receipt line quantity. Command khóa receipt lines theo ID tăng dần và fail closed khi state/version thay đổi.

Fulfillment tạo Allocation mới có `origin_allocation_id` và lineage consumption. Allocation bắt đầu `HELD`, tạo reservation và task theo `SPEC-004`. Nó phải đi qua assign, pick, READY và issue trước khi eligible cho shipment mới. Route không tự tạo shipment và không mở lại shipment cũ.

## 10. Control, legacy transition và cutover

### 10.1 Control ownership

```ts
type CarrierRecommendationType = "CARRIER_CHANGE" | "DELIVERY_RECOVERY";
type CarrierRecommendationStatus =
  | "READY"
  | "NO_FEASIBLE_OPTION"
  | "APPROVED"
  | "REJECTED"
  | "STALE";

interface CarrierRecommendation {
  id: string;
  type: CarrierRecommendationType;
  target_id: string;
  status: CarrierRecommendationStatus;
  input_versions: Array<{
    entity_type: string;
    entity_id: string;
    version: number;
  }>;
  candidates: Array<{
    id: string;
    rank: number;
    canonical_signature: string;
    proposed_changes: Record<string, unknown>;
  }>;
  no_feasible_reasons: Array<{code: string; entity_id?: string}>;
  generated_at: string;
  decided_by: string | null;
  decided_at: string | null;
  decision_reason: string | null;
  version: number;
}
```

| Endpoint | Request | Response và quy tắc |
| --- | --- | --- |
| `POST /api/control/carrier-recommendations` | `{type:"CARRIER_CHANGE",target_id:shipment_id}` hoặc `{type:"DELIVERY_RECOVERY",target_id:delivery_attempt_id}` | `201 CarrierRecommendation`. Không ghi entity nghiệp vụ. `NO_FEASIBLE_OPTION` vẫn là thành công có reason. |
| `GET /api/control/carrier-recommendations` | Query `type,status,target_id,page,page_size`. | `200 Paginated<CarrierRecommendation>`, sort `generated_at desc,id asc`. |
| `GET /api/control/carrier-recommendations/:id` | Không có body. | `200 CarrierRecommendation`. |
| `POST /api/control/carrier-recommendations/:id/approve` | `{expected_version,candidate_id,reason}` | `200 {recommendation,result}`. `result` là projection từ owner service. Reason 1..500. |
| `POST /api/control/carrier-recommendations/:id/reject` | `{expected_version,reason}` | `200 CarrierRecommendation` ở REJECTED. Reason 1..500. Không gọi owner service. |

`CARRIER_CHANGE` chỉ sinh cho shipment DRAFT. Candidate gồm Carrier khác có `accepting_new_shipments=true`, sort xác định theo `carrier.code asc, carrier.id asc`, rank từ 1. Input versions gồm shipment, Allocation, Carrier hiện tại và từng Carrier candidate. Approval khóa Recommendation, revalidate toàn bộ version rồi gọi Transport change-carrier command.

`DELIVERY_RECOVERY` chỉ sinh cho terminal Carrier DeliveryAttempt đã có receipt-line balance chưa tiêu thụ. Candidate gom đúng số dư đã confirmed theo `warehouse_code asc, allocation_item_id asc, confirmed_at asc, return_receipt_line_id asc`. Proposed changes chứa mọi receipt source và quantity. Approval revalidate attempt, receipts, consumption và Inventory rồi gọi Fulfillment recovery command. Nó không tự tạo shipment.

Recommendation READY chỉ approve một lần. Mismatch source version đặt Recommendation thành STALE và trả `409 RECOMMENDATION_STALE`, không gọi owner command. APPROVED, REJECTED và STALE là terminal. Control không viết trực tiếp CarrierShipment, Allocation, InventoryMovement, DeliveryAttempt hoặc ReturnReceipt.

Các rule Alert mới dùng evaluator hiện hành và partial unique active alert theo `(rule_code,entity_type,entity_id)`:

| Rule | Điều kiện tại `evaluation_instant` | Severity | Evidence tối thiểu |
| --- | --- | --- | --- |
| `CARRIER_HANDOVER_REJECTED` | Shipment còn DRAFT và handover decision event mới nhất là HANDOVER_REJECTED. | HIGH | `source_mode,shipment_id,tracking_code,allocation_id,carrier_id,status,version,rejection_event_id,rejection_reason,rejected_at`. |
| `CARRIER_DELIVERY_EXCEPTION` | Shipment RESULT_RECORDED có aggregate PARTIAL/FAILED và còn undelivered quantity. | HIGH | Các ID trên, `attempt_id,aggregate_outcome,undelivered_quantity_by_line`. |
| `CARRIER_RETURN_OUTSTANDING` | Terminal attempt có `issued - delivered - confirmed_returned > 0`. | MEDIUM | Các ID trên, `attempt_id,outstanding_quantity_by_line,last_receipt_at`. |

`ORDER_DELIVERY_OVERDUE` hiện hành tiếp tục dùng `Order.expected_delivery_at` và shared progress, không tạo rule deadline Carrier song song. Evaluator sort candidate alert theo `rule_code asc, entity_id asc` trước khi upsert để lần chạy cùng snapshot có thứ tự xác định. Evidence không chứa recipient phone/address. Rule không còn đúng được auto-resolve theo hợp đồng SPEC-006, trừ delivery exception hoặc return outstanding đã được acknowledge nhưng còn quantity thì giữ active. List Alert giữ route SPEC-006. Filter tùy chọn `source_mode=LEGACY_TRIP|CARRIER_DEMO` chỉ áp dụng cho alert có transport parent. Không truyền filter giữ toàn bộ alert source-neutral hiện hành.

Dashboard giữ mọi metric và công thức SPEC-006. Query bổ sung `source_mode=ALL|LEGACY_TRIP|CARRIER_DEMO`, default ALL. Filter chỉ đổi tập nguồn của hai delivery metric và drill-down, các metric Order/Allocation/Task/Alert vẫn giữ tập hiện hành:

- `first_attempt_full_delivery_rate` lấy Allocation có first attempt trong `[from,to)`. Numerator là Allocation mà first attempt giao hết remaining trên mọi line. Denominator là mọi Allocation có first attempt trong tập source. CarrierShipment có một terminal attempt. Legacy dùng attempt sequence nhỏ nhất.
- `delivery_line_fill_rate` lấy AllocationItem có ít nhất một attempt trong `[from,to)`, tính `cumulative_delivered / issued_quantity` theo line rồi average. Mỗi attempt thuộc đúng một parent nên không cộng đôi.
- Metric mới `carrier_handover_first_acceptance_rate` chỉ dùng CARRIER_DEMO. Tập là shipment có handover decision event đầu tiên trong `[from,to)`. Numerator là first decision `HANDED_OVER`, denominator gồm first decision `HANDED_OVER` hoặc `HANDOVER_REJECTED`.
- Metric mới `carrier_terminal_full_delivery_rate` chỉ dùng CARRIER_DEMO. Tập là terminal attempt có `reported_at` trong `[from,to)`. Numerator có aggregate FULL, denominator là mọi terminal attempt trong tập.

`GET /api/control/dashboard` và `GET /api/control/dashboard/:code/records` phải echo `source_mode`. Denominator 0 trả value null như SPEC-006. Drill-down delivery trả `attempt_id`, `allocation_id`, `parent_type` và `parent_id`, không trả đồng thời Trip và Shipment cho cùng attempt.

### 10.2 Cutover marker

Migration expand tạo đúng một row trong bảng `transport_cutover`, PK `id` với CHECK `id=1`, mode `LEGACY_INTERNAL`. Khi mode legacy, `activated_at`, `activated_by_operator` và `baseline_sha` là null. Restricted local operator chuyển một chiều sang `CARRIER_DEMO`, đồng thời bắt buộc ba trường này. DB trigger hoặc equivalent transition guard cấm quay lại legacy. Grant chỉ cho operator update và application role chỉ SELECT. Không có Admin UI hoặc API nghiệp vụ để đổi mode.

Mọi writer Trip/Shipment và command cấp role DRIVER dùng một advisory lock key cố định do Transport sở hữu. Writer thường giữ transaction-scoped shared advisory lock, sau đó đọc singleton trước khi ghi. Operator activation giữ transaction-scoped exclusive advisory lock, update singleton và commit. Cách này serialize cutover với writer dù application chỉ có quyền SELECT marker. PK và transition checks vẫn bảo vệ singleton.

Sau marker:

- `POST /api/transport/trips` trả `409 LEGACY_TRIP_CREATION_DISABLED`.
- Trước marker CarrierShipment create trả `409 CARRIER_MODE_NOT_ACTIVE`.
- Shipment create từ chối Allocation có active TripAllocation hoặc bằng chứng đã dispatch legacy. Dispatch được chứng minh khi có DeliveryAttempt, hoặc Trip có `started_at` và membership đã có hiệu lực lúc start, nghĩa là `added_at <= started_at` và `removed_at` null hoặc `removed_at >= started_at`. Equality rõ ràng nghĩa là membership có hiệu lực và bị chặn. Chỉ dữ liệu thiếu hoặc quan hệ thời gian mơ hồ mới fail closed. Membership DRAFT/READY đã release trước departure và không có evidence trên được eligible.
- Legacy Trip DRAFT/READY chỉ được cancel qua route hiện hành sau xác nhận physical custody. Body là `{expected_version,reason,custody_confirmed:true,evidence}`. Reason/evidence 1..500. Cancellation release membership, giữ history và không ghi Inventory.
- Create, update resource/schedule/membership, ready, start và approve Trip reassignment bị chặn. Request bắt đầu trước marker phải revalidate mode trước commit.
- Assigned Driver active chỉ còn quyền list/detail, report và complete đúng Trip IN_TRANSIT lịch sử được gán. Driver không còn quyền `GET /api/orders` và `GET /api/orders/:id`.
- Driver bị khóa hoặc đổi role không được impersonate. Coordinator dùng endpoint ngoại lệ bên dưới.

### 10.3 Legacy Coordinator exception

`POST /api/transport/legacy-trips/:id/delivery-attempts` chỉ Coordinator, nhận Idempotency-Key:

```json
{
  "expected_version": 7,
  "driver_unavailable_reason_code": "ACCOUNT_INACTIVE",
  "reason": "Tài khoản tài xế đã bị khóa trong thời gian drain",
  "evidence": "Biên bản bàn giao nội bộ DEMO-LEGACY-01",
  "allocation_id": "uuid",
  "lines": [
    {
      "allocation_item_id": "uuid",
      "outcome": "FAILED",
      "delivered_quantity": 0,
      "reason": "Không giao được"
    }
  ]
}
```

Chỉ Trip IN_TRANSIT thuộc tập tồn tại tại cutover. `driver_unavailable_reason_code` nhận `ACCOUNT_INACTIVE`, `ROLE_CHANGED` hoặc `OPERATIONALLY_UNAVAILABLE`. Service kiểm trực tiếp User cho hai code đầu. Code cuối yêu cầu evidence nêu căn cứ vận hành. Source là `LEGACY_COORDINATOR`, `reported_by_id` là Coordinator. reason và evidence mỗi trường 1..500 ký tự. Hệ thống không ghi Driver làm actor. Quantity, idempotency và completion rule dùng SPEC-005. Endpoint bị vô hiệu khi không có record cutover hoặc Trip được tạo sau marker.

`POST /api/transport/legacy-trips/:id/complete` chỉ Coordinator, nhận `{expected_version,driver_unavailable_reason_code,reason,evidence}` và trả `200 Trip`. Nó dùng cùng validation Driver unavailable như exception attempt. Trip phải IN_TRANSIT, tồn tại trước marker và mỗi Allocation phải có result hợp lệ theo SPEC-005. Source actor của audit là Coordinator. Command giữ driver assignment lịch sử, không đổi `driver_user_id`, không tạo session hoặc hành động dưới danh tính Driver. Thiếu result trả `409 DELIVERY_RESULT_REQUIRED`.

## 11. Migration và tương thích response

- Thêm enum ADMIN không đổi giá trị role cũ.
- Thêm Carrier, CarrierShipment, CarrierShipmentEvent, singleton `transport_cutover` và recovery consumption theo migration mới.
- DeliveryAttempt mở `trip_id` nullable và thêm `carrier_shipment_id` nullable, `source`. Constraint yêu cầu đúng một parent FK. Mọi row pre-expand giữ `trip_id`, `carrier_shipment_id=null` và raw `source=null`. Không rewrite append-only row để gán source giả. Read projection suy `source_mode=LEGACY_TRIP` chỉ từ `trip_id`. API event source trả null khi không được lưu rõ.
- Write legacy mới sau expand gán `LEGACY_DRIVER` hoặc `LEGACY_COORDINATOR`. Write Carrier mới gán `DEMO_SERVICE` và carrier parent. Không tạo CarrierShipment giả.
- ReturnReceipt thêm delivery_attempt_id nullable. Row và command legacy giữ null theo v1. Command Carrier bắt buộc terminal attempt.
- Các FK lịch sử dùng RESTRICT. Không xóa User, Carrier, Shipment, Trip, Attempt, Receipt hoặc Audit.
- Order API cũ giữ shape và enum hiện hành. UI Carrier dùng dedicated progress tại mục 8.
- Database trống phải migrate và seed demo. Database cũ phải giữ count, ID, FK, quantity, Inventory balance và audit trước/sau.

## 12. Error contract

| HTTP | Code | Trường hợp |
| --- | --- | --- |
| 400 | `VALIDATION_ERROR`, `INVALID_TIME_WINDOW`, `INVALID_QUANTITY`, `INVALID_HANDOVER_LINES`, `DEMO_FIXTURE_VERSION_UNSUPPORTED` | Shape, time, quantity, full-lot line hoặc fixture version sai. |
| 401 | `AUTHENTICATION_REQUIRED` | Thiếu, hết hạn, inactive hoặc session đã revoke. |
| 403 | `FORBIDDEN`, `WAREHOUSE_SCOPE_FORBIDDEN`, `WAREHOUSE_SCOPE_REQUIRED` | Sai role, sai kho hoặc Warehouse Staff chưa được Coordinator gán kho. |
| 404 | `USER_NOT_FOUND`, `CARRIER_NOT_FOUND`, `SHIPMENT_NOT_FOUND`, `TARGET_NOT_FOUND` | Không tồn tại hoặc ngoài scope. |
| 409 | `CONCURRENT_UPDATE`, `IDEMPOTENCY_CONFLICT` | Version cũ hoặc key cũ khác payload. |
| 409 | `LAST_ACTIVE_ADMIN_REQUIRED`, `ACTIVE_TASK_HANDOFF_REQUIRED`, `LEGACY_DRIVER_GRANT_DISABLED` | Vi phạm account lifecycle hoặc cố cấp mới role lịch sử. |
| 409 | `CARRIER_NOT_ACCEPTING` | Carrier không nhận create/change/handover mới. |
| 409 | `CARRIER_MODE_NOT_ACTIVE`, `ALLOCATION_NOT_ISSUED`, `SHIPMENT_ALREADY_EXISTS`, `ALLOCATION_CLAIMED_BY_LEGACY_TRIP`, `ALLOCATION_DISPATCHED_BY_LEGACY_TRIP` | Mode hoặc Allocation không eligible. |
| 409 | `SHIPMENT_STATE_CONFLICT`, `SHIPMENT_TERMINAL_RESULT_EXISTS` | State hoặc terminal batch sai. |
| 409 | `DEMO_FIXTURE_NOT_APPLICABLE`, `DELIVERY_RESULT_INVALID`, `DELIVERY_EXCEEDS_REMAINING` | Fixture không khớp hoặc output provider sai/vượt lượng. |
| 409 | `DELIVERY_TOTAL_INCONSISTENT` | Tổng lịch sử vượt nhu cầu dòng đơn, cần đối soát. |
| 409 | `RETURN_EXCEEDS_OUTSTANDING`, `RETURN_WAREHOUSE_MISMATCH` | Return vi phạm custody hoặc quantity. |
| 409 | `RECOVERY_SOURCE_STALE`, `RECOVERY_SOURCE_EXHAUSTED` | Receipt-line consumption không còn hợp lệ. |
| 409 | `RECOMMENDATION_STALE`, `RECOMMENDATION_ALREADY_DECIDED` | Recommendation stale hoặc terminal. |
| 409 | `LEGACY_TRIP_CREATION_DISABLED`, `LEGACY_TRANSITION_NOT_ALLOWED`, `DRIVER_UNAVAILABLE_EVIDENCE_REQUIRED` | Command legacy vượt cutover contract hoặc thiếu căn cứ ngoại lệ. |
| 409 | `TASK_TERMINAL`, `TASK_ASSIGNEE_INVALID` | Task handoff không hợp lệ. |

Lỗi command rollback dữ liệu nguồn. Trường hợp `RECOMMENDATION_STALE` có thể commit trạng thái STALE và audit của chính đề xuất sau kiểm tra version, theo mục 10.1. Response giữ format hiện hành `{code,message,details}`. Details là array và chỉ chứa field/reason, current version hoặc bounded target IDs cần xử lý, không chứa dữ liệu nhạy cảm.

## 13. Contract test tối thiểu

| Nhóm | Chứng minh bắt buộc |
| --- | --- |
| Admin | Role backend/frontend đồng bộ, bootstrap một lần, last Admin, lock immediate, session revoke, task handoff, stale version và audit. |
| Carrier | Search/filter/sort/page, code unique, accepting race và lịch sử sau ngừng nhận. |
| Shipment | Eligibility, idempotent create, concurrent uniqueness, DRAFT update/cancel, full-lot handover, rejection và no Inventory movement. |
| Demo result | Fixture server-side có version, source/requester, one terminal batch, typed output validation, replay và aggregate đa kho. |
| Return/recovery | Attempt-bound return, exact Inventory movement, receipt consumption race, new Allocation lineage và new shipment only. |
| Legacy | Upgrade old database, cutover marker, no new Trip, DRAFT/READY release, Driver scoped drain, Coordinator evidence route và no impersonation. |
| Offline | Browser flow với outbound Internet bị chặn, không provider credential/token/request và nhãn demo tại mọi surface. |
