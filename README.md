# Điều phối thực hiện đơn hàng

Hỗ trợ doanh nghiệp nhiều kho tiếp nhận đơn, kiểm tra và phân bổ tồn kho, theo dõi đơn đến khi giao hàng.

Luồng Sprint 2 theo dõi đơn đến khi bên vận chuyển nhận hàng. Sprint 3 dự kiến ghi nhận kết quả giao theo từng mặt hàng bằng luồng giả lập.

Dự án của **Nhóm 14** gồm ba sprint. Mốc Sprint 2 đã tích hợp trên `main` và được ghi bằng tag [`sprint-2`](https://github.com/naclnacloh2o-blip/fulfillops/tree/sprint-2).

| Sprint | Mục tiêu | Trạng thái |
| --- | --- | --- |
| **Sprint 1** | Đăng nhập và phân quyền cơ bản. Quản lý sản phẩm, kho và tồn. Tạo đơn, nhập CSV và kiểm tra khả năng đáp ứng. | Đã tích hợp |
| **Sprint 2** | Phân bổ và giữ hàng theo kho, giao việc cho nhân viên kho, lập vận đơn nháp và xác nhận bàn giao đối tác. | Đã tích hợp. Xem kết quả theo từng lượt kiểm thử trong báo cáo Sprint 2. |
| **Sprint 3** | Chuẩn hóa xác nhận đơn và giữ hàng tại một kho. Hoàn thiện phân quyền, bàn giao, giao hàng giả lập, hàng hoàn và đối soát đơn giao thiếu. | Đang hoàn thiện |

[Checklist Sprint 2](docs/sprint-2.md) · [Mục lục tài liệu và BO/BP/BR](docs/README.md) · [Phân công thành viên](docs/phan-cong.md)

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

1. Điều phối viên xem tồn khả dụng, tạo đơn hoặc nhập [CSV mẫu](docs/mau/order_import.csv) và xác nhận đơn.
2. Điều phối viên chọn phương án phân bổ, duyệt giữ hàng và giao tác vụ kho. Nhân viên kho soạn, xác nhận sẵn sàng và xuất hàng theo luồng của Sprint 2.
3. Điều phối viên lập vận đơn cho lô đã xuất và xác nhận bàn giao khi đối tác nhận đủ từng mặt hàng. [Kịch bản kiểm thử Sprint 2](docs/testing/test-cases-sprint-2.md) · [Quy tắc vận đơn và bàn giao](docs/specs/tv8-uc033-034-carrier-handover.md)

Để chạy bước bàn giao, chuẩn bị dữ liệu thử có ít nhất một đối tác đang hoạt động và có hạn mức lô theo ngày. Luồng vận đơn Sprint 2 dùng dữ liệu đối tác đã có sẵn.

## Kiểm tra trước khi tạo Pull Request

```sh
npm ci
npm run setup
npm run check
npm run lint
npm run build
npm run test --workspace=@fulfillops/frontend
npm run test:unit --workspace=@fulfillops/backend
```

## Kiểm thử phát hành

Dùng PostgreSQL thử riêng theo [hướng dẫn Backend](backend/README.md). Xem [kết quả đã ghi nhận ở mốc Sprint 2](docs/testing/acceptance-report-sprint-2.md) và [ca kiểm thử Sprint 2](docs/testing/test-cases-sprint-2.md).

### Chạy nghiệm thu Sprint 1

Khi API, giao diện và PostgreSQL thử đã sẵn sàng, chạy `npm run test:sprint1`. Xem [báo cáo Sprint 1](docs/testing/acceptance-report-sprint-1.md).
