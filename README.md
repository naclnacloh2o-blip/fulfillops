# FulfillOps

Hệ thống điều phối đơn hàng, kho và giao nhận của Nhóm 14. Tạo nhánh làm việc từ `main`. [Carrier giả lập chạy được](https://github.com/naclnacloh2o-blip/fulfillops/tree/refactor/carrier-demo) là bản để tham khảo luồng.

## Sprint 3 – Carrier giả lập

| Người | Việc phụ trách | Bàn giao |
| --- | --- | --- |
| **Khôi (TV1)** | UC-031 · Quản lý tài khoản, phân quyền Admin và tích hợp | Ma trận quyền và kết quả kiểm thử tài khoản |
| **Duy Anh (TV2)** | Bàn giao và hỗ trợ ghép giao diện dùng chung | Link phần UI đã làm và ảnh màn hình ở bản ghép |
| **Tùng (TV3)** | UC-032 · Danh mục đối tác. Cùng Tuấn rà hạn mức UC-038 | PR danh mục và phần đối tác trong ERD |
| **Quý (TV4)** | Bàn giao CSV. Rà hạn giao đủ và tiến độ từng mặt hàng ở UC-039/040 | CSV mẫu, link phần đã làm và ca đối soát đơn hai kho |
| **Lương Tuấn Anh (TV5)** | UC-035 · Sinh và lưu kết quả giao giả lập | PR và kết quả ba ca giao đủ, giao một phần, giao thất bại |
| **Kiên (TV6)** | UC-042 · Giao lại hoặc đóng đơn thiếu | PR và liên kết từ use case đến tiêu chí, ca kiểm thử |
| **Giao (TV7)** | UC-041 · Kho xác nhận hàng hoàn. Cùng Tuấn rà thu hồi UC-036 | PR, ảnh phiếu nhận hàng và tồn trước/sau |
| **Trần Ngọc Tuấn (TV8)** | UC-033/034 · Vận đơn nháp và bàn giao. Cùng rà UC-036/038/039 | PR và sơ đồ trình tự tạo nháp, bàn giao |

1. **Trước khi code**, rà use case và viết tiêu chí **Cho trước → Khi → Thì** cho một ca đúng và một ca lỗi hoặc bị chặn. Gửi Khôi tình huống nào còn thiếu quy tắc.
2. **Làm song song** bằng dữ liệu thử của bước trước. Tùng có thể viết danh mục và test riêng ngay. Luồng đăng nhập và gọi API thật cần phần quyền Admin của Khôi.
3. **Khi nộp**, ghi mã use case, kết quả chạy và link minh chứng trong PR.

**Quy tắc đã chốt** · Chỉ xác nhận bàn giao khi đối tác nhận đủ số lượng từng loại hàng theo phiếu xuất. Xem [ca nghiệm thu, phụ thuộc và các mục chờ chốt](docs/specs/carrier-handoff.md) trước khi triển khai phần ngoại lệ.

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
