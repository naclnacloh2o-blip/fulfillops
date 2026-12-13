# Phân tích Chồng chéo, Phụ thuộc & Mâu thuẫn (Overlap Analysis)

- **Document ID:** `BIZ-OVL-001`
- **Version:** `3.0`
- **Status:** Lịch sử phân tích baseline Sprint 1; giữ nguyên ID để truy vết

> Tài liệu này giải thích các quyết định và mâu thuẫn của baseline cũ. Nó không quy định lộ trình dự án hiện hành. Lộ trình chính thức gồm đúng ba sprint và được quản lý tại [kế hoạch 03 Sprint](../phan-cong.md).

Tài liệu này phân tích toàn bộ quan hệ giữa các Use Case (`UC-001`..`UC-012`), quy tắc dùng chung và dữ liệu dùng chung nhằm áp dụng nguyên tắc **Single Source of Truth (SSOT)**, tránh viết lặp quy tắc mâu thuẫn ở nhiều Spec/Service khác nhau.

## 1. Ma trận phát hiện Chồng chéo & Quan hệ giữa các Use Case

| Nhóm quan hệ | Các Use Case / Feature liên quan | Bản chất quan hệ | Quy tắc / Dữ liệu dùng chung | Cách xử lý kiến trúc (SSOT) |
| :--- | :--- | :--- | :--- | :--- |
| **Overlap + Shared Business Rule** | `UC-006` (Tạo đơn thủ công), `UC-007` (Nhập đơn CSV), `UC-009` (Sửa đơn) | Chồng chéo nghiệp vụ tạo/cập nhật đầu đơn & dòng hàng | `BR-002` (chuẩn hóa `order_code`), `BR-003` (độ dài tên/địa chỉ), `BR-004` (cấm thêm Product `inactive`), `BR-006` (không lặp SKU trong đơn, `1..1000` dòng), `BR-009` (chụp snapshot 5 trường từ `Product`), `BR-012` (ghi `AuditLog`) | Dùng `orders.validation.ts` cho mã/giới hạn. `order-write.ts` dùng chung snapshot, tổng tiền và ghi audit. `csv-import.parser.ts` giải mã/gom nhóm, `csv-order-import.ts` kiểm cả lô và ghi trong một transaction. `OrdersService` giữ vòng đời và đọc đơn. |
| **Shared Business Rule** | `UC-003/004` (Sản phẩm, Kho), `UC-005` (Cập nhật tồn), `UC-006/007/009` (Đơn hàng) | Dùng chung chính sách chuẩn hóa mã & vòng đời `active = false` | `BR-002` (`trim + lowercase`, regex `^[a-z0-9_-]{1,50}$`), `BR-004` (không xóa cứng, `ON DELETE RESTRICT`, chặn ghi mới với bản ghi `inactive`) | Đặc tả 1 lần tại `BR-002`, `BR-004` và ép cứng ở cả tầng validator lẫn `CHECK` + `FK RESTRICT` dưới PostgreSQL. |
| **Shared Data + Dependency** | `UC-005` (Cập nhật tồn) ↔ `UC-012` (Kiểm tra khả năng đáp ứng) | Phụ thuộc trực tiếp vào bảng `inventories` và quy ước `UNKNOWN` vs `0` | `BR-005`, `BR-010`, bảng `inventories` & `warehouses` | Không tạo bảng tồn riêng cho module Order; `OrdersService.getOrderAvailability` đọc trực tiếp từ cùng bảng `inventories` và `warehouses (active = true)`. Phân biệt thiếu bản ghi (`null -> UNKNOWN`) với bản ghi `quantity = 0` thống nhất xuyên suốt. |
| **Cross-cutting Dependency** | `UC-001/002` (Auth) → Toàn bộ `UC-003`..`UC-012` | Mọi API nghiệp vụ phụ thuộc xác thực phiên, RBAC và CSRF/Origin | `BR-001`, `BR-008`, bảng `users` & `sessions` | Đăng ký 3 global guards (`SessionAuthGuard`, `RolesGuard`, `CsrfGuard`) với chính sách mặc định từ chối (`deny-by-default`). Mọi endpoint phải khai báo `@Authorized(...)` tường minh; projection theo vai trò tách riêng tại `orders.projection.ts`. |
| **Overlap (Projection & Tổng hợp)** | `UC-008` (Xem danh sách & chi tiết đơn) ↔ `UC-006/009/010/011` (Các API trả chi tiết đơn) | Cùng tính `item_type_count`, `order_total_vnd` và ẩn trường nhạy cảm theo vai trò | `BR-008`, `BR-009`, `BR-014` | Chuẩn hóa 1 bộ hàm `projectOrderDetail` / `projectOrderListItem` dùng chung cho mọi endpoint Order; lưu denormalized `item_type_count` và `order_total_vnd` trên `orders` để truy xuất danh sách nhanh mà không lệch công thức. |
| **Concurrency Overlap** | `UC-004` (Ngừng hoạt động Product/Warehouse) ↔ `UC-005` (Ghi tồn), `UC-006/007/009` (Tạo/sửa đơn) | Tranh chấp đọc/ghi đồng thời trạng thái `active` | `BR-013` | `UC-005` khóa `warehouses`/`products` theo thứ tự cố định; `UC-006/007/009` khóa `products` bằng `FOR SHARE` theo `ORDER BY id` để vừa chặn `UPDATE products SET active = false` giữa chừng, vừa cho phép nhiều người tạo đơn song song. |

## 2. Xử lý các Mâu thuẫn (Conflicts) đã phát hiện và chốt dứt điểm (SSOT)

Trước khi chuẩn hóa bản `v2.0`, tồn tại 5 mâu thuẫn giữa bản SRS làm việc ban đầu (`Bao_cao/FulfillOps_Business_SRS_Sprint1.md`) và thiết kế/code trong repo. Baseline hiện hành tập trung các quyết định thay thế dưới đây và trong Decision Log:

| Mã mâu thuẫn | Mâu thuẫn cũ (SRS vs Repo) | Quyết định SSOT đã chốt (v2.0) |
| :--- | :--- | :--- |
| `CONF-01` | SRS `FR-S1-06` chỉ cho sửa đơn `DRAFT`; Repo v3 từng cho sửa cả đơn `CONFIRMED` và giữ nguyên trạng thái. | **Bản tích hợp QD-01 (`DEC-014`, `BR-007`):** `DRAFT` được sửa nội dung; `CONFIRMED` chỉ sửa phone/address trước vận đơn đầu tiên (hoặc Trip nội bộ), ghi `updated_by` và `AuditLog`. Quyết định v3 trước đó được lưu ở `DEC-001` để truy lịch sử. |
| `CONF-02` | SRS dùng trạng thái tồn `FULL/PARTIAL/NONE` và đề xuất chỉ check đơn `CONFIRMED`; Repo dùng `ENOUGH/SHORTAGE/UNKNOWN` và cho check mọi trạng thái kể cả `CANCELLED`. | **Theo Repo (`BR-010`):** Giữ `ENOUGH/SHORTAGE/UNKNOWN` (ưu tiên `SHORTAGE` trước `UNKNOWN`) để phản ánh đúng dữ liệu kho chưa khai báo; cho phép check tham khảo cả đơn `CANCELLED` với `reservation_created = false`. |
| `CONF-03` | SRS đề xuất CSV 6 cột (`order_ref`, `sku`, `expected_delivery_at`...) tại `/api/orders/import`; Repo dùng 5 cột (`order_code`, `product_code`...) tại `/api/order-imports/csv`. | **Theo Repo (`BR-011`):** Khóa contract 5 cột tại `POST /api/order-imports/csv`, nguyên tử 1 transaction, tối đa 5 MiB / 5.000 dòng, bổ sung `import_batch_id` ở DB để truy xuất theo lô. |
| `CONF-04` | SRS (`BO-07`, `BR-12`, `FR-S1-12`) yêu cầu `AuditLog`; Repo Sprint 1 cũ cắt bỏ hoàn toàn `AuditLog` và lịch sử kho. | **Bổ sung thật vào DB & Code (`BR-005`, `BR-012`):** Tạo bảng `audit_logs` và `inventory_movements` ngay trong migration nâng cấp để đáp ứng đầy đủ yêu cầu truy vết & đối soát Production. |
| `CONF-05` | Tài liệu repo mục 12 để mở hành vi `PATCH` thêm Product `inactive`, nhưng code `orders.service.ts` đã tự chặn `422 PRODUCT_INACTIVE`. | **Chốt thành quy tắc chính thức (`BR-004`):** Cấm thêm mới dòng Product `inactive` khi `PATCH` đơn hiện hữu và cấm tăng số lượng dòng `inactive`; cho phép giữ/giảm/bỏ dòng `inactive` đã có sẵn từ trước. Code và Spec khớp 100%. |
| `CONF-06` | Availability từng dùng `reserved_quantity` dù Sprint 1 chưa có reservation. | **Theo `DEC-002`:** Sprint 1 chỉ dùng `quantity`; reserved chỉ là schema tương lai và không xuất hiện trong contract nghiệp vụ. |
| `CONF-07` | Có AuditLog/Movement nhưng thiếu endpoint tra cứu và migration có nguy cơ bịa nguồn/actor. | **Theo `DEC-006/007`:** Tách audit đơn và ledger tồn thành hai endpoint Coordinator-only; migration legacy giữ source/actor `NULL`, chỉ mở sổ số dư khi chưa có movement. |
| `CONF-08` | API/list có thể tính tổng trực tiếp trong khi schema lưu tổng dẫn xuất. | **Theo `DEC-010`:** Một công thức BigInt từ snapshot; mutation cập nhật cột lưu, list đọc cột lưu, detail trả snapshot để kiểm chứng. |
| `CONF-09` | API PATCH order tương thích client cũ nhưng UI cần chống lost update. | **Theo `DEC-011`:** API cho phép thiếu `expected_version`; UI bắt buộc gửi version vừa đọc. Đây là tương thích có chủ đích, không phải hai quy tắc nghiệp vụ. |

## 3. Quy tắc sở hữu Single Source of Truth

- Vòng đời đơn nằm trong `OrdersService`. CSV có parser và transaction theo lô riêng. Các đường ghi dùng chung snapshot và audit trong `order-write.ts`.
- Projection: một bộ projector dùng cho list/detail/mutation response.
- Giá trị tồn hiện tại: `inventories`; lịch sử: append-only `inventory_movements`; không suy tồn hiện tại bằng cách cộng lại ledger trong Sprint 1.
- Quyết định nghiệp vụ: `business-rules.md` + `decision-log-sprint-1.md`; Spec tham chiếu ID, OpenSpec mô tả hành vi quan sát được; test report chỉ ghi bằng chứng chạy.
