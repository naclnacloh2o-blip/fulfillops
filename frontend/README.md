# Frontend FulfillOps

Một ứng dụng React + Vite. Khởi động tại `index.html` → `src/main.tsx` → `src/app/App.tsx`; App khôi phục phiên qua `/api/auth/me`, hiển thị đăng nhập hoặc workspace theo vai trò. Điều hướng hiện dùng History API cho trang chính/đăng nhập và các vị trí feature; trang sản phẩm/đơn/tồn/CSV thông báo đang phát triển, không trả dữ liệu giả.

Chạy theo [README gốc](../README.md), bao gồm migration/seed backend trước khi đăng nhập. Trong môi trường phát triển, Vite proxy `/api` đến `VITE_API_TARGET` (mặc định `http://127.0.0.1:3000`, Docker dùng `http://backend:3000`). Mở `http://localhost:5173` để đúng Origin mặc định.

```bash
npm run dev --workspace=@fulfillops/frontend
npm run check --workspace=@fulfillops/frontend
npm run test --workspace=@fulfillops/frontend
npm run build --workspace=@fulfillops/frontend
```

`src/features/auth/auth-api.ts` định nghĩa contract login/me/logout. `src/shared/api/client.ts` dùng fetch/cookie cùng origin, đính kèm CSRF cho request ghi và phát sự kiện khi phiên hết hạn. Mật khẩu không được lưu trong localStorage. `src/styles.css` là nguồn biến màu, typography, layout responsive và focus chung.

## Thêm feature

Đọc [phân công](../docs/phan-cong.md), [nghiệp vụ](../docs/nghiep-vu-sprint-1.md), [API contract](../docs/thiet-ke-du-lieu-api.md) và OpenSpec liên quan. Đặt code trong `src/features/<feature>/`; nối màn hình và route có kiểm tra vai trò trong `src/app/App.tsx`, thay đúng placeholder đang phát triển. Dùng request client chung, không tạo app hay API client riêng. Backend vẫn phải kiểm tra quyền kể cả khi frontend ẩn điều hướng. Mock chỉ được dùng để phát triển/test, không chứng minh tích hợp.

Chưa kiểm thử giao diện bằng trình duyệt thực tế hoặc trên Windows trong môi trường hiện tại; cần kiểm tra tiếp trước demo.

Test UI dùng React Testing Library và JSDOM. Để test DOM qua API/PostgreSQL thật, khi Vite và backend demo đã chạy, đặt `AUTH_UI_REAL_BASE_URL=http://127.0.0.1:5173` rồi chạy `npm run test:ui --workspace=@fulfillops/frontend`. Test dùng cookie jar mô phỏng, không thay thế kiểm thử Chrome.

## Lưu ý cho Windows PowerShell

Windows hiện là **NOT TESTED**; [README gốc](../README.md#windows-1011-powershell--not-tested) là quy trình chạy chính. Khi chạy frontend trên host, thực hiện lệnh từ thư mục gốc repository, không tạo `package.json` hay app React riêng:

```powershell
npm ci
npm run setup
npm run dev:frontend
```

Vite proxy `/api` tới `http://127.0.0.1:3000` theo mặc định. Không cần tự ghi URL backend trong component và không cần bật CORS. Mở giao diện bằng `http://localhost:5173` để Origin khớp backend; `localhost` và `127.0.0.1` không tương đương khi so sánh Origin.

Khi backend, PostgreSQL và Vite đang chạy, có thể chạy test UI qua API thật trong PowerShell:

```powershell
$env:AUTH_UI_REAL_BASE_URL = 'http://127.0.0.1:5173'
npm run test:ui --workspace=@fulfillops/frontend
Remove-Item Env:AUTH_UI_REAL_BASE_URL
```

Test trên là tự động qua JSDOM/cookie jar. Trên máy Windows vẫn phải mở Chrome hoặc Edge và kiểm tra thực tế đăng nhập, refresh, điều hướng theo ba role, layout desktop/mobile, lỗi kết nối và logout.
