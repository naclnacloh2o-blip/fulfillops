# CR-001 · Năng lực đối tác, kế hoạch bàn giao và thời hạn

- **Trạng thái:** `Specified`, chờ duyệt; chưa triển khai và chưa kiểm thử
- **Bổ sung cho:** `SPEC-007`
- **Feature:** `FEAT-020`
- **Use Case / User Story:** `UC-038` / `US-043`, `UC-039` / `US-044`
- **Functional Requirement:** `FR-057`, `FR-058`
- **Business Rule:** `BR-056`, `BR-057`
- **Test Case dự kiến:** `TC-133..140`

Tài liệu này khóa các quyết định bổ sung tại Bước 1.1. Khi có khác biệt, nội dung dưới đây thay thế phần năng lực, ngày dự kiến bàn giao và deadline tương ứng trong bản `SPEC-007` tại commit `721380e`. Các hành vi vẫn mang trạng thái `Planned` cho tới khi có code, migration và kết quả chạy trên SHA xác định.

## 1. Mục tiêu và ranh giới

Một lô chỉ được cam kết cho Carrier khi Carrier còn hoạt động, đang nhận việc và còn chỗ trong ngày dự kiến bàn giao. Việc quá hạn được biểu diễn bằng dữ liệu dẫn xuất và Alert, không tự đổi trạng thái shipment, không tự giải phóng chỗ và không biến kết quả giao thành `FAILED`.

Phạm vi này không thêm tối ưu tuyến, lịch xe, giá vận chuyển, SLA theo vùng, ngày nghỉ hay thuật toán xếp hạng Carrier. Coordinator chọn trong tập Carrier thỏa các hard constraint. Nếu tập rỗng, hệ thống trả từng lý do loại để Coordinator đổi ngày, đổi Carrier, yêu cầu Admin điều chỉnh cấu hình hoặc xử lý ngoại lệ.

## 2. Mô hình dữ liệu, nguồn chuẩn và thuật ngữ

| Dữ liệu | Nguồn chuẩn và quyền ghi | Ý nghĩa |
| --- | --- | --- |
| `Carrier.active` | Admin ghi có version và audit | Carrier còn thuộc danh mục vận hành. `false` chặn cam kết và bàn giao mới, giữ lịch sử/custody hiện hữu. |
| `Carrier.accepting_new_shipments` | Admin ghi có version và audit | Carrier đang nhận lô mới. Tách riêng khỏi `active` để có thể tạm ngừng nhận mà vẫn là Carrier đang hoạt động. |
| `Carrier.daily_lot_limit` | Admin ghi số nguyên dương có version và audit | Số lô tối đa được cam kết cho một ngày nghiệp vụ. `null` nghĩa là **chưa cấu hình**, không phải không giới hạn. Carrier chưa cấu hình không eligible. |
| `CarrierShipment.planned_handover_date` | Coordinator ghi lúc tạo DRAFT, đổi qua command lập lại kế hoạch | Ngày Carrier dự kiến nhận nguyên lô, kiểu `DATE`, diễn giải theo `Asia/Ho_Chi_Minh`. |
| `CarrierShipment.handover_due_at` | Coordinator ghi lúc tạo DRAFT, thay đổi có reason/version/audit | Instant cuối cùng phải hoàn tất bàn giao. Đây là deadline shipment, không phải trạng thái. |
| `CarrierCapacityReservation` | Transport sở hữu | Một slot cho `(carrier_id, business_date, shipment_id)`, trạng thái `RESERVED`, `CONSUMED` hoặc `RELEASED`; lưu actor/time/reason. Một shipment có tối đa một row chưa `RELEASED`, nhưng có thể có nhiều row lịch sử `RELEASED` sau các lần replan. |
| `Order.expected_delivery_at` | Orders sở hữu | Deadline giao đủ của toàn Order. Transport và Control chỉ đọc. Không lưu một deadline giao hàng độc lập trên shipment. |

Ngày nghiệp vụ được tính cố định theo timezone IANA `Asia/Ho_Chi_Minh`. `business_date(instant)` là ngày địa phương của instant trong timezone này. Không dùng timezone của browser, process hoặc connection DB để tính sức chứa.

Một **lô tính năng lực** là một `CarrierShipment` có reservation `RESERVED` hoặc `CONSUMED`. Một shipment chỉ chiếm một slot, không phụ thuộc số dòng hoặc số lượng. `CONSUMED` vẫn được tính trong ngày nhận thực tế, kể cả shipment sau đó giao đủ, giao một phần hoặc thất bại. `RELEASED` không còn chiếm slot nhưng vẫn giữ lịch sử.

## 3. Quy trình lựa chọn và cam kết Carrier

1. Coordinator tạo shipment `DRAFT` với Carrier, `planned_handover_date` và `handover_due_at`. Create kiểm tra projection eligibility tại thời điểm ghi nhưng chưa giữ chỗ; vì vậy kết quả này không bảo đảm slot cho tới lệnh xác nhận phương án.
2. Coordinator xem eligibility theo ngày. Hệ thống trả `active`, `accepting_new_shipments`, giới hạn, số đã `CONSUMED`, số đang `RESERVED`, số còn lại và lý do loại.
3. Coordinator gọi lệnh xác nhận phương án bàn giao. Transport khóa Carrier cha, đọc lại giới hạn và các reservation trong ngày, rồi tạo một reservation `RESERVED` cùng event/audit trong một transaction.
4. Handover nguyên lô yêu cầu reservation hiện hành và `business_date(handed_over_at) = planned_handover_date`. Thành công chuyển reservation sang `CONSUMED` cùng transaction với shipment/event/audit.
5. Hủy DRAFT giải phóng reservation. Replan một DRAFT chưa reserve chỉ cập nhật phương án sau khi kiểm lại eligibility và không giữ chỗ. Replan đã reserve phải release slot cũ và reserve slot mới nguyên tử. PATCH metadata thông thường không được âm thầm đổi Carrier/ngày của reservation.

Reservation không tự hết hạn khi `handover_due_at` trôi qua. Coordinator chịu trách nhiệm gia hạn có lý do, hủy hoặc lập lại kế hoạch. Cách này tránh một scheduler giải phóng chỗ trong khi hàng vẫn đang chờ Carrier đã cam kết.

## 4. `UC-038` — Cấu hình, chọn và giữ năng lực Carrier

- **Mục tiêu:** Không cam kết số lô vượt năng lực nhận trong ngày và giải thích được vì sao Carrier có hoặc không eligible.
- **Actor chính:** `ADMIN` cấu hình; `COORDINATOR` chọn và xác nhận phương án.
- **Trigger:** Admin thêm/sửa Carrier; Coordinator chuẩn bị bàn giao Allocation `ISSUED`.
- **Preconditions:** Carrier có `active=true`, `accepting_new_shipments=true`, `daily_lot_limit` đã cấu hình; shipment ở `DRAFT`, chưa bàn giao; ngày dự kiến và deadline hợp lệ.
- **Main flow:** Admin cấu hình giới hạn. Coordinator xem danh sách Carrier theo ngày, chọn Carrier rồi xác nhận phương án. Transport khóa Carrier và giữ một slot, ghi reservation, event, actor/time và audit nguyên tử.
- **Alternative flow:** Coordinator hủy hoặc lập lại kế hoạch sang Carrier/ngày khác. Hệ thống release slot cũ và reserve slot mới trong cùng transaction. Nếu reserve đích thất bại, phương án và reservation cũ giữ nguyên.
- **Exception flow:** Carrier inactive, tạm ngừng nhận, thiếu cấu hình, hết chỗ, stale version, ngày không khớp hoặc hai request tranh slot cuối bị từ chối bằng mã lỗi nghiệp vụ. Không tạo reservation hoặc audit dở.
- **Postconditions:** Một shipment có tối đa một reservation chưa release. Tổng `RESERVED + CONSUMED` trong ngày không vượt giới hạn.
- **Business Rule:** `BR-056`.
- **Dependency:** Admin Carrier, Transport shipment, AuditLog, Control recommendation đọc-only.

## 5. `US-043`, `FR-057` và Acceptance Criteria

> Là Admin và Coordinator, chúng tôi muốn cấu hình và giữ năng lực nhận lô theo ngày, để phương án bàn giao khả thi và không bị cam kết vượt sức chứa.

`FR-057`: FulfillOps phải quản lý trạng thái hoạt động, trạng thái nhận việc, giới hạn lô/ngày và reservation nguyên tử, đồng thời cung cấp eligibility có giải thích cho Coordinator.

| AC | Given | When | Then | TC |
| --- | --- | --- | --- | --- |
| `AC-FR057-01` | Admin hợp lệ và Carrier chưa có giới hạn | Admin tạo/sửa/list Carrier với `active`, `accepting_new_shipments`, `daily_lot_limit` | Không suy giá trị mặc định. `null` hiển thị là chưa cấu hình và Carrier không eligible. Giới hạn là số nguyên `1..10000`, có version/audit. Seed demo ghi rõ giả định: `2` cho fixture hai lô; fixture cạnh tranh dùng `1`. | `TC-133` |
| `AC-FR057-02` | Shipment DRAFT có ngày kế hoạch; Carrier có trạng thái khác nhau | Coordinator xem eligible rồi xác nhận phương án | Chỉ Carrier active, accepting và còn chỗ được chọn. Response có limit/committed/remaining và reason codes cho Carrier bị loại. Confirm tạo đúng một reservation, không đổi tồn/custody. | `TC-134` |
| `AC-FR057-03` | Carrier còn đúng một slot trong ngày | Hai Coordinator xác nhận phương án đồng thời rồi một shipment handover | Chỉ một reservation commit. Request còn lại nhận `409 CARRIER_DAILY_CAPACITY_EXCEEDED`. Handover đúng ngày đổi `RESERVED` thành `CONSUMED`; sai ngày hoặc thiếu reservation bị từ chối. | `TC-135` |
| `AC-FR057-04` | Có slot reserved/consumed và shipment DRAFT/HANDED_OVER | Admin giảm giới hạn hoặc tắt Carrier; Coordinator hủy/đổi Carrier/đổi ngày | Không được giảm limit thấp hơn committed. Tắt active/accepting chặn reservation và handover mới, giữ custody và history. DRAFT reservation được giữ tới khi Coordinator cancel/replan. Replan release/swap nguyên tử; consumed không release. | `TC-136` |

## 6. `BR-056` — Năng lực theo ngày và lựa chọn Carrier

- Admin là actor duy nhất được cấu hình `active`, `accepting_new_shipments` và `daily_lot_limit`. Coordinator chỉ đọc projection vận hành và giữ/release slot qua Transport command.
- Carrier eligible khi cả hai cờ bằng `true`, giới hạn đã cấu hình và `committed_count < daily_lot_limit` cho ngày dự kiến.
- `committed_count = count(RESERVED) + count(CONSUMED)` trên đúng Carrier và ngày. `remaining = daily_lot_limit - committed_count`, không âm.
- Xác nhận phương án serialize theo Carrier cha rồi business date. Ràng buộc DB bảo vệ tối đa một reservation có trạng thái khác `RELEASED` cho mỗi shipment; các row `RELEASED` được giữ làm lịch sử. Lệnh retry cùng idempotency key/payload trả kết quả cũ; payload khác trả conflict. Replan cùng key và cùng giá trị là replay/no-op, không tạo thêm row, event hoặc audit.
- Handover dùng business date của `handed_over_at`, kiểm trùng ngày kế hoạch và revalidate Carrier active/accepting. Reservation giữ trước không vượt qua việc Carrier bị tắt. Coordinator phải replan/cancel nếu Carrier ngừng nhận trước handover.
- Admin giảm limit chỉ khi giá trị mới lớn hơn hoặc bằng committed count của từng ngày từ `business_date(now)` trở đi. Chuyển limit về `null` cũng bị từ chối nếu còn commitment hôm nay/tương lai. Giảm dưới committed trả conflict và không sửa Carrier; count lịch sử trước ngày hiện tại vẫn được giữ để đối soát nhưng không khóa chính sách mới. Tăng limit có hiệu lực cho lệnh xác nhận kế hoạch tiếp theo.
- Carrier đã custody tiếp tục result/return dù cờ hoặc limit thay đổi. Capacity không phải giới hạn số shipment đang vận chuyển và không tự hủy giao dịch lịch sử.
- Không xếp hạng phức tạp. Eligibility sort mặc định theo `carrier.code asc, carrier.id asc`. Control có thể đề xuất Carrier khả thi theo chính tập hard constraint này và phải gọi Transport command khi approve.

## 7. Hợp đồng API năng lực

### 7.1 Admin Carrier

`POST /api/admin/carriers` và `PATCH /api/admin/carriers/:id` bổ sung:

```json
{
  "active": true,
  "accepting_new_shipments": true,
  "daily_lot_limit": 2,
  "expected_version": 3,
  "reason": "Điều chỉnh năng lực demo"
}
```

POST không có expected_version và mặc định hai cờ true để giữ hành vi danh mục v0.1. Thiếu daily_lot_limit lưu null và chưa đủ điều kiện. PATCH nhận expected_version, field thiếu giữ nguyên. Reason bắt buộc khi PATCH đổi cờ hoặc giới hạn, 1..500 ký tự. List nhận `active`, `accepting_new_shipments`, `capacity_configured`, `q`, `page`, `page_size`, `sort`; filter kết hợp AND. Sort nhận `code_asc`, `name_asc`, `daily_lot_limit_asc`, `updated_at_desc`. Response không biến `null` thành số giả.

### 7.2 Tạo và xác nhận kế hoạch

`POST /api/carrier-demo/shipments` yêu cầu thêm:

```json
{
  "allocation_id": "uuid",
  "carrier_id": "uuid",
  "planned_handover_date": "2026-12-03",
  "handover_due_at": "2026-12-03T09:00:00+07:00",
  "delivery_note": null
}
```

Create DRAFT chỉ nhận Carrier đang active, accepting, đã cấu hình limit và còn chỗ tại thời điểm request, nhưng không giữ slot. Hai DRAFT có thể cùng quan sát slot cuối; `POST /api/carrier-demo/shipments/:id/confirm-handover-plan` mới là điểm cam kết nguyên tử. Command chỉ dành cho Coordinator, nhận `{expected_version}` và `Idempotency-Key`, trả `200 CarrierShipment` gồm `capacity_reservation`. Confirm kiểm hạn kế hoạch còn ở tương lai và không cấp slot thứ hai nếu đã giữ. Replay đúng key giữ kết quả cũ.

`GET /api/carrier-demo/carriers/eligible?planned_handover_date=YYYY-MM-DD&page=1&page_size=50` chỉ Coordinator, trả `200 {items,page,page_size,total,eligible_total,ineligible_total,overall_reason}` gồm cả Carrier eligible và ineligible trong trang và mọi reason code áp dụng trên từng dòng. Ngày bắt buộc, hợp lệ theo ISO calendar date và không trước ngày nghiệp vụ hiện tại. Query sai trả `422 VALIDATION_FAILED`. `page` mặc định 1; `page_size` mặc định 50, tối đa 200. Sort ổn định `carrier.code asc, carrier.id asc`. Response envelope còn có `total`, `eligible_total`, `ineligible_total` và `overall_reason`; `overall_reason="NO_ELIGIBLE_CARRIER"` khi `eligible_total=0`, được tính trên toàn tập sau filter trước pagination nên không phụ thuộc trang hiện tại:

```ts
interface CarrierCapacityOption {
  carrier_id: string;
  code: string;
  name: string;
  active: boolean;
  accepting_new_shipments: boolean;
  business_date: string;
  daily_lot_limit: number | null;
  reserved_count: number;
  consumed_count: number;
  remaining_capacity: number | null;
  eligible: boolean;
  exclusion_reasons: Array<
    | "CARRIER_INACTIVE"
    | "CARRIER_NOT_ACCEPTING"
    | "CARRIER_CAPACITY_NOT_CONFIGURED"
    | "CARRIER_DAILY_CAPACITY_EXCEEDED"
  >;
}
```

List shipment bổ sung filter `planned_handover_date`, `capacity_reservation_status=NONE|RESERVED|CONSUMED`, `carrier_id`, `status`, `q`, `page`, `page_size`; sort nhận `planned_handover_date_asc`, `handover_due_at_asc`, `created_at_desc`, `tracking_code_asc`, luôn thêm `id asc` làm tie-breaker. `q` giữ semantics SPEC-007.

### 7.3 Hủy, đổi và handover

- Cancel DRAFT release reservation trong cùng transaction với state/event/audit.
- `POST /api/carrier-demo/shipments/:id/replan` nhận `{expected_version,carrier_id,planned_handover_date,handover_due_at,reason}` và `Idempotency-Key`. Với DRAFT chưa reserve, lệnh chỉ kiểm eligibility rồi cập nhật phương án, không giữ slot. Với DRAFT đã reserve, lệnh khóa Carrier cũ/mới theo ID và release/swap nguyên tử. Cùng Carrier/ngày chỉ cập nhật plan và giữ nguyên slot, kiểm capacity có tính slot của chính plan (không cần một slot thứ hai). Nếu Carrier đích không eligible, toàn bộ command rollback. Replay cùng key/value là no-op; cùng key khác payload trả conflict.
- Handover yêu cầu reservation `RESERVED` của chính shipment, đúng Carrier/ngày và Carrier vẫn hoạt động/nhận việc. Slot của lô đã được tính vào committed, nên vẫn handover được khi remaining của ngày bằng 0. Thành công chuyển reservation thành `CONSUMED` cùng shipment/event/audit. Rejection do kiểm đếm giữ reservation vì phương án chưa bị hủy.

Các lỗi điều kiện nghiệp vụ năng lực trả 409, gồm `CARRIER_INACTIVE`, `CARRIER_NOT_ACCEPTING`, `CARRIER_CAPACITY_NOT_CONFIGURED`, `CARRIER_DAILY_CAPACITY_EXCEEDED`, `CAPACITY_RESERVATION_REQUIRED`, `CAPACITY_RESERVATION_STATE_CONFLICT`, `HANDOVER_BUSINESS_DATE_MISMATCH` và `CARRIER_LIMIT_BELOW_COMMITTED`.

## 8. `UC-039` — Quản lý deadline bàn giao và giao đủ

- **Mục tiêu:** Phân biệt rõ mốc phải bàn giao lô với mốc phải giao đủ Order và truy được mọi thay đổi.
- **Actor chính:** `COORDINATOR`; evaluator là actor hệ thống chỉ đọc.
- **Trigger:** Tạo/lập lại kế hoạch shipment, thay đổi cam kết giao của Order hoặc scheduler đánh giá quá hạn.
- **Preconditions:** Order chưa `CANCELLED`, chưa giao đủ và chưa có quyết định kết thúc thiếu `CLOSED_SHORT`; shipment DRAFT khi đổi deadline bàn giao; actor có phiên Coordinator và expected version.
- **Main flow:** Coordinator đặt `handover_due_at` cùng ngày kế hoạch và sử dụng `Order.expected_delivery_at` làm deadline giao đủ. Evaluator so sánh với instant UTC, sinh/resolve Alert từ source và không mutation state nghiệp vụ.
- **Alternative flow:** Coordinator gia hạn hoặc rút deadline bằng command chuyên biệt, reason và expected version. Nếu đổi ngày bàn giao, dùng replan để cập nhật deadline và reservation nguyên tử.
- **Exception flow:** Deadline không timezone, ở quá khứ khi ghi, sai business date, deadline giao hàng không sau các mốc bàn giao hiện hành, Order đã hủy/giao đủ hoặc version stale bị từ chối không ghi dở.
- **Postconditions:** Deadline mới có audit before/after/reason. Trạng thái quá hạn được dẫn xuất; shipment và Order status giữ nguyên.
- **Business Rule:** `BR-057`.
- **Dependency:** Orders deadline command, Transport shipment, Control Alert/search, shared progress projection.

## 9. `US-044`, `FR-058` và Acceptance Criteria

> Là Coordinator, tôi muốn quản lý và lọc hai loại deadline có lịch sử, để xử lý lô chậm bàn giao và đơn chậm giao mà không làm sai trạng thái nghiệp vụ.

`FR-058`: FulfillOps phải lưu deadline tại đúng nguồn sở hữu, cho phép thay đổi có version/audit, dẫn xuất quá hạn theo instant và cung cấp tìm kiếm, lọc, Alert có thể đối soát.

| AC | Given | When | Then | TC |
| --- | --- | --- | --- | --- |
| `AC-FR058-01` | Allocation ISSUED và shipment DRAFT | Coordinator tạo hoặc đổi kế hoạch/deadline bàn giao | `planned_handover_date` và `handover_due_at` hợp lệ theo `Asia/Ho_Chi_Minh`, deadline tương lai, thuộc ngày kế hoạch và trước deadline Order nếu Order đã có mốc. Thay đổi ghi before/after/reason/version. Đổi ngày sau reserve đi qua replan. | `TC-137` |
| `AC-FR058-02` | Shipment DRAFT chưa handover và clock ở trước/bằng/sau deadline | Evaluator và Coordinator list/filter | Chỉ instant `now > handover_due_at` là quá hạn bàn giao. Alert có evidence/version, list/filter/sort đúng. Không tự cancel, fail, handover hoặc release capacity. Gia hạn hợp lệ resolve alert ở lần evaluate sau. | `TC-138` |
| `AC-FR058-03` | Order chưa hủy/chưa giao đủ, có hoặc chưa có Allocation | Coordinator đặt, gia hạn hoặc rút `expected_delivery_at` qua command chuyên biệt | Orders giữ SSOT, version và audit. Deadline phải ở tương lai và sau mọi handover deadline/instant đã biết. Dữ liệu null chỉ được chuyển thành instant hợp lệ; không dùng generic Order edit để né lock fulfillment. | `TC-139` |
| `AC-FR058-04` | Order hai kho có lô đúng hạn/trễ hạn, giao một phần/thất bại và recovery | Evaluator tính quá hạn giao hàng, search/filter và Coordinator xử lý | `now > expected_delivery_at` và Order chưa giao đủ/chưa đóng tạo `ORDER_DELIVERY_OVERDUE`. Alert vẫn mở sau kết quả terminal `PARTIAL`/`FAILED` và trong các lần recovery. Chỉ giao đủ, gia hạn ra tương lai, hủy Order hoặc quyết định `CLOSED_SHORT` có reason/audit mới làm rule hết đúng; lịch sử giữ nguyên và không double count. | `TC-140` |

## 10. `BR-057` — Hai deadline và tình trạng quá hạn

- `handover_due_at` thuộc CarrierShipment. `Order.expected_delivery_at` thuộc Order và là deadline giao đủ duy nhất. Field shipment `expected_delivery_at` trong draft contract cũ được thay bằng projection read-only `order_expected_delivery_at`; create/update shipment không được ghi deadline giao hàng thứ hai.
- Deadline input là ISO-8601 có timezone, lưu UTC. `business_date(handover_due_at)` phải bằng `planned_handover_date`. Khi tạo/đổi, instant phải lớn hơn server time và không trước `Allocation.issued_at`.
- Validation đối xứng: create/replan/PATCH handover deadline yêu cầu mốc mới nhỏ hơn `Order.expected_delivery_at` nếu Order đã có mốc; đổi deadline Order yêu cầu mốc mới lớn hơn mọi `handover_due_at` chưa hủy hoặc `handed_over_at` đã biết của Order. Đổi deadline phía này không tự đổi phía kia.
- Actual handover đến muộn vẫn được ghi nhận nếu thỏa custody, reservation và business date, kể cả `handed_over_at > handover_due_at` hoặc Order deadline đã trôi qua. Hệ thống lưu actual/event/audit và để projection/Alert biểu diễn việc trễ; không từ chối sự thật vật lý chỉ vì deadline.
- Dedicated Orders command được phép sau khi đã có Allocation, vì nó chỉ đổi cam kết thời gian và audit. Nó không sửa dòng đơn, tồn, Allocation, task, shipment hoặc progress. Order `CANCELLED`, đã giao đủ hoặc đã được phê duyệt `CLOSED_SHORT` không được đổi.
- `handover_overdue = shipment.status = DRAFT AND now > handover_due_at`. Nếu `expected_delivery_at=null`, `delivery_overdue=false` và `delivery_deadline_status=UNSET`; nếu có mốc và Order đã hủy/giao đủ/đóng thiếu, status là `RESOLVED`. Với Order còn mở, status là `ON_TIME` hoặc `OVERDUE` theo cùng evaluation instant. `delivery_overdue = Order.status != CANCELLED AND Order.resolution != CLOSED_SHORT AND progress.delivered_in_full = false AND now > expected_delivery_at`. Tại đúng deadline chưa quá hạn. Kết quả terminal `PARTIAL` hoặc `FAILED` của shipment không phải điều kiện resolve vì Order vẫn còn thiếu.
- Evaluator dùng một `evaluation_instant` UTC cho cả batch. Alert chứa source ID, deadline, evaluation instant, version và progress input. Resolve Alert không mutation nguồn.
- Coordinator có trách nhiệm acknowledge, điều tra và dùng command hợp lệ để gia hạn, hủy/replan hoặc xử lý giao lại/kết thúc ngoại lệ. `CLOSED_SHORT` là quyết định nghiệp vụ riêng có phê duyệt, reason và audit theo contract đóng đơn tổng thể; nó không cộng thêm delivered quantity và không được suy ra tự động từ `PARTIAL`/`FAILED`. Không có auto-transition vì quá hạn.

## 11. Hợp đồng API deadline, tìm kiếm và thống kê

### 11.1 Deadline của shipment

Create/replan theo mục 7. PATCH DRAFT chỉ được đổi `handover_due_at` khi `planned_handover_date` không đổi, body `{expected_version,handover_due_at,reason}`. Nếu reservation đã có, deadline mới vẫn phải thuộc ngày đã reserve. Response timeline có event `HANDOVER_DEADLINE_CHANGED` và audit.

`GET /api/carrier-demo/shipments` bổ sung:

- `handover_overdue=true|false`
- `handover_due_from`, `handover_due_to` là instant ISO-8601 có timezone theo window `[from,to)`, bắt buộc truyền cùng nhau, tối đa 366 ngày
- `planned_handover_date`, `capacity_reservation_status`
- sort `handover_due_at_asc|handover_due_at_desc`, ổn định theo ID, luôn thêm `id asc` làm tie-breaker

Mỗi item trả `handover_overdue`, `handover_due_at`, `planned_handover_date`, capacity projection và `order_expected_delivery_at` read-only.

### 11.2 Deadline giao hàng của Order

`PATCH /api/orders/:id/delivery-deadline` chỉ Coordinator, nhận:

```json
{
  "expected_version": 5,
  "expected_delivery_at": "2026-12-05T17:00:00+07:00",
  "reason": "Khách xác nhận gia hạn"
}
```

Response `200 OrderDetail`; ghi `ORDER_DELIVERY_DEADLINE_CHANGED` với before/after/reason/actor. API không nhận `null` sau khi Order đã có Allocation. Nếu Order chưa có Allocation, contract tạo/sửa Order hiện hành vẫn có thể đặt hoặc xóa nullable deadline theo SPEC-006. Order CSV hoặc legacy thiếu hạn hiển thị UNSET; điều phối viên đặt hạn sau bằng command có audit. Plan bàn giao không tự sinh hạn giao từ ngày dự kiến. Sau khi có Allocation, command này là đường ghi duy nhất.

`GET /api/orders` bổ sung filter Coordinator-only `delivery_overdue=true|false`, `delivery_deadline_status=UNSET|ON_TIME|OVERDUE|RESOLVED`, `expected_delivery_from`, `expected_delivery_to`; hai đầu window là instant có timezone, bắt buộc truyền cùng nhau và dùng `[from,to)`. `delivery_overdue=false` bao gồm UNSET, ON_TIME và RESOLVED. Dùng `delivery_deadline_status` để chọn một nhóm. Sort nhận `expected_delivery_at_asc|expected_delivery_at_desc`, null cuối, rồi `id asc`. Search vẫn theo contract Orders hiện hành. Projection Warehouse Staff không mở thêm deadline; Driver chỉ nhận deadline qua scoped legacy Trip projection.

### 11.3 Alert và thống kê

- `CARRIER_HANDOVER_OVERDUE` mở khi `DRAFT` và quá `handover_due_at`; evidence gồm shipment/allocation/carrier, deadline, planned date, reservation status, version và evaluation instant.
- `ORDER_DELIVERY_OVERDUE` giữ rule hiện hành nhưng dùng shared progress đã mở rộng Carrier/recovery. Không tạo rule deadline Carrier thứ hai.
- Alert list nhận `rule_code`, `status`, `source_mode`, `overdue_from`, `overdue_to`, `page`, `page_size`; `overdue_from/to` là instant có timezone, cùng có, window `[from,to)`. Sort `deadline desc, id asc`; filter kết hợp AND.
- Dashboard thêm count `carrier_handover_overdue_count`. Tập là shipment DRAFT quá hạn tại `to`. Xác định trạng thái và hạn có hiệu lực từ event/audit commit tới mốc `to`, không lấy trạng thái hiện tại để tính lại quá khứ. Drill-down trả shipment ID, hạn có hiệu lực, nguồn event/audit và `as_of=to`. Metric không được lưu làm SSOT.

Lỗi input trả 422 với `HANDOVER_DEADLINE_REQUIRED`, `HANDOVER_DEADLINE_INVALID`, `HANDOVER_DEADLINE_DATE_MISMATCH` hoặc `ORDER_DELIVERY_DEADLINE_INVALID`. Xung đột nghiệp vụ hoặc version trả 409 với `ORDER_DELIVERY_DEADLINE_BEFORE_HANDOVER`, `ORDER_DELIVERY_DEADLINE_LOCKED` hoặc `CONCURRENT_UPDATE`.

## 12. Ownership, overlap, dependency và contract test

| Quy tắc / dữ liệu | Owner và writer | Consumer hợp lệ | Overlap cần tránh | Contract Test |
| --- | --- | --- | --- | --- |
| Carrier flags và limit | Admin command ghi Carrier | Transport eligibility/revalidate; Control đọc | Transport không tự chỉnh limit; Control không ghi Carrier | `TC-133`, `TC-136` |
| Capacity reservation | Transport command | Shipment UI, Control candidate generator | Admin không tạo/release slot trực tiếp; Control approve gọi Transport | `TC-134..136` |
| Handover deadline | Transport ghi Shipment | Control evaluator/list | Control không đổi deadline khi resolve Alert | `TC-137..138` |
| Delivery deadline | Orders command ghi Order | Transport projection, Control evaluator/dashboard | Không sao chép deadline có quyền ghi trên Shipment | `TC-139..140` |

Dependency hợp lệ là module đọc nguồn chuẩn hoặc gọi owner command có version. Overlap nghiệp vụ xảy ra nếu Admin/Control/Transport cùng tự tính committed count bằng quy tắc khác, hoặc nếu Transport lưu deadline giao hàng thứ hai. Trong Bước 2, shared query/owner command phải được kiểm thử tại biên API và PostgreSQL concurrency, gồm rollback khi event/audit lỗi.

## 13. Quyết định và giả định cần duyệt

| Mã | Đề xuất | Lý do và ảnh hưởng |
| --- | --- | --- |
| `DEC-CD-07.a` | Hai cờ `active` và `accepting_new_shipments` là điều kiện độc lập; không có limit mặc định chung. Seed demo ghi `2` cho kịch bản hai kho; test cạnh tranh ghi `1`. | Nhánh con của quyết định trung tâm `DEC-CD-07` về capacity/clock/assumption; tránh biến giả định đồ án thành chính sách doanh nghiệp. |
| `DEC-CD-07.b` | Create DRAFT kiểm eligibility nhưng không giữ slot; confirm mới reserve. Timezone ngày nghiệp vụ là `Asia/Ho_Chi_Minh`; không tự release khi quá hạn. | Khóa điểm cam kết và cách tính ngày, đồng thời giữ quyết định vật lý cho Coordinator. |
| `DEC-CD-08` | `Order.expected_delivery_at` là SSOT; handover deadline thuộc shipment; overdue là dẫn xuất và `CLOSED_SHORT` là kết thúc ngoại lệ có kiểm soát. | Khớp quyết định deadline trung tâm, không tạo deadline giao hàng thứ hai. |
