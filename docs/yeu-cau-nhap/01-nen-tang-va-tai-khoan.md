# Sprint 1 — Nhóm A: Nền tảng và tài khoản

## Nguồn kế hoạch

- 1.1 Chốt yêu cầu và tiêu chí nghiệm thu — TV1 + TV2.
- 1.2 Thiết kế dữ liệu và API — TV1.
- 1.3 Thiết kế giao diện và luồng thao tác — TV2.
- 1.4 Xây dựng đăng nhập và phân quyền cơ bản — TV1 + TV2.
- TV5 phối hợp để chuẩn bị tiêu chí và kịch bản kiểm thử.

## Mục tiêu

Tạo nền tảng dùng chung để các nhóm B và C xây chức năng trên cùng mô hình dữ liệu, API và giao diện; cung cấp đăng nhập và phân quyền cơ bản cho các actor của hệ thống.

## Kết quả cần có

1. Danh sách luồng Sprint 1 và tiêu chí nghiệm thu đã được TV1 chốt.
2. ERD phiên bản đầu cho tài khoản, sản phẩm, kho, tồn kho, đơn hàng và chi tiết đơn hàng.
3. API contract phiên bản đầu, bao gồm cấu trúc dữ liệu thành công và mẫu lỗi.
4. Luồng màn hình hoặc wireframe đủ để TV2, TV3 và TV4 dùng chung.
5. Người dùng có thể đăng nhập; giao diện và backend nhận biết vai trò cơ bản.

## Tiêu chí nghiệm thu cần chốt

1. Tài khoản hợp lệ đăng nhập được và nhận đúng vai trò.
2. Thông tin đăng nhập sai trả về lỗi có thể hiểu được; không để lộ thông tin nhạy cảm.
3. Chức năng yêu cầu đăng nhập không được truy cập như người dùng chưa đăng nhập.
4. Các nhóm B và C dùng đúng định danh và cấu trúc dữ liệu đã công bố.

## Điểm cần quyết định trước khi code phần liên quan

1. Cách đăng nhập: tên đăng nhập hay email; có cần đăng ký và quên mật khẩu trong phạm vi môn học không.
2. Quyền tối thiểu của người điều phối, nhân viên kho và tài xế trong Sprint 1.
3. Cơ chế xác thực và thời hạn phiên đăng nhập theo công nghệ được chọn.
4. Quy ước phản hồi lỗi API.
5. Quy ước đặt tên trường dữ liệu, endpoint và migration.

## Phối hợp

1. TV1 chốt kiến trúc, database, API và review thay đổi ảnh hưởng phần chung.
2. TV2 chốt bố cục, luồng thao tác và thành phần giao diện dùng chung.
3. TV3 và TV4 review ERD/API cho phần mình trước khi triển khai.
4. TV5 chuyển tiêu chí nghiệm thu thành kịch bản kiểm thử.
