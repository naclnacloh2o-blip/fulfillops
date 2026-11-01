# Design

## Context

Change phụ thuộc auth/permissions và catalog/inventory cùng database. Một file CSV ưu tiên thao tác người dùng, còn database vẫn tách Order/OrderItem để truy vấn đúng quan hệ.

## Goals / Non-Goals

**Goals:** một model/validator dùng cho thủ công và CSV; import nguyên tử có lỗi chỉ rõ; availability giải thích được theo kho/item.

**Non-Goals:** preview CSV, cập nhật đơn cũ bằng CSV, lưu file upload, reserve/allocate/decrement, lưu lịch sử availability hoặc cộng unit khác nhau.

## Decisions

1. `Order`/`OrderItem` có UUID; unique `orderCode` sau trim/lowercase và unique `(orderId, productId)`. Status: `DRAFT`, `CONFIRMED`, `CANCELLED`.
2. Order bắt buộc recipient name và delivery address (một text field, trim, tối đa 500 ký tự); có ít nhất một item quantity nguyên dương.
3. Confirmed sửa hợp lệ vẫn giữ `CONFIRMED`; availability cũ không dùng lại. Cancelled chỉ đọc, không sửa/phục hồi/xóa cứng, nhưng vẫn được tính availability tham khảo từ snapshot/tồn hiện tại mà không khôi phục đơn hoặc thay đổi tồn.
4. OrderItem snapshot product code/name/unit, unit price VND và nullable unit weight kg khi được thêm. Sửa quantity giữ snapshot; thêm sản phẩm lấy snapshot hiện tại; đổi sản phẩm là xóa dòng cũ/thêm dòng mới.
5. CSV một file multipart, đúng năm header `order_code`, `recipient_name`, `delivery_address`, `product_code`, `quantity` theo thứ tự bất kỳ; thiếu/trùng/cột lạ là lỗi. Không có cột giá/khối lượng.
6. Mỗi CSV record là một item; các record cùng normalized order code được nhóm thành một order. Recipient name/address của cùng order phải giống nhau sau trim (so sánh phần còn lại chính xác); lệch thì báo các record liên quan. Duplicate normalized order+product là lỗi; order code đã có database là lỗi, không update đơn cũ.
7. Parser tuân CSV chuẩn cho dấu phẩy, dấu nháy và xuống dòng trong trường quoted. Giới hạn 5.000 là số data record logic, không phải số dòng vật lý. Parser phải theo dõi số dòng vật lý bắt đầu mỗi record, tính header là dòng 1, để lỗi luôn báo đúng `row` kể cả record quoted nhiều dòng.
8. UTF-8 chấp nhận BOM, file tối đa 5 MiB. Collector trả tối đa 100 lỗi đầu và cờ/thông tin còn lỗi; không vì cắt danh sách lỗi mà cho phép ghi dữ liệu.
9. Không preview riêng. Sau full validation, một transaction tạo mọi order `DRAFT`/items; lỗi parse/business/unique race rollback toàn bộ; không lưu file gốc.
10. Availability chỉ xét warehouse active. Item: `ENOUGH`, `SHORTAGE`, `UNKNOWN`. Warehouse tổng: known shortage → `SHORTAGE`; nếu không shortage nhưng có unknown → `UNKNOWN`; còn lại `ENOUGH`. Kết quả có thời điểm tính và không tạo reservation.
11. Coordinator xem đầy đủ và ghi; Warehouse/Driver nhận id kỹ thuật, order code/status, số loại sản phẩm và item code/name/quantity/unit. Warehouse được gọi availability; Driver bị từ chối. Hai role không nhận recipient/address/price.
12. Product inactive không được dùng khi tạo đơn mới hoặc dùng để tăng quantity của dòng hiện hữu. Đơn đã `CONFIRMED` trước khi Product inactive giữ snapshot và tiếp tục được chuẩn bị/giao. Việc thêm Product inactive vào đơn đã tồn tại, giảm quantity và hành vi xác nhận/sửa đơn `DRAFT` đã chứa Product vừa inactive còn chờ TV1 quyết định; implementation không được tự suy.

## Risks / Trade-offs

- Thông tin order bị lặp trong CSV: yêu cầu thống nhất sau trim, không tự chọn dòng đầu.
- Trường quoted nhiều dòng làm lệch line: giới hạn theo logical record và bắt buộc parser lưu dòng vật lý bắt đầu record.
- Concurrent import cùng order code: unique constraint và transaction rollback request thua.
- Import lớn dùng bộ nhớ: 5 MiB/5.000 record và từ chối sớm.
- Snapshot lặp dữ liệu catalog: chủ đích bảo toàn lịch sử.

## Migration Plan

1. Đối chiếu ERD/API/CSV mẫu với migration đầu đã có; nếu cần thay đổi schema/migration thì TV1 review.
2. Thực hiện validator/domain service chung, backend/UI trong app hiện có.
3. Test thủ công, CSV parse/atomic/race, transitions, projection theo role và availability.
4. Chỉ archive sau merge và smoke test frontend → API → PostgreSQL đạt.
