# Spec Delta

## Purpose

Cung cấp tín hiệu tối thiểu để nhóm xác nhận frontend, backend và database của FulfillOps đang kết nối đúng trước khi phát triển feature.

## ADDED Requirements

### Requirement: Kiểm tra trạng thái backend
Hệ thống SHALL cung cấp một kiểm tra công khai cho biết backend có đang phản hồi hay không.

#### Scenario: Backend đang hoạt động
- **WHEN** client gửi yêu cầu kiểm tra trạng thái backend
- **THEN** backend trả kết quả thành công với trạng thái `ok`

### Requirement: Kiểm tra kết nối database
Hệ thống SHALL kiểm tra kết nối database thật và không báo thành công khi không thể truy cập PostgreSQL.

#### Scenario: Database kết nối được
- **WHEN** client gửi yêu cầu kiểm tra database và PostgreSQL có thể truy cập
- **THEN** backend trả kết quả thành công với trạng thái `ok`

#### Scenario: Database không kết nối được
- **WHEN** client gửi yêu cầu kiểm tra database và PostgreSQL không thể truy cập
- **THEN** backend trả trạng thái dịch vụ chưa sẵn sàng mà không tiết lộ thông tin kết nối

### Requirement: Hiển thị trạng thái nền tảng
Frontend SHALL hiển thị riêng trạng thái backend và database để người phát triển nhận biết phần nào chưa sẵn sàng.

#### Scenario: Nền tảng sẵn sàng
- **WHEN** frontend nhận kết quả thành công từ hai kiểm tra
- **THEN** giao diện hiển thị backend và database đang hoạt động

#### Scenario: Một thành phần gặp lỗi
- **WHEN** một kiểm tra thất bại hoặc không nhận được phản hồi
- **THEN** giao diện chỉ rõ thành phần gặp lỗi và không hiển thị toàn bộ nền tảng là thành công
