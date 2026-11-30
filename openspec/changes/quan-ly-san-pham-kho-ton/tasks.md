# Tasks

## 1. Contract và migration

- [x] 1.1 Đối chiếu ERD/API với unit cố định, VND, kg nullable/giới hạn, address và active; Đối chiếu baseline v3 và kết quả kiểm thử.
- [x] 1.2 Đối chiếu migration đầu đã có với Product/Warehouse/Inventory, UUID, unique, FK và check constraint trên database sạch. Nếu cần thay đổi, phối hợp TV1 review migration chung; không tạo lại migration đầu.
- [x] 1.3 Thêm seed giả chạy lặp an toàn với đủ ENOUGH/SHORTAGE/UNKNOWN; không chứa secret/dữ liệu thật.

## 2. Backend/frontend

- [x] 2.1 Thêm module catalog/inventory trong backend chung; test chuẩn hóa mã, enum unit, tiền, kg, address, inactive và lỗi race/trùng.
- [x] 2.2 Áp dụng Coordinator ghi, Warehouse đọc, Driver bị chặn; test API trực tiếp và projection không lộ dữ liệu ngoài quyền.
- [x] 2.3 Thêm feature catalog/inventory vào frontend chung; hiển thị inactive, unknown khác zero và validation rõ.
- [x] 2.4 Tài liệu hóa API contract `snake_case`, `code/message/details` và status code đã duyệt.

## 3. Kiểm tra tích hợp

- [x] 3.1 Chạy typecheck/build/test và smoke test frontend → API → PostgreSQL trên database sạch/seed; xác minh mọi scenario hai spec đạt.

## Workflow follow-up

- Archive change chỉ sau khi PR merge và kiểm thử tích hợp đạt.
