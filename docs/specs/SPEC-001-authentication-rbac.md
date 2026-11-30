# SPEC-001: Xác thực, Quản lý Phiên & Phân quyền (RBAC)

## 1. Metadata
- **Spec ID:** `SPEC-001`
- **Epic:** `EPIC-001` — Nền tảng Bảo mật & Phân quyền
- **Version:** `3.0`
- **Status:** Baseline Sprint 1
- **Owner:** TV1 (Backend), TV2 (Frontend)

## 2. Business Context & Business Problem
- **Business Problems:** `BP-005` (Rò rỉ dữ liệu thương mại & thiếu kiểm soát quyền máy chủ), `BP-006` (Thiếu xác định danh tính tác nhân ghi lịch sử).
- **Business Objectives:** `BO-03`, `BO-04`.

## 3. Scope & Out of Scope
- **In Scope:** Đăng nhập/đăng xuất qua session cookie server-side 8 giờ cố định, `GET /api/auth/me`, bảo vệ `Origin` allowlist + signed double-submit CSRF gắn `session_id`, global guards (`SessionAuthGuard`, `RolesGuard`, `CsrfGuard`), lưu `last_login_at` và metadata phiên (`ip_address`, `user_agent`).
- **Out of Scope:** Đăng ký công khai, quên mật khẩu, SSO/OAuth2, quản lý danh sách mọi phiên trên UI.

## 4. Actors & Related Use Cases
- **Actors:** `COORDINATOR`, `WAREHOUSE_STAFF`, `DRIVER`.
- **Use Cases:** `UC-001`, `UC-002`.

## 5. Features, User Stories & Acceptance Criteria

### Feature `FEAT-001` — Xác thực Phiên & Kiểm soát Truy cập theo Vai trò

#### User Story `FEAT-001-US-01` — Đăng nhập và duy trì phiên an toàn
> **As a** người dùng nội bộ (`COORDINATOR` / `WAREHOUSE_STAFF` / `DRIVER`),\
> **I want** đăng nhập bằng tài khoản được cấp và duy trì phiên cố định 8 giờ qua cookie bảo mật,\
> **So that** tôi truy cập đúng chức năng của mình mà không làm lộ mật khẩu hay token phiên.

- **`FEAT-001-US-01-AC-01` (Đăng nhập hợp lệ):**
  - **Given:** Tài khoản `coordinator01` đang `active = true` và request đến từ `Origin` nằm trong allowlist.
  - **When:** Gửi `POST /api/auth/login` với `username = " COORDINATOR01 "` và đúng mật khẩu.
  - **Then:** Hệ thống chuẩn hóa username thành `coordinator01`, tạo 1 bản ghi trong `sessions` chỉ lưu `SHA-256(rawToken)` (hết hạn sau đúng 8 giờ), cập nhật `users.last_login_at`, đặt `HttpOnly` session cookie + signed CSRF cookie, và trả `200 OK` gồm `user` và `session_expires_at`.
- **`FEAT-001-US-01-AC-02` (Đăng nhập sai hoặc tài khoản inactive):**
  - **Given:** Username không tồn tại, hoặc sai mật khẩu, hoặc tài khoản có `active = false`.
  - **When:** Gửi `POST /api/auth/login` từ `Origin` hợp lệ.
  - **Then:** Hệ thống vẫn chạy xác minh `scrypt` tương đương (dummy hash nếu thiếu user) và trả cùng mã lỗi `401 INVALID_CREDENTIALS` với thông báo chung, không tiết lộ nguyên nhân cụ thể.
- **`FEAT-001-US-01-AC-03` (Đăng xuất độc lập từng phiên):**
  - **Given:** Cùng 1 tài khoản đang có 2 phiên độc lập A và B còn hạn.
  - **When:** Gửi `POST /api/auth/logout` trên phiên A kèm `Origin` và `X-CSRF-Token` hợp lệ.
  - **Then:** Phiên A bị đánh dấu `revoked_at`, trả `204 No Content`, xóa cookie phiên A; gọi lại với phiên A trả `401 AUTHENTICATION_REQUIRED`, trong khi phiên B vẫn hoạt động bình thường.
- **`FEAT-001-US-01-AC-04` (Metadata phiên và instant thời gian nhất quán):**
  - **Given:** Request login có direct peer IP và `User-Agent`, kết nối DB đã đặt timezone `UTC`.
  - **When:** Login thành công.
  - **Then:** Tạo session và cập nhật `last_login_at` trong cùng transaction; lưu `ip_address` nullable từ direct peer, `user_agent` đã giới hạn độ dài, để `last_used_at = null`; epoch DB/API biểu diễn cùng instant và `expires_at - created_at = 8 giờ`.

#### User Story `FEAT-001-US-02` — Chặn truy cập trái quyền và bảo vệ request ghi
> **As a** hệ thống FulfillOps,\
> **I want** kiểm tra xác thực, vai trò, `Origin` và CSRF token ở backend cho mọi API bảo vệ,\
> **So that** người dùng không thể vượt qua giao diện để gọi trái quyền hoặc bị tấn công CSRF.

- **`FEAT-001-US-02-AC-01` (Phân biệt `401` và `403`):**
  - **Given:** Một endpoint nghiệp vụ yêu cầu quyền `COORDINATOR` (ví dụ `PUT /api/warehouses/:w/inventory/:p`).
  - **When:** Client chưa đăng nhập gọi endpoint -> nhận `401 AUTHENTICATION_REQUIRED`; `WAREHOUSE_STAFF` hoặc `DRIVER` đã đăng nhập gọi endpoint -> nhận `403 FORBIDDEN` và dữ liệu không đổi.
- **`FEAT-001-US-02-AC-02` (Chặn `Origin` và CSRF trên request ghi):**
  - **Given:** Người dùng đã có phiên hợp lệ.
  - **When:** Gửi request `POST`/`PATCH`/`PUT` thiếu `Origin`, sai `Origin`, hoặc thiếu/sai/lệch phiên `X-CSRF-Token`.
  - **Then:** Hệ thống từ chối ngay với `403 ORIGIN_FORBIDDEN` hoặc `403 CSRF_INVALID` (riêng `POST /api/auth/login` sai Origin trả `400 ORIGIN_FORBIDDEN`) và không thay đổi dữ liệu.
- **`FEAT-001-US-02-AC-03` (Cấp lại CSRF cookie khi xoay secret):**
  - **Given:** Phiên còn hạn nhưng CSRF cookie cũ không còn khớp chữ ký sau khi đổi `AUTH_CSRF_SECRET`.
  - **When:** Client gọi `GET /api/auth/me`.
  - **Then:** Backend cấp lại CSRF cookie mới ký theo `sessionId` hiện tại và trả `200 OK`.

#### User Story `FEAT-001-US-03` — Kiểm tra kết nối từ workspace

Là điều phối viên chuẩn bị thao tác hoặc demo, tôi muốn nhận biết riêng trạng thái API và database để biết khi nào có thể bắt đầu làm việc hoặc báo vướng mắc.

- **`FEAT-001-US-03-AC-01` (Health riêng từng thành phần):**
  - **Given:** Workspace điều phối đang mở hoặc đang thử lại kết nối.
  - **When:** Frontend gọi `GET /api/health` và `GET /api/health/database`.
  - **Then:** Hiển thị riêng trạng thái của mỗi thành phần. DB không sẵn sàng trả `503 DATABASE_UNAVAILABLE` không lộ cấu hình. `TC-038` kiểm API, điều kiện lỗi DB và trạng thái healthy trên Chrome.

## 6. Business Rules & Data Requirements
- **Functional Requirements:** `FR-001`..`FR-003`, `FR-018`.
- **Business Rules:** `BR-001`, `BR-002`, `BR-008`.
- **Tables:** `users` (`id`, `username`, `full_name`, `password_hash`, `role`, `warehouse_id`, `active`, `last_login_at`, `created_at`, `updated_at`), `sessions` (`id`, `user_id`, `token_hash`, `expires_at`, `revoked_at`, `ip_address`, `user_agent`, `last_used_at`, `created_at`).
- **NFRs:** `NFR-001`, `NFR-002`, `NFR-003`, `NFR-008`, `NFR-013`.

## 7. Dependencies & Implementation References
- **Dependencies:** PostgreSQL (`DatabaseModule`).
- **Source Code:** `backend/src/modules/auth/*`, `frontend/src/features/auth/auth-api.ts`, `frontend/src/shared/api/client.ts`.

## 8. Test Case References & Traceability
- **Test Cases:** `TC-001` → `FEAT-001-US-01-AC-01`, `TC-002` → `FEAT-001-US-01-AC-02`, `TC-003` → `FEAT-001-US-01-AC-03`, `TC-039` → `FEAT-001-US-01-AC-04`; `TC-004`..`TC-006` → `FEAT-001-US-02-AC-01`..`AC-03`.
- **Traceability:** `BP-005`, `BP-006` → `UC-001`, `UC-002` → `FEAT-001` → `SPEC-001` → `TC-001..TC-006`.
