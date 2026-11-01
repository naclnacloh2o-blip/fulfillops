# Design

## Context

Prisma/PostgreSQL hiện chưa có model nghiệp vụ. Catalog và inventory phải nằm trong backend/database chung để module đơn dùng một nguồn dữ liệu.

## Goals / Non-Goals

**Goals:** schema chung; ràng buộc database và validation API thống nhất; nguồn dữ liệu ổn định cho đơn/availability; seed giả chạy lặp an toàn.

**Non-Goals:** ledger, lô/hạn dùng, reservation/allocation, quy đổi thùng–chai, database/package riêng hoặc tài xế tra catalog/tồn độc lập.

## Decisions

1. `Product`, `Warehouse`, `Inventory` dùng UUID và nằm trong Prisma chung. Unique: mã sản phẩm, mã kho và `(warehouseId, productId)`.
2. Mã nghiệp vụ được trim/lowercase ở biên và database vẫn có unique để chống race.
3. Product có tên, `unit` thuộc đúng sáu giá trị `cai`, `hop`, `thung`, `chai`, `tui`, `goi` (API dùng giá trị ổn định; UI hiển thị tiếng Việt), giá bán VND nguyên không âm, khối lượng kg nullable. Nếu có, khối lượng > 0, <= 100.000 và tối đa ba chữ số thập phân.
4. Warehouse có tên và địa chỉ bắt buộc sau trim, tối đa 500 ký tự.
5. Product/Warehouse có `active`. Sprint 1 không cung cấp xóa cứng, kể cả đối tượng chưa sử dụng; inactive vẫn hiển thị qua snapshot/dữ liệu cũ, không thêm sản phẩm inactive vào đơn mới hoặc tăng quantity đã đặt; đơn đã xác nhận vẫn giữ thông tin để tiếp tục xử lý. Kho inactive không tham gia availability mới.
6. Inventory quantity là số nguyên không âm. Thiếu row biểu diễn unknown; không tạo tự động row `0` cho mọi cặp.
7. Coordinator ghi/đọc catalog và tồn; Warehouse đọc; Driver không gọi API catalog/tồn. Driver nhận tên/mã hàng cần thiết qua projection đơn.
8. Module orders dùng service nội bộ đã định kiểu, không tự duy trì bản sao catalog/tồn hoặc truy cập đường vòng.
9. Seed dùng mã ổn định/upsert hoặc cơ chế tương đương, dữ liệu giả và ba tình huống đủ/thiếu/unknown; không có dữ liệu cá nhân/secret thật.

## Risks / Trade-offs

- Unknown bị hiển thị thành zero: contract/status và test riêng.
- Race tạo tồn trùng: unique database, map lỗi rõ.
- Unit enum thiếu giá trị tương lai: Sprint 1 cố định sáu giá trị; thay đổi sau qua OpenSpec/migration.
- Inactive làm đơn cũ khó đọc: OrderItem snapshot, không đọc catalog hiện tại để dựng lịch sử.

## Migration Plan

1. Đối chiếu ERD/API với migration đầu đã có; TV1 review các thay đổi schema/migration tiếp theo, TV3/TV4 góp ý.
2. Test migration trên database sạch, constraint tiền/khối lượng/quantity/address và unique/FK.
3. Thêm seed giả chạy lặp, backend/frontend và contract tests.
4. Chỉ merge khi database sạch/đã seed đều chạy và quyền ba role đúng.
