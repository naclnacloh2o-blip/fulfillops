# Spec Delta

## ADDED Requirements

### Requirement: Chạy khung FulfillOps bằng Docker
Nhóm SHALL có thể chạy frontend, backend và PostgreSQL trong môi trường phát triển dùng chung cấu hình.

#### Scenario: Khởi động và kiểm tra kết nối
- **WHEN** thành viên khởi động các service theo hướng dẫn
- **THEN** frontend truy cập được từ máy và hiển thị trạng thái backend và database sau khi hai kiểm tra thành công

#### Scenario: Chỉnh sửa mã nguồn
- **WHEN** thành viên chỉnh sửa mã frontend hoặc backend trên máy
- **THEN** thay đổi được đồng bộ để ứng dụng phát triển cập nhật mà không tạo project riêng

### Requirement: Giữ dữ liệu local
Database SHALL giữ dữ liệu trong volume khi dừng và khởi động lại container thông thường.

#### Scenario: Dừng môi trường
- **WHEN** thành viên dừng các service mà không xóa volume
- **THEN** dữ liệu PostgreSQL local vẫn tồn tại cho lần khởi động tiếp theo
