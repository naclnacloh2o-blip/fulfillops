# Proposal

## Why

Nhóm cần một frontend, một backend và một kết nối PostgreSQL chạy chung trước khi phát triển feature. Khung này ngăn mỗi thành viên tự khởi tạo một ứng dụng hoặc database khác nhau.

## What Changes

- Tạo frontend và backend tối thiểu trong cùng repository.
- Cung cấp kiểm tra trạng thái backend và kết nối database.
- Quy định vị trí thêm feature frontend và module backend.
- Thêm cấu hình PostgreSQL local và hướng dẫn chạy ngắn.
- Không triển khai đăng nhập, sản phẩm, tồn kho, đơn hàng hoặc nghiệp vụ khác.

## Capabilities

### New Capabilities

- `nen-tang`: Cho phép người phát triển kiểm tra frontend, backend và database của khung chung đã sẵn sàng hay chưa.

### Modified Capabilities

Không có.

## Impact

Thay đổi cấu trúc frontend, backend, cấu hình môi trường local và lệnh chạy tại repository root. Chưa tạo bảng nghiệp vụ hoặc API nghiệp vụ.
