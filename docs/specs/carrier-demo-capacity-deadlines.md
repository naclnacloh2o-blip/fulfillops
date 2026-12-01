# CR-001 · Năng lực đối tác và hai thời hạn

- **Trạng thái:** `Specified`, chờ duyệt; chưa triển khai và chưa kiểm thử
- **Bổ sung cho:** `SPEC-007`
- **Feature:** `FEAT-020`
- **Use Case / User Story:** `UC-038` / `US-043`, `UC-039` / `US-044`
- **Functional Requirement:** `FR-057`, `FR-058`
- **Business Rule:** `BR-056`, `BR-057`
- **Test Case dự kiến:** `TC-133..140`

Tài liệu này thay thế phần năng lực và deadline tương ứng trong `SPEC-007`. Mục tiêu là đủ cho bài tập môn học: tạo một shipment `DRAFT` là giữ một slot nhận lô; không có entity reservation, bước xác nhận kế hoạch, scheduler hay quy trình đề xuất riêng.

## 1. Mục tiêu và ranh giới

Carrier có một cờ vận hành `active` và một giới hạn lô/ngày `daily_lot_limit`. Coordinator chọn Carrier và thời điểm phải bàn giao khi tạo shipment. Transaction tạo shipment kiểm tra và giữ chỗ ngay, vì vậy không có khoảng trống giữa “lập kế hoạch” và “cam kết”.

Phạm vi không gồm tối ưu tuyến, lịch xe, xếp hạng Carrier, SLA theo vùng, ngày nghỉ, notification, scheduler, deadline metric hay workflow đề xuất. Trạng thái quá hạn và thiếu hàng được tính khi đọc; không tự đổi trạng thái nghiệp vụ.

## 2. Nguồn chuẩn và thuật ngữ

| Dữ liệu | Owner/quyền ghi | Quy tắc |
| --- | --- | --- |
| `Carrier.active` | Admin, có version/audit | `false` chặn create, đổi sang Carrier này và handover; không xóa lịch sử hoặc ngăn xử lý lô đã được Carrier nhận. |
| `Carrier.daily_lot_limit` | Admin, có version/audit | Số nguyên `1..10000`; `null` là chưa cấu hình và không eligible. |
| `CarrierShipment.handover_due_at` | Coordinator, chỉ khi `DRAFT`, có version/audit | Instant phải bàn giao. Ngày năng lực là ngày địa phương suy từ instant này trong `Asia/Ho_Chi_Minh`. |
| `Order.expected_delivery_at` | Orders; Coordinator đổi qua command chuyên biệt | Nguồn chuẩn duy nhất của deadline giao đủ Order. Shipment chỉ đọc projection này. |

`business_date(x)` là ngày địa phương của instant `x` trong timezone IANA `Asia/Ho_Chi_Minh`, không phụ thuộc timezone browser, process hoặc DB connection.

Một shipment chiếm đúng một slot trên `(carrier_id, business_date(handover_due_at))` khi trạng thái là `DRAFT`, `HANDED_OVER` hoặc `RESULT_RECORDED`. `CANCELLED` không chiếm slot. Số dòng, số lượng và kết quả FULL/PARTIAL/FAILED không làm thay đổi số slot.

## 3. `UC-038` — Cấu hình và sử dụng năng lực Carrier

- **Actor:** Admin cấu hình; Coordinator tạo, đổi, hủy và bàn giao shipment.
- **Preconditions:** Allocation `ISSUED`; Carrier `active=true`; giới hạn đã cấu hình; deadline hợp lệ.
- **Main flow:** Coordinator tạo shipment. Transport khóa Carrier, đếm shipment cam kết trong ngày và tạo `DRAFT` nếu còn chỗ.
- **Alternative:** Coordinator đổi Carrier/deadline hoặc hủy `DRAFT`. Đổi kế hoạch chuyển slot nguyên tử; hủy giải phóng chỗ.
- **Exception:** Carrier inactive, chưa cấu hình, hết chỗ, version cũ hoặc tranh chỗ cuối bị từ chối và không ghi dở.
- **Postcondition:** Count cam kết của Carrier trong ngày không vượt giới hạn.

## 4. `US-043`, `FR-057` và Acceptance Criteria

> Là Admin và Coordinator, chúng tôi muốn giới hạn số lô mỗi Carrier nhận trong ngày để không cam kết vượt năng lực.

`FR-057`: FulfillOps phải quản lý `Carrier.active`, giới hạn lô/ngày và kiểm tra năng lực nguyên tử trên create/change/cancel/handover shipment.

| AC | Given | When | Then | TC |
| --- | --- | --- | --- | --- |
| `AC-FR057-01` | Carrier chưa có giới hạn | Admin tạo/sửa/list Carrier | Không suy mặc định. `null` là chưa cấu hình; giới hạn hợp lệ `1..10000`; thay đổi có version/audit. | `TC-133` |
| `AC-FR057-02` | Allocation ISSUED và Carrier còn chỗ | Coordinator xem eligible rồi tạo shipment | Chỉ Carrier active, đã cấu hình và còn chỗ được chọn. Create `DRAFT` giữ ngay một slot, không đổi Inventory/custody. | `TC-134` |
| `AC-FR057-03` | Carrier còn đúng một slot | Hai create chạy đồng thời | Chỉ một create commit; request còn lại nhận `409 CARRIER_DAILY_CAPACITY_EXCEEDED`. | `TC-135` |
| `AC-FR057-04` | Có shipment cam kết | Admin giảm limit/tắt Carrier; Coordinator đổi, hủy hoặc handover | Giảm không thấp hơn count hôm nay/tương lai. Inactive chặn create/change-to/handover. Hủy DRAFT trả slot; handover/result vẫn tính ở ngày đã cam kết. | `TC-136` |

## 5. `BR-056` — Năng lực theo ngày

- `committed_count` là số shipment của Carrier có `business_date(handover_due_at)` bằng ngày cần kiểm và status thuộc `DRAFT`, `HANDED_OVER`, `RESULT_RECORDED`.
- `remaining_capacity = daily_lot_limit - committed_count`, không âm. Carrier eligible khi `active=true`, limit khác `null` và `committed_count < limit`.
- Create khóa Carrier rồi kiểm count và tạo `DRAFT` trong một transaction. Không có bảng/row reservation riêng.
- PATCH một `DRAFT` khóa các Carrier liên quan theo `carrier.id asc`. Nếu Carrier hoặc business date đổi, transaction kiểm slot đích rồi cập nhật; lỗi thì giữ nguyên kế hoạch cũ. Giữ nguyên Carrier/ngày không đòi slot thứ hai.
- Cancel và handover cũng khóa Carrier. Chỉ cancel từ `DRAFT` làm giảm count. Handover chuyển `DRAFT` sang `HANDED_OVER` nên count không đổi; result chuyển sang `RESULT_RECORDED` cũng không đổi.
- Handover yêu cầu Carrier còn active. Có thể ghi handover trễ trong cùng business date. Khi business date đã qua, Coordinator phải PATCH `handover_due_at` sang ngày mới có hạn ở tương lai, được kiểm lại sức chứa, rồi mới handover.
- `active=false` không ngăn xem lịch sử, result, return, receipt, retry hoặc close của lô đã `HANDED_OVER`.
- Admin giảm limit chỉ khi limit mới không thấp hơn count của từng ngày từ hôm nay trở đi. Count quá khứ giữ để đối soát nhưng không khóa thay đổi. Đổi limit về `null` bị từ chối nếu còn commitment hôm nay/tương lai.

## 6. Hợp đồng API năng lực

### 6.1 Admin Carrier

- `GET /api/admin/carriers`: query `q,active,capacity_configured,page,page_size,sort`.
- `POST /api/admin/carriers`: `{code,name,active?,daily_lot_limit?,reason?}`.
- `PATCH /api/admin/carriers/:id`: `{expected_version,name?,active?,daily_lot_limit?,reason}`.

POST mặc định `active=true`, nhưng không mặc định limit. PATCH đổi trạng thái/limit bắt buộc reason `1..500`; field thiếu giữ nguyên. Response giữ `daily_lot_limit:null` thay vì số giả.

### 6.2 Tra đối tác và thay đổi vận đơn

`GET /api/carrier-demo/carriers/eligible?handover_due_at=<RFC3339>&page=1&page_size=20` trả cả Carrier eligible và ineligible với `business_date`, `daily_lot_limit`, `committed_count`, `remaining_capacity`, `eligible` và `exclusion_reasons`. Reason chỉ gồm `CARRIER_INACTIVE`, `CARRIER_CAPACITY_NOT_CONFIGURED`, `CARRIER_DAILY_CAPACITY_EXCEEDED`. Chỉ Coordinator, dùng phân trang như API chính. Sort ổn định `carrier.code asc, carrier.id asc`; envelope có `eligible_total`, `ineligible_total` và `overall_reason="NO_ELIGIBLE_CARRIER"` khi không có lựa chọn.

`POST /api/carrier-demo/shipments` nhận:

```json
{
  "allocation_id": "uuid",
  "carrier_id": "uuid",
  "handover_due_at": "2026-12-03T09:00:00+07:00",
  "delivery_note": null
}
```

Create thành công trả shipment `DRAFT` đã chiếm một chỗ. `PATCH /api/carrier-demo/shipments/:id` nhận `{expected_version,carrier_id?,handover_due_at?,delivery_note?,reason?}`; chỉ `DRAFT`, reason bắt buộc khi đổi Carrier/deadline. `POST .../:id/cancel` chỉ `DRAFT` và giải phóng chỗ. `POST .../:id/handover` giữ chỗ và đổi trạng thái. Không có confirm-plan hoặc replan endpoint.

Lỗi năng lực trả `409`: `CARRIER_INACTIVE`, `CARRIER_CAPACITY_NOT_CONFIGURED`, `CARRIER_DAILY_CAPACITY_EXCEEDED`, `CARRIER_LIMIT_BELOW_COMMITTED`, `HANDOVER_BUSINESS_DATE_PASSED`.

## 7. `UC-039` — Quản lý hai deadline

- **Deadline bàn giao:** `CarrierShipment.handover_due_at`.
- **Deadline giao đủ:** `Order.expected_delivery_at`.
- **Actor:** Coordinator đặt/đổi; các list/detail tính trạng thái khi đọc.
- **Postcondition:** Thay đổi có expected version, before/after/reason và audit theo style hiện có. Không có scheduler hoặc Alert riêng cho deadline.

## 8. `US-044`, `FR-058` và Acceptance Criteria

> Là Coordinator, tôi muốn theo dõi deadline bàn giao và giao đủ để nhìn ra việc trễ mà không làm sai trạng thái nghiệp vụ.

`FR-058`: FulfillOps phải lưu mỗi deadline tại owner đúng, thay đổi có version/audit và dẫn xuất trạng thái quá hạn/thiếu hàng trong response đọc.

| AC | Given | When | Then | TC |
| --- | --- | --- | --- | --- |
| `AC-FR058-01` | Shipment `DRAFT` | Coordinator tạo/đổi `handover_due_at` | Instant có timezone, ở tương lai khi ghi và trước deadline Order nếu Order đã có mốc; thay đổi có before/after/reason/version. | `TC-137` |
| `AC-FR058-02` | Shipment chưa handover; clock trước/bằng/sau hạn | Coordinator list/detail/filter | Chỉ `now > handover_due_at` là overdue. Không tự cancel, fail, handover hoặc giải phóng capacity. | `TC-138` |
| `AC-FR058-03` | Order chưa CANCELLED, DELIVERED hoặc CLOSED_SHORT | Coordinator PATCH deadline giao đủ | Orders giữ SSOT; deadline hợp lệ, version/audit; shipment không lưu bản sao có thể ghi. | `TC-139` |
| `AC-FR058-04` | Order nhiều allocation/shipment còn thiếu | Coordinator đọc list/detail | `delivery_overdue` và shortage được tính từ deadline + progress chuẩn; không cộng trùng và không biến PARTIAL/FAILED thành trạng thái Order. | `TC-140` |

## 9. `BR-057` — Deadline và projection đọc

- Input instant phải là RFC3339 có offset và được chuẩn hóa UTC để lưu/so sánh. Biên bằng deadline chưa overdue; chỉ `now > deadline` là overdue.
- `handover_overdue = status=DRAFT && now>handover_due_at`. `delivery_overdue` dùng `Order.expected_delivery_at`, tiến độ từ hợp đồng FR-059 và chỉ đúng khi còn thiếu, chưa CANCELLED/DELIVERED/CLOSED_SHORT.
- List/detail tính các field này tại thời điểm đọc. Filter/sort dùng cùng một `evaluation_instant` cho toàn request và echo instant đó để kiểm thử ổn định.
- Không persist cờ overdue, không scheduler, notification, deadline Alert hoặc metric riêng.
- `PATCH /api/orders/:id/delivery-deadline` nhận `{expected_version,expected_delivery_at,reason}`. Đây là đường ghi duy nhất sau khi đã có phân bổ. Trước phân bổ giữ nhập hạn nullable theo hợp đồng baseline khi tạo hoặc sửa Order. CSV và legacy thiếu hạn hiển thị UNSET. Không tự điền hạn.
- Deadline giao đủ mới phải ở tương lai, sau hạn của mọi DRAFT không hủy và sau thời điểm thực bàn giao của các lô đã nhận. Mỗi lần ghi khóa Order, kiểm lại các mốc liên quan; cùng khóa này khi đổi deadline vận đơn. Null chỉ hợp lệ khi chưa có Allocation. Shipment chỉ trả projection `order_expected_delivery_at`.
- Kết thúc thiếu và công thức shortage thuộc [hợp đồng FR-059/060](carrier-demo-quantities-recovery.md), không định nghĩa lại ở đây.

## 10. Filter tối thiểu

- Shipment list: `handover_due_from`, `handover_due_to`, `handover_overdue`, `carrier_id`, `status`; sort `handover_due_at_asc|desc`.
- Order list/progress: `expected_delivery_from`, `expected_delivery_to`, `delivery_deadline_status=UNSET|ON_TIME|OVERDUE|RESOLVED`; sort `expected_delivery_at_asc|desc` với null cuối.
- Window là `[from,to)`, tối đa 366 ngày. Filter overdue và deadline range có thể kết hợp AND.

## 11. Tính nguyên tử, quyền và bằng chứng

- Các lệnh mutation dùng expected version, Idempotency-Key khi route hiện có yêu cầu, event và audit theo style hiện tại.
- Lock Carrier theo ID tăng dần trước khi đếm; constraint/index DB hỗ trợ query `(carrier_id,handover_due_at,status)` nhưng invariant được bảo vệ trong transaction.
- Chỉ Admin ghi Carrier; chỉ Coordinator tạo/đổi/hủy/handover shipment và đổi deadline Order; Warehouse Staff/Driver không có quyền.
- Các thay đổi capacity/deadline không ghi Inventory, không sửa quantity và không tạo custody giả.

## 12. Quyết định và phạm vi hoãn

[Decision Log](carrier-demo-design.md#decision-log) giữ `DEC-CD-07` (năng lực) và `DEC-CD-08` (hai hạn). Ca demo dùng 2 chỗ mỗi ngày, fixture cạnh tranh dùng 1. Carrier chưa cấu hình bị loại. Hạn trễ hoặc sang ngày không tự giải phóng/cấp lại chỗ. Các cơ chế lịch, thông báo, mục tiêu SLA và thống kê mới được hoãn.

## 13. Bằng chứng triển khai

Mọi hành vi vẫn là `Planned`. Chỉ cập nhật trạng thái sau khi có migration/code, SHA triển khai, lệnh test và hậu điều kiện DB/audit. `TC-133..140` là bộ kiểm thử chuẩn cho phạm vi này.
