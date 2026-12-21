# SPEC-002: Quản lý Danh mục Sản phẩm, Kho & Tồn kho

## 1. Metadata
- **Spec ID:** `SPEC-002`
- **Epic:** `EPIC-002` — Danh mục Nền & Quản lý Tồn kho
- **Version:** `3.0`
- **Status:** Baseline Sprint 1
- **Owner:** TV3 (Catalog/Inventory), TV1 (Schema/Audit/Concurrency)

## 2. Business Context & Business Problem
- **Business Problems:** `BP-001` (Tồn kho không chính xác, mất dấu biến động, nhầm `0` với `UNKNOWN`), `BP-002` (Danh mục chuẩn hóa thiếu nhất quán), `BP-006` (Xung đột ghi đè & thiếu truy vết).
- **Business Objectives:** `BO-01`, `BO-02`, `BO-04`.

## 3. Scope & Out of Scope
- **In Scope:** CRUD (không xóa cứng) `Product` và `Warehouse`; UI tra cứu/quản lý danh mục; khai báo/cập nhật tồn theo cặp `(warehouse_id, product_id)`; phân biệt `KNOWN` (`0`) vs `UNKNOWN`; chống Lost Update bằng `version` (`expected_version`); ghi và tra cứu sổ cái bất biến `inventory_movements`. `reserved_quantity` chỉ là schema chuẩn bị Sprint 2 và không tham gia nghiệp vụ Sprint 1.
- **Out of Scope:** Tự động giữ/trừ tồn từ đơn hàng (thuộc Sprint 2), quy đổi đơn vị tính, nhập kho theo lô/hạn sử dụng.

## 4. Actors & Related Use Cases
- **Actors:** `COORDINATOR` (Đọc/Ghi), `WAREHOUSE_STAFF` (Chỉ đọc), `DRIVER` (Không được truy cập).
- **Use Cases:** `UC-003`, `UC-004`, `UC-005`.

## 5. Features, User Stories & Acceptance Criteria

### Feature `FEAT-002` — Quản lý Danh mục Sản phẩm & Kho

#### User Story `FEAT-002-US-01` — Quản lý sản phẩm chuẩn hóa và ngừng hoạt động an toàn
> **As a** người điều phối (`COORDINATOR`),\
> **I want** tạo, tìm kiếm, cập nhật và ngừng hoạt động sản phẩm với mã duy nhất, đơn vị cố định và giá bán VND chính xác,\
> **So that** danh mục hàng hóa nhất quán và không làm hỏng lịch sử đơn hàng cũ khi ngừng bán.

- **`FEAT-002-US-01-AC-01` (Tạo sản phẩm & chuẩn hóa mã duy nhất):**
  - **Given:** Người dùng là `COORDINATOR`.
  - **When:** Gửi `POST /api/products` với `product_code = " NUOC-001 "`, `unit = "chai"`, `current_unit_price_vnd = "6000"`, `unit_weight_kg = null`.
  - **Then:** Hệ thống lưu `product_code = "nuoc-001"`, `unit_weight_kg = null` (không đổi thành `0`), trả `201 Created` với giá dạng chuỗi `"6000"`; nếu gửi lại mã `"nuoc-001"` trả `409 PRODUCT_CODE_DUPLICATE`.
- **`FEAT-002-US-01-AC-02` (Từ chối giá âm, đơn vị lạ, khối lượng sai):**
  - **Given:** Người dùng là `COORDINATOR`.
  - **When:** Gửi `current_unit_price_vnd` âm/thập phân, hoặc `unit` ngoài 6 giá trị cố định, hoặc `unit_weight_kg <= 0` / `> 100000` / hơn 3 số lẻ.
  - **Then:** Hệ thống từ chối với `422 VALIDATION_FAILED` và không ghi dữ liệu.
- **`FEAT-002-US-01-AC-03` (Ngừng hoạt động thay vì xóa cứng):**
  - **Given:** Sản phẩm đã tồn tại (kể cả chưa dùng trong đơn nào).
  - **When:** Điều phối viên gửi `PATCH /api/products/:id` với `{ "active": false }`.
  - **Then:** Hệ thống cập nhật `active = false`, dữ liệu cũ vẫn đọc được và API không cung cấp endpoint `DELETE`.

#### User Story `FEAT-002-US-02` — Quản lý kho hàng có địa chỉ bắt buộc
> **As a** người điều phối (`COORDINATOR`),\
> **I want** tạo, cập nhật và ngừng hoạt động kho có mã duy nhất và địa chỉ hợp lệ,\
> **So that** mỗi kho là một điểm quản lý tồn kho và nguồn đáp ứng đơn hàng rõ ràng.

- **`FEAT-002-US-02-AC-01` (Tạo & validate địa chỉ kho):**
  - **Given:** Người dùng là `COORDINATOR`.
  - **When:** Tạo kho có `warehouse_code`, `name`, `address` không rỗng sau `trim` (1–500 ký tự).
  - **Then:** Trả `201 Created`; nếu địa chỉ rỗng/toàn khoảng trắng hoặc quá 500 ký tự trả `422 VALIDATION_FAILED`; trùng mã trả `409 WAREHOUSE_CODE_DUPLICATE`.
- **`FEAT-002-US-02-AC-02` (Phân quyền catalog):**
  - **Given:** Phiên `WAREHOUSE_STAFF` và phiên `DRIVER`.
  - **When:** Gọi `GET /api/products` hoặc `GET /api/warehouses`.
  - **Then:** `WAREHOUSE_STAFF` nhận `200 OK`; `DRIVER` nhận `403 FORBIDDEN`.

#### User Story `FEAT-002-US-03` — Tra cứu và thao tác danh mục trên giao diện
> **As a** người điều phối hoặc nhân viên kho,\
> **I want** tìm kiếm, phân trang và xem trạng thái sản phẩm/kho trên giao diện phù hợp vai trò,\
> **So that** tôi hoàn thành công việc mà không cần gọi API thủ công.

- **`FEAT-002-US-03-AC-01` (UI catalog theo vai trò):**
  - **Given:** Người dùng đã đăng nhập.
  - **When:** Mở trang sản phẩm/kho, tìm kiếm hoặc chuyển trang.
  - **Then:** `COORDINATOR` xem và dùng được form tạo/sửa/ngừng hoạt động; `WAREHOUSE_STAFF` chỉ xem; `DRIVER` không thấy route/menu và backend vẫn trả `403` nếu gọi trực tiếp; lỗi field/nghiệp vụ được hiển thị.

### Feature `FEAT-003` — Quản lý Tồn kho Hiện tại, Optimistic Lock & Sổ cái Biến động

#### User Story `FEAT-003-US-01` — Phân biệt tồn kho bằng 0 với chưa có dữ liệu (`UNKNOWN`)
> **As a** nhân viên kho hoặc người điều phối,\
> **I want** xem tồn kho theo từng kho và phân biệt rõ sản phẩm có tồn `0` với sản phẩm chưa khai báo tồn,\
> **So that** tôi không hiểu nhầm hàng chưa kiểm kê là đã hết hàng.

- **`FEAT-003-US-01-AC-01` (Phân biệt `KNOWN (0)` và `UNKNOWN`):**
  - **Given:** Sản phẩm P1 có bản ghi `inventories.quantity = 0` tại kho W1; sản phẩm P2 tồn tại nhưng chưa có bản ghi tồn tại kho W1.
  - **When:** Gọi `GET /api/warehouses/W1/inventory?product_code=P1` và `?product_code=P2`.
  - **Then:** P1 trả `inventory_status: "KNOWN"` với `quantity: 0`; P2 trả `inventory_status: "UNKNOWN"`, `items: []`, không tự sinh số `0`.

#### User Story `FEAT-003-US-02` — Điều chỉnh tồn kho an toàn, chống ghi đè và ghi sổ cái đối soát
> **As a** người điều phối (`COORDINATOR`),\
> **I want** cập nhật tồn kho kèm ghi nhận người thực hiện, lý do, sổ cái biến động và kiểm tra phiên bản,\
> **So that** không xảy ra ghi đè Lost Update giữa hai người và luôn truy xuất được nguyên nhân lệch kho.

- **`FEAT-003-US-02-AC-01` (Ghi tồn, lưu `updated_by` và sinh dòng `InventoryMovement`):**
  - **Given:** Kho W1 và Sản phẩm P1 đều `active = true`, tồn hiện tại là `10` (`version = 1`).
- **When:** `COORDINATOR` gửi `PUT /api/warehouses/W1/inventory/P1` với `{ "quantity": 25, "reason": "Nhập bổ sung", "expected_version": 1 }`.
  - **Then:** Trong cùng 1 transaction, `inventories` cập nhật `quantity = 25`, `version = 2`, `updated_by = actorId`, và sinh 1 dòng trong `inventory_movements` (`before_on_hand = 10`, `delta_on_hand = 15`, `after_on_hand = 25`, `movement_type = "ADJUST"`, `reason = "Nhập bổ sung"`, `actor_id = actorId`).
- **`FEAT-003-US-02-AC-02` (Chống Lost Update bằng Optimistic Lock `expected_version`):**
  - **Given:** Tồn kho W1–P1 hiện có `version = 2`.
  - **When:** Người dùng gửi `PUT /api/warehouses/W1/inventory/P1` với `{ "quantity": 18, "expected_version": 1 }`.
  - **Then:** Hệ thống từ chối với `409 CONCURRENT_UPDATE`, không ghi đè tồn và không ghi `inventory_movements`.
- **`FEAT-003-US-02-AC-03` (Chặn ghi tồn cho kho/sản phẩm `inactive` kể cả khi race condition):**
  - **Given:** Kho W1 hoặc Sản phẩm P1 có `active = false` (hoặc chuyển sang `false` ngay trước khi transaction lấy khóa hàng).
  - **When:** `COORDINATOR` gửi `PUT /api/warehouses/W1/inventory/P1`.
  - **Then:** Hệ thống từ chối với `422 WAREHOUSE_INACTIVE` hoặc `422 PRODUCT_INACTIVE` và không ghi dữ liệu.

- **`FEAT-003-US-02-AC-04` (Khai báo tồn lần đầu):**
  - **Given:** Chưa có bản ghi tồn cho W1–P1.
  - **When:** `COORDINATOR` gửi quantity hợp lệ với `expected_version` bỏ trống hoặc `0`.
  - **Then:** Tạo tồn `version = 1` và movement `INIT` trong cùng transaction; giá trị khác `0` trả `409 CONCURRENT_UPDATE`.

#### User Story `FEAT-003-US-03` — Tra cứu sổ biến động tồn
> **As a** người điều phối,\
> **I want** xem lịch sử biến động theo kho–sản phẩm, lọc theo loại và khoảng ngày, có phân trang,\
> **So that** tôi đối soát được ai đã thay đổi, thay đổi bao nhiêu và vì sao.

- **`FEAT-003-US-03-AC-01` (Ledger Coordinator-only):**
  - **Given:** Cặp W1–P1 có nhiều movement.
  - **When:** `COORDINATOR` gọi `GET /api/warehouses/W1/inventory/P1/movements?page=1&page_size=50` với `movement_type` tùy chọn và các mốc ISO-8601 tùy chọn `from` (bao gồm) / `to` (loại trừ); màn hình chuyển ngày kết thúc đã chọn thành đầu ngày kế tiếp tại `Asia/Ho_Chi_Minh`.
  - **Then:** Danh sách có phân trang, bản ghi mới nhất đứng trước. Từng dòng tách số trước, mức thay đổi và số sau của tồn thực tế và tồn đang giữ. API trả loại biến động, người thực hiện (có thể trống), thời điểm UTC, lý do và tham chiếu nguồn (`reference_type`, `reference_id`) nếu có. Màn hình hiển thị giờ Việt Nam. Vai trò khác nhận `403`.
- Lọc lịch sử chỉ mở rộng query parameters của endpoint đọc hiện có; phạm vi là cặp kho–sản phẩm trong URL. Không thêm API, bảng, migration hoặc thao tác ghi.
- **`FEAT-003-US-03-AC-02` (Nguồn gốc số dư nâng cấp):**
  - **Given:** Dữ liệu legacy có số dư tồn nhưng không có movement trước migration `20261130160000_sprint1_reconcile_history`.
  - **When:** Migration chạy.
  - **Then:** Bảo toàn số dư và tạo đúng một movement mở sổ `INIT` chỉ khi chưa có movement; actor để `NULL`; DB trigger chặn sửa/xóa ledger. Seed số dư mới cũng tạo `INIT`.

## 6. Business Rules & Data Requirements
- **Functional Requirements:** `FR-004`..`FR-009`.
- **Business Rules:** `BR-002`, `BR-003`, `BR-004`, `BR-005`, `BR-008`, `BR-012`, `BR-013`.
- **Tables:** `products`, `warehouses`, `inventories` (có thêm `reserved_quantity`, `version`, `updated_by`, `created_at`), `inventory_movements` (sổ cái bất biến).
- **DB Constraints:** `UNIQUE(warehouse_id, product_id)`, `CHECK(quantity >= 0)`, `CHECK(reserved_quantity >= 0 AND reserved_quantity <= quantity)`, `CHECK(version >= 1)`, toàn bộ FK `ON DELETE RESTRICT`.

## 7. Dependencies & Implementation References
- **Dependencies:** `SPEC-001` (Auth/RBAC).
- **Source Code:** `backend/src/modules/products/*`, `backend/src/modules/warehouses/*`, `backend/src/modules/inventory/*`.

## 8. Test Case References & Traceability
- **Test Cases:** `TC-007`..`TC-016`, `TC-033`, `TC-034`, `TC-036` (xem chi tiết tại [test-cases-sprint-1.md](../testing/test-cases-sprint-1.md)).
- **Traceability:** `BP-001`, `BP-002`, `BP-006` → `UC-003`..`UC-005` → `FEAT-002`, `FEAT-003` → `SPEC-002` → `TC-007..TC-016`.
