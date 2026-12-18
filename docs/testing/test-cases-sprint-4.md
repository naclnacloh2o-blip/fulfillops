# Test Case Catalog Sprint 4 — Operations Control

> Hồ sơ ca thử cho phương án điều hành trước đây. Lộ trình hiện hành gồm [ba sprint](../phan-cong.md).

- **Document ID:** `TC-CATALOG-S4-001`
- **Version:** `1.1`
- **Status:** `TC-080..102` đã thực thi; xem [báo cáo nghiệm thu](acceptance-report-sprint-4.md)
- **Nguồn:** `SPEC-006`, `SPEC-006-api-contract`, OpenSpec change `kiem-soat-ngoai-le-dieu-phoi`
- **Gate:** Đã đạt theo `acceptance-report-sprint-3.md`; kết quả Sprint 4 được chốt tại `acceptance-report-sprint-4.md`

Mỗi TC dưới đây phải chạy trên PostgreSQL test riêng. Kiểm tra HTTP không thay thế kiểm tra hậu điều kiện DB. Mọi lệnh thất bại phải assert không có row/số dư/audit nửa vời.

## A. Alert detection và lifecycle

### `TC-080` — Sinh Alert từ trạng thái nguồn

- **AC:** `AC-FR040-01`
- **Loại:** Integration/API/DB; positive.
- **Tiền điều kiện:** Tạo lần lượt Order CONFIRMED chưa có lô và thiếu tổng tồn ròng, task `BLOCKED`, task có `COALESCE(assigned_at, created_at) + 4 hours < now`, Trip READY quá `scheduled_start_at`, Order chưa giao quá `expected_delivery_at`, Trip completed có remaining, và Allocation ISSUED thiếu weight snapshot.
- **Bước:** Coordinator hoặc scheduler gọi evaluator; đọc Alert list theo từng rule/entity.
- **API assertions:** Nhận đủ bảy rule code, severity đúng catalog, evidence chứa source ID/version/instant cần thiết, không chứa phone/giá/session.
- **DB assertions:** Mỗi Alert trỏ đúng entity, `OPEN`, `first_detected_at <= last_detected_at`; entity nguồn không bị mutation; evaluator audit/observability có request correlation.

### `TC-081` — Không sinh false positive

- **AC:** `AC-FR040-01`
- **Loại:** Integration/negative/boundary.
- **Tiền điều kiện:** Order đã đủ tổng tồn ròng/đã có lô/đã hủy, Task ISSUED/CANCELLED, task chưa tới `effective_task_due_at`, Trip đã start/cancel, Order DELIVERED/CANCELLED, delivery không remaining, Allocation có weight đầy đủ.
- **Bước:** Chạy evaluator ở biên `now == effective_task_due_at/scheduled_start_at/expected_delivery_at` và sau khi source đã được xử lý; xác minh task chưa gán dùng `created_at + 4h`, task đã gán dùng `assigned_at + 4h`.
- **Kỳ vọng:** Không Alert sai rule; rule thời gian chỉ match khi deadline **nhỏ hơn** instant evaluate; không mutation source.

### `TC-082` — Idempotency và concurrency của evaluator

- **AC:** `AC-FR040-02`
- **Loại:** PostgreSQL concurrency.
- **Tiền điều kiện:** Một task BLOCKED chưa có Alert active.
- **Bước:** Gửi hai lần evaluate song song từ hai connection; sau đó thay reason/version source và evaluate lại.
- **API assertions:** Cả request hoàn thành theo contract, không lộ unique violation.
- **DB assertions:** Chính xác một Alert active cho key; `first_detected_at` giữ nguyên, `last_detected_at`/evidence cập nhật; partial unique index tồn tại và được exercise.

### `TC-083` — Deadline nullable và timezone

- **AC:** `AC-FR040-03`
- **Loại:** Integration/boundary/data compatibility.
- **Tiền điều kiện:** Ba Order chưa delivered: legacy null, deadline có offset tương đương instant đã qua, deadline tương lai.
- **Bước:** Chạy evaluator tại instant cố định; đọc DB UTC và Alert list.
- **Kỳ vọng:** Chỉ Order có instant đã qua sinh `ORDER_DELIVERY_OVERDUE`; null giữ null; không có migration/backfill bịa deadline.

### `TC-084` — RBAC, optimistic lock và audit Alert

- **AC:** `AC-FR041-01`
- **Loại:** API/security/concurrency.
- **Tiền điều kiện:** Alert OPEN version 1; có Coordinator, Warehouse Staff, Driver.
- **Bước:** Role sai thử acknowledge; Coordinator acknowledge v1; gửi resolve v1 stale; resolve v2 có reason.
- **Kỳ vọng:** Role sai `403`; stale `409` không thay row; chuỗi OPEN→ACKNOWLEDGED→RESOLVED có version tăng, actor/time/reason và AuditLog before/after tương ứng.

### `TC-085` — Resolve không che workflow source

- **AC:** `AC-FR041-02`
- **Loại:** Integration/state transition.
- **Tiền điều kiện:** Task BLOCKED và Alert active.
- **Bước:** Resolve Alert mà không resume task; chạy evaluator lại.
- **Kỳ vọng:** Task vẫn BLOCKED; occurrence cũ RESOLVED; occurrence active mới được tạo/liên kết history theo contract; không sửa AuditLog cũ.

## B. Deterministic recommendations

### `TC-086` — Determinism và không side effect

- **AC:** `AC-FR042-01`
- **Loại:** Domain/integration/reproducibility.
- **Tiền điều kiện:** Fixture kho, tồn, task, driver, vehicle và Trip cố định; freeze clock; cùng transaction snapshot.
- **Bước:** Sinh cùng loại Recommendation hai lần với cùng input; canonicalize response trừ ID/generated_at.
- **Kỳ vọng:** Cùng candidate count/order/rank components/signature/reason; không network call; Allocation/Task/Trip/Inventory/Movement/Audit command count không đổi.

### `TC-087` — Xếp hạng Allocation và tie-break

- **AC:** `AC-FR042-02`
- **Loại:** Domain/boundary.
- **Tiền điều kiện:** Candidate gồm: phương án thiếu coverage, kho inactive, thiếu tồn, và nhiều phương án hợp lệ có các component bằng/khác nhau.
- **Bước:** Sinh recommendation; đối chiếu từng hard constraint và tính tay tuple `(warehouse_count, changed_lines, -min_slack_bps, workload, signature)`.
- **Kỳ vọng:** Candidate không hợp lệ bị loại có reason; thứ tự candidate hợp lệ khớp tuple; đồng điểm phân giải bằng canonical signature.

### `TC-088` — Xếp hạng Trip và tie-break

- **AC:** `AC-FR043-01`
- **Loại:** Domain/boundary.
- **Tiền điều kiện:** Resource inactive/overlap/thiếu tải và nhiều cặp driver-vehicle hợp lệ; có trường hợp slack/workload bằng nhau.
- **Bước:** Sinh recommendation; tính tay tuple `(capacity_slack_grams, workload, username, vehicle_code, IDs)`.
- **Kỳ vọng:** Hard gate đúng; xe nhỏ nhất đủ tải xếp trước; tie-break ổn định; không thay busy intervals.

### `TC-089` — Không có phương án khả thi

- **AC:** `AC-FR043-02`
- **Loại:** API/negative.
- **Tiền điều kiện:** Mọi kho thiếu tồn hoặc mọi resource không đủ hard constraint.
- **Bước:** Sinh cả Allocation và Trip recommendation.
- **Kỳ vọng:** `NO_FEASIBLE_OPTION`, danh sách constraint reason có entity IDs an toàn; zero candidates; source tables, inventory versions và movement counts giữ nguyên.

## C. Approval và reallocation

### `TC-090` — Thay Allocation pre-issue thành công

- **AC:** `AC-FR044-01`
- **Loại:** PostgreSQL integration/transaction.
- **Tiền điều kiện:** Order CONFIRMED có plan HELD nhiều kho, task PENDING/IN_PROGRESS/BLOCKED nhưng không ISSUED; candidate mới full coverage và đủ available.
- **Bước:** Approve candidate có expected version/reason; đọc Allocation/Task/Inventory/Movement/Audit.
- **API assertions:** Trả plan mới và recommendation APPROVED.
- **DB assertions:** Plan cũ CANCELLED/closed, history giữ nguyên; RELEASE cũ + RESERVE mới có đúng before/delta/after; net reserved khớp plan mới; on-hand không đổi; tổng allocation mỗi OrderItem khớp ordered; task mới PENDING; audit có actor/reason/before/after.

### `TC-091` — Stale, post-issue, race và rollback Allocation replacement

- **AC:** `AC-FR044-02`
- **Loại:** Concurrency/fault injection/negative.
- **Tiền điều kiện:** Ba fixture: candidate stale do tồn đổi; plan có một Allocation ISSUED; hai approval tranh cùng plan. Có trigger test làm RESERVE/audit mới lỗi giữa chừng.
- **Bước:** Gửi từng lệnh và race bằng hai connection.
- **Kỳ vọng:** Stale/issued bị `409`; race chỉ một approve; fault injection rollback release/cancel/reserve/task/audit; conservation và versions khớp request thắng duy nhất.

### `TC-092` — Trip reassignment pre-departure

- **AC:** `AC-FR045-01`
- **Loại:** Integration/transaction.
- **Tiền điều kiện:** Trip DRAFT/READY chưa start, Allocation ISSUED, target resource/Trip cùng kho đủ tải và không overlap.
- **Bước:** Approve candidate đổi driver/vehicle/interval và chuyển membership.
- **Kỳ vọng:** Membership cũ có removed metadata, membership mới active; partial unique không vi phạm; capacity/schedule revalidated; Allocation vẫn ISSUED; Inventory/Movement count và quantities giữ nguyên; audit đủ before/after/reason.

### `TC-093` — Chặn reassignment sau departure và khi candidate stale

- **AC:** `AC-FR045-02`
- **Loại:** Integration/concurrency/negative.
- **Tiền điều kiện:** Trip IN_TRANSIT/COMPLETED; Trip READY nhưng resource bị conflict sau lúc generate; race start và approve.
- **Bước:** Thử approve các candidate.
- **Kỳ vọng:** Post-departure/stale/conflict bị `409`; trong race, không tồn tại state đã start nhưng membership/resource bị thay nửa vời; Inventory không đổi.

## D. Confirmed return và recovery

### `TC-094` — Chỉ confirmed physical return mới tăng tồn

- **AC:** `AC-FR046-01`
- **Loại:** API/RBAC/DB.
- **Tiền điều kiện:** Allocation ISSUED có partial/failed result; có staff đúng kho, staff kho khác, Coordinator, Driver.
- **Bước:** Xác nhận delivery result và assert tồn chưa đổi; role/scope sai thử return; staff đúng kho gửi receipt hợp lệ.
- **Kỳ vọng:** Failure/partial không có movement; role/scope sai bị chặn; receipt đúng làm on-hand tăng đúng quantity, reserved không đổi, movement `RETURN` và audit cùng transaction.

### `TC-095` — Biên quantity, idempotency và concurrency ReturnReceipt

- **AC:** `AC-FR046-02`
- **Loại:** Boundary/concurrency/fault injection.
- **Tiền điều kiện:** Line issued 10, delivered 4, returned 1; remaining returnable 5.
- **Bước:** Thử quantity 0/6/sai kho; receipt 5 hợp lệ; retry cùng key/payload; cùng key payload khác; hai request tranh remaining; làm movement/audit fail giữa transaction.
- **Kỳ vọng:** Chỉ quantity `1..5` hợp lệ; retry không tăng lần hai; conflict bị `409`; race không vượt outstanding; fault injection không để receipt/tồn/movement dở.

### `TC-096` — Recovery allocation có lineage và cap

- **AC:** `AC-FR047-01`
- **Loại:** Integration/conservation.
- **Tiền điều kiện:** Allocation issued 10, delivered 4, confirmed returned 6; kho có returned stock available.
- **Bước:** Trước receipt thử generate/approve recovery; sau receipt tạo recovery 4 rồi thử tạo thêm 3; reserve/issue recovery hợp lệnh.
- **Kỳ vọng:** Trước return không có candidate; recovery có `origin_allocation_id`, quantity không vượt confirmed returned chưa dùng; Allocation gốc bất biến; reserve/issue recovery tạo movement bình thường, không được miễn trừ trừ tồn.

## E. Dashboard và compatibility

### `TC-097` — Công thức KPI, time window, zero denominator và RBAC

- **AC:** `AC-FR048-01`
- **Loại:** API/analytics/boundary/security.
- **Tiền điều kiện:** Fixture cố định ở trước, đúng biên và sau `[from,to)` cho từng metric; window rỗng; ba role.
- **Bước:** Gọi dashboard bằng ISO UTC/offset tương đương; gọi với role sai; gọi window invalid/rỗng.
- **Kỳ vọng:** Chỉ `from <= event < to`; công thức khớp `SPEC-006` cho 8 metrics; zero denominator → value null; role sai `403`; invalid window `400`; không NaN/Infinity.

### `TC-098` — Drill-down và đối soát record nguồn

- **AC:** `AC-FR048-02`
- **Loại:** Integration/data lineage.
- **Tiền điều kiện:** Fixture biết trước expected IDs và metric values.
- **Bước:** Gọi dashboard, lấy drill-down; tự tính lại từ Order/Allocation/Task/Trip/Delivery/Alert; thêm một record source rồi gọi lại.
- **Kỳ vọng:** IDs khớp chính xác numerator/denominator; value thay đổi đúng công thức; không có bảng KPI mutable được dùng làm SSOT.

### `TC-099` — Phone/deadline nullable, CSV v1 và data completeness

- **AC:** `AC-FR049-01`
- **Loại:** API/CSV/regression/privacy.
- **Tiền điều kiện:** Coordinator và restricted roles; CSV v1 5 cột; Order legacy null.
- **Bước:** Tạo/sửa manual Order với phone/deadline valid, invalid và null; import CSV v1; đọc projections; chạy evaluator/dashboard.
- **Kỳ vọng:** Validation/timezone/audit đúng; CSV v1 vẫn thành công và hai field null; legacy null giữ null, không deadline alert; completeness numerator/denominator đúng; chỉ Coordinator và assigned Driver qua Trip projection xem contact, không lộ trong Alert evidence.

## F. Yêu cầu bằng chứng khi thực thi

Mỗi kết quả TC phải ghi:

- revision/commit, Node/npm/PostgreSQL/Chromium version và timezone;
- command chạy, exit code, pass/fail/skip và thời gian;
- fixture IDs có thể tái tạo, không dùng dữ liệu production;
- assertion HTTP, DB, audit/movement và rollback/concurrency tương ứng;
- ảnh/chứng cứ UI cho flow role chính, không dùng ảnh thay assertion tự động;
- liên kết test file và tên test thực tế trong RTM. PostgreSQL `TC-080..099`, `TC-101..102` và Chromium `TC-100` đã đạt theo báo cáo nghiệm thu.


TC-081 cũng dựng một đơn CONFIRMED chưa phân bổ với tổng tồn ròng nhỏ hơn nhu cầu trên mọi kho hoạt động. Đánh giá tạo `ORDER_ALLOCATION_SHORTAGE`. Khi bổ sung đủ tồn hoặc hủy đơn, đánh giá tiếp theo tự đóng cảnh báo. Cơ sở dữ liệu chỉ thay đổi khi lệnh kho riêng được gọi.


TC-092 bổ sung chuyển toàn bộ lô từ một chuyến chưa khởi hành sang một chuyến khác cùng kho. Cơ sở dữ liệu giữ episode bị gỡ và tạo membership mới, hủy chuyến nguồn rỗng, giữ số dư/sổ tồn, đồng thời trả tải mới và các lô của chuyến nhận.

### `TC-100` — Luồng giao nhận tích hợp trên Chromium

- **AC:** AC-FR048-03.
- **Bước:** Tạo đơn, chia hai kho, tạo sai lệch, nhận cảnh báo, duyệt đổi nguồn, xuất kho, giao một phần, xác nhận hàng về, duyệt giao lại, hoàn tất và mở dữ liệu nguồn dashboard.
- **Kỳ vọng:** Tồn và tiến độ đơn được đối soát qua API và PostgreSQL. Điều phối viên, nhân viên kho và tài xế thao tác trong phạm vi. Driver không mở được trung tâm điều hành.


### `TC-101` — Scheduler chạy bằng đồng hồ hệ thống

- **AC:** AC-FR040-04.
- **Bước:** Tạo task BLOCKED trong database test, khởi động một API test riêng với chu kỳ ngắn. Chỉ đọc cảnh báo, không gọi lệnh evaluate.
- **Kỳ vọng:** Trong 6 giây có đúng occurrence active và sự kiện mở với actor hệ thống null.


### `TC-102` — Bảo toàn dữ liệu khi nâng cấp hết Sprint 4

- **AC:** NFR-012, AC-FR049-01.
- **Bước:** Dựng S1 có đơn/tồn lịch sử, chạy tất cả migration trên schema thử độc lập.
- **Kỳ vọng:** Snapshot, nguồn đơn đã biết, nguồn không xác minh được và số dư vẫn đúng. Có sổ tồn mở sổ có chủ đích, không tự sinh chuyến, phiếu trả hoặc cảnh báo cho lịch sử thiếu căn cứ.

### `TC-101-A` — Alert inbox không đăng ký Control Plane cũ

- **AC:** `AC-FR040-A-01`.
- **Bước:** Coordinator đọc `GET /api/control/alerts`; Warehouse Staff gọi cùng endpoint; thử gọi Control evaluator, Recommendation và ReturnReceipt routes.
- **Kỳ vọng:** Coordinator nhận danh sách phân trang; Warehouse Staff nhận `403`; các endpoint ghi/evaluator/Recommendation/ReturnReceipt không được đăng ký (`404`). Không tạo bảng notification hoặc trạng thái đọc theo user.
