# Sprint 1 — Nhóm B: Sản phẩm, kho và tồn kho

## Nguồn kế hoạch

- 1.5 Quản lý sản phẩm và kho — TV3.
- 1.6 Quản lý tồn kho theo từng kho — TV3.
- 1.10 Chuẩn bị dữ liệu mẫu — TV3.
- TV1 và TV2 phối hợp; dùng chung mã sản phẩm và mã kho với Nhóm C.

## Mục tiêu

Cho phép hệ thống lưu và cung cấp thông tin sản phẩm, kho và số lượng sản phẩm tại từng kho để phục vụ quản lý đơn hàng và kiểm tra khả năng đáp ứng.

## Luồng tối thiểu

1. Người có quyền mở danh sách sản phẩm hoặc kho.
2. Người dùng tạo, xem và cập nhật thông tin theo quy tắc được chốt.
3. Người dùng xem tồn kho của một sản phẩm theo từng kho.
4. Nhóm C lấy được dữ liệu sản phẩm và tồn kho qua API chung.
5. Hệ thống có dữ liệu mẫu nhất quán để kiểm thử và demo.

## Tiêu chí nghiệm thu cần chốt

1. Mỗi sản phẩm và kho có định danh duy nhất.
2. Một bản ghi tồn kho xác định được sản phẩm, kho và số lượng tương ứng.
3. Không tạo tồn kho cho sản phẩm hoặc kho không tồn tại.
4. Dữ liệu mẫu có thể được tạo lại trên môi trường của thành viên khác.
5. API và màn hình hiển thị cùng ý nghĩa dữ liệu.

## Dữ liệu và liên kết dự kiến

- Sản phẩm: định danh và các thông tin mô tả cần thiết.
- Kho: định danh và các thông tin vận hành cần thiết.
- Tồn kho: liên kết sản phẩm với kho và lưu số lượng.

Danh sách trường cụ thể, kiểu dữ liệu và ràng buộc được chốt trong ERD. Spec này không tự quyết định tên trường hoặc cấu trúc bảng.

## Điểm cần quyết định

1. Các trường bắt buộc của sản phẩm và kho.
2. Có cho phép xóa sản phẩm hoặc kho đã được sử dụng hay chỉ ngừng hoạt động.
3. Số lượng tồn có được âm không; ai được thay đổi và có cần lưu lịch sử không.
4. Sprint 1 chỉ quản lý số lượng hiện tại hay cần nhập/xuất tồn.
5. Dữ liệu mẫu gồm bao nhiêu sản phẩm và kho để đủ cho kịch bản demo.

## Phối hợp

1. TV3 đề xuất dữ liệu, API và màn hình của nhóm B.
2. TV1 review migration, ràng buộc và API dùng chung.
3. TV2 review giao diện để khớp bố cục chung.
4. TV4 dùng API sản phẩm/tồn kho, không tạo bảng hoặc API tồn kho thứ hai trong module đơn hàng.
