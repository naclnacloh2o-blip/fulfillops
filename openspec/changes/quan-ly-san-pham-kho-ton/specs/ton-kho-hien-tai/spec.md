# Spec Delta

## Purpose

Biểu diễn tồn hiện tại theo sản phẩm–kho và phân biệt unknown với zero.

## ADDED Requirements

### Requirement: Một bản ghi cho mỗi cặp
Hệ thống MUST có tối đa một Inventory cho cùng Product/Warehouse và SHALL chống trùng bằng ràng buộc database.

#### Scenario: Cặp đã tồn tại
- **WHEN** coordinator cố tạo Inventory thứ hai cho cùng cặp
- **THEN** hệ thống từ chối và hướng cập nhật bản ghi hiện tại

### Requirement: Quantity nguyên không âm
Inventory quantity MUST là số nguyên không âm; chỉ Coordinator SHALL tạo/cập nhật.

#### Scenario: Tồn bằng zero
- **WHEN** coordinator đặt quantity `0`
- **THEN** hệ thống lưu `0` như giá trị đã biết

#### Scenario: Quantity sai
- **WHEN** quantity âm hoặc có phần thập phân
- **THEN** hệ thống từ chối và giữ dữ liệu cũ

### Requirement: Unknown khác zero
Thiếu Inventory row MUST được biểu diễn là chưa có dữ liệu, không tự suy thành `0`.

#### Scenario: Cặp chưa khai báo
- **WHEN** người có quyền đọc cặp chưa có Inventory
- **THEN** hệ thống trả trạng thái unknown và không trả quantity `0` giả

### Requirement: Chỉ dùng tham chiếu active cho thao tác mới
Tạo/cập nhật Inventory MUST tham chiếu Product/Warehouse tồn tại và active.

#### Scenario: Tham chiếu inactive
- **WHEN** coordinator ghi tồn cho Product hoặc Warehouse inactive
- **THEN** hệ thống từ chối

### Requirement: Phân quyền tồn
Coordinator SHALL đọc/ghi Inventory; Warehouse SHALL chỉ đọc; Driver MUST không đọc tồn độc lập.

#### Scenario: Warehouse cập nhật tồn
- **WHEN** Warehouse gửi yêu cầu thay đổi quantity
- **THEN** hệ thống trả `403` và giữ nguyên dữ liệu

#### Scenario: Driver đọc tồn
- **WHEN** Driver gọi API tồn
- **THEN** hệ thống trả `403`

### Requirement: Đọc không làm thay đổi tồn
Đọc tồn hoặc tính availability MUST không giữ, phân bổ hoặc trừ quantity.

#### Scenario: Tính availability
- **WHEN** module đơn đọc Inventory để tính kết quả
- **THEN** quantity trước và sau không thay đổi

### Requirement: Version và sổ biến động tồn

Theo `BR-005` và `BR-012`, hệ thống MUST ghi một movement cùng transaction ghi tồn. Cặp hiện hữu MUST có `expected_version` khớp với bản ghi; cặp chưa khai báo chấp nhận 0 hoặc bỏ trường. Coordinator SHALL xem sổ biến động phân trang. Migration mở sổ cho cặp đã có số dư nhưng chưa có movement, không tự gán actor.

#### Scenario: Hai người lưu cùng một version

- **WHEN** hai Coordinator cùng ghi một cặp với cùng version hiện tại
- **THEN** chỉ một thao tác thành công, version tăng một lần và chỉ sinh một movement; thao tác còn lại nhận `409 CONCURRENT_UPDATE`

#### Scenario: Đọc tồn từ giao diện

- **WHEN** người có quyền chọn một cặp kho–sản phẩm
- **THEN** giao diện hiển thị số thực tế/version nếu có bản ghi, hoặc `UNKNOWN` nếu chưa khai báo
