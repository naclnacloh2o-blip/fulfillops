# SPEC-005 · Hợp đồng tích hợp

> Hợp đồng của mô hình chuyến xe nội bộ đã thử nghiệm. Xem [mục lục đặc tả](README.md) để tra API theo phạm vi hiện hành.

Phần này cụ thể hóa API của [SPEC-005](SPEC-005-transport.md). Các quyết định được áp dụng cho bản S3. Dữ liệu điện thoại và mốc giao hẹn thuộc đơn. Kết quả chuyến và phép chiếu tiến độ đọc các thực thể nguồn.

## Nguồn lực và chuyến

Lệnh tạo bằng POST trả 201. Lệnh PATCH và chuyển trạng thái trả 200. Lệnh ghi kết quả lần đầu và retry cùng idempotency key có thể cùng trả 201 và luôn giữ cùng `attempt_id`.

- `GET /api/transport/resources` trả `{vehicles,drivers}`. Vehicle có `id,vehicle_code,plate_number,max_payload_grams,active,version,busy_intervals`. Driver có `id,full_name,username,license_number,active,version,busy_intervals`. Mỗi interval có `trip_id,scheduled_start_at,scheduled_end_at,status`. Tài xế DRIVER hiện hữu chưa có profile bắt đầu với tên/username từ tài khoản, `license_number:null,version:0`, hoạt động theo tài khoản. Profile không tạo tài khoản đăng nhập mới.
- `PATCH /api/transport/drivers/:id` nhận `{expected_version,license_number?,active?}` và trả Driver. `license_number` cho phép null. Chỉ điều phối viên được sửa. Tắt tài nguyên đang có chuyến DRAFT, READY hoặc IN_TRANSIT trả 409. Tải xe cũng phải giữ được số hàng của chuyến đang hoạt động.
- `GET /api/transport/eligible-allocations?warehouse_id=&trip_id=` chỉ Coordinator. Trả `{items}`, mỗi phần có `id,order_id,order_code,warehouse_id,warehouse_code,items:[{id,product_code,product_name,quantity,unit,unit_weight_grams}]`. Chỉ lô đã xuất chưa gắn chuyến hoặc đang gắn vào chính chuyến DRAFT truyền qua bộ lọc. Điều kiện này được kiểm tra lại khi ghi.
- `GET /api/transport/trips` trả `{items:[Trip]}`, với bộ lọc tùy chọn `status,warehouse_id,scheduled_from,scheduled_to`. Driver chỉ nhận chuyến được gán. GET chi tiết và các lệnh cập nhật trả một Trip. Mã chuyến được sinh bởi hệ thống.
- Trip gồm `id,trip_code,warehouse_id,warehouse_code,driver_user_id,driver_name,vehicle_id,vehicle_code,plate_number,max_payload_grams,payload_grams,scheduled_start_at,scheduled_end_at,status,version,started_at,completed_at,allocations`. Mỗi allocation nhúng có `id,order_id,order_code,recipient_name,recipient_phone,delivery_address,expected_delivery_at,items`. Mỗi item có `id,product_code,product_name,unit,quantity,delivered_quantity,remaining_quantity,last_outcome,last_reason`. Không trả tiền hoặc dữ liệu xác thực.
- Gram trả chuỗi thập phân nhất quán. Input xe cho phép số nguyên dương an toàn hoặc chuỗi chữ số đến 9.223.372.036.854.775.807 gram theo phạm vi bigint PostgreSQL. Ngày giờ input phải có timezone và được trả UTC ISO-8601. Sau khi ghi kết quả, `POST …/delivery-attempts` trả `{attempt_id,trip}` và driver có thể tiếp tục với version mới. Result mỗi lần ghi bao phủ ít nhất một item chưa giao hết. Hoàn tất yêu cầu mọi item phải đã giao đủ hoặc có kết quả partial/failed.
- Phiên bản thực hiện dùng `expected_version` trên lệnh sửa, ready/start/complete/cancel. Khoảng lịch nửa mở không cho trùng giữa các lịch đang giữ chỗ. Bắt đầu chỉ thành công khi tài xế và xe chưa trên một chuyến IN_TRANSIT khác, kể cả hai khoảng lịch dự kiến liền nhau. Cho phép bắt đầu sớm hoặc muộn so với giờ hẹn nếu tài nguyên thực tế rảnh. Quy tắc tránh giao một người hoặc một xe cho hai chuyến đồng thời, đồng thời không khóa nghiệp vụ khi lịch thay đổi.

## Trường giao nhận trong đơn

`POST /api/orders` và `PATCH /api/orders/:id` cho phép `recipient_phone` và `expected_delivery_at` tùy chọn. Điện thoại là chuỗi từ 7 đến 25 ký tự, có ít nhất 7 chữ số, chỉ chứa chữ số, dấu cộng ở đầu, dấu cách, ngoặc và gạch nối. Mốc giao hẹn là ISO-8601 có timezone. PATCH nhận null để xóa giá trị khi đơn còn sửa được. Giá trị vắng trên đơn cũ giữ null. CSV v1 giữ đúng 5 cột và tạo null cho hai trường này. Không bù giả dữ liệu. Chỉ detail/list dành Coordinator và chuyến của chính assigned driver được nhận thông tin liên hệ. Sau khi giữ hàng, chỉ cho sửa liên hệ trước bàn giao theo UC-14. Mọi PATCH đơn yêu cầu lý do theo SPEC-003.

`GET /api/transport/orders/:id/progress` dành Coordinator, trả `{order_id,status,fulfillment_status,items:[{order_item_id,product_code,ordered_quantity,allocated_quantity,warehouse_held_quantity,handed_over_quantity,delivered_quantity,missing_quantity,supplemental_in_process_quantity,returned_total_quantity,lost_quantity,outside_warehouse_quantity}]}`. Màn hình đơn hiển thị kết quả từ endpoint này. Công thức xem BR-039. Không ghi đè `Order.status` và không cộng các đơn vị SKU khác nhau để xác định đủ.

Theo từng dòng đơn, bỏ lô đã hủy. Phân bổ và bàn giao tính theo lượt lô (gồm lô bù), không cộng các cột chặng với nhau. Số đang soạn/chờ là lượng còn tại kho theo đối soát. Thiếu bằng đặt trừ giao thành công, tối thiểu 0. Hoàn gồm cả tốt và hỏng. Lượng chưa về sau kết quả giao nằm ở outside_warehouse_quantity, chuyển thành lost_quantity khi đóng thiếu có chứng cứ.

UC-13 cho phép điều phối viên dùng `GET /api/orders?status=CONFIRMED&fulfillment_status=IN_TRANSIT&expected_delivery_at=2030-08-13`. Kết quả dùng cùng tập giá trị với progress. Hạn là một ngày YYYY-MM-DD từ 00 giờ UTC+7 đến trước 00 giờ hôm sau, bỏ đơn không hạn khi lọc ngày. Kết hợp AND với q, status, import_batch_id trước khi tính tổng và chia trang. Sai giá trị trả 400, nhân viên kho dùng bộ lọc riêng của điều phối trả 403.

## Tiêu chí bổ sung từ thiết kế

| AC | Tiêu chí | TC |
| --- | --- | --- |
| AC-FR031-02 | Coordinator sửa license/active theo version, từ chối tắt tài xế hoặc xe đang giữ chuyến. Không đổi tài khoản đăng nhập | TC-062 |
| AC-FR037-03 | Hai lịch liền nhau được tạo. Khởi hành chuyến thứ hai bị chặn nếu cùng xe hoặc tài xế vẫn đang chạy chuyến thứ nhất | TC-072 |
| AC-FR037-04 | Liên hệ và hẹn giao nhập đúng kiểu, null hợp lệ. Chỉ Coordinator và tài xế được gán xem qua endpoint tương ứng. CSV v1 vẫn tương thích | TC-058 |
| AC-FR037-05 | Coordinator lập xe/chuyến, tài xế nhìn đúng phần hàng và hoàn tất qua UI với trạng thái đọc lại | TC-059 |
