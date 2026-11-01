# Spec Delta

## Purpose

Đánh giá từng kho active từ tồn hiện tại, phân biệt thiếu đã biết với unknown và không thay đổi tồn.

## ADDED Requirements

### Requirement: Đánh giá từng item tại từng kho active
Hệ thống SHALL so sánh từng OrderItem với Inventory cùng Product tại từng Warehouse active.

#### Scenario: Known enough
- **WHEN** quantity tồn đã biết lớn hơn hoặc bằng nhu cầu
- **THEN** item là `ENOUGH`

#### Scenario: Known shortage
- **WHEN** quantity tồn đã biết nhỏ hơn nhu cầu
- **THEN** item là `SHORTAGE` và nêu số thiếu

#### Scenario: Missing row
- **WHEN** không có Inventory cho cặp
- **THEN** item là `UNKNOWN`, available quantity không được giả thành `0`

### Requirement: Kết luận mỗi kho theo ưu tiên
Warehouse SHALL là `SHORTAGE` nếu có known shortage; nếu không shortage nhưng có unknown thì `UNKNOWN`; chỉ khi mọi item đủ mới `ENOUGH`.

#### Scenario: Vừa shortage vừa unknown
- **WHEN** kho có một item shortage và một item unknown
- **THEN** tổng là `SHORTAGE` và chi tiết vẫn nêu item unknown

### Requirement: Luôn tính từ dữ liệu hiện tại
Mỗi lần kiểm tra MUST tính từ OrderItem/Inventory hiện tại và trả thời điểm tính; kết quả cũ MUST không dùng sau khi đơn/tồn đổi.

#### Scenario: Sửa đơn hoặc tồn
- **WHEN** dữ liệu thay đổi rồi kiểm tra lại
- **THEN** hệ thống trả kết quả mới

#### Scenario: Kiểm tra đơn cancelled
- **WHEN** Coordinator hoặc Warehouse kiểm tra availability của đơn `CANCELLED`
- **THEN** hệ thống tính kết quả tham khảo từ snapshot/tồn hiện tại mà không khôi phục đơn, đổi trạng thái hoặc thay đổi tồn

### Requirement: Không thay đổi tồn hoặc ghép kho
Availability MUST không reserve, allocate, decrement hoặc cộng nhiều kho thành phương án đáp ứng.

#### Scenario: Tổng nhiều kho đủ nhưng từng kho thiếu
- **WHEN** không kho nào đủ toàn bộ đơn
- **THEN** hệ thống không kết luận đủ bằng cách cộng các kho

### Requirement: Quyền availability
Coordinator và Warehouse SHALL được đọc availability; Driver MUST bị từ chối.

#### Scenario: Warehouse kiểm chứng
- **WHEN** Warehouse yêu cầu availability của đơn đã lưu
- **THEN** hệ thống trả kết quả từng kho/item mà không thay đổi dữ liệu

#### Scenario: Driver gọi availability
- **WHEN** Driver gọi API availability
- **THEN** hệ thống trả `403`
