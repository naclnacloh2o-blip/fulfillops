# SPEC-003: Quản lý Đơn hàng, Nhập CSV Nguyên tử & Kiểm tra Khả năng Đáp ứng

> Baseline Sprint 1. Khi phát hành Sprint 2, [SPEC-004](SPEC-004-warehouse-fulfillment.md) mở rộng quy tắc tồn khả dụng và thao tác sửa/hủy sau phân bổ. Các endpoint kiểm tra khả năng đáp ứng vẫn chỉ đọc.

## 1. Metadata
- **Spec ID:** `SPEC-003`
- **Epic:** `EPIC-003` — Tiếp nhận Đơn hàng & Đánh giá Đáp ứng Kho
- **Version:** `3.0`
- **Status:** Baseline Sprint 1
- **Owner:** TV4 (Orders/CSV/Availability), TV1 (Schema/Concurrency/Audit)

## 2. Business Context & Business Problem
- **Business Problems:** `BP-002` (Đơn hàng thiếu toàn vẹn & sai lệch giá lịch sử), `BP-003` (Nhập CSV lỗi một phần & không truy được theo lô), `BP-004` (Khó đánh giá kho đủ/thiếu), `BP-005` (Rò rỉ dữ liệu thương mại), `BP-006` (Thiếu truy vết & xung đột đồng thời).
- **Business Objectives:** `BO-01`, `BO-02`, `BO-03`, `BO-04`.

## 3. Scope & Out of Scope
- **In Scope:** Tạo đơn thủ công (`DRAFT`), gợi ý mã đơn an toàn số học, xem danh sách/chi tiết theo Role Projection, sửa nội dung `DRAFT` (bảo toàn `order_items.id` & snapshot cũ), chỉ sửa điện thoại/địa chỉ của `CONFIRMED` trước vận đơn `DRAFT` đầu tiên (hoặc chuyến nội bộ cũ), xác nhận (`CONFIRMED`), hủy (`CANCELLED` kèm `cancel_reason`), nhập 1 file CSV nguyên tử gắn `import_batch_id`, ghi `audit_logs`, kiểm tra đáp ứng từng kho (`ENOUGH`/`SHORTAGE`/`UNKNOWN`).
- **Out of Scope:** Phân bổ nhiều kho, giữ/trừ tồn thực tế (`Sprint 2`), lập chuyến/giao vận (`Sprint 3`), thuế/thanh toán/hóa đơn.

## 4. Actors & Related Use Cases
- **Actors:** `COORDINATOR`, `WAREHOUSE_STAFF`, `DRIVER`.
- **Use Cases:** `UC-006`, `UC-007`, `UC-008`, `UC-009`, `UC-010`, `UC-011`, `UC-012`.

## 5. Features, User Stories & Acceptance Criteria

### Feature `FEAT-004` — Quản lý Đơn hàng, Vòng đời, Snapshot & Nhật ký Truy vết

#### User Story `FEAT-004-US-01` — Tạo đơn thủ công với snapshot và gợi ý mã không kẹt
> **As a** người điều phối (`COORDINATOR`),\
> **I want** tạo đơn hàng nhiều sản phẩm ở trạng thái `DRAFT` với snapshot giá/quy cách cố định,\
> **So that** nhu cầu khách hàng được lưu nguyên vẹn dù danh mục sản phẩm có đổi giá về sau.

- **`FEAT-004-US-01-AC-01` (Tạo đơn thành công + Snapshot + AuditLog):**
  - **Given:** Các sản phẩm P1, P2 đang `active = true`.
  - **When:** `COORDINATOR` gửi `POST /api/orders` hợp lệ.
  - **Then:** Hệ thống khóa `products` bằng `FOR SHARE` (`BR-013`), tạo đơn `DRAFT` với `source = MANUAL`, `item_type_count`, `order_total_vnd` (`BigInt`), lưu 5 cột snapshot trên `order_items`, ghi 1 dòng `audit_logs` (`ORDER_CREATED`), và trả `201 Created`.
- **`FEAT-004-US-01-AC-02` (Chặn lặp SKU, mã trùng và sản phẩm `inactive`):**
  - **Given:** Dữ liệu đơn chứa 2 dòng cùng `product_id`, hoặc `order_code` đã tồn tại, hoặc chứa sản phẩm `active = false`.
  - **When:** Gửi `POST /api/orders`.
  - **Then:** Trả tương ứng `422 DUPLICATE_ORDER_PRODUCT`, `409 ORDER_CODE_DUPLICATE`, hoặc `422 PRODUCT_INACTIVE` và không tạo đơn một phần.
- **`FEAT-004-US-01-AC-03` (Gợi ý mã đơn đúng thứ tự số học vượt mốc 999):**
  - **Given:** Trong ngày `20261129` đã tồn tại `dh-20261129-999` và `dh-20261129-1000`.
  - **When:** Gọi `GET /api/orders/suggest-code`.
  - **Then:** Trả `dh-20261129-1001` (không bị kẹt ở `1000` do so sánh chuỗi).

#### User Story `FEAT-004-US-02` — Cập nhật, Xác nhận và Hủy đơn an toàn đồng thời
> **As a** người điều phối (`COORDINATOR`),\
> **I want** cập nhật, xác nhận hoặc hủy đơn có khóa giao dịch và lưu rõ người thực hiện cùng lý do,\
> **So that** không có xung đột trạng thái, giữ nguyên lịch sử giá và truy vết được mọi biến động đơn.

- **`FEAT-004-US-02-AC-01` (Sửa DRAFT giữ snapshot; khóa dòng sau xác nhận theo QD-01):**
  - **Given:** Đơn `DRAFT` có dòng P1 (`id = OI-1`, giá snapshot `6000`), catalog hiện đổi giá P1 thành `99000`.
  - **When:** `COORDINATOR` đổi số lượng P1 từ `10` thành `20` và thêm P2 (`45000`), rồi xác nhận đơn.
  - **Then:** Trước xác nhận, dòng P1 giữ `id = OI-1` và giá `6000`, dòng P2 nhận giá `45000`, tổng là `210000`, version/audit tăng. Sau xác nhận, PATCH chứa `items`, mã đơn, tên người nhận hoặc hẹn giao bị từ chối `409 ORDER_FULFILLMENT_LOCKED`, không đổi snapshot, tổng, version hay audit.
- **`FEAT-004-US-02-AC-02` (Quy tắc Product `inactive` khi `PATCH` đã chốt SSOT):**
  - **Given:** Đơn `DRAFT` có dòng P1 (đã chuyển `active = false`), sản phẩm P3 cũng `active = false`.
  - **When:** `PATCH` tăng số lượng P1 hoặc thêm dòng P3 mới -> bị từ chối `422 PRODUCT_INACTIVE`. Khi giữ nguyên hoặc giảm số lượng P1 -> được phép.
- **`FEAT-004-US-02-AC-03` (Xác nhận & Hủy đơn có khóa chống tranh chấp và ghi truy vết):**
  - **Given:** Đơn đang `DRAFT`.
  - **When:** Hai request `POST /api/orders/:id/confirm` gửi đồng thời.
  - **Then:** Một request thành công `200 OK` (đặt `confirmed_at`, `confirmed_by`, ghi `audit_logs`), request kia trả `409 ORDER_STATE_CONFLICT`. Khi hủy (`POST /api/orders/:id/cancel` có thể kèm `reason`), đơn chuyển `CANCELLED`, ghi `cancelled_at`, `cancelled_by`, `cancel_reason`, ghi `audit_logs`; mọi thao tác sửa/confirm/cancel sau đó đều trả `409 ORDER_STATE_CONFLICT`.
- **`FEAT-004-US-02-AC-04` (Optimistic lock khi sửa đơn):**
  - **Given:** UI đã đọc đơn `version = 3` nhưng một người khác đã cập nhật thành version 4.
  - **When:** UI gửi PATCH với `expected_version = 3`.
  - **Then:** Trả `409 CONCURRENT_UPDATE`, không đổi order/items/audit. API vẫn nhận request legacy không có `expected_version` để tương thích, nhưng UI Sprint 1 luôn gửi version vừa đọc.
- **`AC-QD01-01` (Chỉnh liên hệ sau xác nhận trước vận đơn đầu tiên):**
  - **Given:** Đơn `CONFIRMED`, có thể đã giữ hoặc xuất hàng, chưa từng có vận đơn hay chuyến nội bộ chứa lô của đơn.
  - **When:** Coordinator PATCH chỉ `recipient_phone` và/hoặc `delivery_address` với version hiện tại.
  - **Then:** Trả 200, tăng version một lần, audit before/after; dòng hàng, giá và tổng giữ nguyên. PATCH sau lần đầu tạo thành công `CarrierShipment DRAFT` chứa lô của đơn trả `409 ORDER_FULFILLMENT_LOCKED`, kể cả vận đơn đã hủy. Chuyến nội bộ `Trip DRAFT` cũng khóa liên hệ từ lần đầu gắn lô, kể cả sau khi gỡ/hủy chuyến. PATCH và tạo vận đơn/chuyến cạnh tranh phải tuyến tính hóa qua khóa Order; đúng một thứ tự trước/sau, không có dữ liệu liên hệ đổi sau mốc khóa.

#### User Story `FEAT-004-US-03` — Xem đơn hàng theo Projection bảo mật vai trò
> **As a** nhân viên kho hoặc tài xế,\
> **I want** xem danh sách và chi tiết dòng hàng cần chuẩn bị/kiểm đếm mà không thấy thông tin thương mại nhạy cảm,\
> **So that** tôi thực hiện đúng phần việc của mình mà vẫn tuân thủ bảo mật dữ liệu khách hàng.

- **`FEAT-004-US-03-AC-01` (Ẩn trường nhạy cảm cho `WAREHOUSE_STAFF` và `DRIVER`):**
  - **Given:** Đơn hàng có đầy đủ người nhận, địa chỉ giao, giá và tổng tiền.
  - **When:** `WAREHOUSE_STAFF` hoặc `DRIVER` gọi `GET /api/orders` hoặc `GET /api/orders/:id`.
  - **Then:** Response chỉ chứa `id`, `order_code`, `status`, `item_type_count` (và mảng `items` rút gọn khi xem chi tiết), hoàn toàn không có `recipient_name`, `delivery_address`, `unit_price_vnd_snapshot`, `order_total_vnd`.
- **`FEAT-004-US-03-AC-02` (Projection truy vết của Coordinator):**
  - **Given:** Đơn có nguồn, batch, actor và lý do hủy.
  - **When:** `COORDINATOR` xem chi tiết.
  - **Then:** Response gồm `version`, `source` nullable, `import_batch_id`, `updated_by`, `confirmed_by`, `cancelled_by`, `cancel_reason`; list đọc `item_type_count` và `order_total_vnd` đã lưu, detail chứa snapshot dòng hàng để đối soát.

#### User Story `FEAT-004-US-04` — Tra cứu lịch sử thay đổi đơn
> **As a** người điều phối,\
> **I want** xem lịch sử thay đổi đơn có actor và nội dung trước/sau,\
> **So that** tôi điều tra được thay đổi thủ công, vòng đời và import CSV.

- **`FEAT-004-US-04-AC-01` (Audit đơn Coordinator-only):**
  - **Given:** Đơn đã được tạo, sửa trường giao/quantity, confirm hoặc cancel.
  - **When:** `COORDINATOR` gọi `GET /api/orders/:id/audit?page=1&page_size=50`.
  - **Then:** Trả newest-first với pagination, action, actor nullable, timestamp và before/after có ý nghĩa cho các trường/dòng thay đổi; CSV creation mang batch context; vai trò khác nhận `403`.

### Feature `FEAT-005` — Nhập Đơn hàng Hàng loạt Nguyên tử từ 1 file CSV

#### User Story `FEAT-005-US-01` — Nhập CSV nguyên tử, báo lỗi theo dòng và truy xuất theo lô
> **As a** người điều phối (`COORDINATOR`),\
> **I want** nhập nhiều đơn từ một file CSV chuẩn có kiểm tra toàn bộ trước khi lưu và gắn mã lô,\
> **So that** tránh dữ liệu hỏng một phần và có thể khoanh vùng theo lô khi cần xử lý sự cố.

- **`FEAT-005-US-01-AC-01` (Import thành công nguyên tử + gắn `import_batch_id`):**
  - **Given:** File CSV UTF-8 (có hoặc không BOM), đúng 5 cột bất kỳ thứ tự, <= 5 MiB và <= 5.000 logical records, mọi dòng hợp lệ.
  - **When:** Gửi `POST /api/order-imports/csv`.
  - **Then:** Tạo toàn bộ đơn `DRAFT` và `order_items` trong 1 transaction với cùng `source = CSV_IMPORT` và `import_batch_id` (UUID), ghi `audit_logs`, trả `201 Created` kèm `created_order_count`, `created_item_count`, `import_batch_id`, `status: "DRAFT"`.
- **`FEAT-005-US-01-AC-02` (Rollback toàn bộ khi có bất kỳ lỗi validation hoặc lỗi DB):**
  - **Given:** File có ít nhất 1 dòng sai (thiếu/thừa cột, lệch `recipient_name`/`delivery_address` cùng đơn, trùng cặp order–product, SKU không tồn tại/inactive, lỗi DB giữa chừng).
  - **When:** Gửi `POST /api/order-imports/csv`.
  - **Then:** Ghi `0` đơn, item và audit; validation/duplicate trả tối đa 100 lỗi có `row`, `field`, `reason`, `error_count_total`, `error_count_returned`, `has_more_errors`; record sai độ rộng trả `400 CSV_MALFORMED` có dòng; lỗi DB bất ngờ trả `500`; không phản chiếu tên/địa chỉ nhạy cảm.
- **`FEAT-005-US-01-AC-03` (Tra cứu batch sau import):**
  - **Given:** Import thành công và trả `import_batch_id`.
  - **When:** UI điều hướng tới `GET /api/orders?import_batch_id=<id>`.
  - **Then:** `COORDINATOR` thấy đúng các đơn của batch với metadata phân trang; vai trò khác không được dùng filter batch; batch vẫn tra cứu được sau response import.

### Feature `FEAT-006` — Kiểm tra Khả năng Đáp ứng Đơn hàng theo Kho

#### User Story `FEAT-006-US-01` — Đánh giá từng kho `ENOUGH` / `SHORTAGE` / `UNKNOWN` chỉ đọc
> **As a** người điều phối hoặc nhân viên kho,\
> **I want** kiểm tra từng kho đang hoạt động có đáp ứng đủ toàn bộ đơn hay không,\
> **So that** tôi biết ngay kho nào đủ, kho nào thiếu bao nhiêu và mặt hàng nào chưa có dữ liệu tồn để chuẩn bị phân bổ.

- **`FEAT-006-US-01-AC-01` (Ưu tiên `SHORTAGE` trước `UNKNOWN` và giữ chi tiết):**
  - **Given:** Kho W1 `active = true` có 1 dòng thiếu (`SHORTAGE`, tồn 12 < đặt 20) và 1 dòng chưa khai báo (`UNKNOWN`, thiếu bản ghi tồn); kho W2 `active = false`.
  - **When:** `COORDINATOR` hoặc `WAREHOUSE_STAFF` gọi `GET /api/orders/:id/availability`.
  - **Then:** Chỉ trả kho W1 (bỏ qua W2); W1 có `status = "SHORTAGE"`, dòng thiếu báo `shortage_quantity = 8`, dòng chưa khai báo báo `available_quantity = null`, `shortage_quantity = null`, `status = "UNKNOWN"`, `reservation_created = false` và tồn kho không bị thay đổi.
- **`FEAT-006-US-01-AC-02` (Chặn `DRIVER` và hỗ trợ tham khảo đơn `CANCELLED`):**
  - **Given:** Đơn hàng đang ở `CANCELLED`.
  - **When:** `WAREHOUSE_STAFF` gọi availability -> trả `200 OK` tham khảo từ snapshot/tồn hiện tại mà không khôi phục đơn; `DRIVER` gọi -> trả `403 FORBIDDEN`.

## 6. Business Rules & Data Requirements
- **Functional Requirements:** `FR-010`..`FR-017`.
- **Business Rules:** `BR-002`..`BR-004`, `BR-006`..`BR-014`.
- **Tables:** `orders` (bổ sung `source`, `import_batch_id`, `recipient_phone`, `expected_delivery_at`, `item_type_count`, `order_total_vnd`, `updated_by`, `confirmed_by`, `cancelled_by`, `cancel_reason`, `version`), `order_items` (bổ sung `created_at`, `updated_at`), `audit_logs`.
- **Indexes Production:** `orders(created_at DESC, id ASC)`, `orders(status, created_at)`, `orders(import_batch_id)`, `audit_logs(entity_type, entity_id, created_at DESC)`.

## 7. Dependencies & Implementation References
- **Dependencies:** `SPEC-001` (Auth/RBAC), `SPEC-002` (Products/Warehouses/Inventories).
- **Source Code:** `backend/src/modules/orders/*`, `frontend/src/features/orders/*`.

## 8. Test Case References & Traceability
- **Test Cases:** `TC-017`..`TC-032`, `TC-035`, `TC-037`, `TC-038` (xem chi tiết tại [test-cases-sprint-1.md](../testing/test-cases-sprint-1.md)).
- **Traceability:** `BP-002`..`BP-006` → `UC-006`..`UC-012` → `FEAT-004`, `FEAT-005`, `FEAT-006` → `SPEC-003` → `TC-017..TC-032`.
