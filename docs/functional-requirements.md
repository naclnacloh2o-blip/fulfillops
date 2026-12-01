# Yêu cầu Chức năng Sprint 1

[FR-050–056 và AC đề xuất cho CR-001](specs/SPEC-007-carrier-demo.md).

- **Document ID:** `FR-CATALOG-S1-001`
- **Version:** `3.0`
- **Status:** Canonical
- **Decision baseline:** [BIZ-DEC-S1-001](business/decision-log-sprint-1.md)

Mỗi yêu cầu dưới đây có một ID duy nhất. Các trường hoặc chức năng dành cho Sprint 2–4 không được dùng để chứng minh Sprint 1.

| ID | Yêu cầu chức năng | Actor | Nguồn nghiệp vụ | Use Case | Spec |
|---|---|---|---|---|---|
| `FR-001` | Đăng nhập bằng tài khoản nội bộ, tạo phiên server-side 8 giờ và cập nhật `last_login_at` nguyên tử | Mọi vai trò | `BP-005`, `BP-006` | `UC-001` | `SPEC-001` |
| `FR-002` | Xem danh tính phiên hiện tại và đăng xuất độc lập từng phiên | Mọi vai trò | `BP-005` | `UC-002` | `SPEC-001` |
| `FR-003` | Backend thực thi RBAC, Origin allowlist và signed double-submit CSRF | Hệ thống | `BP-005` | `UC-002` | `SPEC-001` |
| `FR-004` | Xem, tìm kiếm danh mục sản phẩm và kho theo projection vai trò | Coordinator, Warehouse Staff | `BP-002`, `BP-005` | `UC-003` | `SPEC-002` |
| `FR-005` | Tạo, sửa, ngừng hoạt động sản phẩm; không xóa cứng | Coordinator | `BP-002` | `UC-004` | `SPEC-002` |
| `FR-006` | Tạo, sửa, ngừng hoạt động kho; không xóa cứng | Coordinator | `BP-002` | `UC-004` | `SPEC-002` |
| `FR-007` | Xem tồn theo kho, phân biệt `KNOWN(0)` và `UNKNOWN` | Coordinator, Warehouse Staff | `BP-001` | `UC-005` | `SPEC-002` |
| `FR-008` | Ghi tồn bằng optimistic lock và ghi một movement bất biến trong cùng transaction | Coordinator | `BP-001`, `BP-006` | `UC-005` | `SPEC-002` |
| `FR-009` | Xem sổ biến động tồn có phân trang theo cặp kho–sản phẩm | Coordinator | `BP-001`, `BP-006` | `UC-005` | `SPEC-002` |
| `FR-010` | Tạo đơn thủ công `DRAFT`, snapshot dữ liệu dòng hàng và tổng tiền dẫn xuất | Coordinator | `BP-002`, `BP-006` | `UC-006` | `SPEC-003` |
| `FR-011` | Nhập CSV 5 cột nguyên tử, kiểm tra toàn file, trả lỗi có giới hạn và gắn `import_batch_id` | Coordinator | `BP-003` | `UC-007` | `SPEC-003` |
| `FR-012` | Liệt kê/xem đơn theo role projection; Coordinator lọc theo `import_batch_id` và xem trường truy vết | Tất cả vai trò theo projection | `BP-003`, `BP-005`, `BP-006` | `UC-008` | `SPEC-003` |
| `FR-013` | Sửa đơn `DRAFT` hoặc `CONFIRMED` bằng optimistic lock, giữ snapshot cũ/PK dòng hàng; `CANCELLED` chỉ đọc | Coordinator | `BP-002`, `BP-006` | `UC-009` | `SPEC-003` |
| `FR-014` | Xác nhận `DRAFT` thành `CONFIRMED` một lần, có khóa giao dịch và audit | Coordinator | `BP-002`, `BP-006` | `UC-010` | `SPEC-003` |
| `FR-015` | Hủy đơn chưa hủy, lý do tùy chọn; sau hủy mọi mutation bị chặn | Coordinator | `BP-002`, `BP-006` | `UC-011` | `SPEC-003` |
| `FR-016` | Xem audit đơn có phân trang, gồm actor và before/after có ý nghĩa | Coordinator | `BP-006` | `UC-008`, `UC-009`, `UC-010`, `UC-011` | `SPEC-003` |
| `FR-017` | Tính khả năng đáp ứng chỉ đọc theo `inventories.quantity`, gồm `ENOUGH`/`SHORTAGE`/`UNKNOWN`, kể cả đơn hủy | Coordinator, Warehouse Staff | `BP-001`, `BP-004` | `UC-012` | `SPEC-003` |
| `FR-018` | Hiển thị riêng trạng thái Backend và PostgreSQL từ health check không lộ cấu hình | Coordinator/nhóm phát triển | `BP-005` | `UC-002` | `SPEC-001` |

## Phân rã và ranh giới

- `FR-004..FR-006` thuộc danh mục; không chứa tồn kho.
- `FR-007..FR-009` thuộc tồn kho; không tự động giữ/trừ tồn theo đơn.
- `FR-010..FR-016` thuộc tiếp nhận và vòng đời đơn; `FR-017` chỉ đọc và không tạo reservation.
- `recipient_phone`, `expected_delivery_at`, `reserved_quantity`, `sessions.last_used_at` là trường chuẩn bị tương lai; không tạo thêm chức năng Sprint 1.
