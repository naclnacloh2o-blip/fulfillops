# FulfillOps

Hệ thống điều phối đơn hàng và giao nhận của nhóm 14. Đây là khung chung: **một frontend, một backend và một database cho mỗi môi trường**. Chưa có chức năng nghiệp vụ hay tài khoản đăng nhập.

## Chạy trên máy bằng Docker

Cần Git và Docker Desktop đang chạy, với Docker Compose phiên bản 2.22 trở lên. Trên Windows, xem [yêu cầu Docker Desktop và WSL 2](https://docs.docker.com/desktop/setup/install/windows-install/); trên Mac, chọn bản [Apple silicon hoặc Intel](https://docs.docker.com/desktop/setup/install/mac-install/) phù hợp. Node.js và PostgreSQL được chạy trong container, không cần cài riêng để dùng cách này.

Clone repository, mở terminal tại thư mục dự án. Nếu chưa có `.env`, tạo từ mẫu (không ghi đè `.env` đã có):

```bash
cp .env.example .env
```

Trên Windows PowerShell dùng `Copy-Item .env.example .env`. Các giá trị mẫu chỉ dùng cho local; không commit `.env`. Với cấu hình Docker hiện tại, nếu đổi tên người dùng, mật khẩu hoặc tên database, dùng chữ, số và dấu gạch dưới để tránh ký tự đặc biệt cần mã hóa trong URL. Sau đó chạy:

```bash
docker compose up --build --watch
```

Lần đầu Docker cần tải image và cài dependency. Mở `http://localhost:5173`; trang cho biết backend và database đã kết nối hay chưa. Có thể kiểm tra trực tiếp `http://localhost:3000/api/health` và `http://localhost:3000/api/health/database`. Để xem trạng thái hoặc log trong terminal khác:

```bash
docker compose ps
docker compose logs backend
```

Mỗi thành viên sửa code trong repository bằng editor bình thường. Compose đồng bộ thay đổi frontend/backend; thay đổi dependency hoặc Prisma sẽ yêu cầu build lại. Không sao chép `node_modules` giữa máy host và container. Khi đổi schema Prisma sau này, migration vẫn phải được TV1 duyệt và áp dụng theo hướng dẫn dự án; generate client không tạo bảng.

Nhấn `Ctrl+C` để dừng chế độ watch; nếu cần dừng các container, chạy `docker compose down`. Dữ liệu PostgreSQL nằm trong volume local và được giữ lại. Không dùng `docker compose down -v` nếu chưa chủ động quyết định xóa dữ liệu local. Nếu cổng 5173, 3000 hoặc 5432 đã được ứng dụng khác sử dụng, kiểm tra xung đột trước khi chạy. Các giá trị `POSTGRES_*` khởi tạo database trong volume mới; đổi mật khẩu ở `.env` sau khi volume đã có dữ liệu không tự đổi mật khẩu trong database.

Trong lần kiểm tra trên macOS với Docker Compose v5.0.2, dừng Watch bằng `Ctrl+C` có lúc in lỗi `panic: close of closed channel` từ Docker Compose. Nếu gặp lỗi này, chạy `docker compose down` để dừng các container; không thêm `-v` nếu muốn giữ dữ liệu.

Nếu Docker Desktop không chạy được, có thể dùng Node trên máy và PostgreSQL local theo phần dưới. Cấu hình Docker là môi trường **phát triển**, không phải triển khai production; cần kiểm tra thực tế trên cả macOS và Windows.

## Phương án dự phòng: chạy Node trên máy

Cần Node.js 24 hoặc 26; phiên bản đề xuất nằm trong `.nvmrc`. Có thể chạy PostgreSQL bằng Docker (`docker compose up -d postgres`) hoặc [cài PostgreSQL 17 trực tiếp](https://www.postgresql.org/download/) và tạo database/tài khoản local. Nếu cài trực tiếp, cập nhật `DATABASE_URL` trong `.env` cho khớp; không chạy thêm PostgreSQL Docker trên cùng cổng. Tại thư mục dự án, sau khi tạo `.env` nếu chưa có:

```bash
npm ci
npm run setup
```

Mở hai terminal tại thư mục dự án:

```bash
npm run dev:backend
```

```bash
npm run dev:frontend
```

Mở địa chỉ Vite hiển thị trong terminal (thường là `http://localhost:5173`). Trang cho biết backend và database đã kết nối hay chưa. Nếu đổi cổng, tên hoặc mật khẩu PostgreSQL, cập nhật `DATABASE_URL` cho khớp.

Để kiểm tra mã nguồn: `npm run check` và `npm run build`.

## Đọc gì trước khi làm?

1. [Hướng dẫn nhóm](docs/huong-dan-nhom.md): Git, PR và kiểm tra code do AI hỗ trợ.
2. [Yêu cầu tổng quan — bản nháp](docs/yeu-cau-nhap/00-tong-quan.md): mục tiêu và phạm vi dự án; các điểm cần quyết định chưa phải yêu cầu cuối cùng.
3. OpenSpec của feature được giao trong `openspec/changes/`: phạm vi, thiết kế và task đã được duyệt.

Feature frontend đặt tại `frontend/src/features/`; module backend đặt tại `backend/src/modules/`. Dùng ứng dụng, kết nối database và API chung; không tạo app, server hoặc database riêng cho từng feature. Các hướng dẫn ngắn nằm ngay trong hai thư mục đó.

Thiết kế bảng nghiệp vụ và migration chưa được triển khai. Bảng và migration về sau chỉ có một nguồn chính thức tại `backend/prisma/`.
