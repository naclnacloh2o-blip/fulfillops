# Backend — FulfillOps

Ứng dụng REST API sử dụng NestJS và Prisma ORM kết nối PostgreSQL cho hệ thống Điều phối thực hiện đơn hàng.

- **Khung ứng dụng:** `src/main.ts` (tiền tố `/api`) và `src/app.module.ts` nạp các mô-đun nghiệp vụ Sprint 3: `Database`, `Health`, `Auth`, `Admin`, `Products`, `Warehouses`, `Inventory`, `Orders`, `Fulfillment`, `Transport` và `Reconciliation`.
- **Bảo mật & phân quyền:** Global guard xác thực phiên cookie, bảo vệ CSRF/Origin cho thao tác ghi và decorator `@Authorized(...)` kiểm soát chặt vai trò (`ADMIN`, `COORDINATOR`, `WAREHOUSE_STAFF`) ngay tại máy chủ.
- **Cơ sở dữ liệu & migration:** `prisma/schema.prisma` cùng 9 bản migration tuần tự trong `prisma/migrations/`.

## Lệnh phát triển & kiểm thử

```sh
npm run setup
npm run dev:backend
npm run check --workspace=@fulfillops/backend
npm run build --workspace=@fulfillops/backend
npm run test:unit --workspace=@fulfillops/backend
```

Chạy kiểm thử tích hợp HTTP/PostgreSQL Sprint 3 trên cơ sở dữ liệu thử nghiệm độc lập (`fulfillops_test*`):

```sh
npm run test:admin:integration --workspace=@fulfillops/backend
npm run test:sprint3
```

Xem hướng dẫn khởi chạy Docker và báo cáo nghiệm thu tại [README gốc](../README.md) và [Báo cáo nghiệm thu Sprint 3](../docs/sprint-3/ket-qua-kiem-thu-tich-hop.md).
