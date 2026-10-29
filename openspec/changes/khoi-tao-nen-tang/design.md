# Design

## Context

Repository hiện mới có tài liệu và các thư mục giữ chỗ. Xem `proposal.md` để biết lý do tạo khung chạy chung.

## Goals / Non-Goals

**Goals:**

- Một lệnh cài dependency chung cho frontend và backend.
- Frontend gọi được hai API kiểm tra qua đường dẫn `/api`.
- Backend kiểm tra PostgreSQL bằng truy vấn thật.
- Cấu trúc chỉ rõ nơi thêm feature và module.

**Non-Goals:**

- Chưa thiết kế bảng, migration, seed hoặc API nghiệp vụ.
- Chưa triển khai đăng nhập và phân quyền.
- Chưa cấu hình triển khai production.

## Decisions

1. Dùng npm workspaces tại repository root để khóa một cây dependency và cung cấp lệnh chạy chung.
2. Dùng một React + Vite frontend trong `frontend/`; feature mới đặt trong `frontend/src/features/`.
3. Dùng một NestJS backend trong `backend/`; module mới đặt trong `backend/src/modules/`.
4. Backend dùng prefix `/api`, với `GET /api/health` và `GET /api/health/database` cho kiểm tra nền tảng.
5. PostgreSQL local chạy bằng Compose và lưu dữ liệu trong named volume. Mật khẩu local nằm ngoài Git; repository chỉ lưu `.env.example`.
6. Prisma là điểm truy cập database chung. Schema và migration thực thi về sau chỉ nằm trong `backend/prisma/`.

## Risks / Trade-offs

- Docker engine không chạy thì không kiểm tra được database → hướng dẫn phải tách rõ kiểm tra code và kiểm tra tích hợp.
- Endpoint database thực hiện truy vấn thật nên có thể chậm khi database lỗi → backend cần giới hạn thời gian kết nối theo cấu hình.
- File workspace hoặc cấu hình chung dễ gây conflict → chỉ thay đổi qua Pull Request và review ảnh hưởng toàn hệ thống.

## Migration Plan

1. Thêm khung và kiểm tra build mà chưa tạo dữ liệu nghiệp vụ.
2. Xác minh trên một máy mới: cài dependency, chạy PostgreSQL, backend và frontend.
3. Nếu khung không đạt, hoàn tác Pull Request; không có dữ liệu nghiệp vụ cần chuyển đổi.
