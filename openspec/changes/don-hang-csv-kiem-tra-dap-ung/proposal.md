# Proposal

## Why

Sprint 1 cần một luồng đơn dùng chung cho nhập thủ công và một file CSV, đồng thời cho người điều phối/nhân viên kho biết từng kho có đáp ứng toàn bộ đơn hay không. Con người xác nhận; kiểm tra không tự giữ hoặc trừ tồn.

## What Changes

- Lưu `Order` và `OrderItem` riêng; một đơn có nhiều sản phẩm, một sản phẩm tối đa một dòng trong cùng đơn.
- Coordinator tạo nháp, xác nhận, sửa đơn confirmed và hủy; cancelled là trạng thái kết thúc, chỉ đọc.
- Snapshot mã, tên, đơn vị, giá bán VND và khối lượng kg tại dòng đơn; sửa quantity giữ snapshot cũ, thêm sản phẩm lấy snapshot hiện tại.
- Warehouse/Driver chỉ đọc trường đơn tối thiểu; không nhận người nhận, địa chỉ hoặc giá. Warehouse xem availability, Driver không xem.
- Nhập một CSV với năm cột `order_code`, `recipient_name`, `delivery_address`, `product_code`, `quantity`; mỗi dòng dữ liệu là một sản phẩm, các dòng cùng order code tạo một đơn.
- CSV UTF-8 có thể có BOM, tối đa 5 MiB và 5.000 bản ghi dữ liệu; header đủ đúng năm tên, được đổi thứ tự, cột thừa là lỗi; tối đa 100 lỗi đầu được trả/hiển thị.
- Có bất kỳ lỗi nào thì không ghi gì; file hợp lệ tạo toàn bộ đơn `DRAFT` trong một transaction; không lưu file gốc và chưa có bước preview riêng.
- Availability theo kho có `ENOUGH`, `SHORTAGE`, `UNKNOWN`; known shortage ưu tiên kết luận tổng nhưng vẫn nêu dòng unknown.
- Ngoài phạm vi: reserve/allocate/decrement, shipment/task/trip, thanh toán/thuế/giảm giá, audit lịch sử, preview import và lưu file upload.

## Capabilities

### New Capabilities

- `quan-ly-don-hang`: Tạo, xác nhận, sửa, hủy/đọc đơn và snapshot lịch sử.
- `nhap-don-hang-csv`: Kiểm tra và nhập nguyên tử một file CSV.
- `kiem-tra-dap-ung`: Tính availability từng kho mà không thay đổi tồn.

### Modified Capabilities

Không có.

## Impact

Đặc tả đã đồng bộ theo quyết định TV1, chưa phải implementation. Thay đổi dự kiến tác động `Order`/`OrderItem` trong Prisma chung, module orders, UI đơn/CSV, service inventory nội bộ và tests. TV1 vẫn phải hoàn tất đồng bộ ERD/API tổng thể trước khi tạo migration hoặc code.
