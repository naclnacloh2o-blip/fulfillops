# Thiết kế

- Dùng npm workspace và lockfile ở root, Node 24.22.2 trong image phát triển và PostgreSQL 17 hiện có.
- Compose Watch đồng bộ mã nguồn; dependency và Prisma client được tạo trong image, không dùng `node_modules` host.
- Frontend gọi backend qua tên service; backend gọi PostgreSQL qua tên service. Cổng frontend, backend và PostgreSQL chỉ publish tới loopback của máy local.
- Giữ proxy và cấu hình database mặc định cho cách chạy Node trên máy; Compose cung cấp giá trị riêng cho container.
- Volume PostgreSQL được giữ khi dừng container. Không đưa `.env` thật vào image.
