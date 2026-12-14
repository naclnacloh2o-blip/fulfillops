## Context

`SPEC-006` là baseline nghiệp vụ. Allocation/Task do module fulfillment sở hữu; Trip/Delivery do module transport sở hữu; Inventory và AuditLog là SSOT hiện hành. Control Plane chỉ đọc snapshot, lưu Alert/Recommendation và dispatch command khi Coordinator phê duyệt.

## Goals / Non-Goals

### Goals

- Ngoại lệ có ID, evidence, state, actor và không trùng khi evaluator chạy lặp/song song.
- Candidate lặp lại được với cùng snapshot, giải thích được và tie-break cố định.
- Approval stale hoặc vượt ranh giới pre-issue/pre-departure bị từ chối nguyên tử.
- Hàng giao thất bại chỉ về tồn sau khi kho xác nhận vật lý.
- KPI có thể truy ngược record nguồn và không dùng bảng KPI mutable làm SSOT.

### Non-Goals

- ML/LLM, dự báo nhu cầu, map/traffic, solver tuyến đường, auto-approval.
- Thay Allocation đã issue, thay Trip đã departure hoặc coi failed delivery là returned stock.
- Kho phân tích/BI riêng hoặc tính phí/tài chính.

## Decisions

### 1. Alert là occurrence, không phải workflow state

Partial unique active key `(rule_code, entity_type, entity_id)` ngăn Alert active trùng. Evaluator cập nhật `last_detected_at` và evidence khi rule vẫn đúng. Resolve không mutation entity nguồn; nếu rule lại đúng sau resolve, occurrence mới liên kết occurrence cũ.

### 2. Ranking lexicographic thay cho điểm đen

Allocation hard-gate full coverage/active warehouse/availability/pre-issue, sau đó xếp theo: ít kho, ít thay đổi, min slack bps cao, workload thấp, canonical signature. Trip hard-gate active/capacity/no-overlap/pre-departure, sau đó xếp theo: vehicle slack nhỏ, driver workload thấp, username/code/UUID. Response trả từng component và reason.

### 3. Recommendation và command tách biệt

Sinh recommendation không mutation source. Approve mang recommendation version và input version set. Service sở hữu khóa record theo thứ tự, kiểm tra lại hard constraints và thực thi; mismatch trả `RECOMMENDATION_STALE`.

### 4. Ranh giới rollback theo vị trí hàng vật lý

Kế hoạch Allocation chỉ thay khi không có allocation active nào `ISSUED`. Trip chỉ reassign khi `DRAFT/READY` và `started_at IS NULL`. Sau issue/departure, hệ thống mở Alert/return/recovery flow thay vì viết lại lịch sử.

### 5. ReturnReceipt tách khỏi DeliveryResult

`returnable_remaining = issued - cumulative_delivered - cumulative_confirmed_returned`. Receipt đúng kho gốc và idempotency key tăng on-hand, không tăng reserved, ghi movement `RETURN` cùng audit. Recovery allocation liên kết allocation gốc và không vượt returned quantity chưa dùng.

### 6. Deadline nullable là giới hạn dữ liệu hiển thị được

Manual write có thể nhận phone/deadline. CSV v1 vẫn 5 cột; legacy null không sinh deadline alert giả. Dashboard có metric completeness để không che giấu phạm vi không đo được.

WarehouseTask Sprint 2 không có `due_at`. Sprint 4 không thêm một deadline mutable khác mà suy ra `effective_task_due_at = COALESCE(assigned_at, created_at) + 4 hours`. Task chưa `ISSUED/CANCELLED` chỉ quá hạn khi mốc này nhỏ hơn instant evaluate; biên bằng nhau chưa quá hạn. KPI task on-time dùng cùng công thức.

### 7. Dashboard tính từ record nguồn

Window UTC nửa mở `[from,to)`. Mỗi metric trả numerator, denominator, value, unit và drill-down. Denominator zero trả null. Mixed SKU không cộng quantity trực tiếp; fill rate là trung bình tỷ lệ theo line.

## Transaction Boundaries

- Allocation replacement: Order → Allocation/Task theo ID → Inventory theo `(warehouse,product)`; release cũ + reserve mới + movement + task + audit cùng transaction.
- Trip reassignment: Trip/resource → memberships; gỡ join active cũ + gắn join mới + audit cùng transaction; không chạm Inventory.
- Return: Delivery/AllocationItem → Inventory; receipt + on-hand + `RETURN` movement + audit cùng transaction.

## Verification Gate

Không bắt đầu task implementation Sprint 4 trước khi TC-058..079 có kết quả Sprint 3 trên PostgreSQL và UI flow theo `SPEC-005`. Sprint 4 chỉ nghiệm thu khi TC-080..099 có assertion API + DB, concurrency, idempotency, audit và browser.
