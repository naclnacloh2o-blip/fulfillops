# SPEC-006 · Kiểm soát Ngoại lệ, Đề xuất Điều phối và Dashboard (Sprint 4)

> Tài liệu tham chiếu cho phương án điều hành đã thử nghiệm. Xem [kế hoạch ba sprint](../phan-cong.md) để tra các việc còn lại.

## 1. Metadata và mức độ xác minh

- **Spec ID:** `SPEC-006`
- **Version:** `1.0`
- **Status:** Đã kiểm chứng nội bộ theo [báo cáo Sprint 4](../testing/acceptance-report-sprint-4.md). Quy tắc bổ sung là quyết định thiết kế của bản tích hợp.
- **Sprint:** 4
- **Business Problems:** `BP-011`, `BP-012`, `BP-013`
- **Features:** `FEAT-013`, `FEAT-014`, `FEAT-015`
- **Functional Requirements:** `FR-040..FR-049`
- **Dependencies:** `SPEC-001..SPEC-005`

Tài liệu này đặc tả Control Plane đọc workflow hiện hành, tạo Alert/Recommendation và gọi command của module sở hữu khi được phê duyệt. Alert/Recommendation không phải SSOT thay thế Allocation, WarehouseTask, Trip, Delivery hay Inventory.

**Ranh giới tích hợp hiện tại:** PR #9 chỉ đăng ký Alert inbox đọc-only tại mục `24-A`; các luồng Control Plane còn lại trong tài liệu là thiết kế/thử nghiệm tham chiếu, không được bật bằng PR này.

## 2. Phạm vi và nguyên tắc an toàn

### 2.1 Trong phạm vi

- Phát hiện các ngoại lệ từ trạng thái hiện tại: task `BLOCKED`, task quá mốc suy ra `effective_task_due_at`, Trip quá giờ khởi hành, Order quá `expected_delivery_at`, delivery `FAILED`/còn partial, dữ liệu bắt buộc cho vận chuyển bị thiếu.
- Vòng đời Alert `OPEN → ACKNOWLEDGED → RESOLVED` và `OPEN → RESOLVED`, có actor, reason, evidence và audit.
- Inbox chỉ đọc cho Coordinator, tái sử dụng danh sách `OperationalAlert`; không thêm trạng thái đọc theo user, bảng hoặc API notification.
- Sinh/xếp hạng Recommendation offline, deterministic, giải thích được và không có side effect.
- Coordinator phê duyệt thay toàn bộ kế hoạch Allocation **trước issue** trong một transaction.
- Coordinator phê duyệt đổi resource/schedule/membership Trip **trước departure** mà không mutation Inventory.
- Xác nhận hàng vật lý trả về trước khi tăng tồn; tách return khỏi delivery failure.
- Dashboard KPI có công thức, time window, timezone và drill-down tới dữ liệu nguồn.

### 2.2 Ngoài phạm vi

- Machine learning, LLM, dự báo nhu cầu, solver tối ưu tuyến, bản đồ/traffic API.
- Tự động phê duyệt hoặc thay đổi workflow mà không có Coordinator.
- Thay Allocation đã `ISSUED`; gán lại Trip `IN_TRANSIT/COMPLETED`; coi failed delivery là returned stock.
- Kho dữ liệu phân tích riêng, streaming, BI bên thứ ba, tính toán chi phí/tài chính.

## 3. Quyết định về metadata tác nghiệp

`recipient_phone` và `expected_delivery_at` đã có trong schema Sprint 1 nhưng contract công khai Sprint 1 chưa nhận/trả hai trường này. Từ Sprint 3–4, chốt giả định thiết kế sau:

1. API tạo/sửa đơn thủ công có thể nhận tùy chọn `recipient_phone` và `expected_delivery_at`; cập nhật tuân theo version/audit/snapshot rules của Order.
2. CSV v1 **giữ nguyên chính xác 5 cột**; không thêm hai trường này vào CSV để tránh phá contract.
3. Dữ liệu legacy `NULL` được giữ `NULL`; không suy đoán số điện thoại/deadline.
4. Coordinator được xem hai trường. Assigned Driver chỉ xem tên, địa chỉ, phone nullable và `expected_delivery_at` qua **Trip projection của chuyến được gán cho chính mình**; Driver khác, Order endpoint chung cho Driver và Warehouse Staff không được mở rộng projection.
5. Order `expected_delivery_at IS NULL` không sinh Alert quá hạn theo deadline; dashboard báo tỷ lệ thiếu deadline để người dùng biết giới hạn dữ liệu.

Đây là quyết định thiết kế để làm rõ trường dữ liệu chưa được dùng, không phải bằng chứng các bên đã phê duyệt.

## 4. Actors và Use Cases

### `UC-026` — Theo dõi và xử lý Alert

- **Actor chính:** `COORDINATOR`; **actor hệ thống:** scheduler/evaluator.
- **Trigger:** Timer đánh giá theo chu kỳ hoặc điều phối viên yêu cầu đánh giá sau thay đổi quy trình.
- **Preconditions:** Rule code hoạt động; entity nguồn tồn tại.
- **Main flow:** Evaluator đọc snapshot, upsert Alert active theo rule/entity, lưu evidence và `last_detected_at`; Coordinator acknowledge hoặc resolve có reason.
- **Alternative:** Nếu điều kiện không còn, evaluator có thể auto-resolve chỉ với rule đánh dấu `auto_resolvable`; audit ghi actor hệ thống.
- **Exception:** Chạy scheduler lặp không tạo Alert active trùng; actor sai role hoặc state sai bị từ chối.
- **Postconditions:** Mỗi rule/entity có tối đa một Alert active; lịch sử có actor/reason/evidence.

### `UC-027` — Sinh và xem Recommendation giải thích được

- **Actor chính:** `COORDINATOR`.
- **Trigger:** Coordinator yêu cầu phương án cho Alert hoặc entity ngoại lệ.
- **Preconditions:** Alert/entity chưa resolved; loại recommendation được hỗ trợ.
- **Main flow:** Engine đọc một DB snapshot, loại candidate vi phạm hard constraint, xếp hạng candidate hợp lệ theo tuple đã công bố, lưu component/reason/version và trả danh sách.
- **Alternative:** Không có candidate thì Recommendation `NO_FEASIBLE_OPTION` kèm danh sách constraint chặn.
- **Exception:** Entity không còn hợp lệ hoặc thiếu dữ liệu → không bịa phương án, ghi lý do.
- **Postconditions:** Không Allocation/Trip/Inventory nào thay đổi.

### `UC-028` — Phê duyệt thay kế hoạch Allocation trước issue

- **Actor chính:** `COORDINATOR`.
- **Trigger:** Cảnh báo hoặc biến động tồn đòi hỏi đổi nguồn giữ trước khi xuất.
- **Preconditions:** Order `CONFIRMED`, không Allocation nào của kế hoạch hiện tại `ISSUED`; recommendation còn hiệu lực; có `expected_version`.
- **Main flow:** Khóa Order → Allocation/Task → Inventory theo thứ tự; kiểm tra lại candidate; release reservation cũ, đóng task/allocation cũ, reserve phương án mới, tạo task mới và audit trong một transaction.
- **Alternative:** Task cũ đang `IN_PROGRESS/READY/BLOCKED` vẫn có thể thay trước issue, nhưng reason bắt buộc và history task không bị xóa.
- **Exception:** Có bất kỳ Allocation `ISSUED`, availability thay đổi, recommendation stale hoặc transaction lỗi → rollback toàn bộ.
- **Postconditions:** Tổng allocation mới khớp OrderItem; reservation ròng khớp phương án mới; không trừ on-hand.

### `UC-029` — Phê duyệt điều phối Trip trước departure

- **Actor chính:** `COORDINATOR`.
- **Trigger:** Phương tiện, người giao, lịch hoặc chuyến nguồn cần thay đổi trước giờ xe chạy.
- **Preconditions:** Trip `DRAFT/READY`; không `started_at`; recommendation còn hiệu lực.
- **Main flow:** Khóa Trip/resource/membership; kiểm tra lại capacity/schedule; thay driver/vehicle/interval hoặc gỡ-gắn membership nguyên tử; ghi audit.
- **Alternative:** Chuyển Allocation `ISSUED` sang Trip khác trước departure bằng cách gỡ membership active cũ rồi gắn membership mới trong cùng transaction.
- **Exception:** Trip đã `IN_TRANSIT`, membership duplicate, conflict lịch/tải hoặc stale version → rollback; không InventoryMovement.
- **Postconditions:** Mỗi Allocation có tối đa một membership active; issued quantity không đổi.

### `UC-030` — Xác nhận hàng trả và xem dashboard

- **Actor chính:** `WAREHOUSE_STAFF` của kho gốc (nhận hàng trả), `COORDINATOR` (xem/duyệt và dashboard).
- **Trigger:** Hàng chưa giao được quay về kho hoặc điều phối viên cần đối soát một cửa sổ báo cáo.
- **Preconditions return:** Delivery còn quantity chưa giao; hàng vật lý đã về đúng kho; line/quantity chưa được receipt trước đó.
- **Main flow return:** Warehouse staff đếm và xác nhận ReturnReceipt có idempotency key; transaction khóa delivery/allocation/inventory, tăng on-hand, ghi movement `RETURN`, receipt và audit.
- **Main flow dashboard:** Coordinator chọn time window; hệ thống tính KPI bằng truy vấn từ dữ liệu nguồn và trả denominator/numerator/drill-down.
- **Exception:** Return vượt remaining, sai kho, retry key khác payload hoặc cạnh tranh → rollback; dữ liệu legacy thiếu deadline không được gán deadline giả.
- **Postconditions:** Tồn chỉ tăng bằng số đã nhận; KPI có thể đối soát với danh sách record nguồn.

## 5. User Stories, Functional Requirements, AC và Test Case

### `FEAT-013` — Alerts

#### `US-029` — Phát hiện ngoại lệ không trùng

> Là Coordinator, tôi muốn có một hàng đợi cảnh báo từ workflow hiện tại, để phát hiện task chặn/quá hạn, chuyến trễ và giao thất bại trước khi mất cam kết giao.

| FR / AC | Tiêu chí nghiệm thu | TC |
|---|---|---|
| `FR-040`, `AC-FR040-01` | Evaluator sinh đúng rule `ORDER_ALLOCATION_SHORTAGE`, `TASK_BLOCKED`, `TASK_OVERDUE`, `TRIP_DEPARTURE_OVERDUE`, `ORDER_DELIVERY_OVERDUE`, `DELIVERY_FAILED_OR_PARTIAL`, `TRANSPORT_DATA_MISSING` từ record nguồn và evidence có ID/time/version. | `TC-080`, `TC-081` |
| `FR-040`, `AC-FR040-02` | Chạy lặp hoặc song song chỉ có một Alert active cho `(rule_code, entity_type, entity_id)`; lần sau cập nhật `last_detected_at`/evidence. | `TC-082` |
| `FR-040`, `AC-FR040-03` | Deadline nullable không sinh alert thời gian giả; expected_delivery_at đã qua và chưa delivered sinh alert đúng timezone/instant. | `TC-083` |
| `FR-040`, `AC-FR040-04` | Evaluator tự chạy theo chu kỳ, dùng giờ máy chủ và ghi lịch sử actor hệ thống. Mặc định 60 giây, test dùng chu kỳ ngắn. | `TC-101` |

### `US-030` — Acknowledge và resolve Alert có truy vết

> Là Coordinator, tôi muốn nhận xử lý và đóng cảnh báo có lý do, để nhóm biết vấn đề nào đang được chịu trách nhiệm và cách đã xử lý.

| FR / AC | Tiêu chí nghiệm thu | TC |
|---|---|---|
| `FR-041`, `AC-FR041-01` | Coordinator thực hiện OPEN→ACKNOWLEDGED→RESOLVED hoặc OPEN→RESOLVED có reason/version/audit; role khác bị `403`. | `TC-084` |
| `FR-041`, `AC-FR041-02` | Resolve Alert không tự sửa entity nguồn; nếu rule vẫn đúng sau khi resolve, lần evaluator sau có thể mở occurrence mới có liên kết history. | `TC-085` |

### `FEAT-014` — Recommendations & Reallocation

#### `US-031` — Nhận phương án xếp hạng giải thích được

> Là Coordinator, tôi muốn xem các phương án hợp lệ, thành phần xếp hạng và lý do loại, để có thể giải thích quyết định thay vì tin vào điểm đen.

| FR / AC | Tiêu chí nghiệm thu | TC |
|---|---|---|
| `FR-042`, `AC-FR042-01` | Cùng DB snapshot và input sinh cùng tập candidate, rank, component và tie-break; không gọi network/ML/LLM. | `TC-086` |
| `FR-042`, `AC-FR042-02` | Allocation candidates bị hard-gate bởi full coverage/active warehouse/availability; xếp lexicographic theo ít kho, ít thay đổi, min slack bps cao, workload thấp, signature tăng dần. | `TC-087` |
| `FR-043`, `AC-FR043-01` | Trip candidates bị hard-gate bởi active resource/capacity/no-overlap; xếp theo vehicle slack nhỏ, driver workload thấp, driver username, vehicle code và UUID tăng dần. | `TC-088` |
| `FR-043`, `AC-FR043-02` | Không có candidate thì trả `NO_FEASIBLE_OPTION` và constraint reasons; không mutation source. | `TC-089` |

#### `US-032` — Phê duyệt thay Allocation trước issue

> Là Coordinator, tôi muốn thay kế hoạch phân bổ khi kho bị chặn, để giải phóng reservation cũ và giữ phương án mới mà không có trạng thái nửa vời.

| FR / AC | Tiêu chí nghiệm thu | TC |
|---|---|---|
| `FR-044`, `AC-FR044-01` | Approve candidate pre-issue release reservation cũ, đóng task/allocation cũ, reserve và tạo task/allocation mới trong một transaction; tổng theo OrderItem khớp đơn. | `TC-090` |
| `FR-044`, `AC-FR044-02` | Candidate stale, thiếu tồn, stale version hoặc có bất kỳ Allocation ISSUED đều rollback toàn bộ; hai approval song song tối đa một thành công. | `TC-091` |

#### `US-033` — Phê duyệt điều phối Trip trước departure

> Là Coordinator, tôi muốn đổi tài xế, xe, lịch hoặc chuyến của phần hàng trước khi xe chạy, để xử lý sự cố mà không trừ tồn hay nhân đôi issued quantity.

| FR / AC | Tiêu chí nghiệm thu | TC |
|---|---|---|
| `FR-045`, `AC-FR045-01` | Approve pre-departure kiểm tra lại capacity/schedule và thực hiện assignment/membership nguyên tử; partial unique bảo đảm một active Trip/Allocation. | `TC-092` |
| `FR-045`, `AC-FR045-02` | IN_TRANSIT/COMPLETED, stale candidate hoặc conflict mới bị từ chối; Inventory/Movement/issued quantity không đổi. | `TC-093` |

#### `US-034` — Nhận hàng trả trước khi lập phương án giao lại

> Là nhân viên kho, tôi muốn xác nhận đúng số hàng thực sự trả về, để tồn chỉ tăng khi hàng đã được kiểm đếm và phương án giao lại không dùng hàng ảo.

| FR / AC | Tiêu chí nghiệm thu | TC |
|---|---|---|
| `FR-046`, `AC-FR046-01` | FAILED/PARTIAL không tăng tồn. Chỉ warehouse staff đúng kho xác nhận receipt hợp lệ mới tăng on-hand và ghi movement RETURN/audit cùng transaction. | `TC-094` |
| `FR-046`, `AC-FR046-02` | Tổng returned trên line không vượt `issued - delivered - returned`; idempotency/concurrency không thể tăng tồn hai lần. | `TC-095` |
| `FR-047`, `AC-FR047-01` | Phương án giao lại sau issue chỉ được tạo sau confirmed return; allocation mới phải liên kết allocation gốc và chỉ bao phần outstanding, dùng lại reserve/issue rules thay vì sửa allocation cũ. | `TC-096` |

### `FEAT-015` — Operations Dashboard

#### `US-035` — Xem KPI đối soát được

> Là Coordinator, tôi muốn xem chỉ số trong một khoảng thời gian có numerator, denominator và danh sách nguồn, để không báo cáo con số không giải thích được.

| FR / AC | Tiêu chí nghiệm thu | TC |
|---|---|---|
| `FR-048`, `AC-FR048-01` | Dashboard trả đúng công thức mục 9 cho UTC `[from,to)`, có numerator/denominator/value và không chia 0; role khác bị `403`. | `TC-097` |
| `FR-048`, `AC-FR048-02` | Drill-down ID khớp chính xác record dùng trong KPI; thay dữ liệu fixture nguồn làm KPI đổi theo công thức, không đọc bảng KPI mutable. | `TC-098` |
| `FR-048`, `AC-FR048-03` | Giao diện tích hợp cho phép điều phối xử lý cảnh báo, duyệt, xem KPI và nhân viên xác nhận hàng thực trả; tiến độ được cập nhật khi giao lại | `TC-100` |
| `FR-049`, `AC-FR049-01` | Manual order write nhận phone/deadline nullable có validation/audit; CSV v1 vẫn chỉ 5 cột; legacy null được bảo toàn và phản ánh trong metric data completeness. | `TC-099` |

## 6. Alert Rules

| Rule code | Điều kiện mở | Severity mặc định | Auto-resolve | Evidence tối thiểu |
|---|---|---|---|---|
| `ORDER_ALLOCATION_SHORTAGE` | Đơn CONFIRMED chưa có lô hiệu lực, ít nhất một mặt hàng thiếu tổng tồn ròng đã biết tại kho active | HIGH | Có khi đủ tồn, đã phân bổ, hoặc đã hủy | order ID, số dòng thiếu, order version |
| `TASK_BLOCKED` | WarehouseTask `BLOCKED` | HIGH | Có, khi task rời BLOCKED | task/allocation/order/warehouse ID, reason, updated_at, version |
| `TASK_OVERDUE` | Task chưa `ISSUED/CANCELLED` và `effective_task_due_at < now`, trong đó `effective_task_due_at = COALESCE(assigned_at, created_at) + 4 hours` | HIGH | Có | created_at, assigned_at, effective_task_due_at, status, assignee, version |
| `TRIP_DEPARTURE_OVERDUE` | Trip `READY`, `started_at NULL`, `scheduled_start_at < now` | HIGH | Có khi start/cancel | trip/driver/vehicle, scheduled_start_at, version |
| `ORDER_DELIVERY_OVERDUE` | `expected_delivery_at < now` và fulfillment không `DELIVERED/CANCELLED` | CRITICAL | Có | order, expected_delivery_at, fulfillment projection inputs |
| `DELIVERY_FAILED_OR_PARTIAL` | Trip completed có line remaining > 0 hoặc latest outcome FAILED | HIGH | Không tự động; cần resolution/return | trip/allocation/item, issued/delivered/returned, latest reason |
| `TRANSPORT_DATA_MISSING` | Allocation issued có weight snapshot null hoặc Order chuẩn bị giao thiếu địa chỉ bắt buộc | MEDIUM | Có | entity/field/version; không chứa phone trong evidence log |

Alert không lưu bản sao dư thừa của thông tin cá nhân. Evidence chứa ID, state, version, instant và giá trị cần giải thích rule.

## 7. Ranking Rules

### `BR-040` — Determinism và snapshot

Engine chạy offline trên một DB snapshot. Candidate lưu `input_version_set`, `generated_at`, hard constraints, rank components và canonical signature. Không dùng thời gian hiện tại trong tie-break ngoài `generated_at` metadata.

### `BR-041` — Xếp hạng allocation replacement

Hard gate: full coverage mỗi OrderItem, kho active, Inventory row tồn tại, available đủ, không Allocation issued. Candidate hợp lệ xếp lexicographic:

1. `warehouse_count` tăng dần;
2. `changed_allocation_line_count` tăng dần;
3. `minimum_availability_slack_bps` giảm dần, với `slack_bps = floor((available - assigned) * 10000 / available)` và available > 0;
4. `open_task_count_at_candidate_warehouses` tăng dần;
5. `canonical_plan_signature` tăng dần (warehouse code, order item ID, quantity đã sort).

Mỗi kho hoạt động đủ hàng được xét như một phương án một kho. Để tạo phương án chia kho, lần lượt ưu tiên từng kho, sau đó duyệt các kho còn lại theo mã tăng dần, lấy tối đa lượng khả dụng cho từng SKU đến khi đủ. Loại phương án giống hệt kế hoạch hiện hành và phương án trùng chữ ký. Cách sinh này tìm được ít nhất một phương án phủ đủ nếu đủ hàng cộng theo từng SKU tại các kho hợp lệ. Nó giới hạn tập ứng viên có thể giải thích trong demo. Xếp theo tuple và trả tối đa 20 phương án đầu.

Tồn khả dụng khi xét thay phương án tính cả lượng của chính đơn sẽ được giải phóng trong giao dịch. Không lấy lượng đã giữ cho đơn khác. Kho có tác vụ BLOCKED của chính đơn không được đề xuất làm nguồn giữ mới cho phương án này. Slack tính riêng từng SKU và lấy giá trị thấp nhất.

### `BR-042` — Xếp hạng trip reassignment

Hard gate: resource active, role DRIVER, capacity đủ, interval không overlap, Trip chưa departure, membership hợp lệ. Candidate xếp lexicographic:

1. `vehicle_capacity_slack_grams` tăng dần (xe nhỏ nhất vẫn đủ tải);
2. `driver_active_trip_count_in_window` tăng dần, tính số chuyến đang giữ lịch trong ngày UTC mà khung mới bắt đầu, ngoài chính chuyến cần đổi;
3. `driver_username`, `vehicle_code`, `driver_id`, `vehicle_id` tăng dần.

### `BR-043` — Recommendation không phải command

Sinh/xem Recommendation không mutation bất kỳ entity nguồn nào. Khi approve, module sở hữu khóa và kiểm tra lại; rank cao không bỏ qua hard constraint.

## 8. Reallocation, return và concurrency rules

### `BR-044` — Allocation replacement pre-issue nguyên tử

- Phạm vi thay là toàn kế hoạch active của Order, không thay một mảnh làm sai tổng.
- Chặn nếu bất kỳ Allocation active `ISSUED`.
- Lock order: Order → Allocation/Task sorted ID → Inventory sorted `(warehouse_id, product_id)`.
- Release cũ và reserve mới cùng transaction; movement/audit cùng commit; lỗi bất kỳ đâu rollback toàn bộ.
- Task/allocation cũ được đóng có reason/link, không xóa cứng.

### `BR-045` — Trip reassignment pre-departure

- Chỉ Trip `DRAFT/READY` và `started_at IS NULL`.
- Đổi membership phải gỡ active join cũ và tạo active join mới trong cùng transaction; partial unique bảo vệ.
- Kiểm tra lại warehouse/capacity/schedule/role/active state.
- Không mutation Allocation quantity, Inventory hoặc InventoryMovement.

### `BR-046` — Failed delivery, custody và confirmed return

- `FAILED/PARTIAL` chỉ cho biết chưa giao; hàng có thể vẫn do driver giữ.
- `returnable_remaining = issued - cumulative_delivered - cumulative_confirmed_returned`.
- ReturnReceipt phải đúng kho gốc, line và quantity `1..returnable_remaining`, có actor/time/idempotency key.
- Confirm receipt tăng `Inventory.quantity`, không tăng reserved, ghi movement type `RETURN` và audit trong cùng transaction.
- Giao lại sau return không sửa Allocation đã issue; tạo allocation recovery liên kết origin và outstanding quantity, rồi áp dụng lại reserve/task/issue rules. Bất biến: `delivered + confirmed_returned + in_custody = issued` trước khi recovery issue; mỗi recovery quantity không vượt confirmed returned chưa được dùng.

### `BR-047` — Optimistic lock và stale recommendation

Approve payload mang Recommendation version và version set của entity nguồn. Bất kỳ version không khớp đều trả `409 RECOMMENDATION_STALE`; client phải sinh lại recommendation.

## 9. Dashboard metric definitions

Mọi truy vấn dùng UTC và time window nửa mở `[from, to)`. Response mỗi metric gồm `numerator`, `denominator`, `value`, `unit`, `record_ids` hoặc drill-down URL. Denominator `0` trả `value = null`, không trả `0%` giả.

| Metric | Tập record theo window | Công thức |
|---|---|---|
| `confirmed_order_count` | Order có `confirmed_at` trong window | count(Order) |
| `allocation_lead_time_seconds_avg` | Allocation plan đầu tiên approved trong window và Order có confirmed_at | average(`first_approved_at - confirmed_at`) |
| `warehouse_task_on_time_rate` | Task có `issued_at` trong window | count(`issued_at <= COALESCE(assigned_at, created_at) + 4 hours`) / count(tập) |
| `trip_on_time_departure_rate` | Trip có `started_at` trong window | count(`started_at <= scheduled_start_at`) / count(tập) |
| `first_attempt_full_delivery_rate` | Allocation có first DeliveryAttempt trong window | count(first attempt giao hết remaining mọi line) / count(allocation có first attempt) |
| `delivery_line_fill_rate` | AllocationItem có attempt trong window | average(`cumulative_delivered / issued_quantity`) trên từng line; không cộng trực tiếp khác đơn vị |
| `active_alert_age_seconds_max` | Alert active tại `to` | max(`to - first_detected_at`) |
| `deadline_data_completeness_rate` | Order confirmed trong window | count(`expected_delivery_at NOT NULL`) / count(Order tập) |

## 10. Data requirements

| Thực thể | Trường tối thiểu | Ràng buộc chính |
|---|---|---|
| `Alert` | rule, entity type/id, severity, status, evidence JSON, first/last detected, acknowledged/resolved actor/time/reason, version | Partial unique active `(rule_code, entity_type, entity_id)`; evidence không lưu PII không cần thiết. |
| `Recommendation` | type, target type/id, status, input_version_set, generated_by, generated_at, version | `READY/NO_FEASIBLE_OPTION/APPROVED/REJECTED/STALE`; approve một lần khi READY. |
| `RecommendationCandidate` | recommendation_id, rank, hard_constraints, rank_components, canonical_signature, proposed_changes | Unique recommendation/rank và signature; JSON được canonicalize. |
| `ReturnReceipt` | allocation_id, warehouse_id, idempotency_key, status, confirmed_by/at, version | Unique warehouse/idempotency; chỉ confirmed receipt tạo movement. |
| `ReturnReceiptLine` | receipt_id, allocation_item_id, quantity | quantity > 0; unique receipt/item. |

`InventoryMovementType` cần bổ sung `RETURN`; không tái sử dụng `INIT` hoặc `ADJUST` để che giấu nguồn nghiệp vụ.

## 11. API Contract đề xuất

> URL là đề xuất và có thể được căn chỉnh theo controller convention khi triển khai. Semantics, RBAC, state gate, idempotency, transaction và AC là ràng buộc; Spec và TC phải cùng cập nhật nếu URL đổi.

| Method & URL | Actor | Hành vi/payload chính |
|---|---|---|
| `POST /api/control/alerts/evaluate` | Scheduler/Coordinator demo | Chạy evaluator idempotent; production scheduler dùng cùng service. |
| `GET /api/control/alerts` | Coordinator | Filter status/severity/rule/entity/age, pagination. |
| `PATCH /api/control/alerts/:id` | Coordinator | `{expected_version, action: ACKNOWLEDGE|RESOLVE, reason}`. |
| `POST /api/control/recommendations` | Coordinator | `{alert_id?, type, target_id}`; sinh candidate không side effect. |
| `GET /api/control/recommendations/:id` | Coordinator | Candidate/rank components/constraints/input versions. |
| `POST /api/control/recommendations/:id/approve` | Coordinator | `{expected_version, candidate_id, reason}`; dispatch command phù hợp. |
| `POST /api/control/recommendations/:id/reject` | Coordinator | `{expected_version, reason}`; không mutation source. |
| `POST /api/control/returns` | Warehouse staff scoped | Header `Idempotency-Key`; `{allocation_id, lines:[{allocation_item_id,quantity}], reason?}`; xác nhận nhận thực tế. |
| `GET /api/control/dashboard?from=&to=` | Coordinator | KPI và numerator/denominator/drill-down. |

Manual Order contact/deadline extension dùng **duy nhất** contract đã khóa tại [SPEC-005-api-contract.md § Trường giao nhận trong đơn](SPEC-005-api-contract.md#trường-giao-nhận-trong-đơn): phone 7–25 ký tự, ít nhất 7 chữ số, chỉ dấu `+` ở đầu cùng các ký tự đã cho phép; `null` tường minh để xóa khi đơn còn sửa được; deadline ISO-8601 có timezone và lưu UTC. CSV v1 giữ đúng 5 cột. Assigned Driver chỉ nhận contact/deadline qua scoped Trip projection; các projection Order chung không được mở rộng cho Driver/Warehouse Staff.

## 12. Error Contract tối thiểu

| HTTP | Code | Ý nghĩa |
|---|---|---|
| 400 | `VALIDATION_ERROR`, `INVALID_TIME_WINDOW`, `INVALID_RETURN_QUANTITY` | Payload/giới hạn hình thức sai. |
| 401/403 | `UNAUTHENTICATED`, `FORBIDDEN` | Thiếu phiên/sai role/sai warehouse scope. |
| 404 | `ALERT_NOT_FOUND`, `RECOMMENDATION_NOT_FOUND`, `TARGET_NOT_FOUND` | Không tồn tại hoặc ngoài scope. |
| 409 | `ALERT_STATE_CONFLICT`, `RECOMMENDATION_STALE`, `RECOMMENDATION_ALREADY_DECIDED` | State/version cũ. |
| 409 | `REALLOCATION_AFTER_ISSUE_FORBIDDEN`, `TRIP_ALREADY_DEPARTED` | Vượt ranh giới điều phối an toàn. |
| 409 | `INSUFFICIENT_AVAILABLE_QUANTITY`, `RESOURCE_SCHEDULE_CONFLICT`, `VEHICLE_CAPACITY_EXCEEDED` | Candidate không còn khả thi. |
| 409 | `RETURN_EXCEEDS_OUTSTANDING`, `RETURN_WAREHOUSE_MISMATCH`, `IDEMPOTENCY_CONFLICT` | Receipt vi phạm custody/quantity/idempotency. |

## 13. Traceability và bằng chứng cần thu thập

| Business Problem | UC | Feature / US | FR / AC | TC |
|---|---|---|---|---|
| `BP-011` | `UC-026` | `FEAT-013`, `US-029..030` | `FR-040..041`, `AC-FR040-01..AC-FR041-02` | `TC-080..085` |
| `BP-012` | `UC-027` | `FEAT-014`, `US-031` | `FR-042..043`, `AC-FR042-01..AC-FR043-02` | `TC-086..089` |
| `BP-012` | `UC-028` | `FEAT-014`, `US-032` | `FR-044`, `AC-FR044-01..02` | `TC-090..091` |
| `BP-012` | `UC-029` | `FEAT-014`, `US-033` | `FR-045`, `AC-FR045-01..02` | `TC-092..093` |
| `BP-012` | `UC-030` | `FEAT-014`, `US-034` | `FR-046..047`, `AC-FR046-01..AC-FR047-01` | `TC-094..096` |
| `BP-013` | `UC-030` | `FEAT-015`, `US-035` | `FR-048..049`, `AC-FR048-01..AC-FR049-01` | `TC-097..099` |
| `BP-011` | `UC-026-A` | `FEAT-013`, `US-029-A` | `FR-040-A`, `AC-FR040-A-01` | `TC-101-A` |

Bằng chứng nghiệm thu Sprint 4 phải gồm: deterministic ranking fixtures; DB hậu điều kiện cho reallocation/return/membership/inventory/audit; concurrency thật trên PostgreSQL; kiểm tra không có side effect khi chỉ sinh recommendation; UI role flow; đối soát KPI với fixture nguồn; build/typecheck/lint và kết quả test mới chạy.

## 24-A. Phạm vi Alert Inbox tích hợp

PR #9 chỉ tích hợp phần inbox đọc cảnh báo. `AlertInboxModule` đăng ký `GET /api/control/alerts` và dùng `AlertsService` hiện có; scheduler tiếp tục ghi nhận Alert occurrence vào bảng `operational_alerts` đã có. Không tạo `UserNotification`, migration, hoặc read/unread per-user.

Module này không đăng ký evaluator command, chuyển trạng thái Alert, Recommendation, Dashboard hay Control ReturnReceipt controller. Các API Fulfillment, Transport và Reconciliation vốn đã được đăng ký trên `main` không bị thay đổi bởi PR này; inbox không thêm API hay mutation cho các nghiệp vụ đó.

### `UC-026-A` — Theo dõi cảnh báo qua inbox chỉ đọc

- **Actor:** `COORDINATOR`.
- **Trigger:** Mở trang Thông báo.
- **Main flow:** UI gọi `GET /api/control/alerts`, hiển thị danh sách có phân trang và lọc trạng thái; trang tự làm mới định kỳ.
- **Alternative:** Coordinator xem Alert đã xử lý bằng bộ lọc trạng thái.
- **Exception:** Vai trò khác nhận `403`; API ghi Alert và các API Control Plane không thuộc inbox không được đăng ký.
- **Postconditions:** Không thay đổi Alert hoặc workflow nguồn khi xem inbox.

| FR / AC | Tiêu chí nghiệm thu | Bằng chứng |
|---|---|---|
| `FR-040-A`, `AC-FR040-A-01` | Inbox dùng danh sách Alert có sẵn; chỉ Coordinator đọc được; không có bảng notification/read-state hoặc API evaluator/transition/recommendation/return được bật qua module này. | `TC-101-A` |

`UC-026-A` không mở rộng ERD mục tiêu. ERD, class diagram và sequence diagram bổ sung theo dạng overlay ở [DOC-06 § 24-A](../sprint-3/06-system-design.md#24-a-alert-inbox-tối-giản).
