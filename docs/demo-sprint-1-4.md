# Kịch bản Demo và Bảo vệ FulfillOps Sprint 1–4

- **Document ID:** `DEMO-S1-S4-001`
- **Version:** `1.1`
- **Status:** Kịch bản demo đã được kiểm chứng trên PostgreSQL 16 và Chromium
- **Căn cứ:** `SPEC-001..006`, `SPEC-005-api-contract`, OpenSpec Sprint 1–4 và các route/UI hiện có

> Ranh giới trung thực: Sprint 1–3 đã có acceptance report trong repo. Sprint 4 đã đạt targeted PostgreSQL 10/10 nhóm và `TC-100` trên Chromium thật cho luồng `/control`; kết quả chốt được ghi tại `docs/testing/acceptance-report-sprint-4.md`. Không dùng kết quả local này để tuyên bố production readiness, tải lớn hoặc stakeholder approval.

## 1. Mục tiêu buổi demo

Trong 15–20 phút, chứng minh một chuỗi nghiệp vụ liên tục:

```text
Coordinator tiếp nhận đơn
→ hệ thống snapshot dòng hàng và kiểm tra availability
→ Coordinator chia đơn qua hai kho và giữ hàng
→ Warehouse Staff chuẩn bị, báo tiến độ và issue từng phần hàng
→ Coordinator lập hai chuyến theo từng kho
→ Driver báo partial/full theo dòng và hoàn tất
→ Coordinator xem fulfillment projection của đơn
→ Coordinator xử lý cảnh báo và duyệt đổi nguồn tại /control
→ Warehouse Staff xác nhận hàng thực trả
→ Coordinator duyệt recovery, giao lại và đối soát dashboard
```

Ba điểm cần nhấn mạnh:

1. `Order.status` là vòng đời tiếp nhận; fulfillment progress là projection từ Allocation/Task/Trip/Delivery.
2. Tồn được giữ khi duyệt Allocation, trừ đúng một lần khi issue; Sprint 3 không trừ lại.
3. S4 Recommendation chỉ là đề xuất deterministic; approval mới gọi command nghiệp vụ và kiểm tra lại transaction.

## 2. Chuẩn bị môi trường

### 2.1 Lệnh khởi chạy tối thiểu bằng Docker

Chạy từ thư mục gốc repo:

```bash
cp -n .env.example .env
docker compose up -d postgres
docker compose run --rm backend npm run prisma:migrate:deploy --workspace=@fulfillops/backend
docker compose run --rm backend npm run prisma:seed --workspace=@fulfillops/backend
docker compose run --rm backend npm run prisma:seed:catalog --workspace=@fulfillops/backend
docker compose up --build
```

Mở `http://localhost:5173`. Backend health là `http://localhost:3000/api/health`.

Không chạy `docker compose down -v` trên database cần giữ. Seed không ghi đè account/catalog đã có; nếu database đã seed một phần, phải kiểm tra fixture trước demo thay vì cho rằng seed đã bù đủ.

### 2.2 Tài khoản demo

| Vai trò | Username | Mục đích |
|---|---|---|
| Coordinator | `coordinator01` | Catalog, Order, Allocation, staff assignment, Trip/resources, progress |
| Warehouse Staff | `warehouse01` | Task theo kho được gán, start/ready/report/issue |
| Driver | `driver01` | Chuyến được gán, start, delivery result, complete |

Mật khẩu là `FULFILLOPS_DEMO_PASSWORD` trong `.env`; nếu không đặt và database được seed mới, giá trị mặc định development là `FulfillOps-Demo-2026!`. Seed không reset mật khẩu account đã tồn tại.

### 2.3 Fixture catalog tối thiểu từ seed

| Kho | Sản phẩm | Tồn seed | Ý nghĩa demo |
|---|---|---:|---|
| `kho-hn-01` | `sp-monitor-24`, 3.500 kg/cái | 10 | Kho có thể cấp 2 cái cho đơn demo |
| `kho-hcm-01` | `sp-monitor-24`, 3.500 kg/cái | 3 | Kho cấp 3 cái còn lại |
| `kho-hcm-01` | `sp-keyboard-k2` | 0 | Minh họa known zero, không phải UNKNOWN |
| `kho-hcm-01` | `sp-mouse-mx3` | Không có Inventory row | Minh họa UNKNOWN, không phải 0 |

Tạo mã đơn/xe/chuyến có suffix ngày-giờ, ví dụ `demo-s14-20261130-01`, để không trùng dữ liệu cũ.

## 3. Checklist trước khi trình bày

- [ ] Health hiển thị Backend và PostgreSQL sẵn sàng.
- [ ] Đăng nhập được cả ba account.
- [ ] Hai kho active và `sp-monitor-24` có tồn ít nhất 2/3 sau khi trừ các reservation cũ.
- [ ] `warehouse01` không còn task active từ buổi demo trước; nếu có, hoàn tất hoặc dùng database demo mới.
- [ ] `driver01` không có Trip DRAFT/READY/IN_TRANSIT trùng interval sắp demo.
- [ ] Chuẩn bị hai interval tiếp giáp trong tương lai, ví dụ `[08:00,09:00)` và `[09:00,10:00)` cùng ngày.
- [ ] Mở sẵn ba cửa sổ/tab ẩn danh cho ba role để không chia sẻ cookie phiên.
- [ ] Ghi revision và môi trường dùng demo; không dùng database production.

## 4. Kịch bản chính

### Bước 1 — Đăng nhập và chứng minh RBAC

1. Đăng nhập tab Coordinator.
2. Chỉ nhanh các workspace: Sản phẩm, Kho & tồn kho, Đơn hàng, CSV, Phân bổ & xử lý kho, Điều phối vận chuyển.
3. Đăng nhập hai tab còn lại. Chỉ ra Warehouse Staff không có mutation catalog/order, Driver chỉ có đơn rút gọn và chuyến của mình.

**Điểm bảo vệ:** RBAC được ép ở controller/backend; ẩn nút UI không phải cơ chế bảo mật duy nhất.

### Bước 2 — Sprint 1: Catalog, tồn và availability

1. Coordinator mở Kho & tồn, tìm `sp-monitor-24` tại Hà Nội và TP.HCM.
2. Chỉ ra `quantity`, `reserved_quantity` và tồn khả dụng là các khái niệm khác nhau từ Sprint 2; sổ movement giữ lịch sử.
3. Tùy thời gian, minh họa `0` bằng keyboard tại HCM và `UNKNOWN` bằng mouse không có Inventory row.

**Không nên làm khi live:** sửa tồn fixture ngay trước luồng chính, vì có thể làm mất điều kiện chia hai kho.

### Bước 3 — Sprint 1: Tạo và xác nhận đơn

Trong tab Coordinator:

1. Mở Đơn hàng, tạo Order `DRAFT`:
   - mã: `demo-s14-<timestamp>`;
   - người nhận/địa chỉ dữ liệu giả;
   - phone hợp lệ hoặc null;
   - `expected_delivery_at` có timezone hoặc null;
   - `sp-monitor-24`, quantity `5`.
2. Lưu và chỉ snapshot code/name/unit/price/weight của OrderItem.
3. Chạy availability: không kho đơn lẻ nào bắt buộc phải có đủ 5; Sprint 2 cho phép ghép nhiều kho.
4. Xác nhận Order. `Order.status` thành `CONFIRMED`, nhưng chưa giữ/trừ tồn.
5. Mở audit Order để chỉ actor và before/after.

**Nhánh CSV tùy chọn:** import file 5 cột theo `docs/mau/order_import.csv`, chỉ response có `import_batch_id`, sau đó lọc đơn theo batch. CSV v1 không có phone/deadline và giữ hai field null.

### Bước 4 — Sprint 2: Duyệt phân bổ hai kho

1. Mở Phân bổ & xử lý kho, chọn Order vừa xác nhận.
2. Tạo hai dòng chia cùng OrderItem:
   - `kho-hn-01`: quantity `2`;
   - `kho-hcm-01`: quantity `3`.
3. Nhấn **Duyệt & giữ hàng**.
4. Chỉ ra hai Allocation `HELD`, mỗi Allocation thuộc một Order + một Warehouse, và mỗi Allocation có một WarehouseTask `PENDING`.
5. Đối chiếu tồn: on-hand chưa giảm, reserved tăng 2/3 và có movement `RESERVE`.

**Nhánh lỗi tùy chọn:** gửi tổng 4 hoặc 6 thay vì 5; hệ thống phải từ chối toàn bộ vì coverage không khớp.

### Bước 5 — Sprint 2: Xử lý kho Hà Nội

1. Coordinator gán `warehouse01` vào `kho-hn-01`, sau đó assign task Hà Nội cho account này.
2. Chuyển tab Warehouse Staff, refresh Nhiệm vụ kho.
3. Thao tác `ASSIGNED → IN_PROGRESS → READY → ISSUED`.
4. Sau issue, chỉ ra Allocation/Task `ISSUED`; on-hand và reserved cùng giảm 2; có đúng một movement `DEDUCT`.
5. Nếu cần chứng minh ngoại lệ, từ IN_PROGRESS/READY báo sai lệch có reason để task `BLOCKED`, sau đó Coordinator resume và tiếp tục. Không làm nhánh này nếu thời gian demo hạn chế.

### Bước 6 — Sprint 2: Xử lý kho TP.HCM bằng cùng account

1. Khi task Hà Nội đã ISSUED, quay lại Coordinator và đổi assignment kho của `warehouse01` sang `kho-hcm-01`.
2. Assign task TP.HCM cho account.
3. Tab Warehouse Staff đăng xuất/đăng nhập lại hoặc refresh session, sau đó xử lý `ASSIGNED → IN_PROGRESS → READY → ISSUED`.
4. Đối chiếu movement `DEDUCT` thứ hai và reservation về 0 cho đơn demo.

**Lý do phải tuần tự:** Sprint seed chỉ có một account Warehouse Staff. Hệ thống chặn đổi kho khi account còn task active; đây là invariant, không phải lỗi demo.

### Bước 7 — Sprint 3: Tạo resource và hai chuyến

Trong tab Coordinator, mở Điều phối vận chuyển:

1. Tạo Vehicle, ví dụ:
   - `vehicle_code`: `demo-xe-<timestamp>`;
   - plate number giả, duy nhất;
   - `max_payload_grams`: `20000`.
2. Cập nhật license của `driver01` nếu muốn minh họa DriverProfile; thao tác này không tạo account đăng nhập mới.
3. Lập Trip Hà Nội với Allocation 2 monitor, payload kỳ vọng `7000` gram, interval `[08:00,09:00)`.
4. Chuyển Trip sang READY.
5. Lập Trip TP.HCM với Allocation 3 monitor, payload `10500` gram, interval `[09:00,10:00)`.
6. Chuyển Trip thứ hai sang READY.
7. Chỉ ra biên `09:00 == 09:00` hợp lệ vì interval nửa mở; nếu hai Trip overlap, API từ chối.
8. Đối chiếu Inventory không có movement mới: hàng đã bị trừ khi issue, Trip chỉ gắn membership.

### Bước 8 — Sprint 3: Driver giao từng phần và cộng dồn

Trong tab Driver:

1. Mở Chuyến giao của tôi; chỉ hai Trip gán cho `driver01` được thấy.
2. Bắt đầu Trip Hà Nội.
3. Báo `PARTIAL`, delivered quantity `1`, reason giả.
4. Báo `FULL` cho remaining quantity `1` bằng một attempt mới.
5. Hoàn tất Trip. Coordinator xem progress: đơn chưa DELIVERED vì phần TP.HCM chưa giao.
6. Bắt đầu Trip TP.HCM sau khi Trip trước đã complete; báo `FULL` quantity `3`; hoàn tất.
7. Coordinator xem progress: từng OrderItem có delivered quantity `5`, `fulfillment_status = DELIVERED`, còn `Order.status = CONFIRMED`.

**Nhánh failure tùy chọn:** tạo một Order/Allocation/Trip nhỏ riêng, báo FAILED quantity 0 + reason và complete. Chỉ ra progress `EXCEPTION` và tồn không tăng. Không dùng đơn chính nếu cần kết thúc bằng DELIVERED.

### Bước 9 — Sprint 4: Xử lý ngoại lệ và giao lại tại `/control`

Dùng một đơn demo ngoại lệ riêng để không phá happy path ở bước 1–8:

1. Coordinator tạo đơn 5 sản phẩm, duyệt Allocation tại kho A; Warehouse Staff start rồi report task `BLOCKED`. Có thể khóa kho A để tạo căn cứ đổi nguồn trước issue.
2. Coordinator mở `/control`, lọc `TASK_BLOCKED`, bấm **Đánh giá cảnh báo**, nhập lý do và **Nhận xử lý**. Chỉ ra `ACKNOWLEDGED`, evidence source và version.
3. Sinh `ALLOCATION_REPLACEMENT` cho Order, xem hard constraints/rank components rồi phê duyệt hạng 1. Đối chiếu plan cũ CANCELLED, plan mới HELD, `RELEASE` + `RESERVE`, on-hand chưa đổi.
4. Issue plan mới và giao `PARTIAL 2/5`; hoàn tất Trip. Nhấn mạnh failed/partial chưa tăng tồn.
5. Warehouse Staff mở `/control`, thấy mục **Xác nhận hàng thực tế về kho**, nhập 3 và reason. Sau confirm, kiểm tra đúng một movement `RETURN`, reserved không tăng.
6. Coordinator sinh `DELIVERY_RECOVERY` cho Allocation gốc, phê duyệt, issue lô recovery và Driver giao `FULL 3/3`. Progress cuối là `DELIVERED = 5/5`.
7. Coordinator chọn time window dashboard, tải đủ 8 KPI và mở **Đối soát nguồn**; numerator/denominator IDs phải chứa record vừa demo.
8. Driver thử mở `/control`: không được thấy Trung tâm điều hành. Coordinator và Warehouse Staff chỉ thấy đúng panel theo role.

Bằng chứng tự động tương ứng là `scripts/test-sprint4-browser.py` (`TC-100 PASS`) cùng hai suite PostgreSQL `control-alerts-dashboard.integration.test.cjs` và `control-recovery.integration.test.cjs` (10/10 nhóm).

## 5. Chuyển vai trò an toàn khi demo

Phương án ít rủi ro nhất là ba browser profile/cửa sổ ẩn danh riêng:

| Tab/Profile | Role | Màn hình giữ sẵn |
|---|---|---|
| A | Coordinator | `/orders`, `/fulfillment`, `/transport`, sau đó `/control` |
| B | Warehouse Staff | `/fulfillment`, sau đó `/control` để nhận hàng trả |
| C | Driver | `/transport`; dùng `/control` để chứng minh route bị ẩn/chặn |

Nếu chỉ dùng một browser profile, phải đăng xuất rồi đăng nhập role khác; không chỉ thay URL. Sau khi Coordinator đổi `warehouse01` từ HN sang HCM, refresh session/page Warehouse Staff trước khi tải task kho mới.

## 6. Phương án phục hồi khi live demo gặp lỗi

| Hiện tượng | Kiểm tra nhanh | Cách xử lý không phá dữ liệu |
|---|---|---|
| Mã order/vehicle trùng | Dữ liệu demo cũ còn | Tạo mã mới có timestamp; không xóa bản ghi cũ. |
| Không đủ available quantity | Reservation cũ hoặc seed thiếu | Chọn database demo mới hoặc dùng quantity nhỏ hơn; không điều chỉnh tồn dưới reserved. |
| Không đổi kho cho warehouse01 | Account còn task active | Hoàn tất/hủy hợp lệ task cũ; không sửa DB trực tiếp. |
| Trip bị conflict | Driver/vehicle có DRAFT/READY/IN_TRANSIT trùng interval | Chọn interval tương lai khác hoặc hủy Trip demo chưa start có reason. |
| Driver không thấy Trip | Sai account, Trip gán driver khác hoặc chưa refresh | Kiểm tra assignment bằng Coordinator; refresh tab Driver. |
| Không start Trip thứ hai | Trip thứ nhất còn IN_TRANSIT | Complete Trip thứ nhất; hệ thống cố ý chặn một driver/xe có hai chuyến đang chạy. |
| Không thấy menu `/control` | Frontend build cũ, role Driver hoặc session chưa refresh | Kiểm tra revision/build; Coordinator và Warehouse Staff có menu theo role, Driver không có quyền. |

## 7. Câu hỏi phản biện dự kiến

### 7.1 Tại sao Availability không tự giữ hàng?

Availability Sprint 1 là truy vấn tham khảo. Chỉ `UC-013` duyệt kế hoạch đầy đủ mới tăng reserved trong transaction. Tách hai bước ngăn thao tác xem thông tin vô tình cam kết tồn.

### 7.2 Vì sao không tạo thêm `Shipment`?

Allocation `ISSUED` đã có kho nguồn, dòng hàng và số lượng bất biến. Dùng nó là shipment unit tránh một bản sao số lượng có thể lệch. `TripAllocation` chỉ là membership/history join.

### 7.3 Tại sao lập chuyến không trừ tồn?

Hàng đã rời kho khi Warehouse Staff issue; lúc đó on-hand và reserved đã cùng giảm và có DEDUCT. Trừ lại khi gắn Trip sẽ double-deduct.

### 7.4 Hệ thống chống hai người cùng giữ một tồn như thế nào?

Approval khóa Order, Warehouse/Inventory theo thứ tự cố định, tính lại `quantity - reserved_quantity` trong transaction, cập nhật version và movement cùng commit. TC concurrency phải chứng minh chỉ một request thắng khi cạnh tranh cùng tồn.

### 7.5 Tại sao `Order.status` vẫn CONFIRMED sau khi giao xong?

`Order.status` mô tả tiếp nhận/hủy. `fulfillment_status` được suy ra từ phân bổ, task, chuyến và tổng delivered từng OrderItem. Tách hai khái niệm tránh một enum phải biểu diễn hai state machine khác nhau.

### 7.6 Tại sao failed delivery không tăng tồn?

Failed chỉ chứng minh không giao được; hàng có thể vẫn trên xe. `SPEC-006` yêu cầu Warehouse Staff đúng kho xác nhận ReturnReceipt vật lý trước khi movement `RETURN` tăng on-hand.

### 7.7 “Điều phối thông minh” có phải AI không?

Không trong baseline S4. Ranking là offline, deterministic, hard-gate trước rồi xếp lexicographic, trả thành phần và tie-break. Dự án chưa có dữ liệu/chứng cứ để biện minh ML/LLM; giải pháp xác định dễ kiểm thử và giải trình hơn.

### 7.8 Tại sao Recommendation không tự áp dụng?

Candidate dựa trên snapshot có thể stale ngay sau khi sinh. Coordinator phê duyệt, sau đó service sở hữu khóa và kiểm tra lại hard constraints. Thiết kế này tách “gợi ý” khỏi “lệnh thay đổi dữ liệu”.

### 7.9 S4 đã được kiểm chứng đến đâu?

`BP-011..013`, `UC-026..030`, `US-029..035`, `FR-040..049`, AC, OpenSpec, API contract và `TC-080..102` đã có ánh xạ. Targeted PostgreSQL đạt 10/10 nhóm và Chromium `TC-100` đạt cho luồng ba vai trò. Chỉ gọi toàn Sprint `PASS` trong báo cáo acceptance sau khi full Docker regression và `TC-102` mới nhất được ghi bằng command, môi trường và exit code.

### 7.10 Nhóm chứng minh traceability như thế nào?

Truy vết xuôi và ngược theo chuỗi:

```text
Business Problem → Use Case → User Story → Feature/FR
→ Acceptance Criteria → Test Case → Source/Migration → Test Result
```

ID tồn tại chỉ chứng minh đã đặc tả. Chỉ source/migration + assertion + kết quả chạy mới chứng minh implemented/verified.

## 8. Bằng chứng nên mang theo

| Sprint | Tài liệu | Bằng chứng runtime |
|---|---|---|
| 1 | `SPEC-001..003`, TC Sprint 1, RTM chung | Acceptance report Sprint 1 và kết quả mới nếu chạy lại |
| 2 | `SPEC-004`, TC Sprint 2, RTM chung | `acceptance-report-sprint-2.md`, PostgreSQL concurrency và Chromium TC-046 |
| 3 | `SPEC-005`, API contract, TC-058..079 | `acceptance-report-sprint-3.md`: PostgreSQL, Chromium, build/check/lint/OpenSpec trên revision ghi trong báo cáo |
| 4 | `SPEC-006`, API contract, OpenSpec, TC-080..102, RTM Sprint 4 | PostgreSQL 10/10 nhóm + Chromium TC-100; `acceptance-report-sprint-4.md` là bằng chứng chốt |

## 9. Hạn chế và việc còn chờ bằng chứng

- Acceptance Sprint 3 gắn với revision/môi trường trong `acceptance-report-sprint-3.md`; nếu code thay đổi sau đó thì phải chạy lại phần kiểm chứng bị ảnh hưởng.
- Sprint 4 đã có targeted PostgreSQL và Chromium proof; full Docker regression/acceptance report vẫn phải gắn đúng revision trước khi bảo vệ.
- Dữ liệu seed là demo, không phải migration dữ liệu production. Seed idempotent không bù tồn nếu catalog/kho đã tồn tại từ trước.
- Demo local không chứng minh hiệu năng production, topology triển khai, backup/restore, Windows compatibility hoặc khả năng chịu tải ngoài NFR đã chạy.
- Phone/deadline có thể null cho dữ liệu legacy/CSV v1; không được bù giả. Deadline alert S4 sẽ bỏ qua Order null và dashboard phải hiển thị data completeness.
- S4 task overdue dùng mốc suy ra `COALESCE(assigned_at, created_at) + 4 hours` vì Sprint 2 chưa có `due_at`; quy tắc này còn là design assumption cho đến khi có stakeholder validation.
- Mọi tuyên bố cuối cùng phải gắn revision, môi trường, command, exit code và test assertion; không tái sử dụng một acceptance report cũ để chứng minh code đã thay đổi.
