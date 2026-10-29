# FulfillOps

Hệ thống điều phối đơn hàng và giao nhận của nhóm 14. Đây là khung chung: **một frontend, một backend và một database cho mỗi môi trường**. Chưa có chức năng nghiệp vụ hay tài khoản đăng nhập.

## Chạy trên máy

Cần Node.js 24 hoặc 26 và Docker Desktop đang chạy. Phiên bản Node đề xuất cho cả nhóm nằm trong `.nvmrc`. Tại thư mục dự án:

```bash
cp .env.example .env
npm ci
npm run setup
docker compose up -d
```

Mở hai terminal tại thư mục dự án:

```bash
npm run dev:backend
```

```bash
npm run dev:frontend
```

Mở địa chỉ Vite hiển thị trong terminal (thường là `http://localhost:5173`). Trang cho biết backend và database đã kết nối hay chưa. Các giá trị trong `.env.example` chỉ dành cho dữ liệu local; không commit `.env`. Nếu đổi cổng, tên hoặc mật khẩu PostgreSQL, cập nhật `DATABASE_URL` cho khớp.

Để kiểm tra mã nguồn: `npm run check` và `npm run build`.

## Đọc gì trước khi làm?

1. [Hướng dẫn nhóm](docs/huong-dan-nhom.md): Git, PR và kiểm tra code do AI hỗ trợ.
2. [Yêu cầu tổng quan — bản nháp](docs/yeu-cau-nhap/00-tong-quan.md): mục tiêu và phạm vi dự án; các điểm cần quyết định chưa phải yêu cầu cuối cùng.
3. OpenSpec của feature được giao trong `openspec/changes/`: phạm vi, thiết kế và task đã được duyệt.

Feature frontend đặt tại `frontend/src/features/`; module backend đặt tại `backend/src/modules/`. Dùng ứng dụng, kết nối database và API chung; không tạo app, server hoặc database riêng cho từng feature. Các hướng dẫn ngắn nằm ngay trong hai thư mục đó.

Thiết kế bảng nghiệp vụ và migration chưa được triển khai. Bảng và migration về sau chỉ có một nguồn chính thức tại `backend/prisma/`.
