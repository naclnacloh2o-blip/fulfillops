# Hệ thống điều phối đơn hàng, kho và giao nhận

**FulfillOps** hỗ trợ doanh nghiệp phân phối tiếp nhận đơn, giữ hàng tại nhiều kho, lập chuyến, theo dõi giao hàng và xử lý ngoại lệ. Điều phối viên duyệt kế hoạch và điều phối lại, nhân viên kho xử lý và xác nhận hàng thực tế, tài xế ghi kết quả chuyến được gán.

Dự án do Nhóm 14 thực hiện trong môn Công nghệ phần mềm. Các thành viên phát triển feature trong cùng repository, sử dụng một frontend React, một backend NestJS và một thiết kế database PostgreSQL chung.

## Ba Sprint chính thức và các thay đổi sau nghiệm thu

[SPEC-007 v0.3](docs/specs/SPEC-007-carrier-demo.md) mô tả CR-001 về bàn giao lô đã xuất cho đối tác giả lập. Để chạy trên database demo riêng, xem [hướng dẫn Carrier](docs/testing/carrier-demo-runbook.md) và [kết quả nghiệm thu](docs/testing/carrier-demo-acceptance.md). Hướng dẫn dưới đây phục vụ bản đã nghiệm thu với xe và tài xế nội bộ.

| Sprint | Nghiệp vụ | Nghiệm thu |
| --- | --- | --- |
| 1 | Đăng nhập/phiên, danh mục sản phẩm và kho, tồn, đơn thủ công/CSV, kiểm tra đáp ứng, truy lô và audit | [Sprint 1](docs/testing/acceptance-report-sprint-1.md) |
| 2 | Phân bổ đa kho, giữ/trả/trừ tồn, phân công soạn hàng và xử lý sai lệch | [Sprint 2](docs/testing/acceptance-report-sprint-2.md) |
| 3 | Xe/tài xế, tải và lịch, chuyến giao, giao đủ/một phần/thất bại, tiến độ đơn | [Sprint 3](docs/testing/acceptance-report-sprint-3.md) |
| Mở rộng sau Sprint 3 | Cảnh báo, xếp hạng giải thích được, điều phối lại, nhận hàng trả, giao lại và KPI đối soát | [Hồ sơ lưu nhãn Sprint 4](docs/testing/acceptance-report-sprint-4.md) |

Đọc [mục lục đặc tả](docs/specs/README.md), [User Story](docs/specs/user-stories.md), [ma trận truy vết](docs/specs/traceability-matrix.md) và [phân công thành viên](docs/phan-cong.md).

## Cấu trúc dự án

```text
fulfillops/
├── frontend/          Ứng dụng React và giao diện các feature
├── backend/           API NestJS, Prisma schema, migration và seed
├── docs/specs/        Đặc tả, User Story, hợp đồng API và truy vết
├── docs/testing/      Test Case và bằng chứng nghiệm thu
├── openspec/          Đặc tả và các kịch bản của từng thay đổi
├── compose.yaml       Cấu hình chạy frontend, backend và PostgreSQL
└── .env.example       Mẫu cấu hình cho môi trường local
```

Frontend bắt đầu từ [`frontend/src/main.tsx`](frontend/src/main.tsx), backend bắt đầu từ [`backend/src/main.ts`](backend/src/main.ts). Schema và lịch sử migration được quản lý trong [`backend/prisma/`](backend/prisma/). Mỗi thành viên có thể dùng database local riêng, nhưng phải dùng chung thiết kế và migration của dự án.

## Bắt đầu

### 1. Chuẩn bị

Cài [Git](https://git-scm.com/downloads) và Docker Desktop ([Windows](https://docs.docker.com/desktop/setup/install/windows-install/), [macOS](https://docs.docker.com/desktop/setup/install/mac-install/)). Trên Windows, bật WSL 2 và dùng Linux containers. Khởi động Docker Desktop trước khi chạy các lệnh bên dưới. Nếu dùng chế độ `--watch`, cần Docker Compose từ phiên bản 2.22 trở lên.

Clone repository và mở thư mục dự án trong terminal:

```bash
git clone https://github.com/naclnacloh2o-blip/fulfillops.git
cd fulfillops
```

### 2. Tạo cấu hình local

Tạo file `.env` từ `.env.example` nếu máy chưa có file này:

```bash
# macOS
cp -n .env.example .env
```

```powershell
# Windows PowerShell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Tạo một secret ngẫu nhiên bằng lệnh sau, rồi mở `.env` và điền kết quả vào `AUTH_CSRF_SECRET`:

```bash
docker run --rm node:24.22.2-bookworm-slim node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Giữ các giá trị mặc định còn lại cho lần chạy đầu. File `.env` chỉ dùng trên máy của bạn và không đưa lên Git. Nếu chỉnh sửa file bằng Windows PowerShell, hãy lưu dưới dạng UTF-8; Windows PowerShell 5.1 có thể ghi UTF-16 khi dùng `Out-File` mặc định.

### 3. Khởi tạo database và chạy ứng dụng

Chạy các lệnh sau từ thư mục gốc của repository. Các lệnh dùng được trong terminal macOS và PowerShell:

```bash
docker compose up -d postgres
docker compose run --rm backend npm run prisma:migrate:deploy --workspace=@fulfillops/backend
docker compose run --rm backend npm run prisma:seed --workspace=@fulfillops/backend
docker compose run --rm backend npm run prisma:seed:catalog --workspace=@fulfillops/backend
docker compose up --build --watch
```

Mở **http://localhost:5173**. Hãy dùng đúng `localhost` để địa chỉ khớp với cấu hình đăng nhập mặc định. Ba tài khoản demo là `coordinator01`, `warehouse01` và `driver01`; mật khẩu là giá trị `FULFILLOPS_DEMO_PASSWORD` trong `.env`.

Seed không ghi đè tài khoản, sản phẩm, kho hoặc tồn đã có. Catalog seed chỉ thêm tồn mẫu khi cả sản phẩm và kho được tạo mới trong lần chạy đó; database đã có một phần dữ liệu có thể không đủ tình huống demo. Nếu thay đổi mật khẩu demo sau lần seed đầu, tài khoản cũ vẫn giữ mật khẩu ban đầu. Khi kết thúc, nhấn `Ctrl+C` và chạy `docker compose down` để dừng container; dữ liệu local vẫn được giữ lại. Không thêm `-v` nếu bạn chưa muốn xóa volume database.

Nếu Compose của bạn không hỗ trợ `--watch`, dùng `docker compose up --build` và chạy lại khi cần cập nhật image. Các cổng mặc định là `5173` cho frontend, `3000` cho backend và `5432` cho PostgreSQL; kiểm tra ứng dụng khác nếu gặp lỗi cổng đã được sử dụng.

### Chạy Node trên máy

Nếu không dùng container cho frontend/backend, cài Node.js 24 hoặc 26 và PostgreSQL local, hoặc dùng PostgreSQL từ Docker. Tạo `.env` như trên, đặt `DATABASE_URL` trỏ tới database local, sau đó chạy:

```bash
npm ci
npm run setup
npm run prisma:migrate:deploy --workspace=@fulfillops/backend
npm run prisma:seed --workspace=@fulfillops/backend
npm run prisma:seed:catalog --workspace=@fulfillops/backend
```

Mở hai terminal tại thư mục gốc và chạy riêng `npm run dev:backend` và `npm run dev:frontend`. Xem thêm [hướng dẫn frontend](frontend/README.md) và [hướng dẫn backend](backend/README.md).

## Luồng demo

Dùng ba hồ sơ trình duyệt hoặc phiên đăng nhập riêng cho điều phối viên, nhân viên kho và tài xế. Kiểm tra database demo đã seed còn đủ tồn ở hai kho, rồi tạo đơn có mã mới với 5 sản phẩm `sp-monitor-24`, kiểm tra khả năng đáp ứng rồi xác nhận. Duyệt phân bổ 2 sản phẩm ở Hà Nội và 3 sản phẩm ở TP.HCM. Gán nhân viên đúng kho để soạn và xuất hàng. Lập chuyến theo từng kho, rồi dùng tài khoản tài xế để ghi kết quả giao.

Ở luồng ngoại lệ, tài xế báo giao một phần. Nhân viên kho xác nhận lượng thực nhận trả, sau đó điều phối viên duyệt giao lại và đối soát KPI tại **Trung tâm điều hành**. [Kịch bản kiểm thử Chromium qua ba Sprint và phần mở rộng](scripts/test-sprint4-browser.py)

## Kiểm thử phát hành

Chạy `npm run setup`, `npm run build`, `npm run check`, `npm run lint` và `npx --no-install openspec validate --all --strict`. Áp dụng migration và seed lên PostgreSQL loopback dùng một lần, tên bắt đầu bằng `fulfillops_test`. Khởi chạy API và Vite nối database đó, đặt `AUTH_TEST_DATABASE_URL`, `AUTH_TEST_BASE_URL`, `AUTH_UI_REAL_BASE_URL` và `FULFILLOPS_TEST_ALLOW_WRITES=yes`, rồi chạy `npm run test:release`. Đặt `FULFILLOPS_ALERT_INTERVAL_MS=0` cho server thử để tách và kiểm chứng scheduler bằng TC-101.

Bốn kịch bản Chromium `scripts/test-sprint{1,2,3,4}-browser.py` dùng Python Playwright. Chạy từng script với các biến môi trường trên và `PLAYWRIGHT_CHANNEL=chrome` khi dùng Chrome đã cài. Kết quả và cấu hình chi tiết ở [nghiệm thu Sprint 4 và hồi quy tích hợp](docs/testing/acceptance-report-sprint-4.md).

## Làm việc trong dự án

Mở [mục lục đặc tả](docs/specs/README.md) để tìm User Story, quy tắc và hợp đồng cần dùng. Tra [phân công](docs/phan-cong.md) để xác định người phụ trách. Khi xét tác động của một thay đổi, dùng [ma trận truy vết](docs/specs/traceability-matrix.md) để nối yêu cầu với tiêu chí nghiệm thu và test.

Hướng dẫn công việc riêng của [TV3](docs/giao-viec-tv3-sprint-1.md), [TV4](docs/giao-viec-tv4-sprint-1.md) và [TV5](docs/giao-viec-tv5-sprint-1.md) nằm cạnh [quy trình làm việc nhóm](docs/huong-dan-nhom.md). [AGENTS.md](AGENTS.md) dẫn trợ lý lập trình đến các tài liệu liên quan.

Mỗi feature được phát triển trên branch và đề xuất qua Pull Request để thành viên khác review. Dùng frontend, backend, API client và schema chung; trao đổi với TV1 trước khi thay đổi API contract, Prisma schema, migration hoặc cấu trúc dùng chung.

## Kiểm tra trước khi tạo Pull Request

Cài Node.js 24 hoặc 26 và chạy `npm ci` trước nếu bạn chưa cài dependency trên máy. Sau đó chạy từ thư mục gốc:

```bash
npm run lint
npm run check
npm run build
npm run test --workspace=@fulfillops/frontend
npm run test:auth --workspace=@fulfillops/backend
```

Chạy thêm test của feature đang làm và ghi kết quả trong Pull Request. Các lệnh test tích hợp cần backend hoặc database test riêng; cách cấu hình được mô tả trong [README backend](backend/README.md) và [README frontend](frontend/README.md).

### Chạy nghiệm thu Sprint 1

Dùng một database PostgreSQL riêng có tên bắt đầu bằng `fulfillops_test`. Khởi động backend và Vite cho riêng database đó. Chạy `npm run setup`, `npm run build`, migration và hai lệnh seed như phần cài đặt.

```sh
export AUTH_TEST_DATABASE_URL='postgresql://<test-user>@127.0.0.1:<pg-port>/fulfillops_test'
export AUTH_TEST_BASE_URL='http://127.0.0.1:3000'
export AUTH_UI_REAL_BASE_URL='http://localhost:5173'
export FULFILLOPS_TEST_ALLOW_WRITES=yes
npm run test:sprint1
```

Lệnh này chạy unit backend, integration PostgreSQL/HTTP và frontend. Để chạy thêm `TC-036/037` trên Chrome, dùng Python có Playwright và Chrome hoặc Chromium tương ứng. Với Google Chrome đã cài, chạy `PLAYWRIGHT_CHANNEL=chrome python3 scripts/test-sprint1-browser.py`. Kịch bản tạo dữ liệu nghiệp vụ mẫu trong DB test.
