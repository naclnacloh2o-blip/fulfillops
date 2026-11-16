# FulfillOps

FulfillOps là hệ thống hỗ trợ doanh nghiệp phân phối quản lý đơn hàng và theo dõi khả năng đáp ứng hàng hóa tại nhiều kho. Người điều phối tạo và xác nhận đơn; nhân viên kho và tài xế xem thông tin cần thiết theo vai trò. Hệ thống có thể kiểm tra tồn để hỗ trợ ra quyết định, còn việc xác nhận vẫn do con người thực hiện.

Dự án do Nhóm 14 thực hiện trong môn Công nghệ phần mềm. Các thành viên phát triển feature trong cùng repository, sử dụng một frontend React, một backend NestJS và một thiết kế database PostgreSQL chung.

## Chức năng Sprint 1

Sprint 1 tập trung vào đăng nhập, quản lý sản phẩm, kho và tồn kho, tạo đơn thủ công hoặc nhập đơn bằng CSV, và kiểm tra khả năng đáp ứng tại từng kho. Chi tiết nghiệp vụ và quyền của từng vai trò nằm trong [tài liệu nghiệp vụ](docs/nghiep-vu-sprint-1.md).

Nhánh tích hợp có API sản phẩm, kho, tồn, đơn, CSV và kiểm tra khả năng đáp ứng; giao diện đơn và CSV đã được nối để kiểm thử. Giao diện quản lý sản phẩm và kho/tồn vẫn là placeholder. Nhánh này còn các điểm cần TV1 duyệt trước khi merge; xem báo cáo tích hợp trong `docs/`.

## Cấu trúc dự án

```text
fulfillops/
├── frontend/          Ứng dụng React và giao diện các feature
├── backend/           API NestJS, Prisma schema, migration và seed
├── docs/              Nghiệp vụ, thiết kế API, phân công và kiểm thử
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

## Làm việc trong dự án

Trước khi bắt đầu một feature, hãy đọc:

1. [Phân công](docs/phan-cong.md) để biết phạm vi và người phối hợp.
2. [Nghiệp vụ Sprint 1](docs/nghiep-vu-sprint-1.md) và [thiết kế dữ liệu/API](docs/thiet-ke-du-lieu-api.md) để hiểu quy tắc, dữ liệu và hợp đồng dùng chung.
3. OpenSpec tương ứng trong [`openspec/changes/`](openspec/changes/) để xem yêu cầu, các kịch bản và task của feature.
4. [Hướng dẫn làm việc nhóm](docs/huong-dan-nhom.md) để nắm quy trình Git, Pull Request, OpenSpec và sử dụng AI.

Hướng dẫn cụ thể cho [TV3](docs/giao-viec-tv3-sprint-1.md), [TV4](docs/giao-viec-tv4-sprint-1.md) và [TV5](docs/giao-viec-tv5-sprint-1.md) có thứ tự công việc, đầu vào, đầu ra và cách phối hợp. [Kế hoạch Sprint 1](docs/sprint-1.md) và [kịch bản kiểm thử](docs/kiem-thu-sprint-1.md) giúp cả nhóm theo dõi khi tích hợp.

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
