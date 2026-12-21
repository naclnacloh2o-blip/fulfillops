# TV6 (Phan Trung Kiên) · Đặc tả Phân bổ, Giữ hàng, Giao bổ sung & Đóng đơn Giao thiếu (`UC-16`, `UC-24`, `UC-25`)

- **Phụ trách:** TV6 — Phan Trung Kiên (`202400179` · GitHub: `phantrungkienpe-png`)
- **Phạm vi nghiệp vụ:**
  - **Sprint 2 (`WBS 2.3`, PR #4 `a154141`–`bb1fa0a`):** Gợi ý dự thảo phân bổ hàng qua nhiều kho theo tồn khả dụng và báo lượng thiếu (`allocation-draft.ts`, `FulfillmentPage.tsx`, `fulfillment-ui.test.tsx`).
  - **Sprint 3 (`QD-02`, `QD-03`, `QD-04`, `QD-05`):** Xác nhận đơn gắn giữ hàng nguyên tử tại một kho (`UC-16`), đổi kho trước bàn giao, tạo/hủy lô giao bổ sung (`UC-24`) và đóng đơn giao thiếu kèm chứng cứ mất hàng (`UC-25`).
- **Tài liệu liên kết:** [Yêu cầu nghiệp vụ Sprint 3](../sprint-3/01-business-requirements.md) · [Đặc tả chức năng](../sprint-3/02-functional-specification.md) · [Ca kiểm thử](../sprint-3/04-test-cases.md) · [Phân công & đối chiếu commit](../sprint-3/phan-cong-va-doi-chieu-commit.md).

---

## 1. Bước chuyển kiến trúc từ Sprint 2 sang Sprint 3 (`QD-02`)

| Tiêu chí | Mốc Sprint 2 (`tag sprint-2` · `535777a`) | Mốc Sprint 3 (Bản phát hành cuối) |
| --- | --- | --- |
| **Chiến lược phân bổ ban đầu** | Gợi ý chia một đơn qua nhiều kho ở giao diện dự thảo (`allocation-draft.ts`). | **Giữ hàng nguyên tử tại đúng một kho đang hoạt động** đủ 100% toàn bộ dòng hàng (`reserveOrderAllocation`). |
| **Thời điểm giữ tồn (`RESERVE`)** | Tách rời giữa xác nhận đơn và bước lập/duyệt phân bổ. | Gộp trong cùng 1 transaction với `POST /api/orders/:id/confirm` (`SELECT ... FOR UPDATE` trên `orders` và `inventories`). |
| **Thời điểm trừ tồn thực tế (`DEDUCT`)** | Trừ khi hoàn tất xuất kho nội bộ. | Chuyển duy nhất sang bước xác nhận bàn giao nguyên lô (`UC-21`), giữ hàng ở kho bằng `reserved_quantity` cho đến lúc bàn giao. |
| **Xử lý giao thiếu sau bàn giao** | Chưa chuẩn hóa luồng đối soát nhiều đợt. | Tái sử dụng `reserveOrderAllocation` cho lô giao bổ sung tại kho gốc (`UC-24`) và cho phép đóng đơn giao thiếu có chứng cứ (`UC-25`). |

---

## 2. Đặc tả nghiệp vụ trọng tâm (`UC-16`, `UC-24`, `UC-25`)

### 2.1 `UC-16` — Xác nhận đơn, giữ hàng tại một kho & đổi kho trước bàn giao

- **Tác nhân:** `COORDINATOR` (active).
- **Mã nguồn liên quan:** `backend/src/modules/fulfillment/reserve-order-allocation.ts`, `backend/src/modules/orders/orders.service.ts` (`confirmOrder`, `reallocateOrder`), `backend/src/modules/orders/orders.controller.ts`.
- **Quy tắc nghiệp vụ chính:**
  1. Chỉ đơn trạng thái `DRAFT` có ít nhất 1 dòng sản phẩm mới được xác nhận (`ORDER_STATE_CONFLICT` / `ORDER_NOT_CONFIRMABLE`).
  2. Kho được chọn phải tồn tại và `active = true` (`WAREHOUSE_NOT_FOUND` / `WAREHOUSE_INACTIVE`); mọi sản phẩm trong lô phải `active = true` (`PRODUCT_INACTIVE`).
  3. Hệ thống khóa `warehouses` (`FOR SHARE`), `products` (`FOR SHARE`) và `inventories` (`FOR UPDATE`, sắp xếp theo `product_id`) để chống race condition giữa các đơn đồng thời (`TC-034` Sprint 3).
  4. Kiểm tra tồn khả dụng tích lũy (`quantity - reservedQuantity >= requested`) cho toàn bộ dòng hàng; nếu thiếu bất kỳ dòng nào thì rollback toàn bộ (`409 INSUFFICIENT_AVAILABLE_STOCK`).
  5. Tạo `Allocation` (`generation` tăng dần) kèm `AllocationItem` và `WarehouseTask`, cộng `reservedQuantity`, ghi sổ `InventoryMovement` loại `RESERVE` và `AuditLog` (`ALLOCATION_RESERVED`, `ORDER_CONFIRMED`).
  6. Đổi kho trước bàn giao (`POST /api/orders/:id/reallocate`) bắt buộc có `reason` (`422 REASON_REQUIRED`), giải phóng tồn giữ ở kho cũ (`RELEASE`) và giữ nguyên tử tại kho mới.

### 2.2 `UC-24` — Tạo và hủy lô giao bổ sung (`QD-03`, `QD-04`)

- **Tác nhân:** `COORDINATOR` (active).
- **Mã nguồn liên quan:** `backend/src/modules/reconciliation/reconciliation.service.ts`, `reconciliation.validation.ts`, `reconciliation.controller.ts`.
- **Quy tắc nghiệp vụ chính:**
  1. Chỉ cho phép tạo lô giao bổ sung sau khi kho gốc đã xác nhận thực nhận đủ hàng chưa giao của lô trước (`SUPPLEMENT_ORIGIN_RECONCILIATION_PENDING`).
  2. Lô giao bổ sung phải lấy từ đúng kho gốc (`SUPPLEMENT_WAREHOUSE_MISMATCH`) và tổng `đã giao + đang xử lý + yêu cầu mới` của từng dòng không được vượt số lượng đặt ban đầu (`supplemental_available_quantity`, `TC-056`, `TC-057`).
  3. Tái sử dụng `reserveOrderAllocation` với `originAllocationId` để giữ tồn và sinh `WarehouseTask` mới đi qua quy trình chuẩn `RESERVE -> READY -> vận đơn -> DEDUCT`.
  4. Hủy lô giao bổ sung (`POST /api/reconciliation/orders/:id/supplements/:allocationId/cancel`) chỉ thực hiện được trước khi bàn giao, bắt buộc có `reason`, giải phóng tồn giữ đúng 1 lần (`RELEASE`) và đồng bộ hủy tác vụ kho + vận đơn nháp.

### 2.3 `UC-25` — Đóng đơn giao thiếu & ghi nhận hàng mất (`QD-05`)

- **Tác nhân:** `COORDINATOR` (active).
- **Quy tắc nghiệp vụ chính:**
  1. Chặn đóng thiếu nếu đơn đã giao đủ, còn lô/tác vụ mở, hoặc còn hàng ngoài kho chưa khai báo chứng cứ mất (`TC-058`).
  2. Mỗi dòng mất hàng trong `losses` bắt buộc có `allocation_item_id` hợp lệ không trùng, `quantity >= 1`, `reason` và `evidence` không rỗng.
  3. Khi đóng thành công (`TC-059`): cập nhật `closedShortAt`, đặt `fulfillment_outcome = "CLOSED_SHORT"`, ghi `AuditLog` (`ORDER_CLOSED_SHORT`) chứa đầy đủ `losses`, không sửa `delivered_quantity`, không cộng hàng mất vào tồn kho, đặt trần giao bổ sung về `0` và chặn mọi yêu cầu giao bổ sung / nhận hoàn phát sinh sau đó.

---

## 3. Sơ đồ trình tự nghiệp vụ

### 3.1 `UC-16` — Xác nhận đơn và giữ hàng nguyên tử tại một kho

```mermaid
sequenceDiagram
    autonumber
    actor CO as Coordinator
    participant API as OrdersController
    participant SVC as OrdersService
    participant RSV as reserveOrderAllocation
    participant DB as PostgreSQL

    CO->>API: POST /api/orders/:id/confirm (warehouse_id)
    API->>SVC: confirmOrder(id, actorId, body)
    SVC->>DB: BEGIN TRANSACTION + SELECT orders FOR UPDATE
    alt Đơn không ở DRAFT hoặc rỗng dòng
        SVC-->>API: 409 ORDER_STATE_CONFLICT / 422 ORDER_NOT_CONFIRMABLE
    else Đơn DRAFT hợp lệ
        SVC->>RSV: reserveOrderAllocation(tx, orderId, warehouseId, items)
        RSV->>DB: Kiểm tra items hợp lệ, khóa warehouse & products (FOR SHARE)
        RSV->>DB: SELECT inventories ORDER BY product_id FOR UPDATE
        alt Kho/SP inactive hoặc thiếu tồn khả dụng
            RSV-->>API: 409 WAREHOUSE_INACTIVE / PRODUCT_INACTIVE / INSUFFICIENT_AVAILABLE_STOCK
        else Đủ 100% tồn khả dụng
            RSV->>DB: INSERT allocations + allocation_items + warehouse_tasks
            RSV->>DB: UPDATE inventories (reserved_quantity += qty) + INSERT inventory_movements (RESERVE)
            RSV->>DB: INSERT audit_logs (ALLOCATION_RESERVED)
            RSV-->>SVC: allocationId
            SVC->>DB: UPDATE orders (status = CONFIRMED) + INSERT audit_logs (ORDER_CONFIRMED)
            SVC->>DB: COMMIT
            SVC-->>API: 200 OrderDetailResponse
        end
    end
```

### 3.2 `UC-24` & `UC-25` — Đối soát giao bổ sung hoặc đóng đơn giao thiếu

```mermaid
sequenceDiagram
    autonumber
    actor CO as Coordinator
    participant API as ReconciliationController
    participant SVC as ReconciliationService
    participant RSV as reserveOrderAllocation
    participant DB as PostgreSQL

    CO->>API: GET /api/reconciliation/orders/:id
    API->>SVC: projectReconciliationOrder(order)
    SVC-->>CO: delivered, missing, outside_warehouse, supplemental_available

    alt Chọn giao bổ sung (UC-24)
        CO->>API: POST /api/reconciliation/orders/:id/supplements
        API->>SVC: createSupplement(...)
        SVC->>DB: Khóa đơn + kiểm tra kho gốc đã nhận đủ hàng hoàn & không vượt trần
        SVC->>RSV: reserveOrderAllocation(tx, originAllocationId)
        RSV->>DB: Giữ tồn RESERVE + tạo Allocation/Task bổ sung
        SVC-->>CO: 201 Trạng thái đối soát mới
    else Chọn đóng đơn giao thiếu (UC-25)
        CO->>API: POST /api/reconciliation/orders/:id/close-short (reason, losses)
        API->>SVC: closeShort(...)
        SVC->>DB: Kiểm tra không còn việc mở & khớp số lượng ngoài kho với losses
        SVC->>DB: UPDATE orders (closed_short_at = now) + INSERT audit_logs (ORDER_CLOSED_SHORT)
        SVC-->>CO: 201 fulfillment_outcome = CLOSED_SHORT
    end
```

---

## 4. Ánh xạ kỹ thuật theo Checklist (TV6)

| Hạng mục Checklist | Số lượng | Thành phần tương ứng trong kho mã |
| --- | :-: | --- |
| **Backend API** | 11 | `orders.controller.ts` (`confirm`, `reallocate`, `cancel`, `availability`), `fulfillment.controller.ts` (`GET /`, `POST orders/:id/approve`), `reconciliation.controller.ts` (`GET orders/:id`, `POST supplements`, `POST supplements/:allocationId/cancel`, `POST close-short`, `POST shipments/:id/results`) |
| **Mô hình CSDL (Prisma)** | 5 | `Allocation`, `AllocationItem`, `Inventory`, `InventoryMovement`, `Order` (trường `closedShortAt` và quan hệ đối soát) |
| **Tệp kiểm thử Backend** | 3 | `backend/test/reserve-order-allocation.test.cjs`, `backend/test/reconciliation.test.cjs`, `backend/test/orders.test.cjs` *(phối hợp kiểm thử tích hợp tại `reconciliation.integration.test.cjs`)* |
| **Ca kiểm thử chức năng** | 8 | `TC-031`, `TC-032`, `TC-033`, `TC-034`, `TC-056`, `TC-057`, `TC-058`, `TC-059` |
| **Video demo** | 3 | `01_Quan_tri_vien.mp4`, `02_Giao_Du` (20/20 áo), `03_Giao_Thieu` (giao 7/10, nhận hoàn 1 tốt + 2 hỏng, đóng thiếu) |

---

## 5. Nhật ký chỉnh sửa sau bản nộp 1 (mốc Thứ 3 · 15/12/2026)

> Phần này ghi nhận minh bạch các chỉnh sửa của TV6 thực hiện trong tuần rà soát sau bản nộp 1 (từ commit `9e4aa97` trên `main`) để phục vụ giảng viên và bạn đánh giá chéo kiểm tra.

| STT | Phạm vi tệp thay đổi | Nội dung chỉnh sửa | Lý do chỉnh sửa |
| :-: | --- | --- | --- |
| 1 | `backend/src/modules/fulfillment/reserve-order-allocation.ts` | Bổ sung kiểm tra chặn danh sách `items` rỗng / số lượng không nguyên dương; loại trùng `productIds` (sắp xếp cố định) khi kiểm tra `activeProductCount` và khóa hàng; cộng dồn `runningReserved` khi nhiều dòng cùng `productId`. | Khắc phục lỗi biên tiềm ẩn ở `UC-16` nếu lô giữ hàng có dòng trùng sản phẩm hoặc dữ liệu đầu vào bất thường. |
| 2 | `backend/test/reserve-order-allocation.test.cjs`, `backend/test/reconciliation.test.cjs`, `backend/test/orders.test.cjs`, `backend/package.json` | Thêm bộ unit test riêng cho `reserveOrderAllocation` (đăng ký vào `npm run test:unit`) và bổ sung ca kiểm thử biên cho `UC-16`, `UC-24`, `UC-25` (`TC-031`, `TC-032`, `TC-034`, `TC-057`, `TC-058`, `TC-059`). | Tăng độ phủ kiểm thử tự động trước đợt kiểm thử chéo và chạy tự động trong GitHub Actions CI. |
| 3 | `docs/specs/tv6-uc16-24-25-allocation-reconciliation.md` | Bổ sung tài liệu đặc tả, sơ đồ trình tự Mermaid, bảng ánh xạ Checklist và nhật ký chỉnh sửa sau bản nộp 1 của TV6. | Đồng bộ tài liệu thiết kế theo phạm vi phân công TV6 để người đánh giá chéo dễ đối chiếu giữa mã nguồn, Checklist và lịch sử Git. |
