# Tasks

## 1. Khung ứng dụng

- [x] 1.1 Tạo npm workspace và ghim runtime/dependency tại root; xác minh cài dependency thành công.
- [x] 1.2 Tạo một frontend trong `frontend/` và xác minh lệnh build thành công.
- [x] 1.3 Tạo một backend trong `backend/` và xác minh lệnh build thành công.

## 2. Kết nối nền tảng

- [x] 2.1 Thêm `GET /api/health` trong backend và xác minh trả trạng thái `ok` mà không cần database.
- [x] 2.2 Thêm PostgreSQL local, Prisma dùng chung và `GET /api/health/database`; xác minh cả trường hợp kết nối được và không kết nối được.
- [x] 2.3 Nối frontend với hai kiểm tra và xác minh giao diện phân biệt trạng thái thành công, đang tải và lỗi.

## 3. Hướng dẫn và kiểm tra tích hợp

- [x] 3.1 Viết hướng dẫn ngắn tại root, `frontend/src/features/` và `backend/src/modules/`; xác minh người đọc biết nơi thêm code mà không tạo ứng dụng mới.
- [x] 3.2 Chạy kiểm tra type, build và luồng frontend → backend → database; ghi kết quả trước khi review.

## Workflow follow-up

- Archive change sau khi khung được review, kiểm tra và merge.
