## ADDED Requirements

### Requirement: Detect operational exceptions without active duplicates

Hệ thống SHALL đánh giá task blocked/quá hạn, trip khởi hành trễ, order giao trễ, delivery partial/failed và dữ liệu vận chuyển thiếu từ entity nguồn. Mỗi `(rule_code, entity_type, entity_id)` SHALL có tối đa một Alert active.

#### Scenario: Evaluator runs twice or concurrently

- **WHEN** cùng rule/entity được hai lần evaluator phát hiện
- **THEN** chỉ một Alert active tồn tại và evidence/last_detected_at phản ánh lần mới nhất (`AC-FR040-02`)

#### Scenario: Warehouse task crosses the derived deadline

- **WHEN** task chưa `ISSUED/CANCELLED` và `COALESCE(assigned_at, created_at) + 4 hours < evaluation_instant`
- **THEN** evaluator tạo `TASK_OVERDUE`; tại biên bằng nhau chưa tạo Alert (`AC-FR040-01`)

#### Scenario: Legacy order has no deadline

- **WHEN** Order có `expected_delivery_at = null`
- **THEN** evaluator không tạo deadline Alert và không bù mốc thời gian giả (`AC-FR040-03`)

### Requirement: Alert lifecycle is authorized and auditable

Chỉ Coordinator SHALL acknowledge/resolve Alert có expected version và reason. Resolve SHALL không tự mutation entity nguồn.

#### Scenario: Resolve a blocked-task alert

- **WHEN** Coordinator resolve Alert trong khi WarehouseTask vẫn `BLOCKED`
- **THEN** Alert có actor/reason/audit, task giữ nguyên, và evaluator sau có thể tạo occurrence mới (`AC-FR041-01`, `AC-FR041-02`)

### Requirement: Recommendations are deterministic and side-effect free

Engine SHALL loại candidate vi phạm hard constraint, xếp lexicographic theo `SPEC-006`, lưu input versions/components/tie-break và SHALL không mutation source khi sinh/xem.

#### Scenario: Same snapshot is evaluated twice

- **WHEN** cùng input và DB snapshot được evaluate hai lần
- **THEN** candidate, rank, components và canonical signature giống nhau (`AC-FR042-01`)

#### Scenario: No candidate passes hard constraints

- **WHEN** không kho hoặc resource nào đủ điều kiện
- **THEN** response là `NO_FEASIBLE_OPTION` kèm constraint reasons và không có side effect (`AC-FR043-02`)

### Requirement: Allocation replacement is atomic and pre-issue only

Coordinator SHALL chỉ thay toàn kế hoạch Allocation active của Order khi chưa có Allocation `ISSUED`. Release cũ, reserve mới, task, movement và audit MUST cùng transaction.

#### Scenario: Candidate becomes stale during approval

- **WHEN** availability/version thay đổi sau lúc sinh recommendation
- **THEN** approval trả `RECOMMENDATION_STALE` hoặc insufficient stock và không release/reserve dở (`AC-FR044-02`)

#### Scenario: One allocation is already issued

- **WHEN** bất kỳ Allocation active của Order đã `ISSUED`
- **THEN** toàn bộ replacement bị từ chối, không thay reservation/task (`AC-FR044-02`)

### Requirement: Trip reassignment is atomic and pre-departure only

Coordinator SHALL chỉ reassign Trip `DRAFT/READY` chưa start. Capacity, schedule, role, active state và membership SHALL được kiểm tra lại; Inventory MUST không thay đổi.

#### Scenario: Move issued allocation to another trip before start

- **WHEN** Coordinator approve candidate hợp lệ
- **THEN** membership active cũ được gỡ và membership mới được gắn nguyên tử, Allocation vẫn ISSUED và không có InventoryMovement (`AC-FR045-01`)

#### Scenario: Trip has departed

- **WHEN** Trip `IN_TRANSIT/COMPLETED` hoặc có `started_at`
- **THEN** reassign bị từ chối và membership giữ nguyên (`AC-FR045-02`)

### Requirement: Physical return precedes inventory restoration

Delivery partial/failed MUST không tăng tồn. Chỉ warehouse staff đúng kho xác nhận ReturnReceipt hợp lệ mới tăng on-hand và ghi movement `RETURN`.

#### Scenario: Retry or race a return receipt

- **WHEN** cùng receipt được retry hoặc hai request cạnh tranh phần outstanding
- **THEN** tồn chỉ tăng một lần và cumulative returned không vượt `issued - delivered` (`AC-FR046-02`)

#### Scenario: Replan an issued failure

- **WHEN** Coordinator muốn giao lại phần hàng sau failed/partial
- **THEN** chỉ confirmed returned quantity chưa dùng mới được tạo recovery allocation có lineage; Allocation cũ không bị sửa (`AC-FR047-01`)

### Requirement: Dashboard metrics are reconcilable

Dashboard SHALL tính theo UTC `[from,to)` từ entity/audit nguồn và trả numerator, denominator, value, unit, drill-down. Denominator zero SHALL trả `value = null`.

#### Scenario: Reconcile a metric with source records

- **WHEN** Coordinator mở KPI và drill-down
- **THEN** record IDs và công thức tái tạo đúng numerator/denominator/value (`AC-FR048-01`, `AC-FR048-02`)

### Requirement: Contact and deadline remain backward compatible

Manual Order write SHALL nhận phone/deadline nullable có validation/audit. CSV v1 SHALL giữ đúng 5 cột. Legacy null MUST không bị bù giả và SHALL được phản ánh trong metric data completeness.

#### Scenario: Import the existing CSV contract

- **WHEN** Coordinator import file CSV v1 hợp lệ
- **THEN** import vẫn thành công, hai trường mới là null và deadline evaluator không tạo alert giả (`AC-FR049-01`)
