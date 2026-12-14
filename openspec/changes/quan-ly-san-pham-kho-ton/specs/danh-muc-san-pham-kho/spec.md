# Spec Delta

## Purpose

Thiết lập catalog sản phẩm và kho dùng chung cho mọi feature Sprint 1.

## ADDED Requirements

### Requirement: Sản phẩm có mã duy nhất
Coordinator SHALL tạo/đọc/cập nhật sản phẩm; mã MUST duy nhất sau trim/lowercase.

#### Scenario: Mã trùng sau chuẩn hóa
- **WHEN** mã mới chỉ khác mã hiện có bởi hoa/thường hoặc khoảng trắng ngoài
- **THEN** hệ thống từ chối và không tạo sản phẩm

### Requirement: Đơn vị tính cố định
Đơn vị sản phẩm MUST thuộc `cái`, `hộp`, `thùng`, `chai`, `túi`, `gói`; Sprint 1 MUST không tự quy đổi giữa các đơn vị.

#### Scenario: Đơn vị không thuộc danh sách
- **WHEN** coordinator nhập một đơn vị ngoài danh sách
- **THEN** hệ thống từ chối và trả các giá trị được phép

### Requirement: Giá bán VND
Sản phẩm MUST có giá bán hiện tại bằng số nguyên VND không âm.

#### Scenario: Giá có phần thập phân hoặc âm
- **WHEN** coordinator nhập giá âm hoặc không phải số nguyên
- **THEN** hệ thống từ chối và giữ nguyên dữ liệu

### Requirement: Khối lượng kg tùy chọn
Khối lượng đơn vị MAY để trống; nếu có MUST lớn hơn 0, không vượt 100.000 kg và có tối đa ba chữ số thập phân.

#### Scenario: Chưa biết khối lượng
- **WHEN** coordinator để trống khối lượng
- **THEN** hệ thống lưu sản phẩm mà không tự suy ra `0`

#### Scenario: Khối lượng ngoài giới hạn
- **WHEN** khối lượng bằng `0`, âm, vượt 100.000 hoặc có hơn ba chữ số thập phân
- **THEN** hệ thống từ chối

### Requirement: Kho có địa chỉ bắt buộc
Kho MUST có mã duy nhất sau chuẩn hóa, tên và một trường địa chỉ không rỗng sau trim, tối đa 500 ký tự.

#### Scenario: Địa chỉ không hợp lệ
- **WHEN** coordinator để địa chỉ trống/toàn khoảng trắng hoặc dài hơn 500 ký tự
- **THEN** hệ thống từ chối và nêu trường cần sửa

### Requirement: Ngừng hoạt động thay vì xóa dữ liệu đã phát sinh
Sprint 1 MUST không cung cấp xóa cứng Product/Warehouse, kể cả đối tượng chưa được sử dụng; coordinator SHALL có thể chuyển active=false. Product inactive MUST không được thêm vào đơn mới hoặc tăng quantity đã đặt; dữ liệu cũ vẫn đọc được và đơn đã xác nhận vẫn được tiếp tục xử lý. Quy tắc ghi tồn cho Product/Warehouse inactive nằm trong spec tồn kho.

#### Scenario: Ngừng sản phẩm đã có trong đơn
- **WHEN** coordinator ngừng hoạt động sản phẩm đã được dùng
- **THEN** đơn cũ vẫn đọc được và sản phẩm không được chọn cho dòng đơn mới

#### Scenario: Ngừng kho
- **WHEN** coordinator ngừng hoạt động kho
- **THEN** dữ liệu cũ vẫn đọc được và kho không tham gia availability mới

#### Scenario: Yêu cầu xóa cứng đối tượng chưa dùng
- **WHEN** client yêu cầu xóa cứng Product hoặc Warehouse dù chưa có dữ liệu tham chiếu
- **THEN** API không cung cấp thao tác xóa cứng; người điều phối có thể ngừng hoạt động đối tượng

### Requirement: Phân quyền catalog
Coordinator và Warehouse SHALL đọc catalog; chỉ Coordinator SHALL ghi. Driver MUST không đọc catalog độc lập với đơn.

#### Scenario: Driver gọi danh sách sản phẩm
- **WHEN** Driver gọi API catalog
- **THEN** hệ thống trả `403`

### Requirement: Giao diện tra cứu và duy trì catalog

Giao diện SHALL có tra cứu sản phẩm, kho và trạng thái hoạt động theo `FR-004`.. `FR-006`. Coordinator SHALL được tạo, sửa, ngừng hoạt động; Warehouse Staff SHALL chỉ đọc; Driver MUST không truy cập.

#### Scenario: Điều phối cập nhật catalog

- **WHEN** Coordinator lưu form sản phẩm hoặc kho
- **THEN** giao diện hiển thị dữ liệu backend đã lưu hoặc thông báo có trường lỗi
