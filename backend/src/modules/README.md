# Module nghiệp vụ

Mỗi feature backend thêm một module vào đây và đăng ký nó trong graph module NestJS chung. `health/` và `auth/` đã có; module sản phẩm/kho/tồn/đơn chưa được triển khai.

- Đọc [phân công](../../../docs/phan-cong.md), [nghiệp vụ](../../../docs/nghiep-vu-sprint-1.md), [API contract](../../../docs/thiet-ke-du-lieu-api.md) và OpenSpec của feature trước khi code.
- Controller xử lý HTTP; service thực hiện nghiệp vụ và dùng validation/domain logic chung của feature.
- Dùng `DatabaseService` chung; không tạo kết nối hoặc database riêng.
- Dùng prefix `/api` đã có; không khởi tạo server NestJS thứ hai.
- Không tạo `package.json` hay ứng dụng con trong module.
- Auth/CSRF là global guard; khai báo vai trò cho API nghiệp vụ bằng `@Authorized(...)` và dùng error envelope chung. Không tự đổi status code, response, quyền hoặc schema; validation nghiệp vụ theo thiết kế/OpenSpec chung.
- Thay đổi schema chỉ thực hiện trong `backend/prisma/` bằng migration được review; không tạo SQL hoặc bảng riêng cho module.
- PR phải nêu module được đăng ký ở đâu, endpoint/service nào thêm, dữ liệu bị ảnh hưởng và cách kiểm tra quyền, validation cùng trường hợp lỗi.

Xem [hướng dẫn backend đầy đủ](../../README.md).
