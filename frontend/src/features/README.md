# Feature frontend

Mỗi feature đặt trong một thư mục con, ví dụ `orders/` hoặc `inventory/`, rồi được nối vào ứng dụng React chung từ `src/app/`. `auth/` đã có API client xác thực; các feature hàng hóa/đơn chưa triển khai.

- Đọc [phân công](../../../docs/phan-cong.md), [nghiệp vụ](../../../docs/nghiep-vu-sprint-1.md), [API contract](../../../docs/thiet-ke-du-lieu-api.md) và OpenSpec của feature trước khi code.
- Giữ component, hook và kiểu chỉ thuộc feature trong thư mục feature; dùng `src/shared/` cho phần thật sự dùng chung.
- Gọi `/api/...` theo contract và dùng hạ tầng API dùng chung; không tạo nguồn dữ liệu hoặc mock vĩnh viễn thay API thật.
- Không tạo React app, `package.json` hoặc cấu hình Vite riêng.
- `App.tsx` quản lý phiên và điều hướng bằng History API; thay placeholder bằng màn hình feature theo quyền, phối hợp TV1–TV2 khi sửa shell hoặc state dùng chung.
- Không tự thay đổi API, quyền, schema hoặc dữ liệu dùng chung. Nếu spec thiếu, báo TV1 và cập nhật nguồn chính thức/OpenSpec trước hoặc cùng PR phù hợp.
- PR phải nêu entrypoint đã nối, API sử dụng và cách kiểm tra trạng thái tải, rỗng, lỗi và không có quyền.

Xem [hướng dẫn frontend đầy đủ](../../README.md).
