# Backend — Điều phối thực hiện đơn hàng

Một NestJS API dùng chung. `src/main.ts` khởi tạo ứng dụng và prefix `/api`; `src/app.module.ts` đăng ký database, health, auth và các module nghiệp vụ. Auth module cài guard xác thực mặc định, guard vai trò và guard CSRF cho request ghi. Controller công khai phải chủ động dùng `@Public()`; controller nghiệp vụ cần `@Authorized(...)` khai báo các vai trò được phép. Không chỉ ẩn nút ở frontend.

API phục vụ đơn hàng và CSV, danh mục và tồn, phân bổ đa kho, vận chuyển, xử lý ngoại lệ, hàng trả và báo cáo. Xem [mục lục hợp đồng API và đặc tả](../docs/specs/README.md) và [báo cáo kiểm thử theo mốc Sprint 2](../docs/testing/acceptance-report-sprint-2.md).

## Chạy và kiểm tra

Thực hiện cấu hình `.env`, migration và seed theo [README gốc](../README.md). Chỉ dùng database development/test; không reset hoặc xóa dữ liệu. Secret CSRF bắt buộc là base64url của ít nhất 32 byte ngẫu nhiên; Origin local mặc định `http://localhost:5173`.

```bash
npm run dev:backend
npm run check --workspace=@fulfillops/backend
npm run test:auth --workspace=@fulfillops/backend
npm run build --workspace=@fulfillops/backend
```

Sau khi server đang chạy với dữ liệu demo, có thể kiểm tra HTTP bằng `AUTH_TEST_BASE_URL=http://127.0.0.1:3000 npm run test:auth:integration --workspace=@fulfillops/backend`. Test tạo phiên demo, không dùng môi trường thật. Windows PowerShell đặt biến môi trường trước lệnh npm.

Với PostgreSQL test riêng đã migrate/seed, có thể chạy `AUTH_TEST_DATABASE_URL=postgresql://... npm run test:database --workspace=@fulfillops/backend`. URL phải trỏ localhost và tên database bắt đầu `fulfillops_test` hoặc `fulfillops_db_lane`; test ràng buộc dùng transaction rollback. Không trỏ vào database thật.

## Module, migration và seed

- `src/modules/auth/` chứa controller, service, password, cookie/CSRF, guards và error filter. Các module sau dùng `DatabaseService`, error envelope và guard chung; không tạo server, database hoặc `package.json` riêng.
- `prisma/schema.prisma` mô tả mô hình dữ liệu chung. `prisma/migrations/` lưu schema nền và các thay đổi qua bốn Sprint, cùng SQL constraint. `npm run setup` sinh Prisma Client. Lệnh migrate deploy áp dụng migration.
- `prisma:seed` tạo ba user demo hư cấu. `prisma:seed:catalog` thêm catalog/tồn demo mà không ghi đè dữ liệu đã có; cả hai từ chối `NODE_ENV=production`. Seed catalog chỉ tạo tồn cho cặp sản phẩm/kho cùng được tạo mới; chưa seed đơn mẫu.
- Migration đã merge không sửa trực tiếp. PR thay đổi schema cần migration tiếp theo và kiểm thử trên database development sạch được chỉ định.
- Khi cần thay đổi hợp đồng hoặc quyền, cập nhật [OpenSpec](../openspec/changes/) và phối hợp người phụ thuộc. TV3/TV4 chịu trách nhiệm feature của mình; không coi schema là feature đã hoàn thành.

## Lưu ý cho Windows PowerShell

[README gốc](../README.md#bắt-đầu) hướng dẫn Docker Desktop/WSL 2, migration, seed và đăng nhập ba role. Các lệnh Prisma và npm không phụ thuộc Bash, nhưng phải chạy từ thư mục gốc repository để backend nạp đúng `.env` ở root.

Chạy backend trên Windows host:

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Chỉ cần nếu chưa điền AUTH_CSRF_SECRET theo README gốc:
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
npm ci
npm run setup
npm run prisma:migrate:deploy --workspace=@fulfillops/backend
npm run prisma:seed --workspace=@fulfillops/backend
npm run dev:backend
```

Chép secret do Node in ra vào `AUTH_CSRF_SECRET` trong `.env`; không commit `.env`. PostgreSQL local phải khớp `DATABASE_URL=...@127.0.0.1:5432/...`; backend trong Compose dùng hostname `postgres` tự động, không sao chép URL đó sang cấu hình host.

Chạy auth integration test trong PowerShell khi backend demo đang chạy:

```powershell
$env:AUTH_TEST_BASE_URL = 'http://127.0.0.1:3000'
npm run test:auth:integration --workspace=@fulfillops/backend
Remove-Item Env:AUTH_TEST_BASE_URL
```

Database integration test phải dùng database test riêng đã migrate/seed; script từ chối URL không phải localhost hoặc tên database không có prefix test:

```powershell
$env:AUTH_TEST_DATABASE_URL = 'postgresql://fulfillops:fulfillops_local@127.0.0.1:5432/fulfillops_test'
npm run test:database --workspace=@fulfillops/backend
Remove-Item Env:AUTH_TEST_DATABASE_URL
```

Không trỏ các test này vào database tích hợp, staging hoặc production. Sau khi chạy thật trên Windows, cần lưu bằng chứng phiên bản Node/npm/Docker, kết quả migration/seed, auth integration và ba role trên trình duyệt trước khi đánh dấu tương thích Windows.
