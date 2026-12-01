# CR-001 · Số lượng, hàng hoàn, giới hạn giao lại và kết thúc giao thiếu

- **Trạng thái:** `Proposed / Specified`, chờ duyệt trong Bước 1.1
- **ID mới:** `UC-040..042`, `US-045..047`, `FEAT-021`, `FR-059..061`, `BR-058..060`
- **Bằng chứng thực thi:** chưa có; mọi Test Case liên quan đang `Planned`
- **Phụ thuộc:** [SPEC-004](SPEC-004-warehouse-fulfillment.md), [SPEC-005](SPEC-005-transport.md), [SPEC-006](SPEC-006-exceptions-control.md), [SPEC-007](SPEC-007-carrier-demo.md), [API CR-001](SPEC-007-api-contract.md)
- **Test Case:** [TC-141–152](../testing/carrier-demo-quantities-recovery-cases.md)

Tài liệu này bổ sung công thức kiểm chứng cho yêu cầu gốc. Điều phối viên theo dõi một đơn từ lượng đặt tới phân bổ, xuất, bàn giao, giao thành công, phần còn thiếu, hàng hoàn và giao lại. Tài liệu không thay `Order.status`, không sửa kết quả giao append-only và không tạo một sổ tồn thứ hai.

## 1. Ba lớp số lượng và nguyên tắc không cộng trùng

### 1.1. Đơn vị truy vết

`OrderItem` là nhu cầu khách hàng. `AllocationItem` gốc là dòng có Allocation `originAllocationId = null`. Dòng giao lại là hậu duệ được tạo từ `RecoveryReceiptUsage`. Mỗi dòng hậu duệ có đúng một `root_allocation_item_id`. Một hậu duệ có thể dùng nhiều `ReturnReceiptLine` của cùng root, sản phẩm, đơn và kho. Không gộp hai root vào một dòng giao lại.

| Lớp | Câu hỏi được trả lời | Cách dùng |
| --- | --- | --- |
| Nhu cầu khách hàng | Khách đặt và đã nhận bao nhiêu? | Mỗi đơn vị vật chất gốc chỉ được tính tối đa một lần vào `delivered_quantity`. Lớp này quyết định giao đủ hoặc giao thiếu. |
| Vị trí/custody hiện thời | Phần chưa giao đang ở kho, điểm xuất, Carrier, đang giao, chờ xử lý hay đã xác nhận mất? | Các bucket hiện thời loại trừ nhau trên cùng đơn vị vật chất. |
| Tổng vận hành | Kho đã xuất, Carrier đã nhận hoặc kho đã nhận trả bao nhiêu qua mọi vòng? | Có thể lớn hơn số đặt khi giao lại. Chỉ dùng cho audit, workload và KPI logistics. |

### 1.2. Ký hiệu nguồn

Với một `OrderItem i`:

- `Q(i)` là `OrderItem.quantity`, số lượng đặt.
- `R(i)` là tập `AllocationItem` gốc của dòng đơn.
- `D(r)` là cây hậu duệ recovery của root `r`, gồm root ở depth 0.
- `qty(a)` là quantity bất biến của `AllocationItem a`.
- `delivered(a)` là tổng `DeliveryResultLine.delivered_quantity` hợp lệ của `a`. Mỗi result line được tính đúng một lần theo PK và attempt có đúng một parent.
- `good_returned(a)` là tổng lượng thực nhận đủ điều kiện nhập tồn thuộc `a`.
- `not_eligible_returned(a)` là tổng lượng thực nhận nhưng không đủ điều kiện nhập tồn.
- `loss_resolved(a)` là lượng có quyết định mất/hỏng xác định, có evidence và không còn Carrier custody.
- `F(a)` là các segment remaining được tạo bởi terminal result line `PARTIAL/FAILED` của `a`. Mỗi segment có `terminal_remaining_quantity` và được physical receipt/loss resolution tham chiếu hoặc phân bổ FIFO xác định đúng một lần.

Nếu dữ liệu vi phạm `delivered(a) <= qty(a)` hoặc receipt/loss resolution làm tổng vật lý vượt lượng còn lại, projector trả `409 DELIVERY_TOTAL_INCONSISTENT`. Nó không cắt ngọn số liệu để tạo kết quả có vẻ hợp lệ.

## 2. Công thức tiến độ chuẩn

### 2.1. Cấp dòng đơn

| Trường | Công thức và ý nghĩa |
| --- | --- |
| `ordered_quantity` | `Q(i)`. |
| `allocated_quantity` | Tổng `qty(r)` của root đang hiệu lực thuộc `R(i)`. Recovery descendants không được cộng vì là cùng vật chất đi lại. |
| `issued_original_quantity` | Tổng `qty(r)` của root đã từng đạt `ISSUED`. Không cộng descendant. |
| `issued_gross_quantity` | Tổng `qty(a)` của mọi `a` trong các cây `D(r)` đã đạt `ISSUED`. Có thể lớn hơn `Q(i)` do giao lại. |
| `awaiting_handover_quantity` | Tổng lượng allocation đã `ISSUED` đang ở custody doanh nghiệp, chưa handover thành công và chưa bị thay thế. Shipment `DRAFT` hoặc đã hủy không đổi bucket này. |
| `accepted_gross_quantity` | Tổng lượng của mọi handover thành công trong lịch sử. Có thể lớn hơn `Q(i)`. |
| `carrier_custody_quantity` | Với từng allocation đã handover, `qty(a) - delivered(a) - good_returned(a) - not_eligible_returned(a) - loss_resolved(a)`, giới hạn dưới 0. Chỉ receipt slice thực nhận hoặc loss resolution được trừ. `missing_quantity` không được trừ. |
| `in_transit_quantity` | Phần `carrier_custody_quantity` có Shipment/Trip hiện ở `IN_TRANSIT`. `HANDED_OVER` chưa START thuộc custody nhưng chưa là đang giao. |
| `delivered_quantity` | Tổng `delivered(a)` trên mọi root và descendant. Provenance và giới hạn recovery bảo đảm một đơn vị gốc không phát hành đồng thời cho hai descendant. Không vượt `Q(i)`. |
| `short_quantity` | `Q(i) - delivered_quantity`. Đây là số khách còn thiếu, bất kể phần đó đang ở đâu. |
| `returned_good_gross_quantity` | Tổng `good_returned(a)` qua mọi vòng. Chỉ trường này tăng tồn bán qua movement `RETURN`. |
| `returned_not_eligible_gross_quantity` | Tổng `not_eligible_returned(a)` qua mọi vòng. Không tăng on-hand hoặc reserved. |
| `returned_total_gross_quantity` | `returned_good_gross_quantity + returned_not_eligible_gross_quantity`. Đây là lượng thực nhận, không gồm missing hoặc return expected. |
| `failed_history_gross_quantity` | Tổng remaining tại thời điểm mọi terminal result `PARTIAL/FAILED`. Có thể đếm lại cùng vật chất qua nhiều vòng. |
| `unresolved_failed_quantity` | `Σ[f ∈ F(a)] max(0, terminal_remaining(f) - physically_received_good(f) - physically_received_not_eligible(f) - loss_resolved(f))`. Recovery, descendant delivery và `CLOSED_SHORT` không bị trừ ở đây; receipt tốt đã giải quyết segment cũ, còn failure của descendant tạo segment mới. |
| `recovery_available_quantity` | Tổng good receipt chưa được `RecoveryReceiptUsage` cấp cho recovery chưa hủy. |
| `recovery_in_progress_quantity` | Tổng good receipt đã cấp cho recovery `HELD`, hoặc recovery đã `ISSUED` nhưng chưa giao/hoàn/xử lý xong. |
| `closed_short_quantity` | Lượng thiếu đã được quyết định kết thúc bằng `OrderFulfillmentDispositionLine`. Không tăng delivered. |
| `pending_good_return_disposition_quantity` | Good receipt đã về nhưng không thể/không còn được re-issue, gồm phần chờ quyết định và phần dùng làm evidence đóng thiếu khi cap hết. Hiển thị riêng, không cộng lại vào unresolved failure. |

`unresolved_failed_quantity`, `recovery_available_quantity`, `recovery_in_progress_quantity` và `closed_short_quantity` mô tả cách xử lý phần thiếu. Chúng không được cộng để tính `short_quantity`. UI hiển thị chúng như phân rã và nêu phần chưa phân loại nếu chưa bao phủ hết short.

Dữ liệu legacy chỉ tham gia công thức khi nguồn lưu đủ allocation line, quantity và parent attempt. Trường biết được trả số cùng `quantity_knowledge=KNOWN`; trường thiếu nguồn trả `null` cùng `LEGACY_UNKNOWN`, không suy 0 và không trộn vào tổng được gắn nhãn exact. Đây là compatibility read, không backfill provenance giả.

### 2.2. Cấp lô, vận đơn và lần giao

| Cấp | Công thức/trường bắt buộc |
| --- | --- |
| Allocation line `a` | `line_quantity=qty(a)`; `line_delivered=delivered(a)`; `line_outside=max(0,qty(a)-delivered(a)-good_returned(a)-not_eligible_returned(a)-loss_resolved(a))`. Trả root ID, parent allocation/receipt usages, depth, status, `issued_at`, custody và `reissue_used/reissue_remaining`. |
| Root allocation line `r` | `root_customer_delivered=Σ delivered(a), a∈D(r)`; `root_gross_issued=Σ qty(a)` với `a∈D(r)` đã issue; `root_original_issued=qty(r)` nếu root đã issue. Receipt usage disjoint là điều kiện để `root_customer_delivered<=qty(r)`. |
| CarrierShipment `s` | `shipment_line_quantity=qty(allocation line)`; `shipment_delivered=Σ result delivered` thuộc attempts của `s`; `shipment_returned_total=good+not_eligible` tham chiếu attempts của `s`; `shipment_current_custody=max(0,handover_accepted-shipment_delivered-shipment_returned_total-shipment_loss_resolved)`. Trả mã, Allocation, Carrier, state và planned/handover/start/result time. |
| DeliveryAttempt `t` | `attempt_remaining_before` lấy từ parent line remaining ngay trước sequence; `attempt_delivered=Σ result_line.delivered_quantity`; `attempt_remaining_after=attempt_remaining_before-attempt_delivered`. Terminal failed quantity của attempt là `attempt_remaining_after` cho `PARTIAL/FAILED`; attempt/order sort `occurred_at,source_sequence,id`. |
| Return batch | Trả attempt/event baseline, expected/returnable quantity, `received_total=eligible+not_eligible`, missing dẫn xuất, actor/time/reason/evidence. Không cộng expected hoặc missing vào returned gross. |
| Order | Mỗi trường customer-level bằng tổng các item cùng tên; boolean/outcome theo mục 2.3. Không cộng `short_quantity` khác SKU để sort/rank workload. |

Với allocation line `a`, mọi bucket vật lý sau terminal result phải thỏa:

`qty(a) = delivered(a) + good_returned(a) + not_eligible_returned(a) + loss_resolved(a) + current_outside_quantity(a)`.

`current_outside_quantity` gồm hàng còn ở Carrier, đang vận chuyển hoàn hoặc chưa xác minh. Tạo recovery descendant tiêu thụ good receipt và tái xuất cùng vật chất. Vì vậy nó tăng `issued_gross_quantity`, nhưng không tăng `issued_original_quantity`. Khi descendant giao thành công, chỉ result của descendant tăng `delivered_quantity`; không trừ thêm delivered đó khỏi root vì root đã giảm custody tại receipt tốt trước đó.

### 2.3. Cấp đơn

- `delivered_in_full=true` khi Order chưa hủy và mọi `OrderItem` có delivered bằng ordered.
- `fulfillment_outcome=DELIVERED` chỉ trong điều kiện trên.
- `fulfillment_outcome=CLOSED_SHORT` khi disposition đã chốt, mỗi dòng có `delivered + closed_short = ordered`, và không còn công việc/custody chưa xử lý.
- Nếu Order đã hủy, `fulfillment_outcome=CANCELLED`; nếu không thì trường hợp còn lại là `OPEN`. `ordinary_progress_status` độc lập nhận `UNALLOCATED`, `PREPARING`, `READY_FOR_TRANSPORT`, `IN_TRANSIT`, `PARTIALLY_DELIVERED` hoặc `EXCEPTION`. Không ghi hai trường dẫn xuất này vào `Order.status`.
- Đơn `CLOSED_SHORT` không được hiển thị là giao đủ. Response tách `delivered_in_full=false`, `operationally_closed=true` và số thiếu theo lý do.

## 3. Hàng hoàn và disposition vật lý

### 3.1. Return expected và xác nhận kho

Coordinator chỉ yêu cầu control `{expected_version,fixture_version}`; provider Simulator tự suy ra và phát `RETURN_EXPECTED` để mô tả ý định/ước lượng trả. Caller không truyền outcome/quantity. Event gồm Shipment, Attempt, AllocationItem, expected quantity, reason, fixture version, source `DEMO_SERVICE`, người kích hoạt và server time. Nó độc lập với command START/EXECUTE, không tạo receipt, không tăng tồn và không quyết định chất lượng. Mỗi terminal batch có tối đa một event; bản đầu không sửa event đã phát, duplicate ngoài idempotent replay bị chặn.

Warehouse Staff đúng kho ghi kết quả kiểm đếm:

- `eligible_quantity` là lượng thực nhận đủ điều kiện nhập tồn. Nó tăng `Inventory.quantity` và ghi movement `RETURN` đúng một lần.
- `not_eligible_quantity` là lượng thực nhận nhưng không đủ điều kiện nhập tồn. Nó ghi disposition, condition/reason/evidence và audit. Nó không tăng on-hand, reserved hoặc delivered.
- Trong một expected batch: `missing_quantity = expected_quantity - Σeligible_quantity - Σnot_eligible_quantity`. Nếu chưa có expected event, UI ghi rõ baseline `RETURNABLE` và dùng `missing_quantity = returnable_quantity_at_terminal - received_total - loss_resolved`; nếu baseline không biết ở legacy thì trả `missing_quantity=null`, `quantity_knowledge=UNKNOWN`, không suy 0. Đây là quan sát dẫn xuất, không phải receipt slice. Nó không decrement custody, không thay tồn và tiếp tục chờ đối soát.
- Tổng hai lượng thực nhận phải dương và không vượt returnable remaining dưới khóa. Replay đúng key/payload trả receipt cũ. Payload khác hoặc race vượt lượng bị từ chối nguyên tử.

Quản lý kho cách ly, sửa chữa hoặc tiêu hủy nằm ngoài phạm vi. Bản đầu chỉ lưu đủ điều kiện hay không đủ điều kiện nhập tồn, lý do chuẩn hóa và evidence. Không dùng movement `ADJUST` để che lượng không đủ điều kiện.

### 3.2. Xác nhận mất/hỏng

`DeliveryLossResolution` do Coordinator tạo sau điều tra. Nó cần attempt/allocation line, quantity, reason code `CONFIRMED_LOST` hoặc `CONFIRMED_DAMAGED_NOT_RETURNABLE`, evidence, actor/time và idempotency key. Command khóa dòng nguồn, chặn lượng vượt current outside và ghi audit. Nó không thay tồn hoặc delivered. Resolution làm kết thúc custody của phần tương ứng và cho phép xét `CLOSED_SHORT`, tránh đơn bị chặn vĩnh viễn khi mất vật lý đã được xác minh.

## 4. Giới hạn giao lại

### 4.1. Chính sách đề xuất

Admin quản policy toàn hệ thống `max_reissue_count`, số nguyên 0–10 trong bản đầu. 0 tắt giao lại và buộc xử lý ngoại lệ khi phát sinh phần thiếu. Đề xuất mặc định demo là **2 lần tái xuất sau lần xuất gốc**. Giá trị này đủ minh họa một lần giao lại tiếp tục thất bại và một lần xử lý cuối, đồng thời ngăn vòng lặp vô hạn. Đây là đề xuất cần duyệt.

Quyết định này cụ thể hóa `DEC-CD-09`: cap theo genealogy của dòng vật chất, kiểm tại issue và kết thúc thiếu chỉ sau đối soát vật lý.

Policy snapshot đóng băng trên root line trong chính transaction root lần đầu đạt `ISSUED`. Root lịch sử chưa có snapshot cần quyết định chuyển tiếp được xác nhận. Backfill khả dụng chỉ khi truy được cây gốc và độ sâu của lô giao lại đã phát sinh. Migration ghi quyết định riêng gồm root, policy source/version, giá trị, actor/job và thời điểm. Không sửa attempt/receipt đã phát hành. Khi thiếu quyết định hoặc thiếu provenance, trả `REISSUE_POLICY_SNAPSHOT_MISSING` hoặc `RECOVERY_LINEAGE_INVALID` và chuyển đối soát. Đổi policy chỉ ảnh hưởng root chưa issue/snapshot.

### 4.2. Cách đếm

- Root depth 0 không tiêu thụ lượt giao lại.
- Recovery line có một root và `reissue_depth = parent_depth + 1`.
- Lượt tiêu thụ khi recovery Allocation chuyển `ISSUED`, cùng transaction trừ tồn. Tạo/duyệt `HELD`, tạo task, hủy trước issue hoặc tạo/hủy vận đơn nháp không tiêu thụ.
- Issue yêu cầu `reissue_depth <= max_reissue_count_snapshot`.
- Sibling được phép khi dùng receipt line disjoint. Mỗi sibling mang depth của nhánh. Giới hạn là depth trên từng đơn vị vật chất.
- Vận đơn khác trên cùng recovery Allocation không đặt lại depth. Đổi Carrier hoặc hủy shipment nháp không tạo lượt.

Khi depth đạt giới hạn, phần tiếp tục thất bại chuyển `RETRY_LIMIT_EXHAUSTED`. Coordinator phải xử lý custody/disposition trước khi đóng thiếu. Không được tạo Allocation không lineage để lách giới hạn.

## 5. Kết thúc nghiệp vụ giao thiếu

`OrderFulfillmentDisposition` có trạng thái terminal `CLOSED_SHORT`. Nó không thay `Order.status`; Order thường vẫn `CONFIRMED`. Một Order có tối đa một disposition terminal và bản đầu không reopen.

Coordinator chỉ được tạo khi:

1. Order chưa hủy và chưa giao đủ.
2. Không còn Allocation/Task root hoặc recovery ở bất kỳ trạng thái active/pending nào: `HELD`, `ASSIGNED`, `IN_PROGRESS`, `READY` hoặc `BLOCKED`.
3. Không còn Shipment/Trip đang giữ hoặc đang giao phần thiếu, kể cả Carrier custody và hàng `ISSUED` còn tại dock/chờ handover.
4. Mọi phần thiếu có receipt disposition hoặc `DeliveryLossResolution`; không còn custody/missing chưa xác minh.
5. Mỗi line khai đúng `short_quantity`, có breakdown reason `RETRY_LIMIT_EXHAUSTED`, `CONFIRMED_LOSS` hoặc `RETURN_NOT_ELIGIBLE`. Good receipt còn lại khi cap hết có thể đóng bằng `RETRY_LIMIT_EXHAUSTED` và receipt evidence; nó không bị nhập tồn hay xuất lần nữa bởi command đóng.
6. Version Order và progress_revision còn khớp sau khi đọc lại mọi nguồn dưới khóa Order.

Command ghi disposition, lines, actor, reason, evidence và audit nguyên tử. Nó không ghi InventoryMovement, không tăng delivered, không sửa attempt và không tự giải phóng custody. Nếu precondition chưa đạt, trả source IDs cần xử lý.

Sau `CLOSED_SHORT`, owner commands chặn result, receipt, loss resolution, recovery allocation/issue và shipment mới liên quan tới quantity đã đóng bằng `FULFILLMENT_ALREADY_CLOSED`. Chỉ read/audit còn được phép; bản đầu không reopen.

Progress sau closure trả `operationally_closed=true`, `fulfillment_outcome=CLOSED_SHORT`, `delivered_in_full=false`. Dashboard tách đơn giao đủ khỏi đơn đóng thiếu. `closed_short_order_count` đếm Order duy nhất có disposition CLOSED_SHORT với `decided_at` thuộc window UTC `[from,to)`. Source filter giao nhận không nhân một đơn có nhiều vận đơn/lô. Drill-down giữ disposition/Order IDs, thời điểm và các dòng thiếu; không cộng số lượng khác SKU thành một tổng. Fill rate giữ dữ liệu giao thực. Việc bồi thường, hoàn tiền, công nợ hoặc hủy Order nằm ngoài phạm vi.

## 6. Use Case, User Story, FR và AC

### `FEAT-021` — Đối soát số lượng và kết thúc recovery

Một feature xuyên module cung cấp projection truy vết, xác nhận disposition vật lý, giới hạn re-issue và kết thúc thiếu có kiểm soát. Orders sở hữu progress/closure, Transport sở hữu custody/loss, Warehouse Operations sở hữu receipt, Fulfillment sở hữu lineage/cap và Control chỉ điều phối owner commands.

### `UC-040` — Tra tiến độ và nguồn gốc số lượng

- **Actor:** `COORDINATOR`.
- **Trigger:** Theo dõi đơn, điều tra sai lệch hoặc đối soát sau sự kiện giao/hoàn.
- **Preconditions:** Có quyền xem Order và nguồn liên quan.
- **Main flow:** Tìm Order, mở progress, drill-down từ OrderItem tới root Allocation, recovery descendants, Shipment/Trip, Attempt, receipt và disposition. Projector tính công thức mục 2.
- **Alternative:** Đơn chỉ có Trip lịch sử trả cùng DTO với `source_mode=LEGACY_TRIP`.
- **Exception:** Invariant sai trả lỗi đối soát, không trả trạng thái giao đủ giả.
- **Postcondition:** Không mutation.
- **Business Rule:** `BR-058`.

#### `US-045` — Đối soát tiến độ không cộng trùng

Là điều phối viên, tôi muốn xem lượng đặt, phân bổ, xuất, bàn giao, giao, hoàn và thiếu ở mọi cấp để biết hàng đang ở đâu và tránh kết luận sai khi giao lại.

`FR-059`: Hệ thống phải cung cấp projection và drill-down xác định từ nguồn chuẩn, phân biệt số lượng khách hàng, custody hiện thời, tổng vận hành, thất bại lịch sử và thất bại chưa xử lý.

| AC | Given | When | Then | TC |
| --- | --- | --- | --- | --- |
| `AC-FR059-01` | Đơn X10/Y4 chia A X6/Y4, B X4; A giao X6/Y2, B thất bại X4 | Coordinator đọc progress | Trả đúng ordered, allocated, original/gross issued, handover, delivered X6/Y2, short X4/Y2, custody và failed unresolved. | `TC-141` |
| `AC-FR059-02` | Y2 và X4 được hoàn tốt, re-issue rồi giao đủ | Đọc sau từng mốc | Delivered cuối X10/Y4, short 0; gross phản ánh vòng lặp, root distinct không tăng; không result nào cộng đôi. | `TC-142` |
| `AC-FR059-03` | Có partial/failed nhiều vòng và phần đã receipt, recovery hoặc loss-resolved | Lọc thất bại lịch sử/hiện hành | Failed history giữ lịch sử; unresolved chỉ trừ physical receipt/loss, còn recovery và closure hiển thị riêng. | `TC-143` |
| `AC-FR059-04` | Có dữ liệu legacy và fixture sai vượt quantity | Đọc list/detail/trace | Legacy dùng projection theo Trip parent; invariant sai trả `DELIVERY_TOTAL_INCONSISTENT`, không gắn delivered. | `TC-144` |

### `UC-041` — Xác nhận hàng hoàn và disposition vật lý

- **Actor:** Simulator phát expected; `WAREHOUSE_STAFF` kiểm đếm; `COORDINATOR` xác nhận mất/hỏng.
- **Trigger:** Carrier báo dự kiến hoàn hoặc đưa hàng về kho.
- **Preconditions:** Có result còn returnable và actor đúng scope.
- **Main flow:** Simulator phát `RETURN_EXPECTED`. Kho ghi lượng đủ/không đủ điều kiện. Inventory owner chỉ tăng on-hand cho lượng đủ. Coordinator có thể xác nhận phần không thể trả bằng loss resolution.
- **Alternative:** Nhiều receipt cộng dồn tới giới hạn; replay đúng payload idempotent.
- **Exception:** Sai kho, vượt remaining, tổng disposition sai hoặc race rollback.
- **Postcondition:** Vật lý và tồn đối soát được, không tạo hàng ảo.
- **Business Rule:** `BR-059`.

#### `US-046` — Phân loại hàng thực trả trước khi nhập tồn

Là nhân viên kho, tôi muốn ghi đúng lượng hàng trả đủ và không đủ điều kiện để tồn bán chỉ tăng theo hàng có thể sử dụng.

`FR-060`: Hệ thống phải tách return dự kiến khỏi kiểm đếm vật lý, ghi disposition từng dòng, bảo toàn lượng và giữ audit/source/actor/time.

| AC | Given | When | Then | TC |
| --- | --- | --- | --- | --- |
| `AC-FR060-01` | Simulator có terminal failed/partial | Phát `RETURN_EXPECTED` | Event deterministic có source/requester/time/expected quantity; receipt và Inventory không đổi. | `TC-145` |
| `AC-FR060-02` | Kho nhận expected 4, trong đó 3 đủ và 1 không đủ điều kiện | Staff xác nhận receipt | On-hand tăng 3 một lần; disposition 1 có reason/evidence; delivered/reserved không đổi; custody về 0. | `TC-146` |
| `AC-FR060-03` | Kho chỉ nhận 3/4 hoặc hai request cạnh tranh | Xác nhận/retry | Missing 1 vẫn custody, không tăng tồn. Replay idempotent; tổng vượt hoặc khác payload rollback. | `TC-147` |
| `AC-FR060-04` | Điều tra xác nhận mất/hỏng phần chưa về | Coordinator ghi loss resolution | Quantity rời unresolved custody với evidence/audit, không tăng tồn/delivered; sai quyền/evidence/quantity bị chặn. | `TC-148` |

### `UC-042` — Giới hạn giao lại và đóng thiếu

- **Actor:** `ADMIN` cấu hình policy; `COORDINATOR` duyệt recovery/closure; `WAREHOUSE_STAFF` issue recovery.
- **Trigger:** Có good receipt chưa dùng hoặc không còn đường giao đủ.
- **Preconditions:** Lineage, receipt balance, policy snapshot, custody và versions hợp lệ.
- **Main flow:** Recovery giữ provenance/depth/policy. Lượt chỉ tiêu thụ khi issue. Khi hết lượt hoặc mất/hỏng xác định, Coordinator xử lý custody rồi ghi `CLOSED_SHORT` từng dòng.
- **Alternative:** Recovery `HELD` hủy giải phóng receipt usage, không tiêu thụ lượt; sibling disjoint đi độc lập.
- **Exception:** Vượt depth, receipt trùng, active work/custody, thiếu disposition hoặc stale version bị chặn.
- **Postcondition:** Đơn giao đủ hoặc đóng thiếu trung thực, không treo vô hạn.
- **Business Rule:** `BR-060`.

#### `US-047` — Chặn giao lại vô hạn và kết thúc thiếu có trách nhiệm

Là điều phối viên, tôi muốn biết lượt giao lại còn lại và có đường đóng thiếu sau khi xử lý vật lý để mỗi đơn có người chịu trách nhiệm và kết quả trung thực.

`FR-061`: Hệ thống phải snapshot giới hạn re-issue theo root lineage, chặn lách qua sibling/vận đơn và cung cấp `CLOSED_SHORT` có điều kiện, audit và projection riêng.

| AC | Given | When | Then | TC |
| --- | --- | --- | --- | --- |
| `AC-FR061-01` | Policy demo đề xuất 2 và root vừa issue | Admin đổi policy, Coordinator tạo recovery | Root giữ snapshot 2. HELD/hủy không tiêu thụ; issue depth 1 tiêu thụ một lượt. | `TC-149` |
| `AC-FR061-02` | Nhiều receipt/sibling/vận đơn cùng root | Tạo cạnh tranh hoặc descendant depth 3 | Usage không chồng, sibling đúng depth, waybill không reset; depth vượt 2 bị chặn. | `TC-150` |
| `AC-FR061-03` | Hết lượt nhưng còn task, custody hoặc missing chưa điều tra | Gọi close-short | Trả blocker cụ thể, không disposition, không đổi tồn/delivered và Alert vẫn mở. | `TC-151` |
| `AC-FR061-04` | Phần thiếu có not-eligible/loss resolution, không còn work/custody | Close-short exact version/breakdown | Ghi disposition/audit terminal; Order.status giữ nguyên, delivered false, closed-short tách khỏi delivered/KPI giao đủ. | `TC-152` |

## 7. Business Rules

### `BR-058` — Một projector, hai loại tổng và một lineage vật chất

- Progress đọc nguồn chuẩn; không module nào lưu delivered song song.
- Customer-level dùng root lineage và result. Gross dùng mọi vòng và luôn ghi nhãn `gross`.
- `failed_history` không giảm. `unresolved_failed` chỉ giảm bằng physical receipt hoặc loss resolution; recovery/closure hiển thị ở field riêng để không trừ một segment hai lần.
- List/detail dùng cùng projector, instant và thứ tự xác định.

### `BR-059` — Simulator không nhập tồn, kho quyết định disposition

- `RETURN_EXPECTED` không phải chứng từ kho.
- Chỉ Staff đúng kho xác nhận thực nhận. Chỉ `eligible_quantity` tăng on-hand qua Inventory owner.
- `missing_quantity` chỉ là quan sát, không receipt slice và không decrement custody.
- `not_eligible_quantity` và loss resolution giữ evidence nhưng không đổi Inventory/delivered.

### `BR-060` — Giới hạn theo depth và đóng thiếu tách khỏi giao thành công

- Admin quản policy, snapshot theo root. Đề xuất demo 2 re-issue còn cần duyệt.
- Lượt tiêu thụ khi recovery issue. Hủy trước issue và vận đơn không ảnh hưởng count.
- Lineage/receipt usage ngăn sibling dùng cùng vật chất hoặc Allocation không nguồn.
- `CLOSED_SHORT` là operational disposition, không đổi `Order.status`, Inventory hoặc delivered.

## 8. Hợp đồng API

### 8.1. Progress và trace

| Endpoint | Quyền/request | Response/quy tắc |
| --- | --- | --- |
| `GET /api/carrier-demo/orders/progress` | Coordinator. Query `q,fulfillment_outcome,has_unresolved_failure,custody,carrier_id,warehouse_id,page,page_size,sort`. `q` substring case-insensitive trên `order_code`; không tìm PII. Filters AND. Sort `updated_at_desc`, `order_code_asc`, `short_item_count_desc`; luôn tie-break `order_id asc`. Không sort tổng unit khác SKU. | `{items,page,page_size,total,as_of}`; `page>=1`, `1<=page_size<=100`; empty 200. |
| `GET /api/carrier-demo/orders/:id/progress` | Coordinator. | DTO chi tiết có trường mục 2 theo item, số đếm cấp đơn, `as_of` và `progress_revision` dùng cho lệnh đóng thiếu. |
| `GET /api/carrier-demo/orders/:id/fulfillment-trace` | Coordinator. Query `order_item_id?,root_allocation_item_id?,source_mode?,event_type?,from?,to?,page,page_size`. | Timeline `occurred_at asc,source_sequence asc,id asc`, IDs nguồn và before/after buckets. |
| `GET /api/carrier-demo/allocations/:id/trace` | Coordinator; Driver chỉ dùng Trip projection được gán. | Root/parent/depth, usages, policy/count, shipment/attempt timeline và custody. Không PII/giá cho Driver. |

`fulfillment_outcome` nhận `OPEN`, `DELIVERED`, `CLOSED_SHORT`, `CANCELLED`; `custody` nhận `WAREHOUSE`, `AWAITING_HANDOVER`, `CARRIER`, `IN_TRANSIT`, `UNRESOLVED`, `NONE`. Filter `carrier_id`, `warehouse_id` và `custody` khi dùng cùng nhau cần khớp cùng một lô/line về quyền và nguồn. `has_unresolved_failure=false` chỉ khớp số outstanding xác định bằng 0. Thiếu dữ liệu không suy thành 0. Sort `updated_at_desc` dùng mốc update Order hiện hữu kèm tiebreak. Date range trace UTC `[from,to)`, hai đầu cùng có và tối đa 366 ngày. `order_item_id` và `root_allocation_item_id` phải thuộc Order đích; nếu không trả 404. `source_mode` lọc nguồn event trên route trace. Invalid filter trả `422 VALIDATION_FAILED`. Server đọc một snapshot nhất quán và chụp một `as_of` cho toàn query.

### 8.2. Return, policy và closure

| Endpoint | Command | Hậu điều kiện |
| --- | --- | --- |
| `POST /api/carrier-demo/shipments/:id/simulator/return-expected` | Coordinator, `Idempotency-Key`, body `{expected_version,fixture_version}`. Provider service trong monolith tự sinh và apply rows từ terminal batch; caller không gửi outcome/quantity. | Đồng bộ `201 {shipment_id,shipment_version,event}`; replay cùng key/payload trả cùng status/body, khác payload `409 IDEMPOTENCY_CONFLICT`. Một event cho mỗi terminal batch; duplicate key khác trả `409 RETURN_EXPECTED_ALREADY_RECORDED`. Unique `(shipment_id,terminal_attempt_id,event_type)`; không internal HTTP. |
| `POST /api/control/returns` | Staff, `Idempotency-Key`, body `{delivery_attempt_id,warehouse_id,expected_return_event_id?,lines:[{allocation_item_id,eligible_quantity,not_eligible_quantity,condition_reason?,evidence:[]}],received_at}`. Attempt bất biến nên không có version giả. | Đồng bộ `201 {return_receipt_id,version,lines,inventory_movement_ids,missing_by_line}`; replay cùng status/body. Common custody lock serialize receipt/loss; `422 RETURN_DISPOSITION_INVALID`, `409 RETURN_EXCEEDS_OUTSTANDING|IDEMPOTENCY_CONFLICT`. |
| `POST /api/control/delivery-loss-resolutions` | Coordinator, `Idempotency-Key`, body `{attempt_id,lines:[{allocation_item_id,quantity,reason_code,evidence:[]}],reason}`. Attempt bất biến; dùng cùng custody lock với receipt. | Đồng bộ `201 {loss_resolution_id,version,lines}`; replay cùng status/body, khác payload conflict. `422` thiếu evidence/reason; `409 LOSS_EXCEEDS_OUTSIDE`. Không tồn/delivered. |
| `GET/PATCH /api/admin/fulfillment-policy` | Admin. GET trả `{max_reissue_count,version,updated_at}`. PATCH body `{expected_version,max_reissue_count,reason}`. | `200` policy mới; `422 VALIDATION_FAILED`, `409 CONCURRENT_UPDATE`; audit. Root đã snapshot không đổi. |
| `POST /api/control/orders/:id/close-short` | Coordinator, `Idempotency-Key`, body `{expected_order_version,expected_progress_revision,lines:[{order_item_id,quantity,breakdown:[{quantity,reason_code,evidence_refs:[]}]}],reason}`. Revision là opaque token bind source IDs/versions/current buckets; `as_of` chỉ là observation time. | Orders owner khóa Order, revalidate revision và trả đồng bộ `201 {disposition_id,outcome:"CLOSED_SHORT",version,lines}`; replay cùng status/body. `422` mismatch, `409` active work/custody/revision/already closed. |
| `GET /api/control/orders/:id/fulfillment-disposition` | Coordinator. | Terminal disposition hoặc `404 TARGET_NOT_FOUND`. |

Với receipt, resolve kho và Allocation từ parent attempt. `warehouse_id` phải khớp kho nguồn và phạm vi nhân viên. Nếu có `expected_return_event_id` phải cùng shipment/attempt. `received_at` là instant ISO-8601 có timezone, từ mốc kết quả đến thời điểm hiện tại. Một dòng vật lý thực nhận có tổng hai loại dương và có condition reason/evidence nếu thuộc loại không đủ điều kiện. ID và event không tự cấp quyền. Đường eligible cũ giữ quyền đúng kho, trả hai loại rõ ràng cho receipt Carrier và trả payload legacy theo API chính.

Với close-short, một dòng input duy nhất cho mỗi OrderItem có phần thiếu. `quantity` bằng short hiện tại và bằng tổng `breakdown`; nhiều nguyên nhân được phép trên cùng dòng. Mỗi tham chiếu phải thuộc cùng OrderItem/root, xác minh lượng còn dùng được và không được phủ cùng một phần hai lần. Audit lưu actor, các nguồn, lý do, revision và kết quả. Version hoặc revision sai trả `409 CONCURRENT_UPDATE`; breakdown lệch lượng trả `422 CLOSED_SHORT_QUANTITY_MISMATCH`. Projector lấy revision từ snapshot nguồn ảnh hưởng đến điều kiện đóng (Order, append-only result/receipt/loss, lô/shipments, usage/policy, trạng thái closure). Owner khóa Order và dùng cùng thứ tự khóa với tất cả writer đổi các lượng này trong giao dịch.

Mã lỗi mới gồm `RETURN_EXPECTED_ALREADY_RECORDED`, `RETURN_DISPOSITION_INVALID`, `RETURN_EXCEEDS_OUTSTANDING`, `LOSS_EXCEEDS_OUTSIDE`, `REISSUE_LIMIT_EXCEEDED`, `REISSUE_POLICY_SNAPSHOT_MISSING`, `RECOVERY_LINEAGE_INVALID`, `CLOSED_SHORT_ACTIVE_WORK`, `CLOSED_SHORT_CUSTODY_UNRESOLVED`, `CLOSED_SHORT_QUANTITY_MISMATCH`, `FULFILLMENT_ALREADY_CLOSED` và `DELIVERY_TOTAL_INCONSISTENT`. Lỗi không để movement, usage, disposition hoặc audit dở.

## 9. Chuyển trạng thái và ownership

| Từ/sự kiện | Sang/tác động | Actor/source | Bị cấm |
| --- | --- | --- | --- |
| Terminal partial/failed | `RETURN_EXPECTED` | Demo service | Không tăng tồn, không tự receipt. |
| Return expected/returnable | Receipt confirmed | Staff đúng kho | Không vượt remaining, không nhập not-eligible vào on-hand. |
| Good receipt unused | Recovery `HELD` | Coordinator qua Fulfillment | Không dùng receipt khác root/kho/SKU hoặc đã dùng. |
| Recovery `HELD` | `ISSUED`, depth consumed | Assigned Staff | Không issue vượt snapshot. |
| Outside custody | Loss resolved | Coordinator qua Control; Transport owner ghi | Không thiếu evidence, không vượt outside, không sửa delivered. |
| Short open | `CLOSED_SHORT` | Coordinator qua Control; Orders owner ghi | Không active work, custody/missing hoặc line mismatch. |
| `CLOSED_SHORT` | Reopen/delivered | Không có trong bản đầu | Cấm sửa/xóa disposition hoặc ghi delivered giả. |

| Nguồn/quy tắc | Owner ghi | Consumer/contract test |
| --- | --- | --- |
| Order quantity/status | Orders | Progress/Control; closure không đổi status. |
| Lineage, depth, policy snapshot, receipt usage | Fulfillment | Transport/Control; concurrent sibling, depth/usage invariant. |
| Attempt/result/return expected | Transport | Progress/Return; typed provider, append-only/replay. |
| Inventory/RETURN movement | Inventory owner command | Warehouse/Control; eligible-only delta/rollback. |
| Receipt disposition | Warehouse return command | Fulfillment/Control; good/not-eligible/missing conservation. |
| Loss/custody resolution | Transport owner command | Control/Orders Progress; no inventory/delivery writes. |
| Closed-short disposition | Orders owner command | Control/Alert/Dashboard; no inventory/delivery writes. |
| Projection | Orders owner projector | API list/detail/Dashboard; fixture identical, no double-count. |

Control chỉ orchestration, phụ thuộc hợp lệ vào owner commands. Nếu Control tự ghi Allocation, Inventory, Shipment, loss/custody resolution, Order disposition hoặc result, đó là overlap nghiệp vụ và contract test phải phát hiện.

## 10. Ngoài phạm vi

- Kho cách ly, sửa chữa, tiêu hủy hoặc thanh lý hàng không đủ điều kiện.
- Bồi thường Carrier, hoàn tiền khách, công nợ, COD hoặc kế toán.
- Sửa/xóa result hoặc reopen `CLOSED_SHORT`.
- Tối ưu retry theo khách hàng, sản phẩm, Carrier hoặc vùng.
- Tự động quyết định mất/hỏng hay đóng thiếu không có Coordinator.
