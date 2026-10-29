# Backend FulfillOps

Một NestJS API dùng chung cho toàn bộ hệ thống. Chạy từ thư mục gốc:

```bash
npm run dev:backend
```

API nền tảng:

- `GET /api/health`: kiểm tra backend.
- `GET /api/health/database`: kiểm tra kết nối PostgreSQL; trả `503` khi database không sẵn sàng.

Các module nghiệp vụ mới đặt trong `src/modules/`. Không tạo server, kết nối database hoặc `package.json` riêng cho từng feature.
