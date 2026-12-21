# Đối chiếu kiểm thử backend

## Kết quả lịch sử trong PR #18

Các log dưới đây được ghi bằng **Node.js v22.23.5** trên macOS, không phải phiên bản Node được dự án hỗ trợ hiện nay. Đây là bằng chứng lịch sử; không gắn các số này với mã `54d2151`.

| Suite lịch sử | Kết quả ghi trong log | Bằng chứng |
|---|---:|---|
| Unit | 80 đạt, 0 lỗi, 0 bỏ qua | [unit-test-log.txt](minh-chung/unit-test-log.txt) |
| Auth integration | 3 đạt, 0 lỗi, 0 bỏ qua | [auth-integration-log.txt](minh-chung/auth-integration-log.txt) |
| Sprint 3 integration | 42 đạt, 0 lỗi, 0 bỏ qua | [sprint3-integration-log.txt](minh-chung/sprint3-integration-log.txt) |
| Database integration | 2 đạt, 0 lỗi, 0 bỏ qua | [database-integration-log.txt](minh-chung/database-integration-log.txt) |
| Admin users HTTP | `before()` bị chặn vì DB đã có 3 Admin; 0 đạt, 6 lỗi | [admin-integration-log.txt](minh-chung/admin-integration-log.txt) |

Bốn log đạt ghi **127 lượt thực thi thành công nhưng chỉ có 124 tên test khác nhau**: ba bài auth đã chạy riêng rồi chạy lại trong suite Sprint 3. Vì vậy không gọi đây là `127` bài độc lập. Log Sprint 3 lịch sử cũng chưa chạy `alert-inbox.integration.test.cjs` có trong script hiện hành.

## Kiểm tra lại trên mã hiện hành

- **SHA mã được thử:** [`54d21510a45804109d53afae3865a8ed77e9db80`](https://github.com/naclnacloh2o-blip/fulfillops/commit/54d21510a45804109d53afae3865a8ed77e9db80).
- **Bằng chứng riêng:** [kiem-tra-dang-nhap-54d2151.txt](minh-chung/kiem-tra-dang-nhap-54d2151.txt). Số đạt, lỗi và bỏ qua hiện hành phải lấy từ log này, không suy ra từ các log cũ.
- **Phiên bản:** Node `24.22.2` theo [`.nvmrc`](https://github.com/naclnacloh2o-blip/fulfillops/blob/54d21510a45804109d53afae3865a8ed77e9db80/.nvmrc), PostgreSQL 16 và DB cục bộ dùng một lần có tên bắt đầu bằng `fulfillops_test`.

| Nhóm chạy lại | Đạt | Lỗi | Bỏ qua |
|---|---:|---:|---:|
| Admin users HTTP | 6 | 0 | 0 |
| Backend unit | 80 | 0 | 0 |
| Frontend API client | 4 | 0 | 0 |
| Frontend UI | 59 | 0 | 0 |
| Sprint 3 integration | 53 | 0 | 0 |

Tổng lần chạy sạch là **202/202 đạt**, gồm 196 bài release và 6 bài admin chạy trước release. `check`, `lint` và `build` đều hoàn tất thành công trước khi chạy test.

Tái hiện từ bản checkout sạch đúng SHA bằng Node trong `.nvmrc`, PostgreSQL 16 và script QA đã ghép trên nhánh `qa/doi-chieu-sprint-3`:

```bash
set -e
tmp=$(mktemp -d)
git worktree add --detach "$tmp/code" 54d21510a45804109d53afae3865a8ed77e9db80
cd "$tmp/code"
npm ci
npm run setup
npm run check
npm run lint
npm run build
git show 70a1cbfd69a921174f39f44149d17d85d3a0ed6e:docs/kiem-chung/phan-b/tai-hien/run.sh > "$tmp/suite.sh"
bash "$tmp/suite.sh" suite
```

Script tạo PostgreSQL và mật khẩu dùng một lần, migrate, seed, chạy API và giao diện trên cổng riêng, chạy admin trước release rồi tự dừng dịch vụ. Script Sprint 3 hiện hành có cả `alert-inbox.integration.test.cjs` ([`backend/package.json` L20](https://github.com/naclnacloh2o-blip/fulfillops/blob/54d21510a45804109d53afae3865a8ed77e9db80/backend/package.json#L20)).

Không dùng DB đang làm việc, không ghi cookie, CSRF, mật khẩu, chuỗi kết nối hoặc dữ liệu thật vào log công khai.
