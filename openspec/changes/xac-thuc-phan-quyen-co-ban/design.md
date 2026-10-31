# Design

## Context

Backend là NestJS modular monolith dùng Prisma/PostgreSQL chung; frontend là React/Vite app chung. Xác thực cơ bản đã được triển khai cùng schema, migration, seed và kiểm thử; tài liệu này mô tả thiết kế của phần đó.

## Goals / Non-Goals

**Goals:** một nguồn xác thực/phân quyền ở backend; seed tài khoản demo giả chạy lặp an toàn; session tám giờ có thể thu hồi; frontend phản ánh quyền nhưng không quyết định quyền.

**Non-Goals:** đăng ký/reset mật khẩu, quản trị tài khoản/phiên, SSO, phân công đơn theo chuyến, cơ chế production hoặc commit secret.

## Decisions

1. Thêm module auth/accounts vào backend và feature đăng nhập vào frontend hiện có; không tạo app/server/package riêng.
2. `User` có UUID, username duy nhất sau `trim + lowercase`, password hash, role và active. Ba role là `COORDINATOR`, `WAREHOUSE_STAFF`, `DRIVER`.
3. Mật khẩu dùng Node `scrypt`, salt ngẫu nhiên riêng và format lưu kèm tham số. Baseline development `N=32768, r=8, p=3, maxmem=64 MiB`. Ba lần đo đơn lẻ trên macOS arm64/Node 26 là 329/334/331 ms; chưa đo trên Windows, Node 24 hoặc dưới tải đồng thời. Benchmark không chứng minh an toàn toàn hệ thống.
4. Mỗi login hợp lệ tạo một session riêng và opaque random token. Backend gửi raw token trong header `Set-Cookie` để tạo cookie phiên; ở các request phù hợp sau đó, trình duyệt gửi lại cookie trong header `Cookie`. Database chỉ lưu hash, `userId`, `expiresAt`, `revokedAt`, `createdAt`. Response body và log không chứa raw token/cookie. Phiên hết hạn cố định sau tám giờ, không sliding renewal.
5. Cookie session dùng `HttpOnly`, `SameSite=Lax`, `Path=/`; bật `Secure` ở môi trường HTTPS. Local dùng `fulfillops_session` và `fulfillops_csrf`; HTTPS dùng `__Host-fulfillops_session` và `__Host-fulfillops_csrf`, không đặt Domain; CSRF cookie không HttpOnly vì frontend cần đọc. Cấu hình local/HTTPS cần kiểm thử thực tế trên Mac/Windows.
6. Logout đặt `revokedAt` cho phiên hiện tại rồi xóa cookie. Request bảo vệ tra session chưa hết hạn/chưa thu hồi và đọc lại `User.active`/role; không tin role từ frontend.
7. Login nhận JSON và phải có `Origin` khớp chính xác một giá trị trong allowlist, nhưng chưa yêu cầu session-bound CSRF. Request ghi đã xác thực cũng phải có `Origin` khớp chính xác allowlist và signed double-submit CSRF token gắn session; token được gửi bằng header. `Origin` thiếu, `null` hoặc không khớp đều bị từ chối; không fallback sang `Referer`. `SameSite` và CORS không thay thế CSRF.
8. Username không tồn tại, sai mật khẩu hoặc inactive đều trả `401` với body chung. `401` dành cho chưa xác thực; `403` dành cho đã xác thực nhưng thiếu quyền hoặc request ghi không qua Origin/CSRF.
9. Warehouse đọc catalog/tồn, đơn tối thiểu và availability; Driver chỉ đọc đơn tối thiểu. Hai role không nhận người nhận/địa chỉ/giá. Danh sách đơn chung không được gọi là chuyến/nhiệm vụ đã phân công.

## Risks / Trade-offs

- Session lookup tăng truy vấn: index token hash/expiry và đo trong integration test.
- Cookie-authenticated request có rủi ro CSRF: Origin allowlist fail-closed, signed token gắn session và negative tests.
- Tham số scrypt quá nặng/nhẹ giữa máy: benchmark và khóa thông số trước code, lưu tham số cùng hash để nâng cấp.
- Tài khoản demo bị dùng sai: chỉ dùng dữ liệu giả/local-demo và không commit secret thật.
- Quyền đọc mọi đơn quá rộng: ghi rõ giới hạn Sprint 1; sprint sau giới hạn theo nhiệm vụ/chuyến.

## Migration Plan

1. Cấu hình theo contract, bổ sung Origin của môi trường tích hợp khi có topology; kiểm thử scrypt trên Windows và tải đồng thời, kiểm thử cookie/CSRF trên trình duyệt thực tế.
2. TV1 là owner migration đầu; thêm `User`/`Session` cùng seed vào Prisma chung, TV3/TV4 góp ý.
3. Thực hiện backend/frontend theo contract và kiểm thử ba role, session, logout, expiry, Origin/CSRF.
4. Không dùng migration/reset phá dữ liệu trong luồng khởi động thường; change chỉ archive sau merge và kiểm thử tích hợp đạt.
