# Tasks

## 1. Đồng bộ contract và migration

- [ ] 1.1 Đối chiếu ERD/API/CSV mẫu, projection role và error envelope với ba spec; TV1 xác nhận không còn tài liệu hai-file mâu thuẫn.
- [ ] 1.2 Đối chiếu migration đầu đã có với Order/OrderItem, UUID, unique, FK, quantity, status và snapshot trên database sạch; nếu cần thay đổi, phối hợp TV1 review migration tiếp theo.

## 2. Quản lý đơn

- [ ] 2.1 Thêm module/validator đơn dùng chung; test mã, address, item, duplicate và product active.
- [ ] 2.2 Thực hiện transitions DRAFT/CONFIRMED/CANCELLED và snapshot; test sửa quantity giữ giá, add/replace lấy snapshot mới, cancelled chỉ đọc nhưng vẫn có availability tham khảo.
- [ ] 2.3 Test Product inactive không được dùng khi tạo đơn mới hoặc tăng quantity; confirmed cũ giữ snapshot và tiếp tục xử lý. Chưa triển khai việc thêm Product inactive vào đơn đã tồn tại, giảm quantity hoặc hành vi xác nhận/sửa DRAFT chứa Product vừa inactive trước khi TV1 chốt.
- [ ] 2.4 Áp dụng projection Coordinator/Warehouse/Driver và UI chung; test không lộ recipient/address/price cho Warehouse/Driver.

## 3. Một file CSV

- [ ] 3.1 Thêm parser một file UTF-8/BOM, CSV quoted chuẩn, theo dõi dòng vật lý bắt đầu record (header là dòng 1), header linh hoạt đúng năm cột và giới hạn 5 MiB/5.000 logical record.
- [ ] 3.2 Nhóm record theo order code, kiểm tra thông tin order sau trim, duplicate pair/product/quantity và order code database bằng validator chung.
- [ ] 3.3 Trả tối đa 100 lỗi đầu với code/message/details, `row`/field/reason và cờ còn lỗi nhưng không phản chiếu dữ liệu người nhận nhạy cảm; transaction rollback toàn bộ khi parse/validation/unique race lỗi.
- [ ] 3.4 Thêm UI upload một file, file mẫu đúng/sai và thông báo số order/item; không thêm preview Sprint 1.

## 4. Availability

- [ ] 4.1 Thêm service theo active warehouse và ENOUGH/SHORTAGE/UNKNOWN; test ưu tiên shortage và giữ chi tiết unknown.
- [ ] 4.2 Áp dụng Coordinator/Warehouse được xem, Driver `403`; test không thay đổi tồn, không ghép kho và kết quả đổi khi dữ liệu đổi.

## 5. Kiểm tra tích hợp

- [ ] 5.1 Chạy typecheck/build/test và smoke frontend → API → PostgreSQL cho thủ công, CSV, transition, projection và availability trên database sạch/seed.

## Workflow follow-up

- Archive change chỉ sau khi PR merge và kiểm thử tích hợp đạt.
