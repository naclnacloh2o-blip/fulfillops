# Business Context — Điều phối thực hiện đơn hàng

- **Document ID:** `BIZ-CTX-001`
- **Version:** `3.0`
- **Status:** Baseline nghiệp vụ Sprint 1–2, giữ nguyên ID để truy vết

> **Mục tiêu project:** Hỗ trợ doanh nghiệp nhiều kho tiếp nhận đơn, kiểm tra và phân bổ tồn kho, theo dõi đơn đến khi giao hàng.
>
> Tài liệu này giữ các mã `BO-01`..`BO-06` của baseline đã triển khai. Tra [Business Problems](business-problems.md) để hiểu vấn đề, [Business Rules](business-rules.md) để hiểu quy tắc và [kế hoạch 03 Sprint](../phan-cong.md) để xem lộ trình hiện hành.

## 1. Bối cảnh nghiệp vụ (Business Context)

Điều phối thực hiện đơn hàng là hệ thống quản lý quá trình thực hiện đơn hàng cho doanh nghiệp phân phối có nhiều kho. Hệ thống kết nối dữ liệu sản phẩm, kho, tồn kho theo từng cặp kho–sản phẩm và vòng đời đơn hàng, từ tiếp nhận thủ công hoặc qua CSV đến kiểm tra đáp ứng, phân bổ, chuẩn bị và giao hàng.

## 2. Mục tiêu nghiệp vụ (Business Objectives)

| ID | Mục tiêu nghiệp vụ | Phạm vi triển khai |
| :--- | :--- | :--- |
| `BO-01` | Quản lý thống nhất danh mục sản phẩm, kho, tồn kho và đơn hàng trên một nguồn dữ liệu duy nhất | Sprint 1 |
| `BO-02` | Xác định chính xác khả năng đáp ứng (`ENOUGH`, `SHORTAGE`, `UNKNOWN`) của từng kho cho mỗi đơn hàng mà không gây sai lệch tồn | Sprint 1 |
| `BO-03` | Đảm bảo phân quyền dữ liệu nghiêm ngặt theo vai trò, bảo vệ dữ liệu thương mại (người nhận, địa chỉ, giá) | Sprint 1 |
| `BO-04` | Ghi nhận đầy đủ lịch sử biến động tồn kho (`InventoryMovement`), nguồn gốc đơn và nhật ký thay đổi (`AuditLog`) để đối soát và truy vết trên Production | Sprint 1 (Nâng cấp) |
| `BO-05` | Hỗ trợ phân bổ một đơn hàng cho một hoặc nhiều kho, giữ hàng nguyên tử và điều phối nhiệm vụ kho | Sprint 2 |
| `BO-06` | Lập chuyến giao, phân công tài xế/phương tiện và cảnh báo đơn trễ hạn | Hạng mục mở rộng trong thiết kế lịch sử; đối chiếu lại với Sprint 3 hiện hành |

## 3. Quy trình nghiệp vụ tổng thể (Business Process — Sprint 1)

```text
[1. Xác thực & Phân quyền]
        ↓
[2. Quản lý Danh mục Sản phẩm & Kho (Active / Inactive)]
        ↓
[3. Khai báo / Điều chỉnh Tồn kho theo cặp Kho–Sản phẩm + Ghi sổ cái InventoryMovement]
        ↓
[4. Tiếp nhận Đơn hàng (Thủ công hoặc Nhập CSV nguyên tử 1 file) -> Trạng thái DRAFT + Chụp Snapshot]
        ↓
[5. Kiểm tra Khả năng Đáp ứng từng Kho (Chỉ đọc: ENOUGH / SHORTAGE / UNKNOWN)]
        ↓
[6. Điều phối viên rà soát -> Xác nhận (CONFIRMED) / Cập nhật / Hủy (CANCELLED) + Ghi AuditLog]
```

## 4. Stakeholder và Actor hệ thống

| Đối tượng | Vai trò | Tương tác trực tiếp với hệ thống? | Quyền hạn cốt lõi (Sprint 1) |
| :--- | :--- | :--- | :--- |
| **Người điều phối (`COORDINATOR`)** | Actor chính | Có | Quản trị sản phẩm/kho (không xóa cứng), cập nhật tồn kho, tạo/sửa/xác nhận/hủy đơn, nhập CSV, xem đầy đủ đơn và availability |
| **Nhân viên kho (`WAREHOUSE_STAFF`)** | Actor | Có | Đọc sản phẩm, kho, tồn kho, availability và thông tin đơn tối thiểu (không thấy người nhận, địa chỉ, giá); không ghi dữ liệu tồn/đơn |
| **Tài xế (`DRIVER`)** | Actor | Có | Đọc danh sách và chi tiết đơn tối thiểu (mã đơn, trạng thái, danh sách sản phẩm + số lượng + đơn vị); bị chặn `403` với catalog, tồn kho, availability và thông tin giá/người nhận |
| **Ban quản lý vận hành / Kiểm toán** | Stakeholder | Gián tiếp (qua báo cáo/audit) | Đối soát chênh lệch tồn kho, truy vết ai sửa/hủy đơn và nguồn nhập CSV |
| **Nhóm phát triển & Giảng viên** | Stakeholder | Kiểm định | Duy trì SSOT, review Spec, kiểm chứng độ bao phủ Test Case và độ sẵn sàng Production |

## 5. Phạm vi và Ràng buộc (Scope & Constraints)

- **Trong phạm vi Sprint 1 (Nâng cấp):** Auth session server-side 8 giờ + CSRF/Origin, RBAC + Role Projection, CRUD/Soft-deactivate Product & Warehouse, Inventory + Optimistic Locking (`version`) + Sổ cái `InventoryMovement`, Order lifecycle + Snapshot + `AuditLog` + `import_batch_id` + cập nhật `order_items` bảo toàn PK, CSV import nguyên tử, Availability chỉ đọc.
- **Ngoài phạm vi Sprint 1:** Đăng ký công khai/quên mật khẩu, trừ/giữ hàng thực tế (`reserved_quantity` được chuẩn bị cột DB với mặc định `0` nhưng logic phân bổ/giữ hàng thuộc Sprint 2), nhiệm vụ kho, lập chuyến giao vận, thuế/giảm giá/thanh toán/hóa đơn.
- **Ràng buộc kỹ thuật & Production:**
  - Monorepo 1 Frontend (React) – 1 Backend (NestJS) – 1 PostgreSQL (Prisma).
  - Tiền tệ VND lưu `BIGINT`, tính toán bằng `BigInt`, serialize JSON bằng chuỗi thập phân (chống sai số dấu phẩy động).
  - Không dùng dữ liệu cá nhân thật trong seed/test; không log mật khẩu, token thô, cookie hoặc secret.
  - Mọi khóa ngoại DB dùng `ON DELETE RESTRICT` để bảo toàn lịch sử.
