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

#### Scenario: Product của confirmed chuyển inactive
- **WHEN** Product trong đơn `CONFIRMED` chuyển inactive sau khi đơn đã được xác nhận
- **THEN** hệ thống giữ snapshot/dòng đơn để tiếp tục chuẩn bị và giao, không làm mất thông tin đơn cũ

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

#### Scenario: Tạo đơn mới với Product inactive
- **WHEN** coordinator tạo đơn mới có Product inactive
- **THEN** hệ thống từ chối và không tạo Order hoặc OrderItem

#### Scenario: Tăng quantity của Product inactive
- **WHEN** coordinator tăng quantity của dòng hiện hữu sau khi Product chuyển inactive
- **THEN** hệ thống từ chối và giữ quantity cũ, bất kể đơn đang `DRAFT` hay `CONFIRMED`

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

### Requirement: Nhật ký đơn và phiên bản khi sửa

Theo `BR-007`, `BR-012` và `DEC-011`, thao tác ghi đơn MUST commit cùng nhật ký. Coordinator SHALL đọc audit phân trang với actor, before/after và lý do hủy nếu có. UI MUST gửi `expected_version` trên PATCH. API chấp nhận body legacy thiếu trường đó. List MUST đọc số dòng và tổng dẫn xuất; OrderItem snapshot là căn cứ tính tiền.

#### Scenario: Điều phối sửa từ phiên bản cũ

- **WHEN** Coordinator gửi expected version đã lỗi thời
- **THEN** API trả `409 CONCURRENT_UPDATE` và giữ nguyên dữ liệu và số bản ghi audit

#### Scenario: Tra cứu thay đổi sau khi hủy

- **WHEN** Coordinator mở lịch sử đơn sau khi hủy có lý do
- **THEN** hiển thị sự kiện hủy có actor và lý do, còn vai trò hạn chế nhận `403` nếu gọi API lịch sử
