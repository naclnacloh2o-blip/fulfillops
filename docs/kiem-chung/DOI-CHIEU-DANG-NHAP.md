# Đối chiếu đăng nhập (`AC-01.4`, `TC-004`)

- **Mã được đối chiếu:** [`54d21510a45804109d53afae3865a8ed77e9db80`](https://github.com/naclnacloh2o-blip/fulfillops/commit/54d21510a45804109d53afae3865a8ed77e9db80).
- **Phạm vi:** thời điểm cấp phiên; kiểm tra `Origin`, CSRF, thu hồi và hết hạn phiên.
- **Bằng chứng chạy lại:** [kiem-tra-dang-nhap-54d2151.txt](minh-chung/kiem-tra-dang-nhap-54d2151.txt). Chỉ coi cột “Thực tế” là đạt khi log này ghi đúng SHA, môi trường, lệnh và kết quả.

## Ma trận kiểm chứng

| Thao tác | Header / trạng thái | Kỳ vọng | Căn cứ tự động ở `54d2151` | Thực tế |
|---|---|---:|---|---|
| `POST /api/auth/login` | Thiếu `Origin`, chưa có phiên | `400 ORIGIN_FORBIDDEN` | [`sprint3-session.integration.test.cjs` L5–L12](https://github.com/naclnacloh2o-blip/fulfillops/blob/54d21510a45804109d53afae3865a8ed77e9db80/backend/test/sprint3-session.integration.test.cjs#L5-L12) | `400 ORIGIN_FORBIDDEN` |
| `POST /api/auth/login` | `Origin` hợp lệ, chưa cần CSRF | `200`, cấp phiên và cookie CSRF | [`auth-api.integration.test.cjs` L83–L107](https://github.com/naclnacloh2o-blip/fulfillops/blob/54d21510a45804109d53afae3865a8ed77e9db80/backend/test/auth-api.integration.test.cjs#L83-L107) | `200`, hai cookie |
| `POST /api/auth/login` | Sai mật khẩu | `401 INVALID_CREDENTIALS` | [`auth-api.integration.test.cjs` L73–L80](https://github.com/naclnacloh2o-blip/fulfillops/blob/54d21510a45804109d53afae3865a8ed77e9db80/backend/test/auth-api.integration.test.cjs#L73-L80) | `401 INVALID_CREDENTIALS` |
| `POST /api/orders` và `POST /api/auth/logout` | Có phiên; lần lượt thiếu CSRF và thiếu `Origin` | Bốn phản hồi `403` | [`sprint3-session.integration.test.cjs` L13–L20](https://github.com/naclnacloh2o-blip/fulfillops/blob/54d21510a45804109d53afae3865a8ed77e9db80/backend/test/sprint3-session.integration.test.cjs#L13-L20) | Bốn phản hồi `403` |
| `POST /api/auth/logout` | Có phiên, đủ `Origin` và CSRF hợp lệ | `204` | [`sprint3-session.integration.test.cjs` L21](https://github.com/naclnacloh2o-blip/fulfillops/blob/54d21510a45804109d53afae3865a8ed77e9db80/backend/test/sprint3-session.integration.test.cjs#L21) | `204` |
| `GET /api/auth/me` | Dùng lại cookie của phiên vừa đăng xuất | `401` | [`sprint3-session.integration.test.cjs` L22](https://github.com/naclnacloh2o-blip/fulfillops/blob/54d21510a45804109d53afae3865a8ed77e9db80/backend/test/sprint3-session.integration.test.cjs#L22) | `401` |
| Xác thực phiên | `expires_at` đã qua, chưa bị thu hồi | `401 AUTHENTICATION_REQUIRED` | [`auth-security.test.cjs` L210–L231](https://github.com/naclnacloh2o-blip/fulfillops/blob/54d21510a45804109d53afae3865a8ed77e9db80/backend/test/auth-security.test.cjs#L210-L231) | `401 AUTHENTICATION_REQUIRED` |

Sai header được kiểm riêng: `Origin` sai trả `400 ORIGIN_FORBIDDEN` ([L39–L48](https://github.com/naclnacloh2o-blip/fulfillops/blob/54d21510a45804109d53afae3865a8ed77e9db80/backend/test/auth-api.integration.test.cjs#L39-L48)); CSRF sai khi đăng xuất trả `403 CSRF_INVALID` ([L108–L119](https://github.com/naclnacloh2o-blip/fulfillops/blob/54d21510a45804109d53afae3865a8ed77e9db80/backend/test/auth-api.integration.test.cjs#L108-L119)). Không gộp “thiếu” và “sai” thành một ca.

Lần chạy sạch đạt `6/6` bài admin và toàn bộ bốn nhóm release `80/80`, `4/4`, `59/59`, `53/53`, không có lỗi hoặc bài bỏ qua. Hai bài tích hợp chứa các assertion đăng nhập trên đều xuất hiện trong log đạt.

`sprint3-session.integration.test.cjs` thuộc mã phần B của Duy Anh ở PR #19. PR #18 chỉ dẫn lại bài đó và ghi lần chạy kiểm chứng trên SHA hiện hành; không nhận phần test này là đóng góp của PR #18.

## Câu thống nhất cho tài liệu

> Đăng nhập lần đầu yêu cầu `Origin` hợp lệ nhưng chưa yêu cầu CSRF. Sau khi đăng nhập thành công, hệ thống cấp phiên và cookie CSRF. Mọi lệnh ghi và đăng xuất có phiên phải có `Origin` và CSRF hợp lệ; đăng xuất hợp lệ thu hồi phiên, nên cookie cũ không thể dùng lại.

## Phân biệt bằng chứng cũ

[dang-nhap-log.txt](minh-chung/dang-nhap-log.txt) là log lịch sử của một bài kiểm thử vòng đời công việc. Log đó không chứng minh đủ các lượt đăng nhập, tạo đơn, đăng xuất và dùng lại phiên nêu trên, nên không dùng làm căn cứ đạt cho ma trận hiện hành.
