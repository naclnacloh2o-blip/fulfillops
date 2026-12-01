# Test Case bổ sung · Năng lực đối tác và thời hạn

- **Document ID:** `TC-CATALOG-CARRIER-CAPACITY-001`
- **Trạng thái:** `Planned`; chưa có ca nào được thực thi
- **Nguồn:** [đặc tả năng lực và deadline](../specs/carrier-demo-capacity-deadlines.md)
- **Baseline Spec:** `721380eb66d00cf91a5d8cbe2f1df5d47af4cd03` và phần bổ sung Bước 1.1

Các ca dưới đây mở rộng danh mục hiện hành từ `TC-133` đến `TC-140`. Mỗi ca liên kết đúng một AC để giữ truy vết hai chiều. Sự tồn tại của ca không phải bằng chứng PASS.

## 1. Fixture

- Timezone nghiệp vụ `Asia/Ho_Chi_Minh`, clock kiểm soát tại `2026-12-02T02:00:00Z` tức 09:00 ngày 02/12/2026.
- Carrier `DEMO-A` active, accepting, limit `2`; Carrier `DEMO-B` active, accepting, limit `1`; Carrier `DEMO-C` chưa cấu hình limit; Carrier `DEMO-D` inactive.
- Order X=10, Y=4, hai Allocation đã `ISSUED` như fixture CR-001. Ngày bàn giao dự kiến 03/12/2026, deadline bàn giao 09:00 `+07:00`, deadline giao đủ 05/12/2026 17:00 `+07:00`.
- Mỗi test dùng database riêng hoặc rollback fixture. Concurrency dùng hai connection PostgreSQL độc lập và barrier trước commit.

## 2. Năng lực Carrier

### `TC-133` — Cấu hình giới hạn có audit, không suy mặc định

- **AC:** `AC-FR057-01`.
- **Given:** Admin hợp lệ; Carrier mới và Carrier đã có shipment lịch sử.
- **When:** tạo Carrier không truyền limit; list/filter `capacity_configured=false`; set limit 2; thử 0, âm, 10001, decimal, stale version; thử giảm/null khi có commitment hôm nay, tương lai và chỉ có lịch sử; seed demo hai lần.
- **Kỳ vọng API/UI:** limit null hiển thị “Chưa cấu hình”, không biến thành vô hạn hoặc 0; validation đúng; filter/sort/page ổn định; Coordinator chỉ đọc projection vận hành.
- **DB/audit:** update hợp lệ tăng version, ghi before/after/reason/actor; lỗi không đổi row; commitment hôm nay/tương lai chặn null hoặc limit quá thấp, lịch sử trước hôm nay vẫn lưu nhưng không chặn; seed ghi rõ 2 cho fixture chính và idempotent. Không có limit mặc định ở schema hoặc service.

### `TC-134` — Eligibility có giải thích và xác nhận phương án giữ một slot

- **AC:** `AC-FR057-02`.
- **Given:** DEMO-A còn 2 slot, DEMO-B hết slot, DEMO-C thiếu limit, DEMO-D inactive và một Carrier không accepting.
- **When:** Coordinator gọi eligible theo 03/12/2026 qua nhiều trang, tạo hai DRAFT cùng nhìn thấy slot cuối rồi confirm handover plan; role khác gọi command; retry cùng/khác payload.
- **Kỳ vọng:** response sort code/ID, có limit/reserved/consumed/remaining và mọi reason code đúng cho từng Carrier; summary `NO_ELIGIBLE_CARRIER` được tính trước pagination. Create kiểm active/accepting/configured/spare nhưng không reserve, nên confirm có thể mất slot. Confirm trên DEMO-A tạo một reservation `RESERVED`; retry đúng trả resource cũ; role/payload sai bị chặn.
- **Hậu điều kiện:** shipment vẫn DRAFT; Inventory, Allocation và custody không đổi; reservation/event/audit commit cùng nhau.

### `TC-135` — Race slot cuối và consume đúng ngày bàn giao

- **AC:** `AC-FR057-03`.
- **Given:** DEMO-B limit 1, chưa committed; hai shipment DRAFT cùng planned date.
- **When:** hai Coordinator confirm đồng thời; request thắng handover đúng ngày; thử handover không reservation và dùng instant thuộc ngày 04/12/2026.
- **Kỳ vọng:** đúng một reservation thắng; loser `409 CARRIER_DAILY_CAPACITY_EXCEEDED`; committed không vượt 1. Handover đúng ngày đổi reservation `RESERVED → CONSUMED` cùng event/audit. Thiếu reservation hoặc sai business date bị từ chối, custody/tồn không đổi.
- **DB:** dùng khóa Carrier/advisory hoặc row strategy đã duyệt; assertion bằng hai connection và query reservation/count sau commit.

### `TC-136` — Giảm giới hạn, tắt Carrier và swap reservation nguyên tử

- **AC:** `AC-FR057-04`.
- **Given:** DEMO-A có một reserved và một consumed trong ngày; shipment DRAFT khác Carrier/ngày.
- **When:** Admin giảm limit từ 2 xuống 1 rồi 0 hoặc null; tắt active/accepting; Coordinator cancel, replan một DRAFT chưa reserve, đổi Carrier/ngày của DRAFT đã reserve; replay cùng key/value; fault injection sau release trước reserve đích.
- **Kỳ vọng:** cả limit 1 và 0 đều bị `CARRIER_LIMIT_BELOW_COMMITTED` vì committed=2; đặt lại 2 hoặc tăng cao hơn mới hợp lệ. Tắt cờ chặn confirm/handover mới, không phá result/return của custody hiện hữu. Reservation DRAFT không tự mất.
- **Tính nguyên tử:** cancel release slot. Replan chưa reserve chỉ đổi phương án eligible; replan đã reserve release/swap đúng một lần. Replay cùng key/value không thêm row/event/audit. Đích hết chỗ hoặc fault rollback giữ nguyên Carrier/ngày/reservation cũ. Một shipment có tối đa một reservation chưa release nhưng giữ được nhiều row `RELEASED`; consumed không release.

## 3. Deadline bàn giao và giao đủ

### `TC-137` — Tạo và thay đổi kế hoạch/deadline có lịch sử

- **AC:** `AC-FR058-01`.
- **Given:** Allocation ISSUED; planned date 03/12/2026; có biến thể trước và sau confirm plan.
- **When:** tạo DRAFT với deadline hợp lệ; thử deadline thiếu timezone, quá khứ, ngày 04/12 hoặc sau Order due; PATCH deadline cùng ngày có reason; đổi ngày qua replan; gửi stale version; ghi actual handover muộn sau handover/Order due nhưng đúng business date.
- **Kỳ vọng:** chỉ deadline tương lai có business date khớp và trước Order due hiện hữu được ghi. PATCH/replan tăng version, event/audit có before/after/reason. Đổi ngày sau reserve release/swap slot nguyên tử. Invalid/stale không để event hoặc reservation dở. Actual muộn vẫn được ghi cùng custody/event/audit và được đánh dấu trễ, không bị từ chối chỉ vì due đã qua.

### `TC-138` — Biên quá hạn bàn giao, filter và gia hạn

- **AC:** `AC-FR058-02`.
- **Given:** ba shipment DRAFT có deadline trước, bằng và sau evaluation instant; một HANDED_OVER cùng deadline; một DRAFT overdue đã reserved.
- **When:** evaluator chạy hai lần/cạnh tranh; Coordinator list theo overdue/window/sort rồi gia hạn shipment quá hạn.
- **Kỳ vọng:** chỉ DRAFT với `now > deadline` có `handover_overdue=true` và một active Alert. Bằng deadline chưa overdue. HANDED_OVER không mở alert. Filter AND, `[from,to)`, sort/page/empty đúng contract.
- **Không side effect:** evaluator/gia hạn không cancel, fail, handover hoặc tự release reservation. Sau gia hạn, lần evaluate tiếp theo resolve alert có audit; history deadline giữ nguyên.

### `TC-139` — Dedicated command đổi deadline giao đủ của Order

- **AC:** `AC-FR058-03`.
- **Given:** Order CONFIRMED chưa allocation, Order có hai allocation/shipment, Order CANCELLED và Order đã giao đủ.
- **When:** Coordinator PATCH delivery-deadline với reason/version; thử deadline trước handover deadline/actual handover, quá khứ, null sau allocation, generic Order PATCH, stale version và role khác; list Order deadline null qua boolean/status filter.
- **Kỳ vọng:** command chuyên biệt đổi được Order hợp lệ kể cả đã allocation, với instant sau mọi handover mốc. Order cancelled/delivered/`CLOSED_SHORT`, invalid/null/generic path bị chặn theo contract. Deadline shipment không tự đổi. Order null có `delivery_overdue=false`, `delivery_deadline_status=UNSET` và được phân biệt khỏi `ON_TIME` và `RESOLVED`.
- **DB/audit:** chỉ Order expected_delivery_at/version và audit thay đổi; OrderItem, Allocation, Inventory, Task, Shipment, progress không đổi.

### `TC-140` — Quá hạn giao hàng nhiều kho không đổi kết quả

- **AC:** `AC-FR058-04`.
- **Given:** fixture hai kho sau lần giao đầu X6/10,Y2/4, một shipment đúng hạn, một shipment/recovery đang xử lý; clock tại trước, bằng và sau Order deadline.
- **When:** evaluator, Order list filter/sort, Alert search, dashboard/drill-down; cho shipment kết thúc `PARTIAL`/`FAILED`, thử recovery, rồi lần lượt gia hạn, giao đủ X10/Y4 hoặc phê duyệt kết thúc thiếu `CLOSED_SHORT`.
- **Kỳ vọng:** chỉ sau deadline và khi Order chưa giao đủ/chưa đóng mới có `ORDER_DELIVERY_OVERDUE`. Tại biên bằng nhau chưa overdue. Alert vẫn active sau terminal `PARTIAL`/`FAILED` và trong recovery; còn thiếu không cộng trùng qua lô con. Overdue không biến state thành FAILED/CANCELLED.
- **Resolve:** gia hạn hợp lệ ra tương lai, giao đủ mọi OrderItem, hủy Order hoặc `CLOSED_SHORT` có reason/audit làm rule không còn đúng và resolve Alert ở lần evaluate sau. `CLOSED_SHORT` không làm `delivered_in_full=true` và không cộng delivered quantity. Drill-down tái tạo deadline, evaluation instant, delivered/ordered từng dòng, quyết định đóng nếu có và source IDs.

## 4. Ma trận AC và Gate

| AC | Test Case | Gate | Bằng chứng bắt buộc |
| --- | --- | --- | --- |
| `AC-FR057-01` | `TC-133` | D/E | API validation, Carrier row/version, audit, seed idempotency |
| `AC-FR057-02` | `TC-134` | D/E | eligibility response, reservation/event/audit, RBAC/idempotency |
| `AC-FR057-03` | `TC-135` | D/E | hai connection, count constraint, handover transaction |
| `AC-FR057-04` | `TC-136` | D/E | limit guard, flag gate, swap rollback, custody history |
| `AC-FR058-01` | `TC-137` | D/E | timezone/date validation, version, event/audit, reservation swap |
| `AC-FR058-02` | `TC-138` | E | fixed clock, boundary, list/filter, Alert idempotency, no side effect |
| `AC-FR058-03` | `TC-139` | D/E | dedicated Order command, lock/version/audit, unrelated tables unchanged |
| `AC-FR058-04` | `TC-140` | E/F | two-warehouse progress, Alert/dashboard/drill-down, no double count |

## 5. Trạng thái thực thi

Tất cả `TC-133..140` là `Planned`. Bước 2 phải ghi SHA Spec đã duyệt, SHA triển khai, PostgreSQL/timezone/clock, command và exit code, response/error, hậu điều kiện DB/audit/ledger. Chỉ cập nhật `Tested`, `Passed`, `Failed` hoặc `Blocked` sau lần chạy tương ứng.
