# Danh mục Test Case — Mô hình đối tác giao hàng giả lập

- **Document ID:** `TC-CATALOG-CARRIER-001`
- **Version:** `0.1`
- **Trạng thái:** `Planned`; chưa có ca nào được thực thi
- **Nguồn:** `SPEC-007`, `SPEC-007-api-contract`, OpenSpec change `doi-tac-giao-hang-gia-lap`
- **Baseline đặc tả:** nhánh `refactor/carrier-demo`, nền `61b78a7455f938f8364987db683753fc153aad23`

Tài liệu này định nghĩa expected result cho Bước 2. Bước 1.1 bổ sung [TC-133–140 về năng lực và thời hạn](carrier-demo-capacity-deadlines-cases.md) và [TC-141–152 về tiến độ, hoàn và giao lại](carrier-demo-quantities-recovery-cases.md). ID TC-103–132 giữ nguyên. Dùng điều kiện dự kiến ngày và xác nhận giữ slot trước mọi ca handover thành công. Sự tồn tại của Test Case không phải bằng chứng PASS. Kết quả chỉ được ghi sau khi chạy trên SHA triển khai xác định và liên kết vào [RTM thay đổi](../specs/carrier-demo-traceability.md). Các báo cáo nghiệm thu Sprint 1–4 vẫn là bằng chứng lịch sử cho bản xe và tài xế nội bộ.

## 1. Fixture chuẩn dùng chung

| Thành phần | Dữ liệu giả `DEMO-CARRIER-01` |
| --- | --- |
| Order | Dòng X = 10, dòng Y = 4; giữ `Order.status` theo SPEC hiện hành |
| Kho A | Allocation A gồm X = 6, Y = 4, đã `ISSUED` |
| Kho B | Allocation B gồm X = 4, đã `ISSUED` |
| Kết quả A | X `FULL` 6/6; Y `PARTIAL` 2/4 có lý do |
| Kết quả B | X `FAILED` 0/4 có lý do |
| Nhận trả | Sau tín hiệu dự kiến, kho A thực nhận Y = 2; kho B thực nhận X = 3 rồi X = 1. Các phần đều đủ điều kiện trong fixture chính. |
| Giao lại | Allocation recovery có lineage/cap theo receipt, đi lại reserve → task → issue → **vận đơn mới** |
| Đích cuối | Tổng giao X = 10, Y = 4; Order chỉ đạt giao đủ khi mọi dòng đủ số lượng |

Vòng đời test là `DRAFT → HANDED_OVER → IN_TRANSIT → RESULT_RECORDED`, với nhánh `DRAFT → CANCELLED`. Start và execute là hai lệnh với trạng thái IN_TRANSIT quan sát được. Một terminal result batch phải có đúng một dòng cho mỗi `AllocationItem`, kể cả dòng `FAILED` có số giao bằng 0.

## 2. Admin, tài khoản và phiên

### `TC-103` — Bootstrap Admin demo và bảo vệ Admin cuối cùng

- **AC:** `AC-FR050-01`.
- **Given:** database demo chưa từng có Admin, kể cả khi đã có User legacy; cấu hình bootstrap local dùng credential giả riêng; sau seed có đúng một Admin active.
- **When:** đăng nhập Admin; thử khóa, hạ quyền hoặc xóa cứng Admin active cuối cùng; bootstrap lại.
- **HTTP/UI:** đăng nhập được và thấy khu vực quản trị; thao tác làm mất Admin cuối cùng bị `409`; không có self-registration. Với hai Admin thử khóa/hạ role lẫn nhau bằng hai kết nối PostgreSQL, sau race còn ít nhất một Admin hoạt động, session và audit khớp lệnh thắng.
- **DB/audit:** seed lại không tạo account thứ hai; chỉ lưu hash; lệnh bị chặn không đổi User/Session; không có credential thật/provider token.

### `TC-104` — Admin quản lý account và truy vấn danh sách

- **AC:** `AC-FR050-01`.
- **Given:** Admin, Coordinator, Warehouse Staff, Driver lịch sử và hai kho.
- **When:** Admin tạo/sửa account và role, tìm kiếm/lọc/sắp xếp/phân trang và mở chi tiết; thử gán warehouse scope qua Admin; role khác gọi trực tiếp API.
- **Kỳ vọng:** projection không lộ password/session secret; filter kết hợp theo contract; trang rỗng hợp lệ; role khác `403`; Admin không có command gán kho, việc phân công kho đi qua route hiện hành của Coordinator; không có tài khoản nhân viên đối tác.
- **DB/audit:** User/scope nguyên tử; command thành công có actor/action/before/after; lỗi không để row dở.

### `TC-105` — Validation, version và audit account

- **AC:** `AC-FR050-01`.
- **When:** tạo username canonical trùng; gửi role không hợp lệ hoặc warehouse scope ngoài contract; hai Admin sửa cùng version; thử xóa cứng account có lịch sử.
- **Kỳ vọng:** payload sai bị từ chối không ghi DB; một update cạnh tranh thắng; account lịch sử chỉ được khóa, không hard-delete; lỗi không lộ unique constraint; audit chỉ ghi command commit.

### `TC-106` — Khóa hoặc đổi quyền thu hồi mọi phiên nguyên tử

- **AC:** `AC-FR050-02`.
- **Given:** Coordinator có hai session và command đang chờ; Admin có `expected_version`.
- **When:** Admin khóa/đổi role đồng thời với refresh/request từ hai session.
- **Kỳ vọng:** sau commit mọi session cũ `401`; request sau commit không dùng quyền cũ; stale update `409`; User, session revocation và audit cùng transaction; chỉ một update thắng race.

### `TC-107` — Công việc đang dở sau khóa hoặc đổi quyền

- **AC:** `AC-FR050-02`.
- **Given:** Coordinator có shipment `DRAFT`, staff có task, Driver có Trip lịch sử.
- **When:** Admin khóa/đổi quyền; actor cũ thử tiếp tục; actor đủ quyền tiếp quản.
- **Kỳ vọng:** lock có hiệu lực ngay và giữ assignee history. Role change của staff bị chặn đến khi Coordinator reassign task trong cùng kho bằng task version/reason, reset `ASSIGNED` và giữ reservation. Coordinator khác xử lý shipment DRAFT; Trip theo `TC-130`; audit liên kết chuyển giao.

## 3. Danh mục đơn vị vận chuyển

### `TC-108` — Tạo, đọc, tìm kiếm và phân trang đối tác

- **AC:** `AC-FR051-01`.
- **When:** Admin tạo carrier; list theo search, `accepting_new_shipments`, sort, page và filter kết hợp; Coordinator đọc projection vận hành.
- **Kỳ vọng:** mã canonical duy nhất; search/sort ổn định; filter AND; empty page đúng metadata; Coordinator không nhận trường quản trị; role khác bị chặn; create/update có version/audit, list không mutation.

### `TC-109` — Cạnh tranh mã đối tác và optimistic version

- **AC:** `AC-FR051-01`.
- **When:** hai request tạo cùng canonical code và hai Admin cùng sửa một version từ connection độc lập.
- **Kỳ vọng:** đúng một create/update thắng; request còn lại nhận business conflict, không lộ unique violation; audit chỉ có command commit.

### `TC-110` — Ngừng nhận việc không phá lịch sử

- **AC:** `AC-FR051-02`.
- **Given:** carrier có shipment DRAFT, HANDED_OVER và RESULT_RECORDED.
- **When:** Admin tắt `accepting_new_shipments`; Coordinator thử tạo mới, bàn giao DRAFT và đọc lịch sử.
- **Kỳ vọng:** không chọn/tạo mới; DRAFT bị chặn bàn giao và phải đổi/hủy; lô đã bàn giao tiếp tục theo custody; không cascade delete; audit có actor/time/reason.

## 4. Tạo, đọc, đổi và hủy vận đơn

### `TC-111` — Tạo vận đơn cho nguyên Allocation ISSUED

- **AC:** `AC-FR052-01`.
- **Given:** Allocation `ISSUED`; biến thể HELD/CANCELLED; carrier đang nhận việc.
- **When:** Coordinator tạo shipment với idempotency key.
- **Kỳ vọng:** trả mã `DEMO-...`, DRAFT, toàn bộ line và liên kết kho/đơn/carrier; state/carrier/role sai bị chặn; không sao chép quantity thành SSOT; Inventory/Allocation/Order.status không đổi; audit có actor/source.

### `TC-112` — Idempotency và race một shipment non-cancelled trên mỗi lô

- **AC:** `AC-FR052-01`.
- **When:** retry cùng key/payload; cùng key khác payload; hai key tạo đồng thời cho một Allocation.
- **Kỳ vọng:** retry trả resource cũ; payload khác `409 IDEMPOTENCY_CONFLICT`; race chỉ một shipment non-cancelled, không có mã/audit trùng.

### `TC-113` — List/chi tiết shipment và dữ liệu lịch sử

- **AC:** `AC-FR052-01`.
- **When:** lọc theo mã/order/allocation/warehouse/carrier/status/time, sort/page và mở chi tiết mới/legacy.
- **Kỳ vọng:** contract list/empty đúng; legacy đánh dấu `LEGACY_TRIP`, field thiếu giữ null/unknown; staff chỉ thấy phạm vi cần; Driver chỉ thấy Trip được gán qua projection legacy.

### `TC-114` — Đổi đối tác hoặc hủy trước bàn giao

- **AC:** `AC-FR052-02`.
- **Given:** shipment DRAFT version 1, chưa có handover.
- **When:** Coordinator đổi carrier hoặc cancel có reason/version; gửi lại version cũ.
- **Kỳ vọng:** history/audit đầy đủ; CANCELLED giải phóng invariant để tạo shipment mới; stale `409`; Inventory không đổi.

#### Nhánh hậu điều kiện của `TC-114` — Không sửa/hủy sau bàn giao

- **AC:** `AC-FR052-02`.
- **Given:** HANDED_OVER, IN_TRANSIT hoặc RESULT_RECORDED.
- **When:** thử đổi carrier, sửa line, hủy hoặc tạo shipment khác cùng Allocation.
- **Kỳ vọng:** conflict theo state; custody/event/result giữ nguyên; không dùng sửa để che ngoại lệ.

## 5. Bàn giao và custody

### `TC-115` — Bàn giao nguyên lô và ghi bằng chứng

- **AC:** `AC-FR053-01`.
- **Given:** DRAFT, Allocation ISSUED, carrier đang nhận việc, lượng thực nhận khớp toàn bộ.
- **When:** Coordinator handover với version, instant, evidence demo và idempotency key.
- **Kỳ vọng:** HANDED_OVER; event append-only có actor/carrier/time/source/phạm vi/nhãn demo; custody chuyển tại commit; Allocation/Inventory/Movement không đổi; event/state/audit nguyên tử; retry không ghi lần hai.

### `TC-116` — Sai lệch hoặc từ chối bàn giao giữ DRAFT

- **AC:** `AC-FR053-02`.
- **When:** khai thiếu/thừa/bỏ line/carrier từ chối/thiếu reason, rồi ghi rejection hợp lệ.
- **Kỳ vọng:** không handover một phần; giữ DRAFT; rejection/audit có expected/actual/reason; custody ở doanh nghiệp; quantity/inventory không đổi.

### `TC-117` — Race handover với carrier ngừng nhận

- **AC:** `AC-FR053-02`.
- **When:** Admin tắt accepting đồng thời Coordinator handover; fault injection làm event/audit lỗi.
- **Kỳ vọng:** disable commit trước thì handover bị chặn, handover commit trước thì custody đã chuyển; lỗi rollback state/event/audit; không có HANDED_OVER thiếu evidence.

## 6. Dịch vụ giả lập, kết quả giao và tiến độ

### `TC-118` — Kịch bản giả lập xác định

- **AC:** `AC-FR054-01`.
- **Given:** cùng provider-owned scenario `FULL`, `DEMO_SPLIT_A` hoặc `DEMO_SPLIT_B`, shipment snapshot, seed và fixed clock trên hai database tương đương.
- **When:** Coordinator kích hoạt cùng scenario với `expected_version`; thử gửi dữ liệu caller tự chỉnh outcome/quantity.
- **Kỳ vọng:** cùng chuỗi event, sequence, outcome/quantity/reason và canonical payload; khác biệt ID/time theo contract; không đọc network/GPS/API hãng.

### `TC-119` — Thứ tự event, retry và transition

- **AC:** `AC-FR054-01`.
- **When:** demo service gửi event đúng/sai thứ tự, sequence trùng, cùng key cùng/khác payload và hai event song song.
- **Kỳ vọng:** Start commit IN_TRANSIT và đọc được qua API trước khi execute. Execute commit RESULT_RECORDED cùng batch hoặc rollback batch và giữ IN_TRANSIT nếu lỗi. DRAFT/CANCELLED/HANDED_OVER không nhận result; stale version và caller-customized result bị chặn; retry đúng key trả kết quả cũ; sequence append-only/unique.

### `TC-120` — Terminal batch đủ mọi dòng

- **AC:** `AC-FR054-01`.
- **Given:** Allocation A X=6,Y=4.
- **When:** sau lệnh start, chọn fixture sinh X FULL 6, Y PARTIAL 2 có reason. Inject typed output nội bộ để thử thiếu/lặp line, FULL sai remaining, PARTIAL 0/4, FAILED >0 hoặc thiếu reason.
- **Kỳ vọng:** batch hợp lệ ghi một attempt và đúng hai result lines, shipment RESULT_RECORDED; batch sai rollback; terminal batch thứ hai bị chặn.

### `TC-121` — Tiến độ Order nhiều kho và bảo toàn số lượng

- **AC:** `AC-FR054-02`.
- **Given:** fixture `DEMO-CARRIER-01`.
- **When:** đọc progress sau issue, create, handover, result, từng receipt và retry.
- **Kỳ vọng:** issue là lần trừ tồn duy nhất; create/handover/failure không đổi tồn; sau kết quả đầu X=6/10,Y=2/4; receipt tăng on-hand theo thực nhận; cuối retry X=10/10,Y=4/4 mới delivered; không tái sử dụng `Order.status` làm trạng thái vận chuyển.

#### Nhánh compatibility của `TC-121` — Kết hợp result carrier và Trip legacy

- **Liên quan:** ca nâng cấp legacy dùng lại assertion aggregate này; expected result chính thuộc AC đã ghi ở đầu Test Case.
- **Given:** một Order có Allocation lịch sử qua Trip và Allocation mới qua CarrierShipment.
- **When:** đọc progress/drill-down.
- **Kỳ vọng:** cộng dồn theo AllocationItem, không double count; legacy thiếu field giữ unknown; provenance carrier/demo rõ; tổng giao không vượt ordered/issued.

### `TC-122` — Phân biệt nguồn giả lập, người kích hoạt và demo offline

- **AC:** `AC-FR054-03`.
- **Given:** Coordinator C kích hoạt scenario.
- **When:** đọc timeline, attempt và audit.
- **Kỳ vọng:** event/attempt source `DEMO_SERVICE`; command/audit giữ requester C; không giả mạo service thành User; UI ghi “vận chuyển giả lập”.

#### Nhánh browser của `TC-122` — Luồng demo offline qua Chromium

- **Liên quan:** gate offline/release dùng lại nhánh browser này; expected result chính thuộc AC đã ghi ở đầu Test Case.
- **Given:** database/account demo riêng; dịch vụ nội bộ chạy; chặn DNS/egress.
- **When:** thao tác fixture từ đơn hai kho đến partial/failed, nhận trả, giao lại và đối soát.
- **Kỳ vọng:** flow hoàn tất; UI có nhãn giả lập; không request hãng thật/không cần provider token; API/DB khớp TC-121 và TC-123..129.

## 7. Hàng trả, giao lại, Control và KPI

### `TC-123` — Chỉ nhận hàng thực tế mới tăng tồn

- **AC:** `AC-FR055-01`.
- **Given:** result A/B; staff đúng/sai kho và Coordinator.
- **When:** kiểm tồn sau result; role sai thử confirm; staff đúng kho nhận Y=2 và X=3.
- **Kỳ vọng:** result không tạo movement; role/scope sai bị chặn; receipt nối attempt/shipment/allocation/line, tăng on-hand đúng lượng, reserved không đổi, movement RETURN/audit cùng transaction.

### `TC-124` — Biên, idempotency và race receipt

- **AC:** `AC-FR055-01`.
- **Given:** B failed X=4, receipt đầu X=3, outstanding còn 1.
- **When:** gửi 0/2/sai kho/sai attempt; nhận X=1; retry cùng key/payload; key cũ payload khác; hai request tranh remaining; fault injection.
- **Kỳ vọng:** chỉ 1 hợp lệ; retry không tăng lần hai; race không vượt outstanding; lỗi rollback receipt/inventory/movement/audit.

### `TC-125` — Giao lại có lineage, cap và vận đơn mới

- **AC:** `AC-FR055-02`.
- **When:** thử recovery trước receipt, vượt lượng chưa dùng, dùng receipt line hai lần; tạo recovery hợp lệ, reserve/task/issue và shipment mới.
- **Kỳ vọng:** recovery nối origin Allocation và receipt-line provenance; không vượt confirmed return chưa dùng; original shipment bất biến; quy tắc tồn/kho vẫn áp dụng; mã/vòng đời shipment mới riêng.

### `TC-126` — Cạnh tranh tiêu thụ receipt và hoàn tất recovery

- **AC:** `AC-FR055-02`.
- **When:** hai approval tranh cùng receipt-line balance; request thắng đi qua hold/task/issue, shipment mới và terminal result.
- **Kỳ vọng:** chỉ một approval tiêu thụ số dư; stale fail closed; movement reserve/issue theo quy tắc hiện hành; original shipment không được mở lại; kết quả cuối fixture đạt X10/Y4.

### `TC-127` — Control dispatch tới module sở hữu

- **AC:** `AC-FR055-03`.
- **Hồi quy owner commands:** APPROVE allocation replacement qua Fulfillment, legacy receive-return qua Warehouse/Inventory, legacy recovery qua Fulfillment. Transport vẫn là writer cho reassignment trước cutover, command retired bị chặn sau cutover. Phát lỗi giữa owner command và ghi approval/audit để kiểm rollback, đối chiếu tất cả source rows. Control chỉ ghi Recommendation/Alert và audit tương ứng.
- **Given:** recommendation đổi carrier trước handover và retry sau return; source version bị thay.
- **When:** approve candidate hợp lệ và stale.
- **Kỳ vọng:** Control gọi command module sở hữu để revalidate; không update trực tiếp shipment/allocation/inventory; stale `409`; approve nguyên tử; history giữ actor/version/candidate/result.

#### Nhánh projection của `TC-127` — Alert và KPI dùng nguồn mới, giữ lịch sử

- **AC:** `AC-FR055-03`.
- **Given:** overdue handover/in-transit, partial/failed, retry và Trip legacy trong `[from,to)`.
- **When:** evaluate alert và dashboard/drill-down ở biên.
- **Kỳ vọng:** rule mới dùng shipment/event, rule legacy vẫn đọc Trip; metric có numerator/denominator/value/record IDs; zero denominator null; không double count hoặc tạo SSOT KPI mutable.

## 8. Migration và chuyển tiếp chuyến nội bộ

### `TC-128` — Nâng cấp database cũ giữ ID, số dư và lịch sử

- **AC:** `AC-FR056-01`.
- **Given:** DB cũ có DRIVER/Profile/Vehicle/Trip mọi state, membership, attempt/result, return, audit và movement.
- **When:** chụp checksum/count/balance, deploy migration, đọc projection legacy.
- **Kỳ vọng:** ID/FK/role và mọi history/số dư giữ nguyên; không backfill carrier/mã giả; thiếu field giữ null/unknown; constraint không làm mất row; failure plan chạy trên bản sao test.

### `TC-129` — Cutover Trip DRAFT/READY

- **AC:** `AC-FR056-02`.
- **Given:** Trip DRAFT/READY có Allocation ISSUED, chưa start, đối chiếu hàng vẫn do doanh nghiệp giữ.
- **When:** Coordinator hủy trip/gỡ membership có reason rồi tạo shipment.
- **Kỳ vọng:** Trip/membership history giữ nguyên; không inventory movement; xác nhận custody trước shipment; sau cutover DRAFT/READY chỉ cancel, không start; không tạo Trip mới; audit liên kết Trip/Allocation/shipment.

### `TC-130` — Drain Trip IN_TRANSIT và ngoại lệ có kiểm soát

- **AC:** `AC-FR056-02`.
- **Given:** Trip IN_TRANSIT có assigned Driver active; biến thể Driver bị khóa/mất quyền.
- **When:** assigned driver result/complete; driver khác và Driver gọi global Order API; Coordinator dùng exception command có evidence khi driver không khả dụng.
- **Kỳ vọng:** chỉ assigned active Driver dùng endpoint legacy thường; Driver mất global order list/detail và không có carrier command; Coordinator exception có permission/audit/evidence, không sửa assignment history; drain xong không sinh Trip mới; UI chuyển tiếp có lối vào riêng, không có nút tạo Trip hay điều khiển Carrier cho Driver.

### `TC-131` — Database trống migrate, seed và bật cutover

- **AC:** `AC-FR056-03`.
- **When:** deploy migration, seed hai lần, bật cutover marker; thử tạo Trip legacy và tạo hoặc cấp mới role DRIVER; build/start và smoke create shipment khi offline/không provider secret.
- **Kỳ vọng:** constraint/index hợp lệ; seed idempotent; Admin/carrier/fixture dùng được; cutover chặn Trip mới và cấp mới role DRIVER; không bịa history; offline smoke đạt.

### `TC-132` — Hồi quy xuyên module và cô lập hãng thật

- **AC:** `AC-FR056-03`.
- **When:** chạy build/typecheck/lint/Prisma/OpenSpec strict. Trên DB nâng cấp trước cutover, chạy release tests và Chromium của ba Sprint và phần mở rộng để chứng minh tương thích. Trên DB mới và DB nâng cấp sau cutover, chạy hồi quy đường còn hỗ trợ, PostgreSQL concurrency và Chromium carrier demo khi chặn egress. Các ca tạo Trip nội bộ và đọc đơn toàn cục bằng Driver có hậu điều kiện từ chối sau cutover.
- **Kỳ vọng:** đơn/CSV/availability/allocation/reservation/task/issue/return/recovery/control/KPI không hồi quy; demo nội bộ; source/config/seed/log không có URL/token/account hãng thật; không sửa report nghiệm thu cũ.

## 9. Ma trận AC → Test Case và Gate

| FR / AC | Test Case | Gate dự kiến |
| --- | --- | --- |
| `FR-050`, `AC-FR050-01` | `TC-103..105` | D/E |
| `FR-050`, `AC-FR050-02` | `TC-106..107` | D/E |
| `FR-051`, `AC-FR051-01` | `TC-108`, `TC-109` | D/E |
| `FR-051`, `AC-FR051-02` | `TC-110` | D/E |
| `FR-052`, `AC-FR052-01` | `TC-111..113` | D/E |
| `FR-052`, `AC-FR052-02` | `TC-114` | D/E |
| `FR-053`, `AC-FR053-01` | `TC-115` | D/E |
| `FR-053`, `AC-FR053-02` | `TC-116`, `TC-117` | D/E |
| `FR-054`, `AC-FR054-01` | `TC-118..120` | E |
| `FR-054`, `AC-FR054-02` | `TC-121` | E |
| `FR-054`, `AC-FR054-03` | `TC-122` | E/F |
| `FR-055`, `AC-FR055-01` | `TC-123`, `TC-124` | E |
| `FR-055`, `AC-FR055-02` | `TC-125..126` | E |
| `FR-055`, `AC-FR055-03` | `TC-127` | E/F |
| `FR-056`, `AC-FR056-01` | `TC-128` | D/E |
| `FR-056`, `AC-FR056-02` | `TC-129`, `TC-130` | D/E |
| `FR-056`, `AC-FR056-03` | `TC-131..132` | D/E/F |

## 10. Bằng chứng bắt buộc khi thực thi

Mỗi kết quả phải ghi SHA Spec đã duyệt, SHA triển khai, OS/Node/npm/PostgreSQL/Chromium/timezone, command/exit code, tên test thật, PASS/FAIL/SKIP/BLOCKED, fixture IDs và thời gian. Test command phải lưu response/error, hậu điều kiện DB, AuditLog và InventoryMovement. Concurrency dùng ít nhất hai connection PostgreSQL độc lập. Rollback có fault injection hoặc failure thật giữa transaction.

Gate D chỉ đạt khi DB trống và DB cũ migrate được, seed/demo hoạt động, legacy drain và carrier mới có hậu kiểm DB. Gate E cần kết quả cho quyền, shipment, năng lực/ngày, hai thời hạn, handover, result, tiến độ, tồn/hai loại thực nhận/giao lại có cap/kết thúc thiếu, dependency/regression, offline và upgrade. Gate F cần RTM hai chiều, hướng dẫn demo, bằng chứng API/DB/browser, bảng tự đánh giá và giới hạn. Không dùng ảnh UI thay assertion API/DB và không ghi PASS từ tên file hoặc revision khác.
