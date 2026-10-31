# Spec Delta

## Purpose

Quản lý đơn nhiều sản phẩm, vòng đời do con người phê duyệt và snapshot lịch sử.

## ADDED Requirements

### Requirement: Mã đơn duy nhất
Tạo thủ công SHALL gợi ý mã và cho Coordinator sửa trước lưu; mã MUST duy nhất sau trim/lowercase.

#### Scenario: Mã đã tồn tại
- **WHEN** mã mới trùng sau chuẩn hóa
- **THEN** hệ thống từ chối và không ghi đè

### Requirement: Đơn có thông tin giao và ít nhất một item
Order MUST có recipient name, delivery address không rỗng sau trim và tối đa 500 ký tự, cùng ít nhất một OrderItem quantity nguyên dương.

#### Scenario: Đơn thiếu item hoặc địa chỉ
- **WHEN** coordinator lưu đơn thiếu item hoặc địa chỉ không hợp lệ
- **THEN** hệ thống từ chối và trả lỗi field tương ứng

### Requirement: Không lặp sản phẩm trong cùng đơn
Mỗi Product MUST xuất hiện tối đa một lần trong cùng Order; cùng Product ở Order khác là hợp lệ.

#### Scenario: Item trùng
- **WHEN** hai item trong một đơn tham chiếu cùng Product
- **THEN** hệ thống báo lỗi thay vì cộng quantity

### Requirement: Vòng đời đơn
Order mới SHALL là `DRAFT`; Coordinator SHALL confirm thành `CONFIRMED`, sửa confirmed mà vẫn giữ `CONFIRMED`, hoặc cancel thành `CANCELLED`. Cancelled MUST chỉ đọc, không sửa/phục hồi/xóa cứng.

#### Scenario: Confirm đơn thiếu hàng
- **WHEN** coordinator xác nhận đơn hợp lệ đang shortage/unknown
- **THEN** hệ thống vẫn chuyển `CONFIRMED` mà không giữ/trừ tồn

#### Scenario: Sửa confirmed
- **WHEN** coordinator sửa đơn `CONFIRMED` bằng dữ liệu hợp lệ
- **THEN** hệ thống lưu, giữ `CONFIRMED` và yêu cầu availability được tính lại

#### Scenario: Sửa cancelled
- **WHEN** coordinator cố sửa hoặc phục hồi đơn `CANCELLED`
- **THEN** hệ thống từ chối và giữ nguyên đơn

### Requirement: Snapshot dòng đơn
OrderItem MUST giữ product code/name/unit, giá bán nguyên VND và nullable unit weight kg tại lúc thêm.

#### Scenario: Sửa quantity
- **WHEN** coordinator đổi quantity của item hiện hữu
- **THEN** hệ thống giữ nguyên mọi snapshot, đặc biệt unit price

#### Scenario: Thêm hoặc đổi sản phẩm
- **WHEN** coordinator thêm Product mới vào đơn hoặc đổi Product bằng xóa/thêm
- **THEN** item mới nhận snapshot catalog hiện tại của Product mới

### Requirement: Projection theo vai trò
Coordinator SHALL xem dữ liệu đầy đủ. Warehouse/Driver SHALL nhận `id` kỹ thuật, order code/status, `item_type_count` được tính từ các dòng, và item product code/name/quantity/unit; MUST không nhận recipient, address hoặc price. Danh sách có tổng số đơn theo bộ lọc cho cả ba vai trò.

#### Scenario: Driver đọc đơn
- **WHEN** Driver mở chi tiết đơn
- **THEN** response chỉ có trường tối thiểu và không mô tả assignment/trip chưa tồn tại

#### Scenario: Danh sách đơn có hai loại sản phẩm
- **WHEN** Warehouse hoặc Driver xem đơn có hai dòng sản phẩm khác nhau
- **THEN** response có `id` để mở chi tiết và `item_type_count` bằng `2`, không chứa người nhận, địa chỉ hoặc giá

#### Scenario: Unit khác nhau
- **WHEN** đơn có item khác unit
- **THEN** hệ thống hiển thị riêng và không cộng thành tổng kiện/thùng
