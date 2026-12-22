# Đặc tả Thay đổi Bản Cải tiến V2 so với Bản Nộp V1 (Delta Specification)

- **Mã tài liệu:** `DOC-07` (Delta Spec V2)
- **Phạm vi dự án:** Vẫn giữ nguyên đúng **03 Sprint** (`Sprint 1`, `Sprint 2`, `Sprint 3`), **08 PBI**, **14 Feature**, **25 Use Case chính thức (`UC-01` .. `UC-25`)** và **24 Quy tắc nghiệp vụ (`BR-01` .. `BR-24`)**. Toàn bộ cải tiến dưới đây thuộc **bản cải tiến V2 của Sprint 3** trên nhánh `main`, không tạo Sprint 4.
- **Mốc đối chiếu phiên bản (giữ nguyên tuyệt đối V1):**
  - **V1 (Bản nộp gốc — giữ nguyên, chỉ đọc):** Nhánh [`sprint-3`](https://github.com/naclnacloh2o-blip/fulfillops/tree/sprint-3) tại commit `9b00c5fb0cb1263b56ffe81653439dc99273a179` (`9b00c5f`), gói nộp `Ho_so_nop_Nhom_14.zip` (`161/161` bài test tự động).
  - **V2 (Bản cải tiến hiện hành):** Nhánh [`main`](https://github.com/naclnacloh2o-blip/fulfillops/tree/main), từ mốc `9b00c5f` qua `d155780d9f29a4d1f02d87772a206be849ca0b38` (`d155780`) cùng bản vá hoàn thiện cục bộ chờ chốt gom 1 commit (`alerts.service.ts`, `App.tsx`, `OrdersPage.tsx`, đồng bộ `DOC-01..07` và bổ sung 7 bài kiểm thử tích hợp/hồi quy — đạt **214/214** bài test tự động: `203` hiện hành + `11` lịch sử giữ nguyên). Không tính các nhánh/PR chưa ghép vào `main` (ví dụ PR `#18`).
- **Tài liệu nền tái sử dụng (không lặp lại toàn văn):**
  - Bộ đặc tả chính thức Sprint 3: [DOC-01](01-business-requirements.md), [DOC-02](02-functional-specification.md), [DOC-03](03-non-functional-requirements.md), [DOC-04](04-test-cases.md), [DOC-05](05-traceability-matrix.md), [DOC-06](06-system-design.md), [Quyết định QD-01..05](README.md).
  - Tài liệu tham chiếu kỹ thuật liên quan: [SPEC-002](../specs/SPEC-002-catalog-inventory.md), [SPEC-003](../specs/SPEC-003-orders-csv-availability.md), [SPEC-005](../specs/SPEC-005-transport.md), [SPEC-006 §24-A](../specs/SPEC-006-exceptions-control.md#24-a-phạm-vi-alert-inbox-tích-hợp), [TV6 Allocation & Reconciliation](../specs/tv6-uc16-24-25-allocation-reconciliation.md), [Đối chiếu phần B](doi-chieu-b.md).

> **Cam kết trung thực về lịch sử đặc tả (Không ngụy tạo Spec-Driven Development):**
> Một số hạng mục cải tiến trong V2 được triển khai mã nguồn trước rồi mới bổ sung hoặc chuẩn hóa đặc tả sau khi rà soát, kiểm thử hoặc nghiệm thu độc lập. Mỗi mục dưới đây ghi rõ **Trạng thái lịch sử SPEC** (`Đặc tả trước triển khai`, `Đặc tả song song khi sửa lỗi`, hoặc **`Đặc tả bổ sung sau triển khai — Post-implementation Spec`**) để giảng viên đánh giá trung thực tiến trình làm việc của nhóm. Việc nhóm đề xuất cải tiến V2 không đồng nghĩa mọi tính năng bổ sung ngoài 25 UC gốc đã tự động được giảng viên phê duyệt.

---

## 1. Bảng Tổng Hợp Toàn Bộ Thay Đổi V1 (`9b00c5f`) → V2 (`d155780`)

| Mã Delta | Loại thay đổi | Tóm tắt thay đổi | Trạng thái lịch sử SPEC (Trung thực) | PR / Commit thực tế trên `main` | Yêu cầu / Mã nguồn liên quan |
| :---: | :---: | :--- | :--- | :--- | :--- |
| `DELTA-ADD-01` | **`ADDED`** | Hộp thư cảnh báo vận hành chỉ đọc cho `COORDINATOR` (`/notifications`, `GET /api/control/alerts`), chặn phản hồi muộn, sửa mô tả chỉ đọc `App.tsx:95` và chuẩn hóa 7 quy tắc `AlertsService` theo Sprint 3 (`ORDER_DELIVERY_OVERDUE`, `DELIVERY_FAILED_OR_PARTIAL` bám `carrier_shipments`, `TRANSPORT_DATA_MISSING` bỏ báo giả khối lượng tùy chọn; phân loại rõ 2 quy tắc lịch sử `NFR-10`) | **Bổ sung đặc tả theo nhánh sau V1** (tái sử dụng nền `SPEC-006 §24-A`, đã đồng bộ `DOC-01..06` và vá toàn bộ lỗi thực nghiệm; cần cô xác nhận phạm vi) | PR `#9` (`d8889fe`), PR `#14` (`2195935`) + bản hoàn thiện nhóm sau `d155780` | `UC-026-A` (overlay ngoài 25 UC), `TC-101-A` |
| `DELTA-ADD-02` | **`ADDED`** | Giao diện Sáng / Tối (`Light / Dark Mode`) theo hệ điều hành, lưu `localStorage`, chịu lỗi khi Storage bị chặn, và vá tương phản CSS | **Đặc tả bổ sung sau triển khai** (code & `kiem-thu-giao-dien-toi.md` ghép trước khi có mục SPEC trong `DOC-01..03`) | PR `#12` (`519c915`), `d155780` | Bổ trợ UX / `NFR-12` (không thêm UC ghi dữ liệu) |
| `DELTA-MOD-01` | **`MODIFIED`** | Bắt buộc nhập `reason` khi sửa đơn (`PATCH /api/orders/:id`) và bảo đảm `AuditLog.reason` cho xác nhận đơn, bàn giao đối tác và xác nhận hàng hoàn (`UC-23`) | **Sửa lỗi lệch `NFR-06` + đặc tả bổ sung sau đối chiếu độc lập** (khắc phục B4 và `BUG-S3-01/02`) | PR `#19` (`7d79216`), `979294b`, `17a9b74`, `d155780` | `UC-14`, `UC-21`, `UC-23`, `BR-09`, `AC-14.3`, `AC-23.2`, `NFR-06` |
| `DELTA-MOD-02` | **`MODIFIED`** | Lọc danh sách đơn hàng trước phân trang theo tiến độ (`fulfillment_status`) và hạn giao theo ngày Việt Nam (`expected_delivery_at`); khóa tham số lọc lạ trên `/orders/:id/audit` | **Sửa lỗi & bổ sung hợp đồng API sau đối chiếu V1** (khắc phục B5 / B14) | PR `#19` (`7d79216`) | `UC-13`, `AC-13.1`, `AC-13.2`, `NFR-09`, `TC-029` |
| `DELTA-MOD-03` | **`MODIFIED`** | Lọc lịch sử biến động tồn kho (`UC-10`) theo loại biến động & khoảng ngày giờ Việt Nam, tách cột tồn thực tế/đang giữ và xóa dữ liệu cũ khi lỗi lọc | **Mở rộng chi tiết `UC-10` V1, cập nhật SPEC cùng PR triển khai** | PR `#11` (`57a5b56`) | `UC-10`, `AC-10.1`, `AC-10.2`, `NFR-06`, `NFR-09`, `TC-024` |
| `DELTA-MOD-04` | **`MODIFIED`** | Củng cố kiểm tra bất biến một kho tại hàm dùng chung `reserveOrderAllocation` (chặn rỗng, số lượng `<= 0`, lặp SKU trong cùng lô) | **Củng cố kỹ thuật dựa trên `BR-12/13` đã có từ V1** (`tv6-uc16-24-25...md` viết kèm PR) | PR `#10` (`550fe91`) | `UC-16`, `UC-24`, `BR-12`, `BR-13`, `AC-16.1`, `NFR-05` |
| `DELTA-MOD-05` | **`MODIFIED`** | Bảo vệ mã đơn nhập tay khi `suggest-code` về muộn (`UC-11`), tách lỗi lưu DB CSV (`500`) khỏi lỗi dòng (`422`, B3) và sửa tệp CSV mẫu khớp seed | **Đặc tả hành vi bổ sung sau sửa lỗi thực thi V1** | PR `#15` (`b66be39`), PR `#16` (`a788df6`), PR `#19` (`7d79216`) | `UC-11`, `UC-12`, `AC-11.1`, `AC-12.1`, `AC-12.2`, `NFR-01`, `TC-027/028` |
| `DELTA-MOD-06` | **`MODIFIED`** | Chuẩn hóa đặc tả `Origin` trước phiên vs `CSRF` sau phiên (`UC-01`, B2), làm rõ số dư `TC-037` trước/sau bàn giao và bổ sung kiểm thử hoàn hỗn hợp (`TC-054`) | **Hiệu chỉnh mâu thuẫn tài liệu V1 & tăng cường bằng chứng test** | PR `#13` (`6b37b92`), PR `#17` (`480e38f`), PR `#19` (`7d79216`) | `UC-01`, `UC-16`, `UC-23`, `AC-01.4`, `AC-23.2`, `TC-004`, `TC-037`, `TC-054` |
| `DELTA-REM-01` | **`REMOVED`** | Loại bỏ trường hợp đồng thừa `daily_lot_limit` khỏi phản hồi `GET /api/carrier-demo/carriers/eligible` và type frontend `CarrierChoice` | **Dọn tàn dư hợp đồng cũ sau khi kiểm chứng độc lập phát hiện lệch `BR-04`** | `d155780` | `UC-04`, `UC-20`, `BR-04`, `AC-04.1`, `TC-012` |
| `DELTA-REM-02` | **`REMOVED`** | Xóa 3 tệp C++ rác (`PR #2` → `PR #8`), xóa thư mục `openspec/` (chứa cấu hình hướng dẫn AI), gỡ dòng nhắc `prompt AI` và bỏ lệnh phụ thuộc nhánh ngoài chưa ghép `main` | **Dọn sạch kho bàn giao & tài liệu vận hành (không đổi nghiệp vụ 25 UC)** | PR `#2` (`9e4aa97`) → PR `#8` (`7bd2fcd`), `d155780` | `NFR-12`, `README.md`, `ket-qua-kiem-thu-tich-hop.md`, `doi-chieu-b.md` |

---

## 2. Chi Tiết Đặc Tả Thay Đổi — Nhóm `ADDED`

### `DELTA-ADD-01` [`ADDED`] — Hộp thư cảnh báo vận hành chỉ đọc cho Điều phối viên (`Alert Inbox`)

- **Trạng thái lịch sử SPEC:** **Bổ sung sau V1 theo dạng overlay (đã đồng bộ rõ ranh giới trong `DOC-01 §1.5.1`, `DOC-02 Mục 3`, `DOC-04 TC-101-A`, `DOC-05 Mục 7–8`, `DOC-06 §1.1.1/§2.1/§5/§24-A`).** Phần đặc tả ban đầu ghép vào [SPEC-006 §24-A](../specs/SPEC-006-exceptions-control.md#24-a-phạm-vi-alert-inbox-tích-hợp) và [DOC-06 §24-A](06-system-design.md#24-a-alert-inbox-tối-giản) trong PR `#9`; phần chống race condition phản hồi chậm ghi thêm trong [notification-inbox-fix.md](../testing/notification-inbox-fix.md) ở PR `#14`. **Lưu ý chống trùng mã:** `SPEC-006:FEAT-013` (Cảnh báo) tách biệt hoàn toàn với `FEAT-13` của Sprint 3 (Hàng hoàn / `UC-23`). Đây là tính năng bổ sung ngoài 25 UC chính thức nên **cần giảng viên xác nhận phạm vi** khi chấm V2.
- **Vấn đề / Hạn chế của V1 (`9b00c5f`):** Ở V1, bảng `operational_alerts` đã tồn tại từ nền dữ liệu trước nhưng giao diện Điều phối viên không có màn hình xem danh sách cảnh báo tổng hợp; mọi ngoại lệ phải dò thủ công từng đơn hoặc từng nhiệm vụ kho. Khi tích hợp lần đầu (PR `#9`), giao diện `/notifications` còn có lỗi race condition: phản hồi của bộ lọc cũ đến muộn ghi đè kết quả bộ lọc mới và chưa có test kiểm quyền API chạy trong CI.
- **Lý do cần cải tiến:** Cho phép `COORDINATOR` quan sát tập trung các cảnh báo vận hành hiện có ở chế độ **chỉ đọc (read-only)** mà không mở lại Control Plane ghi dữ liệu hay tạo thêm bảng database mới, bảo toàn ranh giới 25 UC ghi dữ liệu của Sprint 3.
- **Yêu cầu được bổ sung:**
  - Chỉ mở đúng 01 endpoint đọc `GET /api/control/alerts` dành riêng cho `COORDINATOR`; chặn `ADMIN` và `WAREHOUSE_STAFF` bằng `403 FORBIDDEN`.
  - Không đăng ký các route ghi/điều khiển của Control Plane cũ (`POST /alerts/evaluate`, chuyển trạng thái alert, recommendation, dashboard, control return — trả `404`).
  - Giao diện `/notifications` hỗ trợ lọc theo trạng thái (`OPEN`, `ACKNOWLEDGED`, `RESOLVED`), phân trang, tự làm mới định kỳ (30 giây), xóa danh sách cũ khi đổi bộ lọc và bỏ qua phản hồi đến muộn của lượt truy vấn cũ hơn; mô tả thẻ lối tắt trên trang chủ (`App.tsx:95`) phải phản ánh đúng nghiệp vụ chỉ đọc (`"Xem các cảnh báo vận hành mới (chỉ đọc)."`).
  - Chuẩn hóa đủ 7 quy tắc trong `AlertsService` theo dữ liệu thực tế Sprint 3 (chi tiết tại `DOC-02 Mục 3`):
    - `ORDER_DELIVERY_OVERDUE` lọc `o.closed_short_at IS NULL` và đối chiếu `order_outstanding` để đơn `CLOSED_SHORT`, `DELIVERED`, `CANCELLED` không sinh cảnh báo và tự đóng cảnh báo `OPEN` cũ (`AUTO_RESOLVED_RULE_NOT_DETECTED` + `AuditLog(ALERT_AUTO_RESOLVED)`), trong khi đơn mở quá hạn thực vẫn cảnh báo `CRITICAL`.
    - `DELIVERY_FAILED_OR_PARTIAL` truy vấn trực tiếp `carrier_shipments` (`status = 'RESULT_RECORDED'`) song song nhánh tương thích `trips` lịch sử và tham gia `AUTO_RESOLVE_RULES`: mở `HIGH` khi giao `PARTIAL`/`FAILED` (không mở khi `FULL` hay `HANDED_OVER` chưa có kết quả), giữ mở khi còn hàng ngoài kho (`outside_warehouse_quantity > 0`) hoặc đơn chưa giao đủ, và tự đóng khi `CLOSED_SHORT` hoặc giao bù đủ `DELIVERED` với `outside = 0`.
    - `TRANSPORT_DATA_MISSING` bỏ báo động giả do `unit_weight_kg_snapshot IS NULL` (khối lượng tùy chọn ở Sprint 3), chỉ giữ kiểm tra phòng thủ `BTRIM(o.delivery_address) = ''` trên lô mở (DB đã khóa bằng CHECK `orders_delivery_address_trimmed_check`) và tự đóng cảnh báo tồn dư cũ.
    - `ORDER_ALLOCATION_SHORTAGE` và `TRIP_DEPARTURE_OVERDUE` được giữ nguyên và phân loại rõ chỉ phục vụ dữ liệu lịch sử (`NFR-10`).
- **User Story / Use Case / Business Rule liên quan:**
  - *User Story (`US-029-A`, tham chiếu `SPEC-006`):* Là `COORDINATOR`, tôi muốn xem hộp thư cảnh báo vận hành chỉ đọc theo trạng thái và tự làm mới an toàn, để sớm nhận biết các ngoại lệ mà không làm thay đổi dữ liệu nguồn.
  - *Use Case:* `UC-026-A` (overlay trong `SPEC-006 §24-A`, **không** tăng số lượng 25 UC lõi trong `DOC-01`).
  - *Business Rule liên quan:* Tuân thủ `BR-02` (RBAC tại Backend) và `BR-09` (không biến đổi lịch sử/trạng thái nguồn khi đọc).
- **Acceptance Criteria (Given – When – Then):**
  - **`AC-V2-ADD01.1` (Phân quyền & khóa route ghi):**
    - **Given** hệ thống đã khởi động với `AlertInboxModule` và có phiên đăng nhập của `COORDINATOR`, `WAREHOUSE_STAFF`, `ADMIN`.
    - **When** từng vai trò gọi `GET /api/control/alerts` và `COORDINATOR` gọi thử các route Control Plane cũ (`POST /api/control/alerts/evaluate`, `GET /api/control/dashboard`, `POST /api/control/returns`).
    - **Then** `COORDINATOR` nhận `200 OK` kèm danh sách phân trang `items` và `pagination`; `WAREHOUSE_STAFF` và `ADMIN` nhận `403 FORBIDDEN`; mọi route Control Plane cũ không thuộc inbox trả `404 Not Found`.
  - **`AC-V2-ADD01.2` (Chống phản hồi cũ ghi đè & hiển thị lỗi sạch):**
    - **Given** `COORDINATOR` đang mở `/notifications` với bộ lọc `OPEN` đang tải chậm (request #1), sau đó chuyển sang lọc `RESOLVED` (request #2).
    - **When** request #2 hoàn tất trước (trả `RESOLVED` hoặc trả lỗi `500`), rồi request #1 mới trả về sau.
    - **Then** giao diện giữ đúng kết quả (hoặc thông báo lỗi kèm danh sách trống) của bộ lọc `RESOLVED`, tuyệt đối không hiển thị lại dữ liệu `OPEN` từ request #1.
  - **`AC-V2-ADD01.3` (An toàn khi tự làm mới định kỳ):**
    - **Given** `COORDINATOR` đã tải thành công trang cảnh báo hiện tại và bộ hẹn giờ 30 giây kích hoạt lượt làm mới nền trên cùng bộ lọc/trang.
    - **When** lượt làm mới nền gặp lỗi tạm thời rồi lượt tiếp theo thành công.
    - **Then** màn hình giữ nguyên dữ liệu đã tải hợp lệ của trang đó kèm cảnh báo lỗi nhẹ, và tự xóa thông báo lỗi ngay khi lượt kế tiếp thành công.
- **Test Case & Cách kiểm chứng độc lập:**
  - *Test tự động:* `TC-101-A` trong [alert-inbox.integration.test.cjs](../../backend/test/alert-inbox.integration.test.cjs) (`4/4`, gồm regression RED→GREEN cho `ORDER_DELIVERY_OVERDUE` khi `CLOSED_SHORT`/`DELIVERED`/`CANCELLED`, `DELIVERY_FAILED_OR_PARTIAL` bám `carrier_shipments` & tự đóng khi `CLOSED_SHORT`/giao bù đủ, `TRANSPORT_DATA_MISSING` không báo giả khối lượng tùy chọn & tự đóng cảnh báo tồn dư), [auth-ui.test.tsx](../../frontend/test/auth-ui.test.tsx) (regression mô tả chỉ đọc `App.tsx:95`), và 8 ca UI/race condition trong [notifications-ui.test.tsx](../../frontend/test/notifications-ui.test.tsx).
  - *Kiểm chứng độc lập:* Gọi trực tiếp `curl` tới `GET /api/control/alerts` bằng cookie của 3 vai trò (`200` / `403` / `403`), gọi `POST /api/control/alerts/evaluate` kiểm `404`, và đối chiếu bảng `operational_alerts` không có bản ghi ghi mới từ thao tác xem trang.
- **Implementation & Commit thực tế:**
  - Backend: [alert-inbox.controller.ts](../../backend/src/modules/control/alert-inbox.controller.ts), [alert-inbox.module.ts](../../backend/src/modules/control/alert-inbox.module.ts), [alerts.service.ts](../../backend/src/modules/control/alerts.service.ts), [app.module.ts](../../backend/src/app.module.ts).
  - Frontend: [NotificationsPage.tsx](../../frontend/src/features/control/NotificationsPage.tsx), [App.tsx](../../frontend/src/app/App.tsx).
  - Commits: PR `#9` (`d8889fe`), PR `#14` (`2195935`) + bản hoàn thiện nhóm sau `d155780`.
- **Tài liệu và sơ đồ bị ảnh hưởng:** [DOC-01 §1.5.1](01-business-requirements.md#151-phần-mở-rộng-v2-và-ranh-giới-tương-thích-lịch-sử-sau-bản-nộp-v1), [DOC-02 Mục 3](02-functional-specification.md#3-phần-mở-rộng-v2-ngoài-25-use-case-lõi-read-only-overlay), [DOC-04 `TC-101-A`](04-test-cases.md#tc-101-a--hộp-thư-cảnh-báo-vận-hành-chỉ-đọc-tự-làm-mới-an-toàn-và-chặn-control-plane-cũ), [DOC-05 Mục 7–8](05-traceability-matrix.md#7-truy-vết-bổ-sung-bản-cải-tiến-v2), [DOC-06 §1.1.1/§2.1/§5/§24-A](06-system-design.md#24-a-alert-inbox-tối-giản), [SPEC-006 §24-A](../specs/SPEC-006-exceptions-control.md#24-a-phạm-vi-alert-inbox-tích-hợp), [SPEC-006-api-contract.md](../specs/SPEC-006-api-contract.md), [notification-inbox-fix.md](../testing/notification-inbox-fix.md) *(và bản lưu lịch sử [test-cases-sprint-4.md](../testing/test-cases-sprint-4.md#tc-101-a--alert-inbox-không-đăng-ký-control-plane-cũ))*.

---

### `DELTA-ADD-02` [`ADDED`] — Chế độ Giao diện Sáng / Tối (`Light / Dark Mode`) chịu lỗi Storage & Vá tương phản CSS

- **Trạng thái lịch sử SPEC:** **Đặc tả bổ sung sau triển khai (Post-implementation Spec).** Mã nguồn và hướng dẫn kiểm thử thủ công [kiem-thu-giao-dien-toi.md](kiem-thu-giao-dien-toi.md) được ghép vào `main` ở PR `#12` (`519c915`) trước khi có yêu cầu chính thức trong `DOC-01..03`. Lỗi tương phản nút kho đang chọn khi di chuột trên Light Mode và lỗi bó ngang bảng trong `.management-form` được phát hiện qua kiểm chứng trình duyệt độc lập và vá ở commit `d155780`.
- **Vấn đề / Hạn chế của V1 (`9b00c5f`):** V1 chỉ hỗ trợ giao diện sáng cố định, không tôn trọng thiết lập `prefers-color-scheme` của hệ điều hành và không cho phép chuyển đổi giao diện khi làm việc lâu ở môi trường thiếu sáng. Sau khi ghép PR `#12`, quy tắc CSS `.warehouse-chip:hover:not(:disabled)` có độ ưu tiên cao hơn `.warehouse-chip.active` nên khi rê chuột vào nút kho đang chọn ở chế độ Sáng, chữ trắng bị chìm trên nền xám nhạt; đồng thời bảng *Ghi kết quả giao hàng* trong `.management-form` bị co hẹp sang một nửa khung.
- **Lý do cần cải tiến:** Nâng cao khả năng sử dụng liên tục của nhân sự vận hành trên desktop mà vẫn bảo đảm trình duyệt không bị lỗi trắng trang khi chính sách bảo mật chặn `window.localStorage` và bảo đảm độ tương phản chữ đọc được ở mọi trạng thái tương tác.
- **Yêu cầu được bổ sung:**
  - Giao diện mặc định đi theo `prefers-color-scheme` của hệ điều hành khi chưa có khóa `fulfillops-theme` trong `localStorage`.
  - Cung cấp nút chuyển đổi Sáng/Tối ở cả trang đăng nhập và thanh tiêu đề workspace; lựa chọn được áp dụng qua thuộc tính `data-theme` + `color-scheme` trên `<html>` và lưu vào `localStorage` để giữ nguyên sau tải lại trang hoặc đăng xuất/đăng nhập lại.
  - Bắt trọn mọi ngoại lệ `SecurityError` khi đọc/ghi/xóa `localStorage` để trang vẫn hiển thị và đổi màu trong phiên hiện tại.
  - Bảo đảm nút kho đang chọn giữ nền xanh đậm chữ trắng (`.warehouse-chip.active:hover:not(:disabled)`) và bảng dữ liệu trong `.management-form` trải đủ chiều ngang khung (`grid-column: 1 / -1`).
- **User Story / Use Case / Business Rule liên quan:**
  - *User Story (bổ trợ UX):* Là người dùng nội bộ (`ADMIN`, `COORDINATOR`, `WAREHOUSE_STAFF`), tôi muốn chuyển đổi giữa giao diện Sáng và Tối có ghi nhớ lựa chọn và không bị lỗi khi trình duyệt hạn chế Storage, để thao tác thoải mái hơn trên màn hình làm việc.
  - *Use Case / BR:* Không thêm Use Case hay Business Rule nghiệp vụ mới; thuộc nhóm hỗ trợ giao diện / chất lượng hiển thị bổ trợ `NFR-12`.
- **Acceptance Criteria (Given – When – Then):**
  - **`AC-V2-ADD02.1` (Khởi tạo theo OS và lưu bền vững):**
    - **Given** trình duyệt chưa có khóa `fulfillops-theme` và hệ điều hành đang đặt chế độ `light` (hoặc `dark`).
    - **When** người dùng mở trang đăng nhập, sau đó bấm nút chuyển giao diện và tải lại trang.
    - **Then** lần mở đầu tiên `html[data-theme]` khớp màu hệ điều hành; sau khi bấm chuyển, `html[data-theme]` đổi sang chế độ còn lại, lưu vào `localStorage["fulfillops-theme"]` và giữ nguyên sau reload.
  - **`AC-V2-ADD02.2` (Chịu lỗi khi `localStorage` bị chặn):**
    - **Given** trình duyệt chặn quyền truy cập `window.localStorage` (ném `DOMException: SecurityError`).
    - **When** người dùng mở trang đăng nhập và bấm nút chuyển giao diện.
    - **Then** ứng dụng không crash, trang đăng nhập hiển thị đầy đủ và nút đổi giao diện vẫn đổi được `data-theme` trong phiên hiện tại.
  - **`AC-V2-ADD02.3` (Tương phản nút kho đang chọn & bố cục bảng nhập kết quả):**
    - **Given** `COORDINATOR` đang mở `/inventory` ở chế độ Sáng và chọn một kho, hoặc mở `/transport` xem vận đơn `HANDED_OVER`.
    - **When** con trỏ chuột đứng trên nút kho đang chọn (`.warehouse-chip.active:hover`) hoặc hiển thị biểu mẫu *Ghi kết quả giao hàng*.
    - **Then** nút kho đang chọn giữ nền đậm (`--brand-dark`) với chữ trắng đọc rõ ràng; tiêu đề và bảng *Ghi kết quả giao hàng* trải đủ 100% chiều rộng khung chi tiết.
- **Test Case & Cách kiểm chứng độc lập:**
  - *Test tự động:* Các ca `dark mode` và `Storage` trong [auth-ui.test.tsx](../../frontend/test/auth-ui.test.tsx).
  - *Kiểm chứng độc lập:* Chạy Playwright thật trên Google Chrome (`color_scheme="light"`, bấm chuyển Dark Mode + reload; tiêm `add_init_script` khóa `window.localStorage` ném `SecurityError`; chụp ảnh thực tế [giao-dien-kho-ton.png](minh-chung/giao-dien-kho-ton.png) kiểm nút kho active khi hover).
- **Implementation & Commit thực tế:**
  - Frontend: [theme.ts](../../frontend/src/shared/ui/theme.ts), [main.tsx](../../frontend/src/main.tsx), [App.tsx](../../frontend/src/app/App.tsx), [styles.css](../../frontend/src/styles.css) (`L73-L127`, `L1530-L1546`, `L1936-L1946`).
  - Commits: PR `#12` (`519c915`), `d155780`.
- **Tài liệu và sơ đồ bị ảnh hưởng:** [DOC-01 §1.5.1](01-business-requirements.md#151-phần-mở-rộng-v2-và-ranh-giới-tương-thích-lịch-sử-sau-bản-nộp-v1), [DOC-03 §2.1](03-non-functional-requirements.md#21-yêu-cầu-giao-diện-và-trải-nghiệm-người-dùng-v2--chế-độ-sáng--tối-bổ-trợ-nfr-12), [DOC-04 `TC-V2-01`](04-test-cases.md#tc-v2-01--chế-độ-sáng--tối-theo-hệ-điều-hành-lưu-bền-vững-và-chịu-lỗi-chặn-localstorage), [DOC-05 Mục 7](05-traceability-matrix.md#7-truy-vết-bổ-sung-bản-cải-tiến-v2), [kiem-thu-giao-dien-toi.md](kiem-thu-giao-dien-toi.md), [giao-dien-kho-ton.png](minh-chung/giao-dien-kho-ton.png). Không ảnh hưởng ERD, Use Case hay Sequence diagram nghiệp vụ.

---

## 3. Chi Tiết Đặc Tả Thay Đổi — Nhóm `MODIFIED`

### `DELTA-MOD-01` [`MODIFIED`] — Bắt buộc lý do sửa đơn hàng và bảo đảm `AuditLog.reason` ở xác nhận đơn, bàn giao và hàng hoàn

- **Trạng thái lịch sử SPEC:** **Sửa lỗi lệch `NFR-06` & đặc tả chi tiết bổ sung sau đối chiếu độc lập.** Quy tắc tổng quát về `AuditLog` có lý do đã tồn tại từ V1 ([DOC-03 `NFR-06`](03-non-functional-requirements.md), [DOC-01 `BR-09`](01-business-requirements.md)), nhưng hành vi cụ thể của `PATCH /api/orders/:id` (bắt buộc nhập `reason` trả `422`) và chuỗi lý do mặc định cho `ORDER_CONFIRMED`, `CARRIER_SHIPMENT_HANDED_OVER`, `RETURN_RECEIPT_CONFIRMED` được chuẩn hóa sau đối chiếu B4 (`PR #19`) và kiểm chứng độc lập (`d155780`).
- **Vấn đề / Hạn chế của V1 (`9b00c5f`):**
  1. Ở V1, `PATCH /api/orders/:id` cho phép sửa đơn nháp hoặc sửa thông tin nhận hàng sau xác nhận mà không cần gửi `reason`; `AuditLog` `ORDER_UPDATED`, `ORDER_CONFIRMED` và `CARRIER_SHIPMENT_HANDED_OVER` ghi `reason = null` (`0/6` sự kiện có lý do tại mốc kiểm tra `54d2151`).
  2. Trên `ReconciliationPage.tsx` (`UC-23`), khi nhân viên kho bấm *Xác nhận thực nhận*, giao diện không truyền trường `reason` cấp phiếu nên `AuditLog` `RETURN_RECEIPT_CONFIRMED` luôn có `reason = null`, đồng thời `reconciliation.integration.test.cjs` không có dòng kiểm tra bảng `audit_logs` (bỏ lọt lỗi nếu lệnh `writeAuditLog` bị xóa — đã chứng minh qua phép thử làm sai có kiểm soát Mutant M2).
- **Lý do cần cải tiến:** Bảo đảm người kiểm toán truy ngược được lý do thay đổi của mọi sự kiện nghiệp vụ chính trên vòng đời đơn hàng, bàn giao và hàng hoàn theo `BR-09` / `NFR-06`.
- **Yêu cầu được sửa đổi:**
  - `PATCH /api/orders/:id` bắt buộc có trường `reason` (chuỗi sau `trim()` dài `1..500` ký tự); thiếu, toàn khoảng trắng hoặc `> 500` ký tự bị từ chối bằng `422 VALIDATION_FAILED` và không thay đổi dữ liệu. Trên `OrdersPage.tsx`, tách riêng ô nhập lý do sửa vào hàng riêng dễ quan sát.
  - `POST /api/orders/:id/confirm` ghi `AuditLog(ORDER_CONFIRMED)` kèm lý do hệ thống ghi nhận kho giữ hàng (`Kho <warehouseId> đã giữ đủ hàng cho toàn bộ đơn.`).
  - `POST /api/carrier-demo/shipments/:id/handover` ghi `AuditLog(CARRIER_SHIPMENT_HANDED_OVER)` kèm lý do đối chiếu số dòng khớp phân bổ (`Kiểm đếm khớp số lượng phân bổ trên cả <N> dòng hàng.`), tách riêng với chứng cứ `evidence`.
  - `POST /api/reconciliation/returns` ghi `AuditLog(RETURN_RECEIPT_CONFIRMED)` với `input.reason ?? "Xác nhận thực nhận hàng hoàn tại kho gốc"`, bảo đảm cột `audit_logs.reason` không bao giờ `NULL` kể cả khi thao tác từ UI.
- **User Story / Use Case / Business Rule liên quan:** `PBI-05`, `PBI-07`, `PBI-08`; `UC-14`, `UC-21`, `UC-23`; `BR-09`; `AC-14.3`, `AC-21.1`, `AC-23.2`; `NFR-06`.
- **Acceptance Criteria (Given – When – Then):**
  - **`AC-V2-MOD01.1` (Bắt buộc lý do khi sửa đơn hàng):**
    - **Given** đơn hàng đang ở trạng thái `DRAFT` hoặc `CONFIRMED` chưa bàn giao và `COORDINATOR` gửi `PATCH /api/orders/:id` đúng `expected_version`.
    - **When** payload thiếu `reason`, chỉ chứa khoảng trắng `"   "`, hoặc dài `501` ký tự.
    - **Then** Backend trả `422 VALIDATION_FAILED`, giữ nguyên `version`, dữ liệu đơn hàng và không ghi thêm `AuditLog`.
  - **`AC-V2-MOD01.2` (Lưu lý do trên `ORDER_UPDATED`, `ORDER_CONFIRMED`, `CARRIER_SHIPMENT_HANDED_OVER`):**
    - **Given** `COORDINATOR` thực hiện sửa đơn hợp lệ kèm `reason`, xác nhận đơn chọn kho đủ hàng và xác nhận bàn giao nguyên lô khớp 100%.
    - **When** truy vấn bảng `audit_logs` theo `entity_id` của đơn hàng và vận đơn.
    - **Then** cả 3 hành động đều có `actor_id` đúng người thực hiện, `created_at` UTC và `reason` khác rỗng khớp nội dung thao tác.
  - **`AC-V2-MOD01.3` (Lưu lý do `AuditLog` hàng hoàn từ cả API lẫn UI):**
    - **Given** `WAREHOUSE_STAFF` đúng kho gốc xác nhận phiếu thực nhận hàng hoàn (dù truyền `reason` hay để trống như luồng UI).
    - **When** truy vấn `SELECT actor_id, reason FROM audit_logs WHERE action = 'RETURN_RECEIPT_CONFIRMED' AND entity_id = <delivery_attempt_id>`.
    - **Then** tồn tại bản ghi tương ứng với `actor_id` của nhân viên kho và `reason` khác rỗng (mặc định `"Xác nhận thực nhận hàng hoàn tại kho gốc"`).
- **Test Case & Cách kiểm chứng độc lập:**
  - *Test tự động:* `B14 NFR-06` trong [sprint3-handover-legacy.integration.test.cjs](../../backend/test/sprint3-handover-legacy.integration.test.cjs), `TC-054` trong [reconciliation.integration.test.cjs](../../backend/test/reconciliation.integration.test.cjs) (`L424-L432`), [orders.test.cjs](../../backend/test/orders.test.cjs), [order-workflow-ui.test.tsx](../../frontend/test/order-workflow-ui.test.tsx).
  - *Kiểm chứng độc lập:* Chạy E2E trình duyệt tạo phiếu hoàn từ UI `/control` rồi truy vấn trực tiếp bảng `audit_logs` trên PostgreSQL kiểm `reason IS NOT NULL`, đồng thời thử xóa `writeAuditLog("RETURN_RECEIPT_CONFIRMED")` trên bản sao để xác nhận `reconciliation.integration.test.cjs` báo FAIL ngay.
- **Implementation & Commit thực tế:**
  - Backend: [orders.validation.ts](../../backend/src/modules/orders/orders.validation.ts), [orders.service.ts](../../backend/src/modules/orders/orders.service.ts), [carrier-shipment.service.ts](../../backend/src/modules/transport/carrier-shipment.service.ts), [reconciliation.service.ts](../../backend/src/modules/reconciliation/reconciliation.service.ts) (`L496-L503`).
  - Frontend: [OrdersPage.tsx](../../frontend/src/features/orders/OrdersPage.tsx).
  - Commits: PR `#19` (`7d79216`), `979294b`, `17a9b74`, `d155780`.
- **Tài liệu và sơ đồ bị ảnh hưởng:** [DOC-02](02-functional-specification.md) (`UC-14`), [DOC-03](03-non-functional-requirements.md) (`NFR-06`), [doi-chieu-b.md](doi-chieu-b.md), [SPEC-005-api-contract.md](../specs/SPEC-005-api-contract.md). *(Ghi nhận trung thực còn lại: các hành động tạo mới ban đầu như `ORDER_CREATED`, `PRODUCT_CREATED`, `WAREHOUSE_CREATED`, `ADMIN_USER_CREATED`, `CARRIER_CREATED` vẫn ghi `actor_id` + `created_at` với `reason = null` vì không phải thao tác điều chỉnh/ngoại lệ).*

---

### `DELTA-MOD-02` [`MODIFIED`] — Lọc danh sách đơn theo tiến độ (`fulfillment_status`) & hạn giao ngày Việt Nam (`expected_delivery_at`), và khóa query lạ trên `/audit`

- **Trạng thái lịch sử SPEC:** **Sửa lỗi & bổ sung hợp đồng API sau đối chiếu V1 (`PR #19`).** Nhu cầu lọc tiến độ và hạn giao đã có ở mức tổng quan trong `DOC-02` (`UC-13`) và `TC-029`, nhưng hợp đồng tham số `expected_delivery_at=YYYY-MM-DD` theo `UTC+07:00`, thứ tự ưu tiên trạng thái suy diễn `CLOSED_SHORT` / đa SKU và ràng buộc `GET /api/orders/:id/audit` được chốt và cập nhật đồng thời trong `PR #19` (`7d79216`).
- **Vấn đề / Hạn chế của V1 (`9b00c5f`):**
  1. `GET /api/orders` trả lỗi `400` khi truyền `fulfillment_status` hoặc `expected_delivery_at`; người điều phối không lọc được đơn theo kết quả thực hiện hay theo ngày hạn giao.
  2. API tiến độ đơn cũ thiếu các chỉ số đối chiếu chi tiết theo từng mặt hàng (`returned_total_quantity`, `lost_quantity`, `outside_warehouse_quantity`, `supplemental_in_process_quantity`) và chưa đưa `CLOSED_SHORT` lên trước `DELIVERED` trong phép suy diễn trạng thái.
  3. `GET /api/orders/:id/audit` tái sử dụng hàm kiểm query của danh sách đơn nên chấp nhận nhầm `fulfillment_status` / `expected_delivery_at` thay vì từ chối `400`.
- **Lý do cần cải tiến:** Bảo đảm `UC-13` / `TC-029` hoạt động chính xác cho đơn nhiều SKU, nhiều lô (kể cả lô bù đã hủy hoặc đơn đóng thiếu có hàng mất) và tránh lệch ngày ở khung giờ `00:00–06:59` sáng giờ Việt Nam (`UTC+07:00`).
- **Yêu cầu được sửa đổi:**
  - Bổ sung tham số truy vấn cho `GET /api/orders` (chỉ dành cho `COORDINATOR`; `WAREHOUSE_STAFF` truyền vào nhận `403 FORBIDDEN`):
    - `fulfillment_status` ∈ `{CANCELLED, CLOSED_SHORT, DELIVERED, IN_TRANSIT, PARTIALLY_DELIVERED, EXCEPTION, READY_FOR_TRANSPORT, PREPARING, UNALLOCATED}`, tính từ dữ liệu nguồn theo cùng hàm `fulfillmentStatus()` trước khi phân trang (quét theo lô 250 bản ghi để kiểm soát bộ nhớ).
    - `expected_delivery_at` định dạng lịch hợp lệ `YYYY-MM-DD`, quy đổi sang cửa sổ `[YYYY-MM-DDT00:00:00+07:00, +24h)` UTC; khi lọc theo ngày sẽ loại trừ đơn có `expected_delivery_at = NULL`.
  - Hợp nhất công thức suy diễn trạng thái trong `fulfillment-status.ts`: sau `CANCELLED`, xét `closedShortAt` → `CLOSED_SHORT` trước khi xét `DELIVERED`; `IN_TRANSIT` nhận cả vận đơn đối tác `HANDED_OVER` kể cả đã giao một phần.
  - Khóa `GET /api/orders/:id/audit` chỉ chấp nhận `page` và `page_size`; truyền `status`, `fulfillment_status` hay `expected_delivery_at` trả `400 INVALID_QUERY`.
  - Đồng bộ mô tả đầu trang `/orders` cho vai trò `WAREHOUSE_STAFF` (`OrdersPage.tsx:450`) thành `"Tra cứu thông tin đơn hàng tối thiểu thuộc kho được phân công (chỉ đọc, ẩn giá tiền và thông tin khách hàng)."` để khớp đúng quyền hạn `AC-13.2` (không mở rộng quyền sang `availability`).
- **User Story / Use Case / Business Rule liên quan:** `PBI-04`, `PBI-08`; `UC-13`; `BR-02`, `BR-23`, `BR-24`; `AC-13.1`, `AC-13.2`; `NFR-09`; `TC-029`.
- **Acceptance Criteria (Given – When – Then):**
  - **`AC-V2-MOD02.1` (Lọc biên ngày Việt Nam `UTC+07:00`):**
    - **Given** có Đơn A với `expected_delivery_at = 2026-12-25T16:30:00Z` (`23:30` ngày `25/12` giờ VN), Đơn B với `2026-12-25T17:30:00Z` (`00:30` ngày `26/12` giờ VN) và Đơn C có `expected_delivery_at = null`.
    - **When** `COORDINATOR` gọi `GET /api/orders?expected_delivery_at=2026-12-25` rồi `2026-12-26`, và thử ngày không tồn tại `2030-02-30`.
    - **Then** ngày `25/12` chỉ trả Đơn A, ngày `26/12` chỉ trả Đơn B (cả hai đều loại Đơn C); ngày `2030-02-30` trả `400 INVALID_QUERY`.
  - **`AC-V2-MOD02.2` (Lọc `fulfillment_status` trước phân trang & quyền truy cập):**
    - **Given** cùng một lô nhập có 2 đơn `IN_TRANSIT` và 1 đơn `DELIVERED`.
    - **When** `COORDINATOR` gọi `GET /api/orders?fulfillment_status=IN_TRANSIT&page_size=1&page=1` và `page=2`; `WAREHOUSE_STAFF` gọi `GET /api/orders?fulfillment_status=DELIVERED`.
    - **Then** `COORDINATOR` nhận `pagination.total_items = 2` và hai trang không trùng/sót đơn; `WAREHOUSE_STAFF` nhận `403 FORBIDDEN`.
  - **`AC-V2-MOD02.3` (Tiến độ đơn đa SKU / đóng thiếu & chặn query lạ trên `/audit`):**
    - **Given** đơn đặt `5`, giao `3`, hoàn tốt `1`, mất `1` đã đóng thiếu (`CLOSED_SHORT`).
    - **When** `COORDINATOR` gọi `GET /api/transport/orders/:id/progress` và gọi `GET /api/orders/:id/audit?fulfillment_status=DELIVERED`.
    - **Then** tiến độ trả `fulfillment_status = CLOSED_SHORT` cùng đủ chỉ số `[ordered=5, delivered=3, missing=2, returned=1, lost=1, outside=0]` khớp với đối soát; endpoint `/audit` trả `400 INVALID_QUERY`.
- **Test Case & Cách kiểm chứng độc lập:**
  - *Test tự động:* `B14 TC-029` và `"Lịch sử đơn chỉ nhận page và page_size"` trong [reconciliation.integration.test.cjs](../../backend/test/reconciliation.integration.test.cjs) (`L640-L707`), [order-workflow-ui.test.tsx](../../frontend/test/order-workflow-ui.test.tsx) (gồm regression RED→GREEN cho mô tả quyền `WAREHOUSE_STAFF` tại `OrdersPage.tsx:450`), [orders-api.test.ts](../../frontend/test/orders-api.test.ts).
  - *Kiểm chứng độc lập:* Thử 2 đơn sát mốc `16:30Z` vs `17:30Z` và đơn 2 SKU (`1+1`, giao `1/1` & `0/1`) trong kịch bản độc lập `verify_independent_matrix.mjs` (`Case 4.4`).
- **Implementation & Commit thực tế:**
  - Backend: [fulfillment-status.ts](../../backend/src/modules/orders/fulfillment-status.ts), [orders.service.ts](../../backend/src/modules/orders/orders.service.ts), [orders.validation.ts](../../backend/src/modules/orders/orders.validation.ts), [transport.service.ts](../../backend/src/modules/transport/transport.service.ts).
  - Frontend: [OrdersPage.tsx](../../frontend/src/features/orders/OrdersPage.tsx), [orders-api.ts](../../frontend/src/features/orders/orders-api.ts).
  - Commit: PR `#19` (`7d79216`).
- **Tài liệu và sơ đồ bị ảnh hưởng:** [DOC-02](02-functional-specification.md) (`UC-13`), [DOC-04](04-test-cases.md) (`TC-029`), [SPEC-005-transport.md](../specs/SPEC-005-transport.md) (`BR-039`), [SPEC-005-api-contract.md](../specs/SPEC-005-api-contract.md), [doi-chieu-b.md](doi-chieu-b.md).

---

### `DELTA-MOD-03` [`MODIFIED`] — Lọc lịch sử biến động tồn kho theo loại & khoảng ngày Việt Nam, tách cột số dư và xử lý lỗi bộ lọc (`UC-10`)

- **Trạng thái lịch sử SPEC:** **Cập nhật đặc tả song song cùng triển khai tại PR `#11` (`57a5b56`).**
- **Vấn đề / Hạn chế của V1 (`9b00c5f`):** Màn hình lịch sử biến động tồn kho ở V1 chưa hỗ trợ đầy đủ bộ lọc theo 6 loại biến động kết hợp khoảng ngày giờ Việt Nam, khó phân biệt nhanh thay đổi tồn thực tế với tồn đang giữ, và khi bộ lọc gặp lỗi 500 hoặc đổi sản phẩm đang có lựa chọn chưa áp dụng dễ hiển thị nhầm dữ liệu cũ.
- **Lý do cần cải tiến:** Giúp `COORDINATOR` đối soát tức thời từng lần `INIT`, `ADJUST`, `RESERVE`, `RELEASE`, `DEDUCT`, `RETURN` cho một cặp `(Kho, Sản phẩm)` mà không bị sai lệch biên ngày UTC/VN hay nhầm số dư cũ khi API lỗi.
- **Yêu cầu được sửa đổi:**
  - Cho phép lọc `GET /api/warehouses/:warehouseId/inventory/:productId/movements` theo `movement_type` (1 trong 6 loại) và khoảng ngày Việt Nam (quy đổi sang 2 mốc biên UTC tròn hai đầu ngày), phân trang 20 bản ghi/trang, mới nhất trước.
  - Hiển thị tách biệt số `trước / thay đổi / sau` cho cả **tồn thực tế** và **tồn đang giữ** kèm người thực hiện, thời điểm, lý do và mã tham chiếu nguồn.
  - Khi đổi sản phẩm hoặc yêu cầu tải lịch sử trả lỗi (ví dụ HTTP 500), ẩn ngay dữ liệu và phân trang cũ để tránh đọc nhầm.
- **User Story / Use Case / Business Rule liên quan:** `PBI-03`; `UC-10`; `BR-02`, `BR-09`; `AC-10.1`, `AC-10.2`; `NFR-06`, `NFR-09`; `TC-024`.
- **Acceptance Criteria (Given – When – Then):**
  - **`AC-V2-MOD03.1` (Đủ 6 loại biến động & hai biên ngày Việt Nam):**
    - **Given** một cặp `(Kho, Sản phẩm)` có đủ 6 loại biến động và 21 bản ghi `ADJUST` trong cùng ngày Việt Nam cùng bản ghi nằm ngoài hai biên ngày.
    - **When** `COORDINATOR` lọc theo từng loại và theo khoảng ngày Việt Nam.
    - **Then** kết quả trả đúng các bản ghi nằm trong hai biên ngày VN (API quy đổi UTC), sắp mới nhất trước, 21 bản ghi chia đúng 2 trang `20 + 1`, tách rõ số dư thực tế và số dư đang giữ.
  - **`AC-V2-MOD03.2` (Ẩn dữ liệu cũ khi lỗi lọc & khóa quyền):**
    - **Given** `COORDINATOR` đang xem trang lịch sử `RESERVE` rồi chuyển lọc sang `RELEASE` gặp lỗi HTTP 500; đồng thời `WAREHOUSE_STAFF` thử gọi endpoint lịch sử và `COORDINATOR` thử gửi `DELETE` lên lịch sử.
    - **When** các thao tác trên diễn ra.
    - **Then** giao diện xóa sạch bảng cũ và phân trang khi gặp 500 (không hiển thị nhầm dữ liệu `RESERVE`), cho phép thử lại thành công; `WAREHOUSE_STAFF` nhận `403`, thao tác sửa/xóa trả `404` và bảng `inventory_movements` không đổi.
- **Test Case & Cách kiểm chứng độc lập:**
  - *Test tự động:* `TC-024` trong [sprint3-catalog-extra.integration.test.cjs](../../backend/test/sprint3-catalog-extra.integration.test.cjs) và [catalog-inventory-ui.test.tsx](../../frontend/test/catalog-inventory-ui.test.tsx).
  - *Kiểm chứng độc lập:* Mở `/inventory` trên trình duyệt thật kiểm tra sổ tồn sau chuỗi `INIT → RESERVE → DEDUCT → RETURN → RESERVE → RELEASE` và đối chiếu trực tiếp bảng `inventory_movements` trên PostgreSQL.
- **Implementation & Commit thực tế:**
  - Frontend: [CatalogInventoryPage.tsx](../../frontend/src/features/catalog/CatalogInventoryPage.tsx), [catalog-api.ts](../../frontend/src/features/catalog/catalog-api.ts).
  - Commit: PR `#11` (`57a5b56`).
- **Tài liệu và sơ đồ bị ảnh hưởng:** [DOC-01](01-business-requirements.md) (`PBI-03`), [DOC-02](02-functional-specification.md) (`UC-10`), [DOC-04](04-test-cases.md) (`TC-024`), [DOC-05](05-traceability-matrix.md), [SPEC-002](../specs/SPEC-002-catalog-inventory.md).

---

### `DELTA-MOD-04` [`MODIFIED`] — Củng cố kiểm tra bất biến tại hàm dùng chung giữ tồn một kho (`reserveOrderAllocation`)

- **Trạng thái lịch sử SPEC:** **Củng cố kỹ thuật dựa trên `BR-12`, `BR-13`, `UC-16` đã khóa từ V1**; tài liệu phân tích kỹ thuật [tv6-uc16-24-25-allocation-reconciliation.md](../specs/tv6-uc16-24-25-allocation-reconciliation.md) được bổ sung kèm PR `#10` (`550fe91`).
- **Vấn đề / Hạn chế của V1 (`9b00c5f`):** Ở V1, hàm dùng chung `reserveOrderAllocation` (được gọi bởi cả `confirmOrder`, `reallocateOrder` và `supplement`) chưa tự chặn đầu vào `items` rỗng, số lượng `<= 0` / không nguyên, và khi danh sách đầu vào chứa trùng `productId` thì kiểm tra tồn dựa trên snapshot `reservedQuantity` ban đầu thay vì cộng dồn `runningReserved` và chưa khử trùng khi đếm sản phẩm `active`.
- **Lý do cần cải tiến:** Bảo vệ bất biến `0 <= reserved_quantity <= quantity` ngay tại hàm lõi giao dịch theo nguyên tắc phòng thủ sâu (defense-in-depth), bất kể caller nào gọi vào.
- **Yêu cầu được sửa đổi:**
  - Từ chối ngay bằng `400 VALIDATION_ERROR` nếu `items.length === 0` hoặc có dòng `!Number.isSafeInteger(quantity) || quantity <= 0`.
  - Khử trùng và sắp xếp `productIds` trước khi khóa dòng `FOR SHARE` / `FOR UPDATE` (ngăn deadlock khi nhiều giao dịch khóa ngược thứ tự sản phẩm).
  - Theo dõi `runningReserved` cộng dồn theo từng dòng để ghi chính xác `beforeReserved → afterReserved` trên từng bản ghi `InventoryMovement(RESERVE)` và chặn vượt tồn khả dụng.
- **User Story / Use Case / Business Rule liên quan:** `PBI-05`, `PBI-08`; `UC-16`, `UC-24`; `BR-07`, `BR-12`, `BR-13`; `AC-16.1`, `AC-16.2`, `AC-24.2`; `NFR-04`, `NFR-05`.
- **Acceptance Criteria (Given – When – Then):**
  - **`AC-V2-MOD04.1` (Chặn đầu vào không hợp lệ ở biên hàm lõi):**
    - **Given** một giao dịch gọi `reserveOrderAllocation(tx, input)`.
    - **When** `input.items` là mảng rỗng `[]` hoặc chứa dòng có `quantity = 0`, `-1`, `1.5`.
    - **Then** hàm ném lỗi `400 VALIDATION_ERROR` trước khi khóa/ghi bất kỳ bảng nào.
  - **`AC-V2-MOD04.2` (Cộng dồn `runningReserved` và sắp xếp khóa chống deadlock):**
    - **Given** kho có `quantity = 10, reserved = 0` cho sản phẩm P và yêu cầu giữ nhiều dòng liên tiếp tham chiếu P với tổng `> 10` (hoặc `<= 10`).
    - **When** `reserveOrderAllocation` thực thi trong transaction.
    - **Then** danh sách `productIds` được khử trùng và sắp xếp tăng dần trước khi `FOR UPDATE`; nếu tổng vượt `10` ném `409 INSUFFICIENT_AVAILABLE_STOCK`; nếu hợp lệ ghi chuỗi `beforeReserved → afterReserved` cộng dồn chính xác.
- **Test Case & Cách kiểm chứng độc lập:**
  - *Test tự động:* 4 ca unit trong [reserve-order-allocation.test.cjs](../../backend/test/reserve-order-allocation.test.cjs), cộng thêm ca unit trong [orders.test.cjs](../../backend/test/orders.test.cjs) và [reconciliation.test.cjs](../../backend/test/reconciliation.test.cjs).
  - *Kiểm chứng độc lập:* Thử đơn 10 trên 2 kho `6 + 6` (`409`), đua tranh đồng thời 2 đơn `8` trên kho `10` (`[200, 409]`) và kích hoạt trigger lỗi giữa giao dịch `confirm` (rollback sạch 100%).
- **Implementation & Commit thực tế:**
  - Backend: [reserve-order-allocation.ts](../../backend/src/modules/fulfillment/reserve-order-allocation.ts).
  - Commit: PR `#10` (`550fe91`).
- **Tài liệu và sơ đồ bị ảnh hưởng:** [tv6-uc16-24-25-allocation-reconciliation.md](../specs/tv6-uc16-24-25-allocation-reconciliation.md), [phan-cong-va-doi-chieu-commit.md](phan-cong-va-doi-chieu-commit.md).

---

### `DELTA-MOD-05` [`MODIFIED`] — Bảo vệ mã đơn nhập tay (`UC-11`), tách lỗi lưu DB CSV khỏi lỗi dòng (`UC-12`, B3) và chuẩn hóa tệp CSV mẫu

- **Trạng thái lịch sử SPEC:** **Đặc tả bổ sung sau sửa lỗi thực thi V1** (`PR #15` `b66be39`, `PR #16` `a788df6`, `PR #19` `7d79216`).
- **Vấn đề / Hạn chế của V1 (`9b00c5f`):**
  1. Khi mở biểu mẫu tạo đơn thủ công, nếu `COORDINATOR` tự gõ mã đơn trước khi phản hồi `GET /api/orders/suggest-code` trở về (hoặc đóng/mở lại form), phản hồi đến muộn ghi đè mất mã đơn người dùng vừa nhập.
  2. Khi nhập CSV gặp lỗi lưu trữ DB ở đơn thứ hai (HTTP `500`), giao diện cũ hiển thị thẳng chuỗi `message` lỗi nội bộ từ server thay vì tách bạch lỗi hệ thống cần thử lại (kèm mã tra cứu `X-Request-Id`) với lỗi dữ liệu theo dòng (`422`).
  3. Tệp mẫu `docs/mau/order_import.csv` ở V1 dùng mã sản phẩm `ao-lan01` không tồn tại trong dữ liệu seed (`prisma:seed:catalog`), khiến người dùng mới tải tệp mẫu lên bị từ chối ngay (`422`).
- **Lý do cần cải tiến:** Tránh mất dữ liệu người dùng đang nhập, không phản chiếu thông điệp lỗi nội bộ ra UI (`NFR-01`, `NFR-04`) và bảo đảm người mới dựng hệ thống từ `README.md` có thể nhập thành công tệp CSV mẫu ngay lần đầu.
- **Yêu cầu được sửa đổi:**
  - Phản hồi gợi ý mã đơn chỉ được điền khi form còn mở ở cùng phiên mở và người dùng chưa chỉnh tay ô mã đơn.
  - Khi nhập CSV gặp lỗi lưu trữ DB giữa lô, giao dịch rollback toàn bộ (`0` đơn, `0` dòng hàng, `0` audit), API trả `500` với `details = []` kèm `X-Request-Id` không lộ thông tin DB; UI hiển thị hướng dẫn thử lại kèm mã tra cứu, không bịa số dòng sai.
  - `docs/mau/order_import.csv` sử dụng mã sản phẩm khớp với `prisma:seed:catalog` (`sp-keyboard-k2`, `sp-mouse-mx3`).
- **User Story / Use Case / Business Rule liên quan:** `PBI-04`; `UC-11`, `UC-12`; `BR-10`, `BR-11`; `AC-11.1`, `AC-12.1`, `AC-12.2`; `NFR-01`, `NFR-04`; `TC-027`, `TC-028`.
- **Acceptance Criteria (Given – When – Then):**
  - **`AC-V2-MOD05.1` (Không ghi đè mã đơn nhập tay khi `suggest-code` về muộn):**
    - **Given** `COORDINATOR` mở form *Tạo đơn thủ công* khi `GET /api/orders/suggest-code` đang chờ phản hồi.
    - **When** người dùng tự nhập `DH-TAY-01` (hoặc đóng rồi mở lại form), sau đó phản hồi `suggest-code` cũ mới trả về.
    - **Then** ô mã đơn vẫn giữ nguyên `DH-TAY-01` (hoặc giá trị của lần mở form mới nhất), không bị phản hồi cũ ghi đè.
  - **`AC-V2-MOD05.2` (Rollback và ẩn chi tiết nội bộ khi lỗi lưu DB giữa lô CSV):**
    - **Given** file CSV 2 đơn hợp lệ nhưng DB phát sinh lỗi khi ghi đơn thứ 2.
    - **When** `COORDINATOR` gửi `POST /api/order-imports/csv`.
    - **Then** Backend rollback sạch cả đơn 1 (`0` orders, `0` order_items, `0` audit_logs), trả HTTP `500` không chứa thông tin kết nối DB; UI hướng dẫn thử lại kèm mã tra cứu `X-Request-Id` nếu có.
  - **`AC-V2-MOD05.3` (Tệp mẫu `docs/mau/order_import.csv` nhập thành công sau seed chuẩn):**
    - **Given** cơ sở dữ liệu sạch vừa chạy xong `prisma:migrate:deploy`, `prisma:seed`, `prisma:seed:catalog`.
    - **When** `COORDINATOR` tải nguyên văn `docs/mau/order_import.csv` lên `/imports`.
    - **Then** hệ thống tạo thành công 2 đơn nháp (`dh001`, `dh002`) gắn cùng `import_batch_id` (`201 Created`).
- **Test Case & Cách kiểm chứng độc lập:**
  - *Test tự động:* [sprint3-orders.integration.test.cjs](../../backend/test/sprint3-orders.integration.test.cjs) (`TC-V2-02` qua HTTP + PostgreSQL), [order-workflow-ui.test.tsx](../../frontend/test/order-workflow-ui.test.tsx) (`B14 TC-028` và 5 ca `suggest-code` đến muộn), [sprint3-handover-legacy.integration.test.cjs](../../backend/test/sprint3-handover-legacy.integration.test.cjs) (`B14 TC-028`).
  - *Kiểm chứng độc lập:* Cài trigger PostgreSQL chặn `INSERT` đơn thứ 2 trong `verify_independent_matrix.mjs` (`Case 4.3`), kiểm tra `500` + `0` đơn lưu; kiểm tra mã sản phẩm trong `docs/mau/order_import.csv` đối chiếu bảng `products` sau seed.
- **Implementation & Commit thực tế:**
  - Frontend: [OrdersPage.tsx](../../frontend/src/features/orders/OrdersPage.tsx).
  - Dữ liệu mẫu: [order_import.csv](../mau/order_import.csv).
  - Commits: PR `#15` (`b66be39`), PR `#16` (`a788df6`), PR `#19` (`7d79216`).
- **Tài liệu và sơ đồ bị ảnh hưởng:** [DOC-02](02-functional-specification.md) (`UC-11`, `UC-12`), [DOC-04](04-test-cases.md) (`TC-028`, `TC-V2-02`), [DOC-05](05-traceability-matrix.md) (Mục 7), [DOC-06](06-system-design.md) (`§1.1.1`, `§1.1.3`, `§5`), [SPEC-003](../specs/SPEC-003-orders-csv-availability.md), [doi-chieu-b.md](doi-chieu-b.md).

---

### `DELTA-MOD-06` [`MODIFIED`] — Hiệu chỉnh đặc tả `Origin` vs `CSRF` khi đăng nhập (`UC-01`, B2), số dư `TC-037` và bổ sung test hoàn hỗn hợp (`TC-054`)

- **Trạng thái lịch sử SPEC:** **Hiệu chỉnh mâu thuẫn nội bộ của tài liệu V1 và tăng độ phủ kiểm thử** (`PR #13` `6b37b92`, `PR #17` `480e38f`, `PR #19` `7d79216`). Hành vi code đăng nhập và nhận hoàn hỗn hợp đã đúng từ V1, nhưng văn bản V1 mô tả chưa chính xác hoặc thiếu ca kiểm thử tự động tương ứng.
- **Vấn đề / Hạn chế của V1 (`9b00c5f`):**
  1. `DOC-02` dòng 85 ở V1 gộp cả bước đăng nhập (`POST /api/auth/login`) vào nhóm yêu cầu CSRF, mâu thuẫn với `SPEC-001` và thực tế kỹ thuật (người dùng chưa đăng nhập thì chưa được cấp token CSRF gắn phiên).
  2. Mô tả `TC-037` trong `DOC-04` V1 gộp chung một mức tồn cho cả đổi kho thất bại trước bàn giao lẫn sau bàn giao, gây mâu thuẫn với `TC-049` (sau bàn giao tồn đã trừ từ `100/10/90` về `90/0/90`).
  3. Bộ test tích hợp V1 chưa có ca tự động kiểm chứng trực tiếp một dòng hàng hoàn nhận hỗn hợp vừa hàng tốt vừa hàng hỏng (`1 tốt + 1 hỏng` sau đợt `2 tốt`).
- **Lý do cần cải tiến:** Xóa mâu thuẫn giữa các tài liệu đặc tả để người đọc độc lập suy ra được đúng một kỳ vọng thống nhất (Câu hỏi 1) và tăng khả năng phát hiện lỗi cộng nhầm hàng hỏng vào tồn kho (Câu hỏi 4).
- **Yêu cầu được sửa đổi:**
  - Chốt lại trong `DOC-02` (`UC-01`) & `TC-004`: `POST /api/auth/login` kiểm `Origin` trước khi cấp phiên (thiếu/sai `Origin` trả `400`, đúng `Origin` trả `200` dù chưa có CSRF); mọi yêu cầu ghi sau khi có phiên (tạo đơn, đăng xuất...) bắt buộc đủ cả `Origin` và `X-CSRF-Token` (thiếu từng header trả `403`).
  - Chốt lại trong `DOC-04` (`TC-037`): các ca từ chối đổi kho trước bàn giao (kho thiếu hàng, kho ngừng hoạt động) giữ nguyên `100 / giữ 10 / khả dụng 90, DEDUCT = 0`; ca từ chối đổi kho sau bàn giao giữ nguyên `90 / giữ 0 / khả dụng 90, DEDUCT = 1`.
  - Bổ sung ca tích hợp `TC-054` trên PostgreSQL kiểm nhận hoàn hỗn hợp trên cùng 1 dòng (sau bàn giao 10 từ kho 100 → giao 6 → hoàn đợt 1 `2 tốt` → hoàn đợt 2 `1 tốt + 1 hỏng` ⇒ tồn cuối bắt buộc `93`, không phải `94`).
- **User Story / Use Case / Business Rule liên quan:** `UC-01`, `UC-16`, `UC-21`, `UC-23`; `BR-01`, `BR-15`, `BR-22`; `AC-01.4`, `AC-16.3`, `AC-16.4`, `AC-23.2`; `NFR-02`; `TC-004`, `TC-037`, `TC-049`, `TC-054`.
- **Acceptance Criteria (Given – When – Then):**
  - **`AC-V2-MOD06.1` (Ranh giới `Origin` trước phiên và `Origin + CSRF` sau phiên):**
    - **Given** người dùng chưa có phiên và chưa có cookie CSRF.
    - **When** gửi `POST /api/auth/login` thiếu `Origin`, rồi gửi lại đủ `Origin`; sau đó dùng phiên vừa cấp gửi `POST /api/orders` và `POST /api/auth/logout` thiếu từng header `Origin` hoặc `X-CSRF-Token`.
    - **Then** đăng nhập thiếu `Origin` trả `400`, đủ `Origin` trả `200` cấp phiên; 4 lần gọi ghi thiếu từng header đều trả `403`; đăng xuất đủ header trả `204` và dùng lại cookie cũ trả `401`.
  - **`AC-V2-MOD06.2` (Nhận hoàn hỗn hợp tốt + hỏng trên cùng một dòng):**
    - **Given** kho có `100`, đơn đặt `10` đã bàn giao (`90 / giữ 0`), giao khách `6/10` (`PARTIAL`), đợt hoàn 1 nhận `2 tốt` (`92`).
    - **When** `WAREHOUSE_STAFF` kho gốc ghi đợt hoàn 2 gồm `1 tốt` và `1 hỏng` kèm lý do `"Vỡ bao bì"`.
    - **Then** `inventories.quantity` tăng đúng `+1` lên **`93`** (tuyệt đối không cộng `1` hỏng), ghi 2 dòng `InventoryMovement(RETURN)` với `delta_on_hand = +2` và `+1`, và màn hình đối soát tách rõ `returned_eligible_quantity = 3`, `returned_damaged_quantity = 1`, `outside_warehouse_quantity = 0`.
- **Test Case & Cách kiểm chứng độc lập:**
  - *Test tự động:* `B14 TC-004` trong [sprint3-session.integration.test.cjs](../../backend/test/sprint3-session.integration.test.cjs), `B14 TC-037` trong [sprint3-handover-legacy.integration.test.cjs](../../backend/test/sprint3-handover-legacy.integration.test.cjs), `TC-054: mixed-condition return` trong [reconciliation.integration.test.cjs](../../backend/test/reconciliation.integration.test.cjs) (`L370-L432`).
  - *Kiểm chứng độc lập:* Thử làm sai có kiểm soát **Mutant M1** (cộng cả `damaged_quantity` vào tồn) trên bản sao tách biệt cho thấy ca `TC-054` này báo FAIL ngay lập tức (`94 !== 93`).
- **Implementation & Commit thực tế:**
  - Tests & Docs: [sprint3-session.integration.test.cjs](../../backend/test/sprint3-session.integration.test.cjs), [sprint3-handover-legacy.integration.test.cjs](../../backend/test/sprint3-handover-legacy.integration.test.cjs), [reconciliation.integration.test.cjs](../../backend/test/reconciliation.integration.test.cjs).
  - Commits: PR `#13` (`6b37b92`), PR `#17` (`480e38f`), PR `#19` (`7d79216`).
- **Tài liệu và sơ đồ bị ảnh hưởng:** [DOC-02](02-functional-specification.md) (`UC-01`), [DOC-04](04-test-cases.md) (`TC-004`, `TC-037`, `TC-054`), [DOC-05](05-traceability-matrix.md) (bổ sung liên kết `UC-07` cho `TC-023/049/054` và `NFR-04/05` cho `TC-035`), [doi-chieu-b.md](doi-chieu-b.md).

---

## 4. Chi Tiết Đặc Tả Thay Đổi — Nhóm `REMOVED`

### `DELTA-REM-01` [`REMOVED`] — Loại bỏ trường hợp đồng thừa `daily_lot_limit` khỏi `GET /api/carrier-demo/carriers/eligible`

- **Trạng thái lịch sử SPEC:** **Gỡ bỏ tàn dư hợp đồng cũ để khớp hoàn toàn `BR-04` / `AC-04.1` của V1 (`d155780`).** Phát hiện trong lượt nghiệm thu độc lập V2.
- **Vấn đề / Hạn chế của V1 (`9b00c5f`):** Dù `DOC-01` `BR-04` và `UC-04` đã loại bỏ khái niệm giới hạn lô mỗi ngày (`daily_lot_limit`) và `POST/PATCH /api/admin/carriers` đã chặn/ẩn trường này, hàm `carrierSummary()` trong `carrier-shipment.service.ts` vẫn trả về `"daily_lot_limit": null` trong mỗi phần tử của `GET /api/carrier-demo/carriers/eligible`.
- **Lý do cần loại bỏ:** Giữ hợp đồng API đối tác vận chuyển nhất quán hoàn toàn với `BR-04` và tránh gây hiểu nhầm rằng hệ thống vẫn đang áp hạn mức lô/ngày.
- **Yêu cầu được loại bỏ:** Xóa trường `daily_lot_limit` khỏi DTO phản hồi `carrierSummary()` ở Backend và interface TypeScript `CarrierChoice` ở Frontend. *(Giữ nguyên cột nullable `carriers.daily_lot_limit` trong schema PostgreSQL để bảo toàn tương thích 9 bản migration lịch sử theo `NFR-10`, luôn ghi giá trị `NULL` cho mọi đối tác mới).*
- **User Story / Use Case / Business Rule liên quan:** `PBI-02`, `PBI-07`; `UC-04`, `UC-20`; `BR-04`; `AC-04.1`; `TC-012`.
- **Acceptance Criteria (Given – When – Then):**
  - **`AC-V2-REM01.1` (Không còn `daily_lot_limit` trong cả quản trị lẫn chọn đối tác vận đơn):**
    - **Given** `ADMIN` vừa tạo đối tác vận chuyển mới qua `POST /api/admin/carriers`.
    - **When** `COORDINATOR` gọi `GET /api/carrier-demo/carriers/eligible?handover_due_at=<ISO-8601>`.
    - **Then** đối tượng đối tác trả về **không chứa khóa `daily_lot_limit`** (`"daily_lot_limit" in entry === false`).
- **Test Case & Cách kiểm chứng độc lập:**
  - *Test tự động:* `UC-04` trong [sprint3-catalog-inventory-http.cjs](../../backend/test/sprint3-catalog-inventory-http.cjs) (`L60-L68`), [admin-carriers.test.cjs](../../backend/test/admin-carriers.test.cjs), [carrier-handover-ui.test.tsx](../../frontend/test/carrier-handover-ui.test.tsx).
  - *Kiểm chứng độc lập:* Gọi `GET /api/carrier-demo/carriers/eligible?handover_due_at=...` và xác nhận JSON phản hồi không có thuộc tính `daily_lot_limit`.
- **Implementation & Commit thực tế:**
  - Backend & Frontend: [carrier-shipment.service.ts](../../backend/src/modules/transport/carrier-shipment.service.ts) (`L68-L86`), [carrier-shipment-api.ts](../../frontend/src/features/transport/carrier-shipment-api.ts) (`L31-L41`).
  - Commit: `d155780`.
- **Tài liệu và sơ đồ bị ảnh hưởng:** [DOC-04](04-test-cases.md) (`TC-012`), [DOC-05](05-traceability-matrix.md). *(Lưu ý đối với sơ đồ lớp cũ trong gói nộp V1 `03_Thiet_ke_va_UML/Class/02-ban-giao.png`: hình cũ vẫn vẽ thuộc tính `Giới hạn lô mỗi ngày : Số nguyên` — không chỉnh sửa gói V1 mà ghi nhận thay đổi tại tài liệu Delta Spec V2 này).*

---

### `DELTA-REM-02` [`REMOVED`] — Dọn mã rác, thư mục cấu hình/workflow AI (`openspec/`) và phụ thuộc nhánh ngoài khỏi `main`

- **Trạng thái lịch sử SPEC:** **Làm sạch kho bàn giao & tài liệu vận hành trên `main`** (`PR #8` `7bd2fcd`, `d155780`), không làm thay đổi quy tắc nghiệp vụ của 25 UC.
- **Vấn đề / Hạn chế của V1 và giai đoạn trung gian V2:**
  1. PR `#2` (`9e4aa97`) đẩy nhầm 3 tệp C++ thử nghiệm (`backend/src/1`, `1.cpp`, `#include <iostream>.cpp`) vào repo nguồn.
  2. Kho mã còn tồn tại thư mục `openspec/` (gồm `openspec/config.yaml` chứa quy ước hướng dẫn cho AI) và câu nhắc `prompt AI` trong `docs/nghiep-vu-sprint-1.md`.
  3. Tài liệu trên `main` còn dẫn số liệu cũ `161/161` của nhánh `sprint-3`, thiếu biến môi trường tái hiện kiểm thử không cần Docker và dẫn lệnh `git show 70a1cbf...` trỏ tới nhánh ngoài chưa ghép `origin/qa/doi-chieu-sprint-3`.
- **Lý do cần loại bỏ:** Bảo đảm người nhận chỉ cần clone đúng nhánh `main` là có thể hiểu bài toán ngay từ `README.md`, tự chạy lại trọn bộ `214/214` bài kiểm thử mà không phụ thuộc nhánh ngoài hay tệp cấu hình nội bộ của công cụ AI.
- **Yêu cầu được loại bỏ / cập nhật:**
  - Xóa hoàn toàn 3 tệp C++ rác (`PR #8`).
  - Xóa hoàn toàn thư mục `openspec/`, liên kết tới `openspec/` trong `docs/specs/README.md` và cụm từ `hay prompt AI` trong `docs/nghiep-vu-sprint-1.md`.
  - Gỡ lệnh bắt buộc chạy `git show 70a1cbf...` trong `docs/sprint-3/doi-chieu-b.md`, thay bằng liên kết sang khối lệnh tự chứa trên `main` tại `ket-qua-kiem-thu-tich-hop.md` Mục 4; viết lại `README.md` ưu tiên mô tả bài toán, giải pháp, 3 vai trò, phạm vi và 2 ảnh giao diện thực tế trước phần triển khai.
- **Acceptance Criteria (Given – When – Then):**
  - **`AC-V2-REM02.1` (Kho `main` sạch & tự chứa):**
    - **Given** người kiểm tra thực hiện `git clone --single-branch -b main https://github.com/naclnacloh2o-blip/fulfillops.git`.
    - **When** kiểm tra cây thư mục và làm theo lệnh trong `README.md` + `ket-qua-kiem-thu-tich-hop.md` Mục 4.
    - **Then** không còn tệp C++ rác hay thư mục `openspec/`; `npm run check`, `npm run lint`, `npm run build`, `test:admin:integration` (`6/6`) và `npm run test:release` (`208/208`) đều đạt `214/214 PASS` mà không cần fetch bất kỳ nhánh phụ nào.
- **Implementation & Commit thực tế:** PR `#8` (`7bd2fcd`), `d155780`.
- **Tài liệu bị ảnh hưởng:** [README.md](../../README.md), [ket-qua-kiem-thu-tich-hop.md](ket-qua-kiem-thu-tich-hop.md), [doi-chieu-b.md](doi-chieu-b.md), [03-non-functional-requirements.md](03-non-functional-requirements.md), [04-test-cases.md](04-test-cases.md), [05-traceability-matrix.md](05-traceability-matrix.md), [docs/nghiep-vu-sprint-1.md](../nghiep-vu-sprint-1.md), [docs/specs/README.md](../specs/README.md).

---

## 5. Ma Trận Ảnh Hưởng Tới Tài Liệu & Sơ Đồ (Giữa V1 và V2)

| Tài liệu / Sơ đồ | Trạng thái ở V1 (`sprint-3` `9b00c5f`) | Trạng thái cập nhật ở V2 (`main`) | Ghi chú trung thực |
| :--- | :--- | :--- | :--- |
| `DOC-01` (`01-business-requirements.md`) | Khóa 25 UC, 24 BR, 8 PBI | Cập nhật `PBI-03`, thêm `§1.5.1` (ranh giới overlay V2 & luồng tương thích lịch sử `approve`/`trips*`), làm rõ `§1.6` và `§1.7` | Giữ nguyên 3 Sprint và 25 UC lõi; tách bạch `SPEC-006:FEAT-013` ≠ `FEAT-13`; ghi rõ `UC-026-A` chờ cô xác nhận phạm vi |
| `DOC-02` (`02-functional-specification.md`) | Đặc tả 25 UC | Hiệu chỉnh `UC-01`, `UC-10`, `UC-11` (`suggest-code`), `UC-12`, `UC-13`, `UC-14`, `UC-16` (nhánh tương thích đơn lịch sử) và bổ sung Mục 3 (`UC-026-A` overlay chỉ đọc + bảng phân loại đủ 7 quy tắc `AlertsService`) | Không hợp thức hóa lệch code; tách rõ luồng hiện hành, tương thích lịch sử (`NFR-10`) và overlay |
| `DOC-03` (`03-non-functional-requirements.md`) | 12 NFR, mốc `161` test | Đồng bộ `214` test, làm rõ `NFR-06`, bổ sung `§2.1` Chế độ Sáng/Tối (bổ trợ `NFR-12`) và bằng chứng `503` cho `NFR-11` | Đã đối chiếu cả JSDOM `4/4` lẫn Chrome thật |
| `DOC-04` (`04-test-cases.md`) | 60 TC, mốc `161` test | Giữ nguyên `TC-001..060` (hiệu chỉnh `TC-004`, `TC-024`, `TC-028`, `TC-029`, `TC-037`) và thêm Mục `2.8` gồm `TC-101-A`, `TC-V2-01..04` | Đưa `TC-101-A` làm nguồn hiện hành tại `DOC-04`; tích hợp `TC-V2-02`, `TC-V2-03` & toàn bộ regression `AlertsService` (`4/4`) vào `test:sprint3` |
| `DOC-05` (`05-traceability-matrix.md`) | Truy vết 25 UC / 60 TC | Đồng bộ `214` test (`203` hiện hành + `11` lịch sử), vá liên kết `UC-07` & `NFR-04/05`, thêm Mục 7 & Mục 8 | Phân tách rõ bằng chứng giả lập vs bằng chứng chạy thật |
| `DOC-06` (`06-system-design.md`) | Kiến trúc, ERD & Sequence | Cập nhật sơ đồ thành phần (`§1.1.1`), triển khai (`§1.1.2`), lớp (`§1.1.3`), Use Case overlay (`§2.1`), bảng trạng thái `ISSUED` (`§3.1`), bảng API (`§5`) và `§24-A` trỏ về `DOC-04 TC-101-A` | Giữ nguyên Target ERD lõi (`§4`), bảo đảm toàn bộ sơ đồ Mermaid thống nhất với văn bản và mã nguồn thực tế |
| Bộ 29 ảnh sơ đồ UML/ERD trong gói nộp V1 (`Ho_so_nop_Nhom_14/03_Thiet_ke_va_UML/`) | Đóng gói cố định trong V1 | **Giữ nguyên tuyệt đối, không sửa file V1** | Các khác biệt của V2 (`daily_lot_limit` đã gỡ khỏi `carriers/eligible`; overlay `UC-026-A`; đồng bộ sơ đồ Mermaid) được ghi nhận trong `DOC-06` và `DOC-07` |
