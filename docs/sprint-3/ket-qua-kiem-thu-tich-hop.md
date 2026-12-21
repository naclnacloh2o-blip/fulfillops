# Báo cáo nghiệm thu tích hợp Sprint 3 — FulfillOps (Nhóm 14)

Báo cáo này tổng hợp kết quả kiểm thử và nghiệm thu cho bản tích hợp hoàn chỉnh của **Sprint 3** (bao gồm toàn bộ nền tảng giao dịch tồn kho, đối soát hàng hoàn, [PR #6](https://github.com/naclnacloh2o-blip/fulfillops/pull/6) của Nguyễn Duy Anh và [PR #7](https://github.com/naclnacloh2o-blip/fulfillops/pull/7) của Trần Ngọc Giao).

---

## 1. Tổng hợp kết quả trên bản tích hợp cuối Sprint 3

Trên môi trường CI độc lập ([GitHub Actions run `49204716436`](https://github.com/naclnacloh2o-blip/fulfillops/actions/runs/49204716436) với PostgreSQL 17, Node.js 24.22.2) và môi trường kiểm chứng local, toàn bộ cổng kiểm tra chất lượng đều đạt:

- **Kiểm tra tĩnh & bản dựng:** `npm run check` (TypeScript), `npm run lint` (ESLint), `npm run build` (NestJS + Vite) và `git diff --check` đều **PASS**.
- **Bộ kiểm thử tự động trên `main` (207/207 bài PASS, 0 bài bị bỏ qua):**
  - `6/6` bài tích hợp HTTP Quản trị tài khoản & phiên (`test:admin:integration`).
  - `81/81` bài kiểm thử đơn vị Backend (`test:unit`).
  - `4/4` bài kiểm thử API client Frontend.
  - `63/63` bài kiểm thử TypeScript & giao diện React theo vai trò (bao gồm ca kết nối thật Vite → API → PostgreSQL, bộ lọc lịch sử kho, giao diện sáng/tối và hồi quy `BUG-01`, `BUG-02`).
  - `53/53` bài kiểm thử tích hợp HTTP + PostgreSQL Sprint 3 (`test:sprint3`, đã bổ sung kiểm thử vòng đời `inactive` cho `TC-013`, `TC-018`, đối chiếu `AuditLog` hàng hoàn/đơn hàng và bộ lọc tiến độ/ngày Việt Nam).
- **Độ bao phủ ca kiểm thử đặc tả (`DOC-04`):** **59/59 ca kiểm thử nghiệp vụ (`TC-001`–`TC-059`) đạt 100% (`PASS`)**; tổng **59/60** ca đặc tả đạt đầy đủ, **1/60** ca phi chức năng tổng hợp (`TC-060`) đạt một phần do không dựng kịch bản rút mạng cấp hệ điều hành trên DB vận hành thực. *(Lưu ý: 207 bài kiểm thử tự động trên `main` — mở rộng từ mốc nộp gốc 161 bài trên `sprint-3` — không quy đổi 1–1 với 60 ca đặc tả).*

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
| **Hiệu năng nhập CSV 5.000 dòng** | `< 30 giây` (`NFR-07`, `TC-027/028`) | Hoàn tất trong **4,06 – 7,25 giây** qua HTTP thực tế (All-or-Nothing). | **PASS** |
| **Độ trễ kiểm tra khả năng đáp ứng** | `p95 < 5 giây` (`NFR-08`, 12 kho × 24 dòng hàng) | Đạt **`p95 = 37,9 – 42,9 ms`** trên 30 yêu cầu HTTP liên tiếp. | **PASS** |
| **Sẵn sàng dịch vụ & bảo mật thông tin lỗi** | `NFR-11` (`/api/health/database`) | Trả `200` khi PostgreSQL thông suốt, `503` khi mất kết nối DB; phản hồi và log không làm lộ chuỗi `DATABASE_URL`. | **PASS** |
| **Nâng cấp 9 migration & bảo toàn dữ liệu cũ** | `NFR-09/10` (`migration-upgrade.integration.test.cjs`) | Cài đặt sạch đủ 9 migration; dữ liệu lịch sử từ mốc Sprint 2 (gồm các lô `ISSUED` đã ghi `DEDUCT` sớm trước đây) khi đi qua bước bàn giao mới được đối chiếu sổ kho để không bao giờ bị trừ tồn hai lần. | **PASS** |

*(Ghi chú về lệnh kiểm thử lịch sử: Tập lệnh cũ `test:acceptance` của giai đoạn Sprint 1–2 kiểm tra hợp đồng cũ gồm chia đơn đa kho, đăng nhập `DRIVER` và trừ tồn tại bước `issue`. Ở Sprint 3, hợp đồng hiện hành được kiểm chứng bằng `test:admin:integration`, `test:sprint3` và `test:release`).*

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
