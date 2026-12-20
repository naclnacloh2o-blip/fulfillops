# Kiểm chứng sửa Thông báo

Nhánh `fix-thong-bao`, nền `d8889feab624292869a56acdcfad4ab735f9bc15`.
Kết quả dưới đây áp dụng cho bản sửa được lưu cùng tài liệu này.

## Căn cứ và thay đổi

- [SPEC-006 §24-A, UC-026-A](../specs/SPEC-006-exceptions-control.md#24-a-phạm-vi-alert-inbox-tích-hợp): điều phối viên xem danh sách theo trạng thái, phân trang và tự làm mới.
- [TC-101-A](test-cases-sprint-4.md#tc-101-a--alert-inbox-không-đăng-ký-control-plane-cũ): điều phối viên được đọc, nhân viên kho nhận 403, ba route Control Plane cũ nhận 404.
- Việc A.4 trong `docs/kiem-chung/README.md` trên nhánh `qa/doi-chieu-sprint-3` yêu cầu chặn phản hồi đến muộn và đưa test quyền API vào CI.

`NotificationsPage.tsx` vô hiệu hóa các yêu cầu của effect cũ khi đổi trạng thái, đổi trang hoặc rời trang. Trong cùng effect, chỉ yêu cầu bắt đầu gần nhất được cập nhật danh sách, tổng, trang, lỗi và trạng thái tải. Cách này cũng xử lý hai lượt tự làm mới trả về ngược thứ tự.

`backend/package.json` thêm `test/alert-inbox.integration.test.cjs` vào `test:sprint3`. Đường gọi CI là `.github/workflows/ci.yml` → `test:release` → `test:sprint3` → bài quyền API sẵn có.

## Tái hiện và kết quả

Môi trường: Windows, Node 24.21.0, PostgreSQL 17 Alpine trong container riêng, DB `fulfillops_test_notifications` trên loopback cổng 55439. CI dùng PostgreSQL 16; lần chạy local này dùng image 17 đã có trên máy.

Test giao diện dùng React/JSDOM và phản hồi API giả lập được giữ bằng Promise. Timer được gọi chủ động để kiểm thứ tự, không chờ 30 giây thực.

| Ca | Trước sửa | Sau sửa |
|---|---|---|
| Lọc thông thường | Đạt | Đạt |
| OPEN trả sau RESOLVED | Hiện OPEN và tổng 3 dù đang lọc RESOLVED | Giữ RESOLVED và tổng 1 |
| Yêu cầu cũ lỗi khi yêu cầu mới đang tải | Mất trạng thái tải, hiện lỗi cũ | Tiếp tục tải, không hiện lỗi cũ |
| Yêu cầu mới lỗi rồi yêu cầu cũ lỗi | Lỗi cũ ghi đè lỗi hiện tại | Giữ lỗi hiện tại |
| Hai lần tự làm mới trả ngược thứ tự | Tổng cũ 3 ghi đè tổng mới 2 | Giữ tổng 2 |
| Tự làm mới trang 1 trả sau trang 2 | Quay lại trang 1 | Giữ trang 2 và dữ liệu trang 2 |

Đã thử trên Chrome bằng một trang QA tạm gắn trực tiếp component gốc/bản sửa và giả lập `fetch`. Giữ OPEN, chọn Đã xử lý (0 dòng), rồi thả OPEN: bản gốc hiện 1 cảnh báo OPEN; bản sửa vẫn 0 cảnh báo và danh sách trống. Đây là kiểm giao diện với dữ liệu giả lập, không phải lượt trình duyệt qua API thật. Trang QA và bản sao component gốc đã được xóa sau kiểm.

## Chạy lại

Từ gốc repo:

```powershell
Push-Location frontend
node --import tsx --test test/notifications-ui.test.tsx
Pop-Location
npm run test --workspace=@fulfillops/frontend
npm run check --workspace=@fulfillops/frontend
npm run lint
npm run build --workspace=@fulfillops/frontend
```

Kết quả: test thông báo **6/6 đạt** (bản gốc 1 đạt, 5 thất bại); frontend chung **47 đạt, 1 bỏ qua**, gồm 4 bài API và 43 bài TS/React đạt. Bài bỏ qua là luồng React DOM kết nối API/DB thật vì không bật `AUTH_UI_REAL_BASE_URL` trong lượt frontend. Check, lint và build frontend đạt; build backend đạt.

Để chạy API: dùng DB local thử riêng có tên bắt đầu `fulfillops_test`, migrate và seed tài khoản bằng hai lệnh trong workflow. Khởi động backend với `DATABASE_URL` trỏ đến DB thử, `AUTH_CSRF_SECRET` ngẫu nhiên, `AUTH_COOKIE_SECURE=false`, `AUTH_ALLOWED_ORIGINS=http://localhost:5173`. Sau đó đặt:

```powershell
$env:AUTH_TEST_DATABASE_URL = $env:DATABASE_URL
$env:AUTH_TEST_BASE_URL = 'http://127.0.0.1:3000'
$env:FULFILLOPS_TEST_ALLOW_WRITES = 'yes'
npm run test:sprint3
```

Trong log phải có `alert inbox exposes only the read-only Coordinator alert feed`. Không dùng DB demo để chạy bộ tích hợp.

Trích log đã quan sát khi chạy đúng `npm run test:sprint3`:

```text
> node --test --test-concurrency=1 ... test/alert-inbox.integration.test.cjs
✔ alert inbox exposes only the read-only Coordinator alert feed (1720.7645ms)
ℹ tests 43
ℹ pass 43
ℹ fail 0
ℹ skipped 0
ℹ duration_ms 83025.5984
```

Bộ Sprint 3 local đạt **43/43**, không bỏ qua bài nào. Bài quyền dùng API NestJS và PostgreSQL thật với tài khoản seed giả lập. Tại thời điểm ghi kết quả, chưa chạy GitHub Actions cho bản sửa này. Lần thử gọi riêng trước khi dựng môi trường đã bị fixture từ chối vì chưa cấu hình DB thử; đó là lỗi chuẩn bị môi trường, không phải kết quả kiểm quyền.
