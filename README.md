# FulfillOps

Hệ thống điều phối đơn hàng, kho và giao nhận của Nhóm 14. `main` gồm nền các Sprint và giao diện dùng chung. Thành viên bắt đầu từ [các use case Carrier được giao](docs/specs/carrier-handoff.md).

## Bắt đầu

Cần Docker Compose. Tạo `.env` từ `.env.example` và đặt `AUTH_CSRF_SECRET` bằng giá trị do lệnh sau sinh:

```sh
docker run --rm node:24.22.2-bookworm-slim node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

```sh
docker compose up -d postgres
docker compose run --rm backend npm run prisma:migrate:deploy --workspace=@fulfillops/backend
docker compose run --rm backend npm run prisma:seed --workspace=@fulfillops/backend
docker compose run --rm backend npm run prisma:seed:catalog --workspace=@fulfillops/backend
docker compose up --build
```

Mở `http://localhost:5173`. Tài khoản local là `coordinator01`, `warehouse01` và `driver01`, dùng mật khẩu `FULFILLOPS_DEMO_PASSWORD` trong `.env`.

## Luồng demo

[Nghiệm thu luồng đơn, kho và chuyến giao](docs/testing/acceptance-report-sprint-4.md) · [Đặc tả dự án](docs/specs/README.md).

## Kiểm tra trước khi tạo Pull Request

```sh
npm ci
npm run setup
npm run check
npm run lint
npm run build
npm run test --workspace=@fulfillops/frontend
```

## Kiểm thử phát hành

[Xem cấu hình PostgreSQL thử và lệnh chạy hồi quy](docs/testing/acceptance-report-sprint-4.md#lệnh-tái-chạy).

### Chạy nghiệm thu Sprint 1

[Xem báo cáo Sprint 1](docs/testing/acceptance-report-sprint-1.md). Chạy `npm run test:sprint1` hoặc `npm run test:release` với cấu hình thử ở trên.
