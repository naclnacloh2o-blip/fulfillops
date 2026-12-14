# Sprint 3 — Nền tảng tích hợp hệ thống

> **Ghi chú mốc lịch sử:** Tài liệu này lưu lại thiết kế nền tảng đầu Sprint 3 tại mốc `907ffe7` / `762c6cc` trên nhánh `sprint-3`. Toàn bộ các phần ghép nối phân quyền bản ghi theo kho, xác nhận–giữ hàng, bàn giao trừ tồn và đối soát đã được tích hợp hoàn chỉnh ở bản cuối Sprint 3 — xem [Báo cáo nghiệm thu tích hợp](ket-qua-kiem-thu-tich-hop.md).

Nhánh `sprint-3` bắt đầu từ mốc bàn giao Sprint 2 (`63879ba`). Commit `b45c61e` triển khai `UC-03`, bổ sung `ADMIN` cho xác thực và ẩn giá sản phẩm đối với nhân viên kho theo `UC-02/05`. Commit `907ffe7` hoàn thiện quyền khôi phục phiên và đăng xuất của Admin.

## Tài khoản và quyền

- `GET /api/admin/users` trả danh sách tài khoản có phân trang. Bộ lọc gồm `q`, `role`, `active`, `warehouse_id` và `sort`. `GET /api/admin/users/:id` trả chi tiết và số tác vụ kho đang mở.
- `POST /api/admin/users` nhận `username`, `password`, `role` và `full_name`. `PATCH /api/admin/users/:id` nhận `expected_version` cùng thay đổi của `full_name`, `role`, `active` hoặc `new_password`.
- Quyền tạo tài khoản mới áp dụng cho `ADMIN`, `COORDINATOR` và `WAREHOUSE_STAFF`. Vai trò `DRIVER` đang được giữ trong nền chuyển tiếp để chạy hồi quy luồng cũ. Việc chuyển sang luồng ba vai trò của Sprint 3 cần đi cùng cập nhật vận đơn và dữ liệu lịch sử.
- Tài khoản Admin tự quản lý tại `/admin/users`. Điều phối viên tiếp tục phụ trách gán kho và chuyển giao tác vụ kho.
- `GET /api/products` và `GET /api/products/:id` bỏ trường giá với nhân viên kho. Điều phối viên vẫn nhận giá để quản lý danh mục và lập đơn.

## Khởi tạo môi trường thử

Sau khi chạy migration theo [hướng dẫn khởi chạy](../../README.md#bắt-đầu), đặt `DATABASE_URL`, `ADMIN_BOOTSTRAP_USERNAME` và `ADMIN_BOOTSTRAP_PASSWORD` trong môi trường chạy lệnh sau. Admin đầu tiên được tạo một lần kèm nhật ký, mật khẩu được băm và chạy lại không ghi đè tài khoản.

```sh
npm run admin:bootstrap --workspace=@fulfillops/backend
```

Để chạy các ca quản trị tài khoản, phiên Admin và ẩn giá, dùng PostgreSQL cục bộ mới có tên bắt đầu bằng `fulfillops_test`, áp dụng migration, chạy seed demo và bật API. Đặt `AUTH_TEST_DATABASE_URL`, `AUTH_TEST_BASE_URL` và `FULFILLOPS_TEST_ALLOW_WRITES=yes` rồi chạy lệnh dưới đây. Bộ ca tự khởi tạo Admin trong database thử.

```sh
npm run test:admin:integration --workspace=@fulfillops/backend
```

## Dữ liệu dùng chung cho TV5, TV6, TV7 và TV8

Hai migration Sprint 3 nối tiếp lịch sử hiện có. Migration tài khoản thêm vai trò `ADMIN` và `users.version`. Migration đối soát thêm mốc đóng thiếu, liên kết kết quả giao với vận đơn và phân loại số lượng thực nhận hàng hoàn. Dòng giao lịch sử vẫn có thể tham chiếu chuyến cũ. Với vận đơn mới, mỗi vận đơn đã bàn giao có tối đa một kết quả, và phiếu hoàn có liên kết kết quả phải thuộc đúng lô và kho gốc.

TV4/TV6 còn phải ghép xác nhận đơn với giữ đủ hàng tại một kho. TV7/TV8 còn phải ghép mốc `READY` với bàn giao để ghi `DEDUCT` đúng một lần. TV5 và TV7 sẽ dùng schema kết quả và hàng hoàn khi triển khai `UC-22/23`. Xem [phân công](phan-cong-va-doi-chieu-commit.md) và [sơ đồ giao dịch](06-system-design.md#23-sơ-đồ-trình-tự-sequence-diagram--hai-giao-dịch-nguyên-tử-trọng-yếu).

## Kết quả kiểm tra trên `907ffe7`

| Phạm vi | Kết quả quan sát |
| --- | --- |
| Kiểm kiểu, lint, build và OpenSpec | Đạt. |
| Kiểm thử đơn vị và UI | Backend 55/55. Frontend 4 ca API và 26 ca UI đạt, một ca nối UI với môi trường thật được bỏ qua trong bộ lệnh mặc định. |
| Kiểm thử API trên PostgreSQL cô lập | 6/6 ca tài khoản, phiên Admin và ẩn giá. 9/9 ca hồi quy kho/vận đơn. |
| Nâng cấp dữ liệu | Cài được cả chín migration trên DB sạch. Ca nâng cấp đạt, giữ dữ liệu chuyến và phiếu hoàn cũ, kiểm tra ràng buộc kết quả vận đơn và hàng hư hỏng. |
| Chromium | Luồng Admin đăng nhập, tạo tài khoản, tải lại và đăng xuất đạt. TC-046 của Sprint 2 cũng đạt trên trình duyệt, API và PostgreSQL thật. |

Các kết quả trên bao phủ nền tích hợp và hồi quy. Bộ ca luồng xuyên suốt Sprint 3 cần chạy khi các phần nghiệp vụ đã ghép chung.
