# Báo cáo nghiệm thu tích hợp Sprint 3 — FulfillOps (Nhóm 14)

Báo cáo này tổng hợp kết quả kiểm thử và nghiệm thu cho bản tích hợp hoàn chỉnh của **Sprint 3** (bao gồm toàn bộ nền tảng giao dịch tồn kho, đối soát hàng hoàn, [PR #6](https://github.com/naclnacloh2o-blip/fulfillops/pull/6) của Nguyễn Duy Anh và [PR #7](https://github.com/naclnacloh2o-blip/fulfillops/pull/7) của Trần Ngọc Giao).

---

## 1. Tổng hợp kết quả trên bản tích hợp cuối Sprint 3

Trên môi trường CI độc lập ([GitHub Actions run `49204716436`](https://github.com/naclnacloh2o-blip/fulfillops/actions/runs/49204716436), `.github/workflows/ci.yml` dùng PostgreSQL 16, Node.js 24.22.2; `compose.yaml` dùng PostgreSQL 17) và môi trường kiểm chứng local (PostgreSQL 16.14), toàn bộ cổng kiểm tra chất lượng đều đạt:

- **Kiểm tra tĩnh & bản dựng:** `npm run check` (TypeScript), `npm run lint` (ESLint), `npm run build` (NestJS + Vite) và `git diff --check` đều **PASS**.
- **Bộ kiểm thử tự động trên bản cải tiến V2 (214/214 bài PASS, 0 bài bị bỏ qua — gồm 203 bài phạm vi Sprint 3/V2 hiện hành và 11 bài lịch sử giữ nguyên trong `test:release`):**
  - `6/6` bài tích hợp HTTP Quản trị tài khoản & phiên (`test:admin:integration`).
  - `81/81` bài kiểm thử đơn vị Backend (`test:unit` — gồm `78` bài hiện hành và `3` bài lịch sử trong `control-ranking.test.cjs`).
  - `4/4` bài kiểm thử API client Frontend (`frontend/test/api.test.mjs`).
  - `65/65` bài kiểm thử TypeScript & giao diện React theo vai trò (`57` bài hiện hành gồm ca kết nối thật Vite → API → PostgreSQL, bộ lọc lịch sử kho, giao diện sáng/tối, mô tả chỉ đọc trang thông báo `App.tsx:95`, mô tả quyền chỉ đọc kho `WAREHOUSE_STAFF` trên `OrdersPage.tsx:450` và hồi quy `BUG-01`, `BUG-02`; cùng `8` bài lịch sử dùng `fetch` giả lập trên 2 component không gắn route: `4` bài trong `transport-ui.test.tsx` và `4` bài trong `control-ui.test.tsx`).
  - `58/58` bài kiểm thử tích hợp HTTP + PostgreSQL Sprint 3 (`test:sprint3` — đã bổ sung vòng đời `inactive` cho `TC-013`/`TC-018`, đối chiếu `AuditLog` hàng hoàn/đơn hàng, bộ lọc tiến độ/ngày Việt Nam, `4/4` ca `alert-inbox.integration.test.cjs` gồm regression `ORDER_DELIVERY_OVERDUE`, `DELIVERY_FAILED_OR_PARTIAL` bám `carrier_shipments` và `TRANSPORT_DATA_MISSING`, cùng `TC-V2-02` `suggest-code` và `TC-V2-03` giữ hàng đơn lịch sử).
- **Độ bao phủ ca kiểm thử đặc tả (`DOC-04`):** **59/59 ca kiểm thử nghiệp vụ lõi (`TC-001`–`TC-059`) đạt 100% (`PASS`)**; **1/60** ca phi chức năng tổng hợp (`TC-060`) đạt một phần; **5/5** ca đồng bộ V2 (`TC-101-A`, `TC-V2-01`–`TC-V2-04`) đạt. *(Lưu ý: 214 bài kiểm thử tự động trên V2 — mở rộng từ mốc nộp gốc 161 bài trên `sprint-3` — không quy đổi 1–1 với 60+5 ca đặc tả).*

---

## 2. Nghiệm thu hai Pull Request ghép cuối và 5 quyết định nghiệp vụ (`QD-01`..`QD-05`)

### 2.1. PR #7 — Chuyển giao nhiệm vụ kho có lý do (`UC-18`, `TC-042`)
- **Tác giả:** Trần Ngọc Giao (`93a3d45`, tích hợp tại `938e474`).
- **Hành vi đã xác minh:** Tách rõ hành động phân công lần đầu (`assign`) và chuyển giao người phụ trách (`transfer`). Điều phối viên bắt buộc chọn nhân viên khác đang hoạt động trong cùng kho và nhập lý do chuyển giao; hệ thống giữ nguyên trạng thái nhiệm vụ, bảo toàn lượng hàng đang giữ và ghi vết người giao/người nhận vào `AuditLog`.
- **Bằng chứng kiểm thử:** [sprint3-fulfillment.integration.test.cjs](../../backend/test/sprint3-fulfillment.integration.test.cjs) (`TC-042`: chuyển giao khi nhân viên cũ bị khóa giữa lúc đang soạn `IN_PROGRESS`), [sprint3-task-lifecycle.integration.test.cjs](../../backend/test/sprint3-task-lifecycle.integration.test.cjs) (`TC-040`–`TC-043`) và [fulfillment-ui.test.tsx](../../frontend/test/fulfillment-ui.test.tsx).

### 2.2. PR #6 — Cho phép sửa liên hệ đến trước lần bàn giao thành công đầu tiên (`QD-01`, `TC-035`)
- **Tác giả:** Nguyễn Duy Anh (`57bc007`, tích hợp tại `667aa0b`).
- **Hành vi đã xác minh:** Sau khi đơn đã `CONFIRMED`, điều phối viên vẫn được cập nhật số điện thoại và địa chỉ giao hàng nếu chưa có vận đơn nào chuyển sang `HANDED_OVER` (kể cả khi đang có vận đơn `DRAFT` hoặc vừa bị đối tác từ chối nhận). Danh mục mặt hàng, số lượng và đơn giá snapshot luôn bị khóa. Ngay sau lần bàn giao thành công đầu tiên, thao tác sửa liên hệ bị chặn cứng; hai yêu cầu cập nhật đồng thời cùng `version` chỉ một yêu cầu thành công.
- **Bằng chứng kiểm thử:** [sprint3-orders.integration.test.cjs](../../backend/test/sprint3-orders.integration.test.cjs), [sprint3-handover-legacy.integration.test.cjs](../../backend/test/sprint3-handover-legacy.integration.test.cjs) và [order-workflow-ui.test.tsx](../../frontend/test/order-workflow-ui.test.tsx).

### 2.3. Tổng hợp kiểm chứng `QD-02` đến `QD-05` và luồng trình duyệt thực tế

| Quyết định | Hành vi hệ thống đã kiểm chứng | Bằng chứng kiểm thử |
| --- | --- | --- |
| **`QD-02` · Chọn một kho đủ hàng (`UC-15/16`)** | Điều phối viên chủ động chọn 1 kho đang hoạt động đủ 100% các dòng hàng; không chia nhỏ đơn qua nhiều kho và không xếp hạng khoảng cách. Khi hai đơn cùng tranh lượng tồn cuối, `SELECT ... FOR UPDATE` bảo đảm chỉ một đơn xác nhận thành công, đơn còn lại giữ nguyên `DRAFT` với tồn giữ bằng `0`. | [sprint3-orders.integration.test.cjs](../../backend/test/sprint3-orders.integration.test.cjs) (`TC-031`, `TC-034`). |
| **`QD-03` · Hủy riêng lô giao bù (`UC-16/24`)** | Khi khách đổi ý trước khi bàn giao lô bù, điều phối viên hủy riêng lô bổ sung kèm lý do: hệ thống hủy nhiệm vụ và vận đơn nháp của lô bù, hoàn trả lượng đang giữ (`RELEASE`) đúng một lần, bảo toàn số đã giao và tồn thực tế. Đua tranh đồng thời giữa hủy bù và bàn giao chỉ cho phép một giao dịch thắng. | [reconciliation.integration.test.cjs](../../backend/test/reconciliation.integration.test.cjs), [reconciliation-ui.test.tsx](../../frontend/test/reconciliation-ui.test.tsx). |
| **`QD-04` · Điều kiện mở giao bù (`UC-23/24`)** | Chỉ kho xuất gốc được thực nhận hàng hoàn (phân loại tốt/hỏng có lý do, chống gửi lặp bằng `Idempotency-Key` + `payloadHash`). Chỉ hàng tốt mới cộng lại tồn bán được; phải thu hồi hết hàng ngoài kho (`outside_warehouse_quantity = 0`) mới được giữ tồn giao bù tại kho gốc. | [reconciliation.test.cjs](../../backend/test/reconciliation.test.cjs) (`TC-054`), [reconciliation.integration.test.cjs](../../backend/test/reconciliation.integration.test.cjs) (`TC-053/056/057`). |
| **`QD-05` · Đóng giao thiếu & hàng mất (`UC-25`)** | Đơn giao thiếu chỉ được đóng (`CLOSED_SHORT`) khi đã kết thúc mọi lô/vận đơn đang mở và tổng số lượng khai báo mất khớp chính xác phần hàng chưa thu hồi về kho theo từng dòng, kèm lý do và mã biên bản chứng cứ trong `AuditLog`. Hàng mất không cộng vào tồn kho. | [reconciliation.integration.test.cjs](../../backend/test/reconciliation.integration.test.cjs) (`TC-058/059`), kịch bản Chromium [sprint-3-ready.png](minh-chung/sprint-3-ready.png) & [sprint-3-closed-short.png](minh-chung/sprint-3-closed-short.png). |

---

## 3. Kiểm thử phi chức năng (NFR) & Tương thích dữ liệu lịch sử

| Hạng mục | Tiêu chuẩn (`DOC-03`) | Kết quả đo thực tế | Đánh giá |
| --- | --- | --- | --- |
| **Hiệu năng nhập CSV 5.000 dòng** | `<= 30 giây` (`NFR-07`, `TC-027/028`, `TC-060`) | Hoàn tất trong **1,99 s** trên local PostgreSQL 16.14 (`1.987 ms`) và **4,14 s** trên Docker PostgreSQL 17.11 (`4.138 ms`, dải đo trước đó `2,08–7,25 s`). | **PASS** |
| **Độ trễ kiểm tra khả năng đáp ứng** | `p95 <= 5 giây` (`NFR-07`, 12 kho × 24 dòng hàng, `TC-060`) | Đạt **`p95 = 10,0 ms`** trên local PostgreSQL 16.14 và **`16,9 ms`** trên Docker PostgreSQL 17.11 (30 yêu cầu HTTP liên tiếp, dải đo trước đó `8,5–42,9 ms`). | **PASS** |
| **Giới hạn tài nguyên CSV & BigInt** | `<= 5 MiB`, `<= 5.000` dòng, tối đa `100` lỗi (`NFR-08`, `TC-025/028/060`) | Kiểm chứng biên lỗi dòng, `has_more_errors`, tiền tệ `BigInt` (`9223372036854775807 × 2`) không tràn/sai số. | **PASS** |
| **Sẵn sàng dịch vụ & bảo mật thông tin lỗi** | `NFR-11` (`/api/health/database`, `TC-060`) | Trả `200 {"status":"ok"}` khi PostgreSQL thông suốt; khi dừng PostgreSQL thật (cả local PG16.14 lẫn `docker compose stop postgres` trên PG17.11 qua proxy `:5173` và trực tiếp `:3000`) trả **`503 {"code":"DATABASE_UNAVAILABLE","message":"Cơ sở dữ liệu chưa sẵn sàng.","details":[]}`** không lộ `DATABASE_URL` và tự phục hồi `200` khi bật lại DB; test runner khóa DB `fulfillops_test*` + host `localhost`/`127.0.0.1`. | **PASS** |
| **Nâng cấp 9 migration & bảo toàn dữ liệu cũ** | `NFR-10` (`migration-upgrade.integration.test.cjs`, `sprint3-handover-legacy.integration.test.cjs`, `TC-060`) | Cài đặt sạch đủ 9 migration trên fixture; lô `ISSUED` lịch sử đã có `DEDUCT` đi qua bàn giao mới không bị trừ tồn lần hai. *(Giới hạn: chạy trên fixture tổng hợp, chưa chạy trên bản sao DB vận hành thực).* | **PASS trên fixture** |
| **Chất lượng bản dựng & vận hành offline** | `NFR-12` (`check`/`lint`/`build`, `Simulator`, `TC-060`) | `check`, `lint` (`--max-warnings=0`), `build`, `git diff --check` đạt; mã nguồn ứng dụng (`frontend/src`, `backend/src/modules`) không gọi API/CDN ngoài. *(Giới hạn: chưa chạy kịch bản rút mạng cấp hệ điều hành -> `TC-060` kết luận **PASS một phần**).* | **PASS một phần** |

### 3.1. Rà soát 4 bài kiểm thử vận chuyển cũ & các bài lịch sử trong `test:release`

Để tuân thủ nguyên tắc **không xóa test và không sửa kỳ vọng chỉ để lấy kết quả xanh**, báo cáo ghi nhận minh bạch `11/214` bài kiểm thử trong `npm run test:release` đang kiểm tra các tệp nguồn lịch sử không còn gắn vào `App.tsx` hoặc `AppModule`:

- **4 bài kiểm thử vận chuyển cũ trong [frontend/test/transport-ui.test.tsx](../../frontend/test/transport-ui.test.tsx):** `TC-059` (lập chuyến nội bộ), `TC-060/062` (tạo xe & cập nhật hồ sơ tài xế), `TC-069/070` (sửa/ready/hủy chuyến) và `TC-059` (`DRIVER` bắt đầu/báo `PARTIAL`/hoàn tất chuyến). Các bài này đạt `4/4` vì import trực tiếp component lịch sử `TransportPage.tsx` (không được `App.tsx` gắn tại `/transport`) và giả lập toàn bộ `globalThis.fetch` — trên Backend thật, mọi route tạo xe/tài xế/lập chuyến đều trả `404` (`TC-V2-04`). Do đó `4` bài này **không được tính làm bằng chứng nghiệm thu nghiệp vụ vận đơn đối tác Sprint 3** (vận đơn đối tác được kiểm riêng bằng `carrier-handover-ui.test.tsx`, `carrier-shipment.test.cjs`, `sprint3-handover*.integration.test.cjs`).
- **7 bài lịch sử khác còn nằm trong `test:release`:** `4` bài trong [frontend/test/control-ui.test.tsx](../../frontend/test/control-ui.test.tsx) (mock `fetch` trên component lịch sử `ControlPage.tsx` không gắn route) và `3` bài unit trong [backend/test/control-ranking.test.cjs](../../backend/test/control-ranking.test.cjs).
- **10 tệp tích hợp lịch sử ngoài `test:sprint3`** (ví dụ `transport.integration.test.cjs`, `carrier-shipment.integration.test.cjs`, `control-alerts-dashboard.integration.test.cjs`, `control-recovery.integration.test.cjs`, `release-acceptance.integration.test.cjs`, `sprint1-http.integration.cjs`...) vẫn được lưu nguyên trạng làm hồ sơ thay đổi, không chạy trong `test:sprint3`.

---

## 4. Hướng dẫn tái lập kết quả kiểm thử trên máy Local (không cần Docker)

Chuẩn bị một cơ sở dữ liệu PostgreSQL thử nghiệm độc lập có tên bắt đầu bằng `fulfillops_test` (tuyệt đối không trỏ vào DB đang dùng để quay demo), thiết lập biến môi trường bảo vệ test runner (`NFR-11`), bật Backend + Frontend rồi chạy tuần tự:

```sh
export DATABASE_URL="postgresql://fulfillops:fulfillops_local@127.0.0.1:5432/fulfillops_test?schema=public"
export AUTH_TEST_DATABASE_URL="postgresql://fulfillops:fulfillops_local@127.0.0.1:5432/fulfillops_test"
export AUTH_TEST_BASE_URL="http://127.0.0.1:3000"
export AUTH_UI_REAL_BASE_URL="http://localhost:5173"
export AUTH_CSRF_SECRET="$(node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))")"
export AUTH_ALLOWED_ORIGINS="http://localhost:5173,http://127.0.0.1:5173"
export AUTH_COOKIE_SECURE="false"
export FULFILLOPS_DEMO_PASSWORD="FulfillOps-Demo-2026!"
export FULFILLOPS_TEST_ALLOW_WRITES="yes"

npm ci
npm run setup
npm run check
npm run lint
npm run build
npm run prisma:migrate:deploy --workspace=@fulfillops/backend
npm run prisma:seed --workspace=@fulfillops/backend
npm run prisma:seed:catalog --workspace=@fulfillops/backend
# Lưu ý: Không chạy admin:bootstrap trước test:admin:integration vì ca TC-008 tự kiểm tra khởi tạo ADMIN đầu tiên từ 0 tài khoản ADMIN.

# Bật Backend (:3000) và Vite (:5173) ở chế độ nền trước khi chạy bộ test tích hợp HTTP/UI
node backend/dist/src/main.js &
BE_PID=$!
npm --prefix frontend run dev -- --port 5173 &
FE_PID=$!

npm run test:admin:integration --workspace=@fulfillops/backend
npm run test:release

# (Tùy chọn) Chạy thêm kịch bản trình duyệt thật qua Vite -> NestJS -> PostgreSQL
python3 scripts/test-sprint3-integration-browser.py

kill "$FE_PID" "$BE_PID" 2>/dev/null || true
```

---

## 5. Kiểm chứng bổ sung bản cải tiến V2 trên môi trường cô lập

Bổ sung cho mốc `d155780` (`207/207`), bản hoàn thiện V2 chờ chốt (working tree sau `d155780`) đạt **214/214 PASS** (`6` Admin HTTP, `81` Backend Unit, `4` Frontend API, `65` Frontend TS/React, `58` Sprint 3 HTTP/PostgreSQL — `0` lỗi, `0` bỏ qua) độc lập trên **hai môi trường tách biệt** *(không cộng gộp thành 428)*: (a) local **PostgreSQL 16.14** cô lập và (b) **Docker Compose trọn bộ** (`frontend` `:5173` → `backend` `:3000` → `postgres:17-alpine` **PostgreSQL 17.11**, chạy dựng mới theo nguyên văn `README.md`, xác minh bền vững dữ liệu qua `restart` + `up -d --force-recreate`, dừng/bật DB trả `503`/`200`, 7 quy tắc cảnh báo qua scheduler thật `2s`, Google Chrome thật và bộ test chạy trên DB `fulfillops_test_docker` tách biệt):

| Hạng mục / TC | Kết quả kiểm thử giả lập (Unit / JSDOM) | Kết quả chạy thật trên DB + API + Chrome cô lập | Ghi nhận trạng thái & tồn đọng |
| :--- | :--- | :--- | :--- |
| **`TC-101-A`** · Hộp thông báo (`UC-026-A`) | `notifications-ui.test.tsx`: **8/8 PASS**; `auth-ui.test.tsx` (`mô tả hộp thông báo`): **RED trước sửa (`App.tsx:95`) → GREEN sau sửa (`"Xem các cảnh báo vận hành mới (chỉ đọc)."`), 1/1 PASS**. | `alert-inbox.integration.test.cjs`: **4/4 PASS** — 3 cụm regression **RED trước sửa → GREEN sau sửa**: (1) `ORDER_DELIVERY_OVERDUE` (`CLOSED_SHORT`/`DELIVERED`/`CANCELLED` tự đóng, đơn mở quá hạn thực giữ `OPEN`); (2) `DELIVERY_FAILED_OR_PARTIAL` bám `carrier_shipments` (`PARTIAL`/`FAILED` mở, `FULL` không mở, tự đóng khi `CLOSED_SHORT` hoặc giao bù đủ `DELIVERED` với `outside = 0`); (3) `TRANSPORT_DATA_MISSING` không báo giả thiếu khối lượng tùy chọn & tự đóng cảnh báo tồn dư cũ. Scheduler thật (`1.5s`), `403` Staff/Admin, `6×404` route cũ, Chrome xác nhận `0` nút ghi. | Đã hoàn tất rà soát đủ 7 quy tắc `AlertsService`; 2 quy tắc lịch sử (`ORDER_ALLOCATION_SHORTAGE`, `TRIP_DEPARTURE_OVERDUE`) phân loại rõ theo `NFR-10` tại `DOC-02 Mục 3`. Chờ cô xác nhận phạm vi overlay `UC-026-A`. |
| **`TC-029` (bổ sung mô tả quyền `WAREHOUSE_STAFF`)** | `order-workflow-ui.test.tsx` (`WAREHOUSE_STAFF` trên `/orders`): **RED trước sửa (`OrdersPage.tsx:450` ghi *"kiểm chứng khả năng đáp ứng"*) → GREEN sau sửa (mô tả chỉ đọc theo kho, ẩn nút kiểm tra đáp ứng/sửa/hủy/audit), 1/1 PASS**. | Đã khóa Backend `GET /api/orders/:id/availability` (`403` cho `WAREHOUSE_STAFF`) trong `sprint3-orders.integration.test.cjs`. | Không mở rộng quyền; khớp hoàn toàn `AC-13.2`. |
| **`TC-V2-01`** · Giao diện Sáng / Tối (`DOC-03 §2.1`) | `auth-ui.test.tsx` (`dark mode\|Storage`): **4/4 PASS**. | **PASS trên Chrome thật:** theo OS `dark`/`light` khi trống Storage, lưu bền vững qua reload + login/logout, vẫn mở và đổi màu khi `localStorage` ném `SecurityError`. | Đã vá lỗi tương phản `.warehouse-chip.active:hover` ở commit `d155780`. |
| **`TC-V2-02`** · Gợi ý mã đơn (`UC-11`) | `orders.test.cjs` (`suggestCode` `999→1000→1001`): **1/1 PASS**; `order-workflow-ui.test.tsx` (`Mã đơn`): **5/5 PASS**. | **Đã tích hợp vào `test:sprint3`** (`sprint3-orders.integration.test.cjs`: **PASS**) + Chrome thật: chặn `STAFF`/`ADMIN` (`403`), sinh `dh-YYYYMMDD-NNN` theo ngày VN, lưu nguyên mã nhập tay vào `orders.order_code` (kể cả khi `suggest-code` trễ 500ms trên Chrome), tăng tuần tự `+1`. | Đã có mặt thường xuyên trong `npm run test:release`. |
| **`TC-V2-03`** · Giữ hàng đơn lịch sử (`UC-16` tương thích) | `fulfillment-ui.test.tsx` (`TC-032/033`): **2/2 PASS**. | **Đã tích hợp vào `test:sprint3`** (`sprint3-fulfillment.integration.test.cjs`: **PASS**) + Chrome thật `/fulfillment`: hiện thẻ *"Giữ hàng cho đơn lịch sử"*, chỉ liệt kê kho `ENOUGH`, duyệt 1 kho tạo `Allocation(HELD)` + `WarehouseTask(PENDING)` + `InventoryMovement(RESERVE)` + `AuditLog(ALLOCATION_RESERVED)` (`quantity` giữ nguyên, `reserved_quantity` tăng đúng), chặn đủ `6/6` ca lỗi (`403`, chia 2 kho, thiếu dòng, thiếu tồn, `DRAFT`, duyệt lặp `ORDER_ALREADY_ALLOCATED`). | Đã có mặt thường xuyên trong `npm run test:release`; chỉ áp dụng dữ liệu nâng cấp trước Sprint 3 chưa có phân bổ. |
| **`TC-V2-04`** · API `/api/transport/trips*` | Không có trong bộ UI hiện hành (`TransportPage.tsx` không gắn route; xem Mục 3.1). | **PASS trên API/DB/Chrome thật:** `COORDINATOR` đọc `200` (`[]` trên DB sạch, đọc được chuyến lịch sử `trip-legacy-p9-01` trên DB nâng cấp); `STAFF`/`ADMIN` nhận `403`; `4/4` route ghi/đội xe (`POST /trips`, `/resources`, `POST /vehicles`, `/eligible-allocations`) trả `404`; Chrome `/transport` phát sinh `0` yêu cầu tới `/api/transport/trips*`. | Tương thích lịch sử chỉ đọc không có màn hình. |
