# Proposal

## Why

Đơn hàng và availability chỉ có nghĩa khi toàn hệ thống dùng cùng catalog, kho và số lượng tồn hiện tại. Sprint 1 phải phân biệt tồn `0` với chưa có dữ liệu.

## What Changes

- Quản lý sản phẩm và kho có UUID, mã nghiệp vụ duy nhất, trạng thái active; Sprint 1 dùng ngừng hoạt động và không cung cấp xóa cứng.
- Sản phẩm có giá bán nguyên VND, đơn vị cố định (`cái`, `hộp`, `thùng`, `chai`, `túi`, `gói`) và khối lượng kg tùy chọn, lớn hơn 0 đến 100.000, tối đa ba chữ số thập phân.
- Kho có địa chỉ bắt buộc dạng văn bản tối đa 500 ký tự.
- Một bản ghi tồn hiện tại duy nhất cho mỗi cặp sản phẩm–kho; số lượng nguyên không âm; thiếu bản ghi là unknown, khác `0`.
- Người điều phối được ghi catalog/tồn; nhân viên kho được đọc; tài xế không đọc catalog hoặc tồn độc lập với đơn.
- Kho/sản phẩm inactive vẫn đọc được trong dữ liệu cũ, nhưng không thêm sản phẩm inactive vào đơn mới hoặc tăng quantity đã đặt; đơn đã xác nhận vẫn giữ thông tin để tiếp tục xử lý; kho inactive không tham gia availability mới.
- Ngoài phạm vi: ledger nhập/xuất/điều chỉnh, lô/hạn dùng, reservation, allocation và quy đổi đơn vị.

## Capabilities

### New Capabilities

- `danh-muc-san-pham-kho`: Quản lý sản phẩm, kho và trạng thái hoạt động.
- `ton-kho-hien-tai`: Khai báo/đọc tồn hiện tại, bao gồm unknown khác zero.

### Modified Capabilities

Không có.

## Impact

Đặc tả đã đồng bộ theo quyết định TV1, chưa phải implementation. Thay đổi dự kiến tác động các model `Product`, `Warehouse`, `Inventory` trong Prisma chung, module/feature catalog–inventory, seed giả và API phân quyền. Migration đầu đã có; mọi thay đổi schema/migration sau đó cần TV1 review và đồng bộ ERD/API.
