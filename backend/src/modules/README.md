# Module nghiệp vụ

Mỗi feature thêm một module vào đây và đăng ký module đó trong `app.module.ts`.

- Dùng `DatabaseService` chung; không tạo kết nối hoặc database riêng.
- Dùng prefix `/api` đã có; không khởi tạo server NestJS thứ hai.
- Không tạo `package.json` hay ứng dụng con trong module.
- Thay đổi schema chỉ thực hiện qua Prisma sau khi thiết kế được duyệt.
