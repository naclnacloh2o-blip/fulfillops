# FulfillOps

Hệ thống điều phối đơn hàng và giao nhận của nhóm 14. Repository dùng **một React frontend, một NestJS backend dạng modular monolith và một PostgreSQL cho mỗi môi trường**.

Đăng nhập/phân quyền, giao diện chung, bảy model Prisma, migration đầu và seed ba tài khoản demo đã có trong code. Sản phẩm, kho, tồn kho, đơn hàng, CSV và kiểm tra khả năng đáp ứng vẫn đang phát triển; các mục điều hướng hiện thông báo rõ trạng thái này. Đọc [phân công](docs/phan-cong.md) và OpenSpec của feature trước khi sửa code.

## Windows 10/11 (PowerShell) — NOT TESTED

Phần này đã được rà soát tĩnh theo script, đường dẫn, port, Vite proxy, cookie, Prisma và Docker Compose trong repository. Nhóm **chưa chạy thử trên máy Windows thật**, vì vậy trạng thái là **NOT TESTED**, không phải đã xác nhận tương thích. Cách ít khác biệt giữa máy nhất là Docker Desktop chạy Linux containers.

### 1. Chuẩn bị và clone `main`

Cài Git và Docker Desktop, bật WSL 2 backend/Linux containers, sau đó kiểm tra trong PowerShell:

```powershell
git --version
docker version
docker compose version
```

Docker Desktop phải đang chạy và Docker Compose cần từ 2.22 trở lên nếu dùng `--watch`. Nên clone vào đường dẫn ngắn như `C:\dev\fulfillops`; tránh thư mục OneDrive đang đồng bộ vì có thể khóa file hoặc làm chậm Docker watch.

```powershell
Set-Location C:\dev
git clone https://github.com/naclnacloh2o-blip/fulfillops.git
Set-Location .\fulfillops
git switch main
git pull --ff-only origin main
```

### 2. Tạo cấu hình local an toàn

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
$csrf = (docker run --rm node:24.22.2-bookworm-slim node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))").Trim()
$envPath = (Resolve-Path .env).Path
$envText = [System.IO.File]::ReadAllText($envPath)
$envText = $envText -replace '(?m)^AUTH_CSRF_SECRET=.*$', "AUTH_CSRF_SECRET=$csrf"
$utf8NoBom = New-Object System.Text.UTF8Encoding -ArgumentList $false
[System.IO.File]::WriteAllText($envPath, $envText, $utf8NoBom)
```

Lệnh trên giữ `.env` ở UTF-8 không BOM. Không dùng `Out-File` mặc định của Windows PowerShell 5.1 để tạo `.env`, vì nó có thể ghi UTF-16. `.env` chứa secret local và đã được Git ignore; không commit, chụp màn hình hoặc gửi file này. Kiểm tra bằng `git status --short` sau khi tạo.

Giữ `AUTH_ALLOWED_ORIGINS=http://localhost:5173` và `AUTH_COOKIE_SECURE=false` khi chạy local. Trình duyệt phải mở **đúng** `http://localhost:5173`; không đổi sang `http://127.0.0.1:5173`, vì Origin là hai chuỗi khác nhau. Vite chuyển `/api` sang backend nên trình duyệt vẫn nhận cookie cùng origin, không cần tự thêm CORS.

### 3. Tạo database, migration, seed và chạy hệ thống

```powershell
docker compose up -d postgres
docker compose run --rm backend npm run prisma:migrate:deploy --workspace=@fulfillops/backend
docker compose run --rm backend npm run prisma:seed --workspace=@fulfillops/backend
docker compose up --build --watch
```

Không chạy `docker compose down -v` trừ khi chủ động muốn xóa database local. Nếu bản Docker Compose không hỗ trợ watch, dùng `docker compose up --build`; sau thay đổi code hoặc dependency thì build lại. Có thể kiểm tra trạng thái trong PowerShell khác:

```powershell
docker compose ps
docker compose logs backend
Invoke-RestMethod http://localhost:3000/api/health
Invoke-RestMethod http://localhost:3000/api/health/database
```

Mở `http://localhost:5173` và thử lần lượt `coordinator01`, `warehouse01`, `driver01`; mật khẩu local là giá trị `FULFILLOPS_DEMO_PASSWORD` trong `.env`. Với mỗi role, kiểm tra đăng nhập, refresh vẫn còn phiên, menu đúng quyền và logout quay về trang đăng nhập. Nếu đã seed trước khi đổi mật khẩu demo, seed lại không ghi đè user cũ; dùng lại mật khẩu ban đầu hoặc tạo volume development mới sau khi chắc chắn không cần dữ liệu cũ.

### 4. Kiểm tra lỗi Windows thường gặp

```powershell
Get-NetTCPConnection -LocalPort 5173,3000,5432 -ErrorAction SilentlyContinue
git status --short
```

- Port 5173, 3000 hoặc 5432 bị chiếm: dừng tiến trình/PostgreSQL khác trước khi chạy. Chỉ `POSTGRES_PORT` ở host có thể đổi trực tiếp qua `.env`; đổi port frontend/backend còn phải đồng bộ Compose và Origin.
- Cookie cũ hoặc session lỗi sau khi đổi cấu hình: xóa site data của `localhost` trong trình duyệt, sau đó đăng nhập lại.
- Prisma không kết nối: kiểm tra `docker compose ps`, port 5432 và `DATABASE_URL`. Trong container, backend dùng hostname `postgres`; khi chạy Node trên Windows host, dùng `127.0.0.1` như `.env.example`.
- Docker watch không nhận file: chuyển repo ra ngoài OneDrive, kiểm tra Docker Desktop được phép truy cập ổ đĩa, hoặc chạy không `--watch`.

Người dùng Windows cần ghi lại `docker version`, `docker compose version`, kết quả migration/seed và bốn luồng đăng nhập–refresh–phân quyền–logout. Chỉ sau lần kiểm tra này mới có thể đổi trạng thái Windows từ **NOT TESTED** sang đã xác minh trên cấu hình cụ thể.

## Chạy trên máy bằng Docker

Cần Git và Docker Desktop đang chạy, với Docker Compose phiên bản 2.22 trở lên. Trên Windows, xem [yêu cầu Docker Desktop và WSL 2](https://docs.docker.com/desktop/setup/install/windows-install/); trên Mac, chọn bản [Apple silicon hoặc Intel](https://docs.docker.com/desktop/setup/install/mac-install/) phù hợp. Node.js và PostgreSQL được chạy trong container, không cần cài riêng để dùng cách này.

Clone repository, mở terminal tại thư mục dự án. Nếu chưa có `.env`, tạo từ mẫu (không ghi đè `.env` đã có):

```bash
cp .env.example .env
```

Trên Windows PowerShell dùng `Copy-Item .env.example .env`. Các giá trị mẫu chỉ dùng cho local; không commit `.env`. Tạo secret riêng bằng lệnh sau (dùng Docker nếu máy không cài Node):

```bash
docker run --rm node:24.22.2-bookworm-slim node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Chép kết quả vào `AUTH_CSRF_SECRET` trong `.env` local; không gửi secret vào chat/Git. `AUTH_ALLOWED_ORIGINS` mặc định là `http://localhost:5173`: mở web bằng đúng địa chỉ đó. Các biến `POSTGRES_*` chỉ dùng cho môi trường local; nếu đổi tên/mật khẩu/tên database, dùng chữ, số và dấu gạch dưới để tránh ký tự cần mã hóa trong URL. Khởi tạo migration và tài khoản demo trước:

```bash
docker compose up -d postgres
docker compose run --rm backend npm run prisma:migrate:deploy --workspace=@fulfillops/backend
docker compose run --rm backend npm run prisma:seed --workspace=@fulfillops/backend
```

Sau đó chạy:

```bash
docker compose up --build --watch
```

Lần đầu Docker cần tải image và cài dependency. Mở `http://localhost:5173` để đăng nhập. Có thể kiểm tra trực tiếp `http://localhost:3000/api/health` và `http://localhost:3000/api/health/database`. Để xem trạng thái hoặc log trong terminal khác:

```bash
docker compose ps
docker compose logs backend
```

Mỗi thành viên sửa code trong repository bằng editor bình thường. Compose đồng bộ thay đổi frontend/backend; thay đổi dependency hoặc Prisma sẽ yêu cầu build lại. Không sao chép `node_modules` giữa máy host và container. Khi đổi schema Prisma sau này, migration vẫn phải được TV1 duyệt và áp dụng theo hướng dẫn dự án; generate client không tạo bảng.

Nhấn `Ctrl+C` để dừng chế độ watch; nếu cần dừng các container, chạy `docker compose down`. Dữ liệu PostgreSQL nằm trong volume local và được giữ lại. Không dùng `docker compose down -v` nếu chưa chủ động quyết định xóa dữ liệu local. Nếu cổng 5173, 3000 hoặc 5432 đã được ứng dụng khác sử dụng, kiểm tra xung đột trước khi chạy. Các giá trị `POSTGRES_*` khởi tạo database trong volume mới; đổi mật khẩu ở `.env` sau khi volume đã có dữ liệu không tự đổi mật khẩu trong database.

Trong lần kiểm tra trên macOS với Docker Compose v5.0.2, dừng Watch bằng `Ctrl+C` có lúc in lỗi `panic: close of closed channel` từ Docker Compose. Nếu gặp lỗi này, chạy `docker compose down` để dừng các container; không thêm `-v` nếu muốn giữ dữ liệu.

Nếu Docker Desktop không chạy được, có thể dùng Node trên máy và PostgreSQL local theo phần dưới. Cấu hình Docker là môi trường **phát triển**, không phải triển khai production. Phần trên ghi lại bằng chứng đã quan sát trên macOS; Windows vẫn là **NOT TESTED** cho đến khi một thành viên chạy checklist phía trên.

## Phương án dự phòng: chạy Node trên máy

Cần Node.js 24 hoặc 26; phiên bản đề xuất nằm trong `.nvmrc`. Có thể chạy PostgreSQL bằng Docker (`docker compose up -d postgres`) hoặc [cài PostgreSQL 17 trực tiếp](https://www.postgresql.org/download/) và tạo database/tài khoản local. Nếu cài trực tiếp, cập nhật `DATABASE_URL` trong `.env` cho khớp; không chạy thêm PostgreSQL Docker trên cùng cổng. Tại thư mục dự án, sau khi tạo `.env` nếu chưa có:

```bash
npm ci
npm run setup
npm run prisma:migrate:deploy --workspace=@fulfillops/backend
npm run prisma:seed --workspace=@fulfillops/backend
```

Mở hai terminal tại thư mục dự án:

```bash
npm run dev:backend
```

```bash
npm run dev:frontend
```

Trên Windows, `.nvmrc` không tự cài Node; cài Node 24.22.2 bằng installer chính thức hoặc nvm-windows rồi kiểm tra `node --version` và `npm --version`. Chạy các lệnh npm từ thư mục gốc repository trong PowerShell. Các npm script không phụ thuộc Bash; không cần Python `venv` cho frontend/backend này.

Nếu chạy Node trên máy, cũng phải tạo `AUTH_CSRF_SECRET` trong `.env` bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`. Mở `http://localhost:5173` để đúng Origin mặc định. Nếu đổi cổng, tên hoặc mật khẩu PostgreSQL, cập nhật `DATABASE_URL` cho khớp.

Ba username demo là `coordinator01`, `warehouse01`, `driver01`. Mật khẩu demo local mặc định là giá trị `FULFILLOPS_DEMO_PASSWORD` trong `.env.example`; có thể đặt giá trị khác trong `.env` trước lần seed đầu. Seed chạy lại không nhân bản hoặc ghi đè tài khoản đã tồn tại; đổi biến sau đó không đổi mật khẩu cũ. Không dùng tài khoản demo trong production; seed từ chối chạy khi `NODE_ENV=production`.

Để kiểm tra mã nguồn: `npm run lint`, `npm run check`, `npm run build`, `npm run test --workspace=@fulfillops/frontend` và `npm run test:auth --workspace=@fulfillops/backend`. Khi backend local đã chạy với database demo, chạy `AUTH_TEST_BASE_URL=http://127.0.0.1:3000 npm run test:auth:integration --workspace=@fulfillops/backend`; trong PowerShell đặt `$env:AUTH_TEST_BASE_URL` trước lệnh npm. Đây là kiểm thử local, không trỏ vào môi trường thật.

## Đọc gì trước khi làm?

1. [Phân công](docs/phan-cong.md): feature, đầu vào, đầu ra, phụ thuộc và tài liệu mỗi thành viên phải đọc.
2. [Nghiệp vụ Sprint 1](docs/nghiep-vu-sprint-1.md): phạm vi, thuật ngữ, vai trò, vòng đời đơn và quy tắc CSV/availability.
3. [Thiết kế dữ liệu và API](docs/thiet-ke-du-lieu-api.md): ERD, trường dữ liệu, quyền, endpoint, migration và seed.
4. [Điều phối Sprint 1](docs/sprint-1.md): trạng thái chung, phụ thuộc và cách theo dõi công việc.
5. [Kiểm thử Sprint 1](docs/kiem-thu-sprint-1.md): tiêu chí tích hợp, dữ liệu và kịch bản trình bày.
6. [Cách làm việc](docs/huong-dan-nhom.md): Git, Pull Request, OpenSpec, Docker và sử dụng AI.
7. OpenSpec của feature được giao trong `openspec/changes/`: hành vi, acceptance scenarios và danh sách việc triển khai.

Frontend bắt đầu tại [`frontend/src/main.tsx`](frontend/src/main.tsx), dùng `App` chung và thêm feature trong `frontend/src/features/`. Backend bắt đầu tại [`backend/src/main.ts`](backend/src/main.ts), đăng ký module nghiệp vụ trong `backend/src/app.module.ts` và đặt module tại `backend/src/modules/`. Đọc thêm [hướng dẫn frontend](frontend/README.md) và [hướng dẫn backend](backend/README.md).

Không tạo thêm React app, NestJS server, `package.json`, API client hoặc database cho từng feature. Prisma schema và lịch sử migration chỉ có một nguồn chính thức tại `backend/prisma/`. Repository chưa có CI được xác minh, vì vậy không được coi quy tắc nhóm là cơ chế GitHub tự động chặn.
