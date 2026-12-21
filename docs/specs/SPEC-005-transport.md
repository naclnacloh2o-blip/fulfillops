# SPEC-005 · Điều phối Vận chuyển và Kết quả Giao hàng (Sprint 3)

> Tài liệu tham chiếu cho mô hình chuyến xe nội bộ đã thử nghiệm. Phạm vi Sprint 3 hiện hành xem ở [kế hoạch ba sprint](../phan-cong.md).

## 1. Metadata và mức độ xác minh

- **Spec ID:** `SPEC-005`
- **Version:** `1.0`
- **Status:** Đã kiểm chứng nội bộ theo [báo cáo Sprint 3](../testing/acceptance-report-sprint-3.md). Quy tắc bổ sung là quyết định thiết kế của bản tích hợp.
- **Sprint:** 3
- **Business Problems:** `BP-009`, `BP-010`
- **Features:** `FEAT-010`, `FEAT-011`, `FEAT-012`
- **Functional Requirements:** `FR-030..FR-039`
- **Dependencies:** `SPEC-001`, `SPEC-002`, `SPEC-003`, `SPEC-004`

Tài liệu này là đặc tả hành vi dự kiến. Chỉ khi có migration, source code, test assertion và kết quả chạy mới được đánh dấu “đã triển khai/đã kiểm chứng” trong traceability matrix.

## 2. Phạm vi và ranh giới

Hợp đồng các trường, mã trạng thái HTTP, vai trò và tiêu chí bổ sung nằm ở [SPEC-005 API](SPEC-005-api-contract.md).

### 2.1 Trong phạm vi

- Quản lý phương tiện và hồ sơ tài xế nội bộ.
- Lập một Trip cho một Warehouse; gán một tài xế và một phương tiện.
- Đưa Allocation `ISSUED` cùng kho vào Trip bằng membership join.
- Kiểm tra tải trọng bằng gram nguyên và lịch nửa mở `[start_at, end_at)`.
- Vòng đời Trip; tài xế chỉ thao tác chuyến được gán.
- Kết quả `FULL`, `PARTIAL`, `FAILED` theo từng dòng Allocation, lưu theo attempt và cộng dồn số đã giao.
- Projection fulfillment của Order được suy ra từ Allocation/Task/Trip/Delivery.
- Audit cho mọi command làm thay đổi lịch, membership, state hoặc kết quả giao.

### 2.2 Ngoài phạm vi

- Tối ưu tuyến đường, bản đồ, GPS, giao thông thời gian thực và nhiều điểm lấy hàng.
- Đơn vị vận chuyển bên thứ ba, cước phí, COD, chữ ký/hình ảnh Proof of Delivery.
- Tự động lập phương án điều phối lại, nhận hàng trả về kho và dashboard (`SPEC-006`, Sprint 4).
- Bất kỳ lệnh giữ/trừ/hoàn tồn nào trong Transport. Tồn đã bị trừ khi Allocation được issue trong `SPEC-004`.

## 3. Mô hình nghiệp vụ

### 3.1 Quan hệ thực thể

```mermaid
erDiagram
    USER ||--o| DRIVER_PROFILE : "role DRIVER"
    VEHICLE ||--o{ TRIP : assigned
    USER ||--o{ TRIP : drives
    WAREHOUSE ||--o{ TRIP : origin
    TRIP ||--o{ TRIP_ALLOCATION : contains
    ALLOCATION ||--o{ TRIP_ALLOCATION : membership_history
    TRIP ||--o{ DELIVERY_ATTEMPT : records
    ALLOCATION ||--o{ DELIVERY_ATTEMPT : concerns
    DELIVERY_ATTEMPT ||--|{ DELIVERY_RESULT_LINE : has
    ALLOCATION_ITEM ||--o{ DELIVERY_RESULT_LINE : accumulates
```

Không tạo thực thể `Shipment` chứa lại số lượng. Allocation `ISSUED` là shipment unit. `TripAllocation` chỉ ghi membership và lịch sử gắn/gỡ.

### 3.2 Vòng đời

```text
Trip: DRAFT → READY → IN_TRANSIT → COMPLETED
        └──────────→ CANCELLED
              └────────→ CANCELLED

Delivery line projection:
PENDING → PARTIALLY_DELIVERED → DELIVERED
    └────────────→ FAILED
```

- `DRAFT`: Coordinator có thể chỉnh lịch, driver, vehicle và membership; mọi lần lưu đều kiểm tra lại.
- `READY`: đã đủ driver, vehicle, interval, có ít nhất một Allocation và vượt qua capacity/schedule check.
- `IN_TRANSIT`: chỉ assigned driver bắt đầu; membership và assignment bất biến.
- `COMPLETED`: driver đã nộp ít nhất một result cho mỗi Allocation trong chuyến; có thể còn partial/failed để Sprint 4 xử lý.
- `CANCELLED`: chỉ trước `IN_TRANSIT`; gỡ membership active nhưng giữ lịch sử; không đổi Inventory/Allocation quantity.

## 4. Actors và Use Cases

### `UC-020` — Quản lý phương tiện và tài xế

- **Actor chính:** `COORDINATOR`.
- **Trigger:** Cần chuẩn bị nguồn lực lập chuyến.
- **Preconditions:** Đã xác thực; tài xế là User `DRIVER`.
- **Main flow:** Coordinator tạo/sửa/activate/deactivate Vehicle; xem tài xế hoạt động và lịch bận.
- **Alternative:** Phương tiện/tài xế inactive vẫn hiển thị trong lịch sử nhưng không được gán mới.
- **Exception:** Mã xe trùng, tải trọng không dương, role sai hoặc version cũ → từ chối toàn bộ.
- **Postconditions:** Resource hợp lệ, có version và audit.

### `UC-021` — Lập chuyến từ Allocation đã issue

- **Actor chính:** `COORDINATOR`.
- **Trigger:** Có phần hàng `ISSUED` sẵn sàng giao.
- **Preconditions:** Các Allocation cùng Warehouse, chưa có membership active, có snapshot khối lượng đầy đủ.
- **Main flow:** Chọn interval, driver, vehicle, Allocation; hệ thống khóa resource/membership, tính tải, kiểm tra overlap, tạo Trip `DRAFT` và audit.
- **Alternative:** Coordinator lưu DRAFT rồi sửa; command chuyển `READY` kiểm tra lại trên dữ liệu đã khóa.
- **Exception:** Allocation sai kho/sai state/đã gắn; thiếu weight; quá tải; interval sai; resource inactive/trùng lịch; version cũ → không ghi dở.
- **Postconditions:** Trip và membership nhất quán; Inventory không thay đổi.

### `UC-022` — Sửa, sẵn sàng hoặc hủy chuyến trước khởi hành

- **Actor chính:** `COORDINATOR`.
- **Trigger:** Đổi kế hoạch trước khởi hành, xác nhận sẵn sàng hoặc hủy chuyến.
- **Preconditions:** Trip `DRAFT`/`READY`, có `expected_version` mới nhất.
- **Main flow:** Sửa assignment/schedule/membership trong `DRAFT`; chuyển `READY`; hoặc hủy `DRAFT/READY` có lý do.
- **Alternative:** Hủy gỡ membership active để Allocation có thể lập chuyến khác, nhưng giữ bản ghi history.
- **Exception:** Trip đã `IN_TRANSIT/COMPLETED/CANCELLED`, conflict mới hoặc stale version → `409` và không mutation.
- **Postconditions:** Lịch và membership thỏa invariant; có audit before/after/reason.

### `UC-023` — Tài xế bắt đầu chuyến

- **Actor chính:** assigned `DRIVER`.
- **Trigger:** Tài xế nhận chuyến sẵn sàng và bắt đầu vận chuyển.
- **Preconditions:** Trip `READY`, user là driver được gán, resource vẫn active.
- **Main flow:** Driver bắt đầu; hệ thống chốt `started_at`, chuyển `IN_TRANSIT`, tăng version và audit.
- **Exception:** Driver khác, state/version sai → từ chối; không có lệnh trừ tồn.
- **Postconditions:** Trip bất biến về resource, interval và membership.

### `UC-024` — Báo kết quả giao theo dòng

- **Actor chính:** assigned `DRIVER`.
- **Trigger:** Phát sinh kết quả giao thực tế cho lô trên chuyến.
- **Preconditions:** Trip `IN_TRANSIT`; Allocation thuộc membership của Trip; mỗi line thuộc Allocation.
- **Main flow:** Driver gửi một attempt với idempotency key và `FULL/PARTIAL/FAILED` cho từng line; hệ thống khóa line, kiểm tra phần còn lại, ghi attempt/lines/audit và tính projection cộng dồn.
- **Alternative:** Cùng idempotency key và payload trả lại kết quả cũ; key cũ với payload khác bị từ chối.
- **Exception:** `FULL` không giao hết remaining; `PARTIAL` giao `0` hoặc hết remaining; `FAILED` có delivered > 0; partial/failed thiếu reason; tổng vượt issued → rollback attempt.
- **Postconditions:** Lịch sử append-only; tổng giao không vượt issued; failure không tăng tồn.

### `UC-025` — Hoàn tất chuyến và xem tiến độ đơn

- **Actor chính:** assigned `DRIVER` (hoàn tất), `COORDINATOR` (xem tiến độ).
- **Trigger:** Tài xế kết thúc chuyến hoặc điều phối viên mở tiến độ đơn.
- **Preconditions:** Trip `IN_TRANSIT`; mỗi Allocation đã có ít nhất một result line hoặc kết quả thất bại cho phần chưa giao.
- **Main flow:** Driver complete Trip; hệ thống chốt `completed_at`; Order API tính `fulfillment_status` từ dữ liệu nguồn.
- **Exception:** Còn Allocation không có result → `409 DELIVERY_RESULT_REQUIRED`.
- **Postconditions:** Trip `COMPLETED`; partial/failed được giữ là ngoại lệ, không tự return/reallocate.

## 5. User Stories, Functional Requirements, AC và Test Case

### `FEAT-010` — Transport Resources

#### `US-023` — Quản lý nguồn lực vận chuyển

> Là Coordinator, tôi muốn quản lý phương tiện và biết tài xế nào có thể nhận chuyến, để không lập kế hoạch trên nguồn lực vô hiệu hoặc đang bận.

| FR / AC | Tiêu chí nghiệm thu | TC |
|---|---|---|
| `FR-030`, `AC-FR030-01` | Coordinator tạo/sửa/deactivate Vehicle có `vehicle_code` duy nhất, `max_payload_grams > 0`, version và audit; role khác bị `403`. | `TC-060`, `TC-061` |
| `FR-031`, `AC-FR031-01` | Danh sách resource trả active state và các interval bận; User không có role `DRIVER` không thể được gán. | `TC-062` |

### `FEAT-011` — Trip Planning

#### `US-024` — Lập chuyến hợp lệ từ phần hàng đã xuất

> Là Coordinator, tôi muốn gom các Allocation đã issue cùng kho vào một chuyến phù hợp tải trọng và lịch, để kế hoạch có thể thực thi và không nhân đôi hàng.

| FR / AC | Tiêu chí nghiệm thu | TC |
|---|---|---|
| `FR-032`, `AC-FR032-01` | Tạo Trip với một Warehouse, một active DRIVER, một active Vehicle, interval hợp lệ và ít nhất một Allocation `ISSUED` cùng kho; không có InventoryMovement mới. | `TC-063` |
| `FR-033`, `AC-FR033-01` | Tổng `issued_quantity * weight_snapshot_grams` không vượt payload; đúng bằng capacity được chấp nhận; thiếu weight bị chặn có line ID. | `TC-064`, `TC-065` |
| `FR-034`, `AC-FR034-01` | Cùng driver hoặc vehicle không có hai Trip active với interval overlap; `end_at == next.start_at` không overlap; hai request tranh lịch chỉ một request thành công. | `TC-066`, `TC-067` |
| `FR-035`, `AC-FR035-01` | Mỗi Allocation chỉ có một membership active. Allocation sai state/sai kho/đã gắn làm rollback toàn Trip. | `TC-068` |

#### `US-025` — Quản lý vòng đời chuyến trước departure

> Là Coordinator, tôi muốn sửa, đánh dấu sẵn sàng hoặc hủy chuyến có kiểm tra version, để xử lý thay đổi kế hoạch mà không phá vỡ membership.

| FR / AC | Tiêu chí nghiệm thu | TC |
|---|---|---|
| `FR-036`, `AC-FR036-01` | Chỉ DRAFT được sửa membership/resource/interval; READY phải kiểm tra lại capacity, schedule và membership trong transaction. | `TC-069` |
| `FR-036`, `AC-FR036-02` | Hủy DRAFT/READY có reason sẽ gỡ membership active và ghi audit, không thay Inventory/Allocation quantity; state sau departure bị từ chối. | `TC-070` |

### `FEAT-012` — Delivery Execution

#### `US-026` — Thực hiện chuyến đúng assignment

> Là Driver, tôi muốn xem và bắt đầu chuyến được gán cho mình, để chỉ nhận đúng phần hàng và trách nhiệm của tôi.

| FR / AC | Tiêu chí nghiệm thu | TC |
|---|---|---|
| `FR-037`, `AC-FR037-01` | Driver chỉ xem Trip được gán theo projection không có giá/tổng tiền; driver khác nhận `404`/không suy ra sự tồn tại. | `TC-071` |
| `FR-037`, `AC-FR037-02` | Chỉ assigned driver bắt đầu Trip READY; state thành IN_TRANSIT, chốt started_at, membership bất biến và không trừ tồn lần nữa. | `TC-072` |

#### `US-027` — Báo giao full/partial/fail theo dòng và cộng dồn

> Là Driver, tôi muốn báo kết quả thực tế cho từng dòng hàng, để Coordinator biết chính xác số đã giao và phần còn ngoại lệ.

| FR / AC | Tiêu chí nghiệm thu | TC |
|---|---|---|
| `FR-038`, `AC-FR038-01` | FULL giao đúng remaining; PARTIAL giao `1..remaining-1` và bắt buộc reason; FAILED giao `0` và bắt buộc reason. Mọi line thuộc Allocation/Trip hiện tại. | `TC-073` |
| `FR-038`, `AC-FR038-02` | Attempt append-only có idempotency key; retry cùng payload không cộng lần hai; payload khác cùng key bị conflict; hai attempt song song không thể làm tổng giao vượt issued. | `TC-074`, `TC-075` |
| `FR-038`, `AC-FR038-03` | Failed/partial không tạo InventoryMovement hoặc tăng tồn; hoàn tất Trip có remaining sẽ giữ projection exception cho Sprint 4. | `TC-076` |

#### `US-028` — Xem tiến độ fulfillment của đơn

> Là Coordinator, tôi muốn thấy trạng thái fulfillment được suy ra từ các bản ghi nguồn, để không nhầm trạng thái tiếp nhận đơn với tiến độ thực hiện.

| FR / AC | Tiêu chí nghiệm thu | TC |
|---|---|---|
| `FR-039`, `AC-FR039-01` | `fulfillment_status` tuân thủ thứ tự xác định tại `BR-039` và không ghi đè `Order.status`. | `TC-077` |
| `FR-039`, `AC-FR039-02` | Order chỉ `DELIVERED` khi tổng delivered trên mọi dòng bằng quantity đơn; một dòng còn thiếu phải là partial/exception theo dữ liệu nguồn. | `TC-078`, `TC-079` |

## 6. Business Rules

### `BR-030` — Allocation `ISSUED` là đơn vị giao

- Chỉ Allocation `ISSUED` được gắn Trip.
- Sau issue, warehouse, item và issued quantity bất biến.
- Transport không tạo `RESERVE`, `RELEASE` hay `DEDUCT` movement.

### `BR-031` — Một Trip, một kho

Mọi active membership của Trip phải có `allocation.warehouse_id = trip.warehouse_id`. Nếu kho ngừng hoạt động sau khi hàng đã cam kết, lô ISSUED hiện hữu vẫn có thể đi chuyến từ kho đó. Áp dụng BR-020–024 của SPEC-004 khi tạo lượng giữ mới. Vi phạm một membership làm rollback cả command.

### `BR-032` — Capacity chính xác bằng gram nguyên

`weight_snapshot_grams = unit_weight_kg_snapshot * 1000`, chỉ chấp nhận khi kết quả là số nguyên không âm. Tải Trip là tổng `allocation_item.quantity * weight_snapshot_grams`. Thiếu weight chặn READY; không dùng weight catalog hiện hành thay thế.

### `BR-033` — Khoảng lịch và conflict

- `scheduled_start_at < scheduled_end_at`.
- Khoảng lịch là `[start, end)`.
- Hai khoảng xung đột khi `a.start < b.end AND b.start < a.end`.
- DRAFT, READY, IN_TRANSIT giữ slot; CANCELLED không giữ slot. COMPLETED là history và không tạo conflict mới ngoài interval đã qua.

### `BR-034` — Khóa membership

Mỗi Allocation chỉ có một `TripAllocation` active (`removed_at IS NULL`). Cần partial unique index trên `allocation_id WHERE removed_at IS NULL`; service vẫn kiểm tra lại trong transaction.

### `BR-035` — Phân quyền và projection

- Coordinator quản lý resource/Trip và xem toàn bộ.
- Driver chỉ xem/bắt đầu/báo kết quả/hoàn tất Trip được gán.
- Warehouse staff không có command Sprint 3; việc issue thuộc `SPEC-004`.
- Driver projection không có giá, tổng tiền hoặc audit nhạy cảm.

### `BR-036` — Kết quả giao append-only và cộng dồn

- `FULL`: delivered quantity bằng remaining trước attempt.
- `PARTIAL`: delivered quantity từ `1` đến `remaining - 1`, reason bắt buộc.
- `FAILED`: delivered quantity `0`, reason bắt buộc.
- `cumulative_delivered = SUM(result_line.delivered_quantity)` và không được vượt AllocationItem quantity.
- Result không được sửa/xóa. Sai sót được xử lý bằng correction event có tham chiếu result gốc; correction ngoài UI Sprint 3 và chỉ Coordinator có thẩm quyền.

### `BR-037` — Idempotency

Mỗi delivery attempt có `(trip_id, idempotency_key)` duy nhất. Cùng key + cùng canonical payload trả response cũ; cùng key + payload khác trả `409 IDEMPOTENCY_CONFLICT`.

### `BR-038` — Hoàn tất chuyến không tự xử lý ngoại lệ

Trip có thể `COMPLETED` với partial/failed sau khi mọi Allocation đã được báo kết quả. Hệ thống không tự tăng tồn, tự tạo allocation hay tự gán chuyến khác.

### `BR-039` — Fulfillment projection của Order

> Đối chiếu triển khai Sprint 3 trong [fulfillment-status.ts](../../backend/src/modules/orders/fulfillment-status.ts). Sau `CANCELLED`, nếu có `closedShortAt` thì trả `CLOSED_SHORT` trước khi xét `DELIVERED`. Ở bước xét `IN_TRANSIT`, một phân bổ còn hiệu lực có vận đơn đối tác `HANDED_OVER` hoặc thuộc chuyến đang `IN_TRANSIT` đều đủ điều kiện, kể cả khi đã giao một phần. Ở bước sẵn sàng, mỗi phân bổ còn hiệu lực có thể có nhiệm vụ `READY` hoặc trạng thái `ISSUED`. Các điểm này mô tả hành vi hiện tại để đối chiếu với thứ tự bên dưới.

Thứ tự đánh giá, từ cao xuống thấp:

1. `CANCELLED` nếu `Order.status = CANCELLED`.
2. `DELIVERED` nếu tổng delivered của mỗi OrderItem bằng quantity đơn.
3. `IN_TRANSIT` nếu có Trip membership `IN_TRANSIT`.
4. `PARTIALLY_DELIVERED` nếu tổng delivered toàn đơn > 0 nhưng chưa đủ.
5. `EXCEPTION` nếu có task `BLOCKED` hoặc delivery `FAILED` và chưa có xử lý tiếp theo.
6. `READY_FOR_TRANSPORT` nếu mọi Allocation active đều `ISSUED` và chưa in-transit.
7. `PREPARING` nếu đã có Allocation active nhưng chưa đủ điều kiện trên.
8. `UNALLOCATED` nếu chưa có Allocation active.

Projection này không ghi đè `Order.status` và không được dùng thay cho state transition của thực thể nguồn.

## 7. Yêu cầu dữ liệu và ràng buộc

| Thực thể | Trường tối thiểu | Ràng buộc chính |
|---|---|---|
| `DriverProfile` | `user_id`, `license_number?`, `active`, `version`, timestamps | `user_id` unique; User role DRIVER; không xóa cứng. |
| `Vehicle` | `vehicle_code`, `plate_number`, `max_payload_grams`, `active`, `version`, timestamps | code/plate unique; payload > 0; không xóa cứng. |
| `Trip` | `trip_code`, `warehouse_id`, `driver_user_id`, `vehicle_id`, `scheduled_start_at`, `scheduled_end_at`, `status`, `version`, actor/time lifecycle | code unique; start < end; FK restrict; version >= 1. |
| `TripAllocation` | `trip_id`, `allocation_id`, `added_at`, `added_by`, `removed_at?`, `removed_by?`, `remove_reason?` | chỉ mục `(trip_id, allocation_id)`; partial unique cho `allocation_id` active. Gắn lại tạo một lượt mới. |
| `DeliveryAttempt` | `trip_id`, `allocation_id`, `idempotency_key`, `payload_hash`, `sequence`, `reported_by`, `reported_at` | unique `(trip_id, idempotency_key)`, unique `(trip_id, sequence)`; actor là assigned driver, lô thuộc membership đang hiệu lực. Sequence theo version đã khóa phân biệt các lần cùng timestamp. |
| `DeliveryResultLine` | `attempt_id`, `allocation_item_id`, `outcome`, `delivered_quantity`, `reason?` | unique `(attempt_id, allocation_item_id)`; delivered >= 0; outcome/quantity/reason khớp `BR-036`. |

Khối lượng dùng `OrderItem.unit_weight_kg_snapshot` Decimal(9,3) làm nguồn và chuyển sang BigInt gram trong domain. Không dùng JavaScript `Number` cho tổng có nguy cơ vượt `MAX_SAFE_INTEGER`.

## 8. Transaction, concurrency và rollback

| Command | Thứ tự khóa tối thiểu | Hậu điều kiện |
|---|---|---|
| Tạo/sửa/READY Trip | Trip hiện hữu khi sửa, tiếp theo Driver User → Vehicle → Warehouse → các Allocation theo ID. Kiểm tra overlap khi giữ khóa driver/vehicle. | Capacity/schedule/membership được kiểm tra lại; Trip + membership + audit cùng commit hoặc cùng rollback. |
| Start Trip | Trip → Driver User → Vehicle | State/version/assigned driver đúng; chỉ state/time/audit thay đổi. |
| Report delivery | Trip → Allocation → AllocationItems theo ID → attempt key | Tổng delivered được kiểm tra trên dữ liệu đã khóa; attempt/lines/audit nguyên tử. |
| Complete/Cancel | Trip → memberships theo ID | State và lịch sử membership/audit nhất quán; không mutation Inventory. |

Ngoài optimistic `expected_version`, database phải có unique/partial unique constraint để bảo vệ khi hai process chạy đồng thời. Lỗi constraint được chuyển thành error code nghiệp vụ, không lộ SQL.

## 9. API Contract đề xuất

> URL dưới đây là contract đề xuất. Chi tiết kiểu dữ liệu, response, mã HTTP và endpoint bổ sung đã chốt trong [hợp đồng tích hợp](SPEC-005-api-contract.md). Mọi thay đổi tiếp theo cần đồng bộ đặc tả và test.

| Method & URL | Actor | Mục đích / payload chính |
|---|---|---|
| `GET /api/transport/resources` | Coordinator | Danh sách driver/vehicle, active state và interval bận. |
| `POST /api/transport/vehicles` | Coordinator | `{vehicle_code, plate_number, max_payload_grams}`. |
| `PATCH /api/transport/vehicles/:id` | Coordinator | `{expected_version, ...fields}`; deactivate là soft-state. |
| `GET /api/transport/trips` | Coordinator; Driver scoped | Filter state/time/warehouse; Driver chỉ nhận chuyến của mình. |
| `GET /api/transport/trips/:id` | Coordinator; assigned Driver | Projection theo role, gồm allocation/items và cumulative delivery. |
| `POST /api/transport/trips` | Coordinator | `{warehouse_id, driver_user_id, vehicle_id, scheduled_start_at, scheduled_end_at, allocation_ids}`. |
| `PATCH /api/transport/trips/:id` | Coordinator | DRAFT only; `{expected_version, ...assignment/schedule/allocation_ids}`. |
| `POST /api/transport/trips/:id/ready` | Coordinator | `{expected_version}`; kiểm tra lại toàn bộ invariant. |
| `POST /api/transport/trips/:id/cancel` | Coordinator | `{expected_version, reason}`; chỉ DRAFT/READY. |
| `POST /api/transport/trips/:id/start` | assigned Driver | `{expected_version}`; READY → IN_TRANSIT. |
| `POST /api/transport/trips/:id/delivery-attempts` | assigned Driver | Header `Idempotency-Key`; `{allocation_id, lines:[{allocation_item_id,outcome,delivered_quantity,reason?}]}`. |
| `POST /api/transport/trips/:id/complete` | assigned Driver | `{expected_version}`; chặn nếu thiếu result. |

Response quantity là integer. Timestamps là ISO-8601 UTC. BigInt gram được serialize thành chuỗi thập phân nếu vượt integer an toàn của JSON client; contract phải dùng một kiểu nhất quán trong toàn API.

## 10. Error Contract tối thiểu

| HTTP | Code | Ý nghĩa |
|---|---|---|
| 400 | `VALIDATION_ERROR`, `INVALID_INTERVAL`, `INVALID_DELIVERY_RESULT` | Payload/hình thức không hợp lệ. |
| 401/403 | `UNAUTHENTICATED`, `FORBIDDEN` | Thiếu phiên hoặc sai role/assignment. |
| 404 | `TRIP_NOT_FOUND`, `RESOURCE_NOT_FOUND`, `ALLOCATION_NOT_FOUND` | Không tồn tại hoặc ngoài scope actor. |
| 409 | `CONCURRENT_UPDATE`, `TRIP_STATE_CONFLICT`, `RESOURCE_SCHEDULE_CONFLICT` | Stale version, sai state hoặc trùng lịch. |
| 409 | `ALLOCATION_NOT_ISSUED`, `ALLOCATION_ALREADY_ASSIGNED`, `WAREHOUSE_MISMATCH` | Vi phạm membership. |
| 409 | `VEHICLE_CAPACITY_EXCEEDED`, `WEIGHT_SNAPSHOT_REQUIRED` | Không thỏa capacity hoặc thiếu dữ liệu. |
| 409 | `DELIVERY_QUANTITY_EXCEEDED`, `DELIVERY_RESULT_REQUIRED`, `IDEMPOTENCY_CONFLICT` | Vi phạm kết quả giao/idempotency. |

Lỗi không được phản chiếu stack, SQL, session metadata hoặc dữ liệu thương mại không thuộc projection.

## 11. Traceability và bằng chứng cần thu thập

| Business Problem | UC | Feature / US | FR / AC | TC |
|---|---|---|---|---|
| `BP-009` | `UC-020` | `FEAT-010`, `US-023` | `FR-030..031`, `AC-FR030-01`, `AC-FR031-01` | `TC-060..062` |
| `BP-009` | `UC-021`, `UC-022` | `FEAT-011`, `US-024..025` | `FR-032..036`, `AC-FR032-01..AC-FR036-02` | `TC-063..070` |
| `BP-010` | `UC-023` | `FEAT-012`, `US-026` | `FR-037`, `AC-FR037-01..02` | `TC-071..072` |
| `BP-010` | `UC-024`, `UC-025` | `FEAT-012`, `US-027..028` | `FR-038..039`, `AC-FR038-01..AC-FR039-02` | `TC-073..079` |

Bằng chứng nghiệm thu Sprint 3 phải gồm: API assertion; DB hậu điều kiện cho Trip/membership/result/audit; xác nhận không có movement/tồn thay đổi; test concurrency thật trên PostgreSQL; UI role flow; build/typecheck/lint và kết quả test mới chạy.
