# Điều phối thực hiện đơn hàng

Hỗ trợ doanh nghiệp nhiều kho tiếp nhận đơn, kiểm tra và phân bổ tồn kho, theo dõi đơn đến khi giao hàng.

Sprint 3 theo dõi đơn từ lúc xác nhận và giữ đủ hàng tại một kho đến bàn giao, giao hàng giả lập và đối soát phần chưa giao.

Dự án của **Nhóm 14** gồm ba sprint. Mốc Sprint 2 đã tích hợp trên `main` và được ghi bằng tag [`sprint-2`](https://github.com/naclnacloh2o-blip/fulfillops/tree/sprint-2).

| Sprint | Mục tiêu | Trạng thái |
| --- | --- | --- |
| **Sprint 1** | Đăng nhập và phân quyền cơ bản. Quản lý sản phẩm, kho và tồn. Tạo đơn, nhập CSV và kiểm tra khả năng đáp ứng. | Đã tích hợp |
| **Sprint 2** | Phân bổ và giữ hàng theo kho, giao việc cho nhân viên kho, lập vận đơn nháp và xác nhận bàn giao đối tác. | Đã tích hợp. Xem kết quả theo từng lượt kiểm thử trong báo cáo Sprint 2. |
| **Sprint 3** | Chuẩn hóa xác nhận đơn và giữ hàng tại một kho. Hoàn thiện phân quyền, bàn giao, giao hàng giả lập, hàng hoàn và đối soát đơn giao thiếu. | Đã chạy nghiệm thu tích hợp trên nhánh `sprint-3`. Năm quyết định nghiệp vụ chờ TV1 duyệt. |

[Nghiệm thu tích hợp Sprint 3](docs/sprint-3/ket-qua-kiem-thu-tich-hop.md) · [Checklist Sprint 2](docs/sprint-2.md) · [Mục lục tài liệu và BO/BP/BR](docs/README.md) · [Phân công thành viên](docs/phan-cong.md)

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

Mở [giao diện local](http://localhost:5173). Tài khoản mẫu `coordinator01` và `warehouse01` dùng mật khẩu `FULFILLOPS_DEMO_PASSWORD` trong `.env`.

Khởi tạo Admin đầu tiên bằng tên đăng nhập và mật khẩu riêng cho môi trường local.

```sh
docker compose run --rm -e ADMIN_BOOTSTRAP_USERNAME -e ADMIN_BOOTSTRAP_PASSWORD backend npm run admin:bootstrap --workspace=@fulfillops/backend
```

Đặt hai biến `ADMIN_BOOTSTRAP_USERNAME` và `ADMIN_BOOTSTRAP_PASSWORD` trong môi trường shell trước khi chạy lệnh.

## Luồng demo Sprint 3

1. Admin mở **Đối tác vận chuyển** và tạo một đối tác đang hoạt động.
2. Điều phối viên tạo đơn nháp hoặc nhập [CSV mẫu](docs/mau/order_import.csv). Kiểm tra khả năng đáp ứng, chọn một kho đủ mọi dòng rồi **Xác nhận và giữ hàng**.
3. Điều phối viên gán nhân viên vào kho và phân công nhiệm vụ. Nhân viên kho bắt đầu soạn rồi đánh dấu **Sẵn sàng bàn giao**.
4. Điều phối viên lập vận đơn nháp, nhập số đối tác thực nhận theo từng mặt hàng và xác nhận bàn giao. Hệ thống trừ tồn tại bước này.
5. Điều phối viên ghi số khách nhận trong biểu mẫu giả lập. Khi giao thiếu, kho gốc xác nhận hàng tốt hoặc hỏng thực nhận. Sau khi đối soát, điều phối viên có thể xử lý giao bổ sung hoặc đóng giao thiếu.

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

Dùng PostgreSQL thử riêng đã migrate và seed. Chạy `npm run test:sprint3` để kiểm API Sprint 3 hoặc `npm run test:release` để chạy thêm backend unit và frontend. Xem cách cấu hình, ca Chromium và kết quả theo commit trong [báo cáo nghiệm thu tích hợp Sprint 3](docs/sprint-3/ket-qua-kiem-thu-tich-hop.md).

Bộ nghiệm thu Sprint 1/2 dùng các hợp đồng API tại mốc lịch sử tương ứng. [Báo cáo Sprint 1](docs/testing/acceptance-report-sprint-1.md) · [Báo cáo Sprint 2](docs/testing/acceptance-report-sprint-2.md)
