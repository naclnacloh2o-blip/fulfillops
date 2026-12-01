# Test Case bổ sung · Số lượng, hàng hoàn, giao lại và đóng thiếu

- **Document ID:** `TC-CATALOG-CARRIER-QUANTITY-001`
- **Trạng thái:** `Planned`; chưa có ca nào được thực thi
- **Nguồn:** [đặc tả số lượng và recovery](../specs/carrier-demo-quantities-recovery.md)
- **Phạm vi ID:** `TC-141..152`, mỗi Test Case ánh xạ đúng một Acceptance Criterion

Các ca này kiểm tra ba lớp độc lập: lượng đáp ứng nhu cầu khách hàng, custody vật lý hiện thời và tổng vận hành lặp qua nhiều vòng. Sự tồn tại của ca không phải bằng chứng PASS.

## 1. Fixture và cách đo chung

- Order có X = 10, Y = 4. Kho A có root Allocation A: X = 6, Y = 4; kho B có root Allocation B: X = 4. Cả hai root đã `ISSUED`.
- Shipment A và B đi qua hai transaction riêng `START` rồi `EXECUTE`; assertion đọc được `IN_TRANSIT` sau START. Kết quả đầu: A giao X = 6, Y = 2; B giao X = 0. Như vậy customer delivered X = 6, Y = 2 và short X = 4, Y = 2.
- Fixture hoàn chính: A trả tốt Y = 2; B trả tốt X = 3 rồi X = 1. Recovery dùng đúng receipt lineage rồi giao X = 4, Y = 2. Biến thể kiểm tra hàng không đủ điều kiện, thiếu chưa về và mất xác định.
- Policy demo đề xuất `max_reissue_count=2`, snapshot khi root lần đầu issue. Clock, fixture version và IDs nguồn được cố định. Mỗi test dùng database riêng hoặc rollback fixture.
- Concurrency dùng hai PostgreSQL connection độc lập, barrier trước commit và query hậu điều kiện sau khi cả hai request kết thúc.
- Mọi phép đo customer-level truy ngược về root. Gross logistics cộng mọi root/descendant. Một receipt slice chỉ thuộc một usage; phần đã hoàn tốt khỏi root custody trước khi descendant giao nên không được trừ lần hai trên root.

## 2. Trace, progress và bảo toàn số lượng

### `TC-141` — Hai kho, các mốc và ba lớp số lượng

- **AC:** `AC-FR059-01`.
- **Given:** fixture A X6/Y4, B X4; đọc snapshot lần lượt sau issue, create DRAFT, handover, START và EXECUTE kết quả đầu.
- **When:** Coordinator gọi list, detail, fulfillment trace và allocation trace; lọc/paginate/sort rồi drill-down Order → item → root → shipment → attempt.
- **Kỳ vọng:** ordered X10/Y4 và allocated root X10/Y4 không đổi; create DRAFT không đổi custody; handover tăng accepted gross; START làm đúng phần Carrier custody thành in-transit; sau EXECUTE customer delivered X6/Y2, short X4/Y2. Original issued bằng X10/Y4, gross issued hiện vẫn bằng original. Failed history và unresolved của lần đầu là X4/Y2; mỗi DTO có cùng `as_of`, source IDs và thứ tự xác định.
- **Hậu điều kiện:** query không mutation; `Order.status` giữ nguyên; tổng bucket vật lý từng allocation line khớp quantity.

### `TC-142` — Giao lại hoàn tất nhưng không cộng đôi vật chất

- **AC:** `AC-FR059-02`.
- **Given:** sau `TC-141`, kho thực nhận tốt A:Y2 và B:X3+X1; recovery descendants được issue, handover, START rồi EXECUTE giao đủ.
- **When:** đọc projection sau từng receipt, issue và result descendant.
- **Kỳ vọng:** receipt tốt giảm root Carrier custody và tăng recovery available; issue descendant giảm tồn đúng một lần và tăng `issued_gross_quantity`, không tăng original issued/allocated root. Kết quả descendant tăng delivered cuối thành X10/Y4, short 0. Root không bị trừ thêm bởi delivered descendant; conservation và receipt usage chứng minh mỗi đơn vị gốc chỉ nằm ở một nhánh hiện hành.
- **Biến thể happy reversal:** hủy recovery còn `HELD` giải phóng usage; hàng tốt trở lại available, không tiêu thụ re-issue và không thay delivered/gross issued.

### `TC-143` — Lịch sử thất bại khác phần chưa xử lý

- **AC:** `AC-FR059-03`.
- **Given:** một phần thất bại được receipt tốt rồi recovery, một phần receipt không đủ điều kiện, một phần loss-resolved và một descendant thất bại lần nữa.
- **When:** đọc `failed_history_gross_quantity`, `unresolved_failed_quantity`, recovery available/in-progress, custody và trace theo event type/time range.
- **Kỳ vọng:** failed history giữ tổng remaining tại từng terminal attempt và có thể lớn hơn short do cùng vật chất thất bại nhiều vòng. Unresolved chỉ bao gồm terminal residual sau khi trừ thực nhận hai loại và loss resolution có chứng cứ; một source segment không bị cả return và descendant delivery trừ hai lần. Timeline vẫn giữ mọi event cũ.
- **Hậu điều kiện:** tổng customer delivered không vượt ordered; gross fields được gắn nhãn và không dùng để kết luận giao đủ.

### `TC-144` — Legacy read và dữ liệu bất nhất fail closed

- **AC:** `AC-FR059-04`.
- **Given:** một Order kết hợp attempt từ Trip legacy và CarrierShipment; một fixture khác có delivered vượt allocation hoặc receipt/loss vượt outside remaining.
- **When:** đọc list/detail, dùng `source_mode` trên trace, thử invalid filter/page/date range và mở fixture bất nhất.
- **Kỳ vọng:** legacy liên kết đúng parent Trip, field không có giữ null/unknown và dùng cùng projector với carrier mới, không double count. Query hợp lệ có pagination metadata/order ổn định; invalid input trả `422 VALIDATION_FAILED`. Fixture vi phạm bảo toàn trả `409 DELIVERY_TOTAL_INCONSISTENT`, không clamp, không báo giao đủ và không mutation.

## 3. Return expected, receipt và disposition vật lý

### `TC-145` — Return expected chỉ là tín hiệu simulator

- **AC:** `AC-FR060-01`.
- **Given:** Shipment đã terminal `PARTIAL/FAILED`, fixture return có version cố định; snapshot Inventory, custody, receipts và movements trước lệnh.
- **When:** Coordinator gọi public simulation-control với `{expected_version,fixture_version}` và Idempotency-Key; replay cùng key, gửi key khác cho cùng terminal batch, thử caller tự gửi quantity/outcome, gọi trước terminal hoặc từ role khác; so sánh hai database có cùng seed/clock.
- **Kỳ vọng:** provider tự suy rows và tạo một event append-only `RETURN_EXPECTED` có shipment/attempt/allocation line, expected quantity, reason, fixture version, `source=DEMO_SERVICE`, requester và server timestamp xác định. Create và replay cùng key/payload đều trả `201` cùng body; key khác cho cùng terminal batch trả `RETURN_EXPECTED_ALREADY_RECORDED`. Nó độc lập với START/EXECUTE, không gọi handover và không tạo receipt, movement, recovery hoặc disposition kho. Sai state/quyền/input không ghi event.

### `TC-146` — Thực nhận đủ điều kiện và không đủ điều kiện

- **AC:** `AC-FR060-02`.
- **Given:** expected/returnable X = 4, on-hand biết trước; Staff đúng kho có evidence kiểm đếm.
- **When:** `POST /api/control/returns` với eligible = 3, not eligible = 1, condition reason/evidence; retry cùng key/payload. Receipt và loss resolution dùng chung custody lock, không dùng version giả của immutable attempt.
- **Kỳ vọng:** một receipt có hai disposition quantities; movement `RETURN` và on-hand chỉ tăng 3 đúng một lần. Lượng 1 không đủ điều kiện có reason/evidence/audit nhưng không đổi on-hand, reserved hay delivered. Carrier custody giảm 4; create và replay đều trả `201` cùng body, không ghi movement/audit lần hai.
- **Biến thể:** happy path eligible = 4 giữ tương thích quy trình hoàn tốt hiện hành và có thể cấp recovery usage sau đó.

### `TC-147` — Missing chỉ là quan sát và race không vượt remaining

- **AC:** `AC-FR060-03`.
- **Given:** expected/returnable X = 4 nhưng kho xác nhận eligible = 2 và not eligible = 1; hai request khác key cạnh tranh cho remaining cuối.
- **When:** xác nhận receipt, đọc missing, replay cùng key/payload, gửi cùng key khác payload và chạy race làm tổng thực nhận vượt 4.
- **Kỳ vọng:** missing dẫn xuất = 1, không có receipt slice cho missing, không movement và không decrement custody của lượng này. Replay đúng payload idempotent; payload khác conflict; trong race chỉ transaction hợp lệ commit, transaction vượt remaining rollback toàn bộ receipt/movement/audit. Custody còn 1 cho tới receipt hoặc loss resolution thật.

### `TC-148` — Mất hoặc hỏng không thể hoàn được xác nhận riêng

- **AC:** `AC-FR060-04`.
- **Given:** outside custody X = 1 chưa về sau điều tra; Coordinator có evidence. Có biến thể thiếu evidence, sai role và quantity vượt outside.
- **When:** `POST /api/control/delivery-loss-resolutions` với `CONFIRMED_LOST` hoặc `CONFIRMED_DAMAGED_NOT_RETURNABLE` và retry idempotent; chạy race với receipt trên cùng custody lock.
- **Kỳ vọng:** resolution hợp lệ giảm custody/unresolved đúng quantity và ghi actor/time/source/evidence/audit. Nó không tạo InventoryMovement, không đổi on-hand/reserved/delivered và không giả lập receipt. Create và replay đều trả `201` cùng body; invalid/race rollback, replay không ghi lần hai. Resolution hợp lệ có thể gỡ blocker custody cho close-short.

## 4. Re-issue cap và kết thúc thiếu

### `TC-149` — Snapshot policy và thời điểm tiêu thụ lượt

- **AC:** `AC-FR061-01`.
- **Given:** global policy = 2, root lần đầu `ISSUED`; Admin sau đó đổi global policy. Có good receipt chưa dùng và một root legacy thiếu snapshot.
- **When:** tạo recovery `HELD`, hủy; tạo lại rồi issue recovery depth 1; sau issue, đổi hoặc hủy shipment DRAFT.
- **Kỳ vọng:** root giữ `max_reissue_count_snapshot=2`, Admin change chỉ ảnh hưởng root chưa issue. Create/HELD/hủy lô trước issue không tiêu thụ lượt. Đổi hoặc hủy mã nháp sau issue không đổi lượt đã ghi; issue nguyên tử đặt depth 1 và consumed count 1 cùng inventory movement. Root legacy không lazy-snapshot policy hiện hành: thiếu migration decision bị `REISSUE_POLICY_SNAPSHOT_MISSING`; quyết định migration ghi source/version/actor/time. Actor khác Admin không đổi policy; policy và snapshot có audit.

### `TC-150` — Sibling disjoint và vận đơn mới không lách cap

- **AC:** `AC-FR061-02`.
- **Given:** B có hai receipt line X3 và X1; hai sibling recovery cạnh tranh usages, một descendant đã depth 2; có thể hủy/tạo vận đơn hoặc đổi Carrier.
- **When:** tạo sibling dùng receipt disjoint, thử dùng chồng receipt, tạo descendant depth 3 và tạo waybill mới cho cùng recovery Allocation.
- **Kỳ vọng:** sibling hợp lệ chỉ dùng slices không giao nhau và kế thừa cùng root/policy; usage chồng bị rollback. Descendant depth 3 trả `REISSUE_LIMIT_EXCEEDED`. Vận đơn/Carrier mới không reset root, depth hoặc consumed count; không tạo Allocation thiếu provenance để lách giới hạn.

### `TC-151` — Close-short bị chặn khi còn công việc hoặc custody

- **AC:** `AC-FR061-03`.
- **Given:** lần lượt có root hoặc recovery HELD/ASSIGNED/IN_PROGRESS/READY/BLOCKED, hàng ISSUED còn tại dock/chờ handover, Shipment đang Carrier custody/in-transit, missing chưa xác minh hoặc item breakdown không bằng short.
- **When:** Coordinator gọi `POST /api/control/orders/:id/close-short` với exact versions; thử stale version và role khác.
- **Kỳ vọng:** trả blocker/source IDs bằng `CLOSED_SHORT_ACTIVE_WORK`, `CLOSED_SHORT_CUSTODY_UNRESOLVED` hoặc `CLOSED_SHORT_QUANTITY_MISMATCH`; không disposition/audit terminal, không InventoryMovement, không đổi delivered/Order.status và Alert vẫn mở. Missing observation tự nó không đủ để đóng.

### `TC-152` — Đóng thiếu sau disposition đầy đủ

- **AC:** `AC-FR061-04`.
- **Given:** không còn active/pending assignment hay physical custody; phần short được bao phủ chính xác bởi retry exhausted, receipt not-eligible hoặc loss resolution có evidence.
- **When:** Coordinator close-short với Idempotency-Key, `expected_order_version`, opaque `expected_progress_revision` và breakdown từng item, kể cả một SKU có hai lý do khác nhau; retry cùng key/payload rồi đọc progress, dashboard và disposition detail. `as_of` chỉ dùng làm observation time, không làm concurrency token.
- **Kỳ vọng:** Orders owner tạo đúng một `OrderFulfillmentDisposition` terminal/audit với outcome `CLOSED_SHORT`; Control chỉ orchestrate. `Order.status` vẫn `CONFIRMED`; delivered, Inventory, movements, attempts và prior results không đổi. Progress trả `operationally_closed=true`, `delivered_in_full=false`, `delivered + closed_short = ordered`; dashboard đếm một lần theo quyết định đóng thiếu trong window và không tính vào đơn giao đủ/fill delivered. Create và replay đúng đều trả `201` cùng body; payload khác hoặc lần đóng thứ hai bị chặn. Mọi result/receipt/loss/recovery issue/shipment write sau close cho quantity này trả `FULFILLMENT_ALREADY_CLOSED` và không side effect.

## 5. Ma trận AC và Gate

| AC | Test Case | Gate | Bằng chứng bắt buộc |
| --- | --- | --- | --- |
| `AC-FR059-01` | `TC-141` | D/E | snapshots mọi mốc, DTO list/detail/trace, bảo toàn từng line |
| `AC-FR059-02` | `TC-142` | D/E | receipt usage, inventory movements, root/gross/delivered assertions |
| `AC-FR059-03` | `TC-143` | E/F | multiple attempts, history/unresolved breakdown, source segments |
| `AC-FR059-04` | `TC-144` | E | legacy parent, pagination/validation, invariant error |
| `AC-FR060-01` | `TC-145` | D/E | deterministic event/replay và bảng không đổi |
| `AC-FR060-02` | `TC-146` | D/E | receipt dispositions, eligible-only movement, audit |
| `AC-FR060-03` | `TC-147` | D/E | two-connection race, missing custody, rollback/idempotency |
| `AC-FR060-04` | `TC-148` | D/E | loss resolution/evidence/audit và no-ledger delta |
| `AC-FR061-01` | `TC-149` | D/E | policy/root snapshots, lifecycle count boundary |
| `AC-FR061-02` | `TC-150` | D/E | usage uniqueness, genealogy depth, waybill non-reset |
| `AC-FR061-03` | `TC-151` | E/F | blocker IDs, no terminal side effects, open alert |
| `AC-FR061-04` | `TC-152` | D/E/F | disposition/audit, unchanged status/ledger/delivered, dashboard |

## 6. Trạng thái thực thi

Tất cả `TC-141..152` là `Planned`. Bước 2 phải lưu SHA Spec đã duyệt, SHA triển khai, PostgreSQL/clock/fixture version, command và exit code, request/response hoặc UI evidence, cùng hậu điều kiện DB/audit/ledger. Chỉ đổi trạng thái sau lần chạy tương ứng.
