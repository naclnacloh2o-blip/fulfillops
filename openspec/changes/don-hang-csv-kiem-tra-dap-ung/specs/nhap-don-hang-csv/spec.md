# Spec Delta

## Purpose

Cho phép Coordinator nhập đơn và item từ một CSV, báo lỗi rõ và chỉ ghi khi toàn bộ file hợp lệ.

## ADDED Requirements

### Requirement: Một file và contract header
Hệ thống SHALL nhận một CSV có đúng năm cột `order_code`, `recipient_name`, `delivery_address`, `product_code`, `quantity`; thứ tự MAY thay đổi, nhưng thiếu/trùng/cột lạ MUST là lỗi.

#### Scenario: Header hợp lệ khác thứ tự
- **WHEN** file có đủ đúng năm tên cột theo thứ tự khác
- **THEN** hệ thống ánh xạ theo tên và tiếp tục validation

#### Scenario: Cột thừa
- **WHEN** header có cột ngoài contract
- **THEN** hệ thống báo lỗi header và không ghi dữ liệu

### Requirement: Encoding và giới hạn file
CSV MUST là UTF-8, MAY có BOM, không vượt 5 MiB và không vượt 5.000 data record logic. Parser MUST hỗ trợ dấu phẩy, dấu nháy và newline trong field quoted theo CSV chuẩn.

#### Scenario: Field có newline hợp lệ
- **WHEN** delivery address quoted chứa newline đúng cú pháp
- **THEN** parser coi đó là một field trong một logical record và vẫn ghi nhận `row` là dòng vật lý bắt đầu record, với header tính là dòng 1

#### Scenario: Vượt giới hạn
- **WHEN** file vượt 5 MiB hoặc 5.000 data record
- **THEN** hệ thống từ chối trước khi ghi

### Requirement: Nhóm record thành đơn
Mỗi record SHALL là một item; các record cùng normalized order code SHALL tạo một Order. Recipient name/address trong cùng group MUST giống nhau sau trim.

#### Scenario: Một đơn nhiều sản phẩm
- **WHEN** nhiều record có cùng order code, thông tin order nhất quán và product khác nhau
- **THEN** hệ thống tạo một Order với nhiều OrderItem

#### Scenario: Địa chỉ không nhất quán
- **WHEN** các record cùng order code có delivery address khác nhau sau trim
- **THEN** hệ thống báo các record liên quan và không tự chọn một địa chỉ

### Requirement: Không trùng order-product và không cập nhật đơn cũ
Cặp normalized order code/product code MUST duy nhất trong file; order code của group MUST chưa tồn tại trong database.

#### Scenario: Cặp trùng
- **WHEN** hai record cùng order code và product code sau chuẩn hóa
- **THEN** hệ thống báo lỗi thay vì cộng quantity

#### Scenario: Order code đã tồn tại
- **WHEN** file chứa order code đã có trong database
- **THEN** hệ thống báo lỗi và không cập nhật đơn cũ

### Requirement: Validation nghiệp vụ và lỗi hữu ích
Hệ thống MUST kiểm tra required fields, địa chỉ, Product active, quantity nguyên dương và mọi rule tạo đơn. Response lỗi MUST dùng `code`, `message`, `details`; mỗi detail nêu `row` là dòng vật lý bắt đầu record (header là dòng 1), `field` và `reason`, nhưng MUST không lặp lại tên/địa chỉ người nhận hoặc giá trị nhạy cảm từ file. Hệ thống SHALL trả/hiển thị tối đa 100 lỗi đầu và cho biết danh sách đã bị cắt nếu còn lỗi.

#### Scenario: Có hơn 100 lỗi
- **WHEN** file có hơn 100 lỗi độc lập
- **THEN** hệ thống trả 100 lỗi đầu, cho biết còn lỗi và không ghi dữ liệu

### Requirement: Nhập nguyên tử không preview
Import MUST không có bước preview riêng trong Sprint 1; có lỗi thì không ghi gì, toàn bộ hợp lệ thì tạo tất cả Order `DRAFT`/items trong một transaction và không lưu file gốc.

#### Scenario: Một record lỗi
- **WHEN** bất kỳ record nào lỗi
- **THEN** database không có Order/OrderItem mới từ lần import

#### Scenario: Import thành công
- **WHEN** toàn bộ file hợp lệ
- **THEN** hệ thống tạo mọi đơn nháp, trả số đơn/số item và yêu cầu Coordinator kiểm tra/xác nhận sau

### Requirement: Tra lô nhập và định dạng lỗi

Theo `BR-011`, response thành công MUST chứa `import_batch_id`; Coordinator SHALL xem được đúng lô đó qua bộ lọc danh sách. 422 validation và 409 trùng mã MUST giới hạn 100 lỗi có metadata trước khi hiển thị. Sai độ rộng bản ghi trả 400 với dòng vật lý; lỗi DB không dự kiến trả 500 và rollback.

#### Scenario: Mở lô vừa nhập

- **WHEN** Coordinator chọn xem các đơn vừa tạo từ kết quả import
- **THEN** UI mở danh sách lọc theo UUID lô, không chứa đơn của lô khác

#### Scenario: Có hơn 100 mã đơn đã tồn tại

- **WHEN** file hợp lệ về cấu trúc nhưng 101 mã đơn đã tồn tại
- **THEN** API trả 409 với 100 mục, cờ còn lỗi, và không ghi đơn hoặc audit mới
