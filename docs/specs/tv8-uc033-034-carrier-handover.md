# TV8 (Trần Ngọc Tuấn) · Đặc tả, Tiêu chí nghiệm thu & Sơ đồ trình tự UC-033 / UC-034

- **Phụ trách:** TV8 — Trần Ngọc Tuấn
- **Phạm vi trực tiếp:** `UC-033` (Tạo/cập nhật/hủy vận đơn nháp), `UC-034` (Xác nhận bàn giao nguyên lô & ghi nhận sai lệch), phần giữ/trả chỗ của `UC-038` và hạn bàn giao của `UC-039`
- **Phạm vi rà chung (phối hợp):** `UC-036` (với TV7 Giao), `UC-038` (với TV3 Tùng), `UC-039` (với TV4 Quý) — chờ TV1 (Khôi) chốt trước khi mở rộng thêm
- **Tài liệu nguồn:** [Phạm vi Sprint 2](../sprint-2.md), [carrier-handoff.md](carrier-handoff.md), [SPEC-007](https://github.com/naclnacloh2o-blip/fulfillops/blob/76a3fa0d76eae70b0ed35e4d8af28c07f2bbcffb/docs/specs/SPEC-007-carrier-demo.md), [SPEC-007 API](https://github.com/naclnacloh2o-blip/fulfillops/blob/76a3fa0d76eae70b0ed35e4d8af28c07f2bbcffb/docs/specs/SPEC-007-api-contract.md) (tham khảo từ nhánh `origin/refactor/carrier-demo`)

---

## 1. Rà soát Use Case (`UC-033`, `UC-034`)

### 1.1 `UC-033` — Tạo, đổi và hủy vận đơn nháp (`DRAFT`)

| Mục | Nội dung |
| --- | --- |
| **Tác nhân** | `COORDINATOR` (active) |
| **Điều kiện bắt đầu** | Lô phân bổ (`Allocation`) có trạng thái `ISSUED`, chưa có `CarrierShipment` chưa hủy (`status <> 'CANCELLED'`), chưa được điều phối qua chuyến nội bộ cũ (`Trip` đã khởi hành hoặc đã có `DeliveryAttempt`). Đối tác (`Carrier`) đang `active = true`, đã cấu hình `daily_lot_limit` (`1..10000`) và còn chỗ trong ngày nghiệp vụ (`Asia/Ho_Chi_Minh`) của `handover_due_at`. |
| **Luồng chính** | 1. Coordinator chọn lô `ISSUED` từ `/api/carrier-demo/eligible-allocations` và hạn bàn giao `handover_due_at` ở tương lai (trước `Order.expected_delivery_at` nếu đơn đã đặt hạn).<br>2. Hệ thống lọc và hiển thị sức chứa của từng đối tác qua `GET /api/carrier-demo/carriers/eligible`.<br>3. Coordinator gửi `POST /api/carrier-demo/shipments` kèm `Idempotency-Key`.<br>4. Hệ thống khóa đơn hàng, kiểm tra quyền, kiểm tra idempotency, khóa lô & đối tác, đếm số vận đơn cam kết trong ngày, cấp mã `DEMO-YYYYMMDD-XXXXXXXXXXXX`, tạo `CarrierShipment` trạng thái `DRAFT`, ghi `AuditLog` và lưu bản ghi replay. |
| **Luồng thay thế** | - **Đổi đối tác / đổi hạn / sửa ghi chú:** Coordinator gọi `PATCH /api/carrier-demo/shipments/:id` kèm `expected_version` (và `reason` bắt buộc nếu đổi `carrier_id` hoặc `handover_due_at`). Nếu đổi đối tác hoặc đổi ngày nghiệp vụ, hệ thống khóa các Carrier theo thứ tự `id asc`, kiểm tra sức chứa ở đích rồi chuyển chỗ nguyên tử.<br>- **Hủy nháp:** Coordinator gọi `POST /api/carrier-demo/shipments/:id/cancel` kèm `expected_version` và `reason`; vận đơn chuyển `DRAFT → CANCELLED`, giải phóng ngay 1 chỗ của `(carrier_id, business_date(handover_due_at))`. |
| **Ngoại lệ & chặn** | - Lô chưa `ISSUED` → `409 ALLOCATION_NOT_ISSUED`.<br>- Lô đã có vận đơn chưa hủy → `409 SHIPMENT_ALREADY_EXISTS`.<br>- Lô đã đi qua `Trip` cũ → `409 ALLOCATION_DISPATCHED_BY_LEGACY_TRIP`.<br>- Carrier ngừng hoạt động / chưa cấu hình hạn mức / hết chỗ → `409 CARRIER_INACTIVE`, `409 CARRIER_CAPACITY_NOT_CONFIGURED`, `409 CARRIER_DAILY_CAPACITY_EXCEEDED`.<br>- Hạn bàn giao không ở tương lai → `409 HANDOVER_BUSINESS_DATE_PASSED`; không nhỏ hơn hạn giao đủ của đơn → `409 INVALID_HANDOVER_DEADLINE`.<br>- `Idempotency-Key` trùng với payload khác → `409 IDEMPOTENCY_CONFLICT`.<br>- Xung đột phiên bản (`expected_version`) → `409 CONCURRENT_UPDATE`. |
| **Hậu điều kiện** | Mỗi lô `ISSUED` có tối đa 1 `CarrierShipment` chưa hủy; mỗi `DRAFT` giữ đúng 1 chỗ trong ngày nghiệp vụ; không thay đổi tồn kho (`inventories`). |

### 1.2 `UC-034` — Xác nhận bàn giao nguyên lô (`HANDED_OVER`) & ghi nhận sai lệch

| Mục | Nội dung |
| --- | --- |
| **Tác nhân** | `COORDINATOR` (active) |
| **Điều kiện bắt đầu** | Vận đơn đang ở trạng thái `DRAFT`, đối tác vẫn `active = true`, ngày hiện tại theo múi giờ `Asia/Ho_Chi_Minh` trùng với `business_date(handover_due_at)`. |
| **Luồng chính** | 1. Coordinator kiểm đếm số lượng thực nhận từng `allocation_item_id` của lô và nhập chứng cứ bàn giao (`evidence`).<br>2. Coordinator gửi `POST /api/carrier-demo/shipments/:id/handover` kèm `expected_version`.<br>3. Hệ thống khóa đơn hàng, kiểm tra quyền, khóa vận đơn và đối tác, kiểm tra `expected_version`, trạng thái `DRAFT`, `carrier.active`, ngày nghiệp vụ hiện tại khớp `business_date(handover_due_at)`, và từng dòng `actual_quantity === allocation_item.quantity` (đủ mặt hàng, không thiếu/dư/trùng/lạ).<br>4. Hệ thống chuyển `DRAFT → HANDED_OVER`, gán `handed_over_at = now`, tăng `version`, ghi `AuditLog` (`CARRIER_SHIPMENT_HANDED_OVER`) kèm `evidence` và `accepted_lines`. |
| **Luồng thay thế** | - **Phát hiện chênh lệch / từ chối nhận:** Coordinator gửi `POST /api/carrier-demo/shipments/:id/handover-rejections` kèm `expected_version`, `reason` và danh sách dòng kiểm đếm sai lệch (hoặc rỗng nếu từ chối toàn lô). Hệ thống giữ nguyên `DRAFT`, lô vẫn ở điểm xuất, và ghi `AuditLog` (`CARRIER_HANDOVER_REJECTED`). |
| **Ngoại lệ & chặn** | - Thiếu/dư/khác số lượng xuất hoặc thiếu dòng → `409 HANDOVER_QUANTITY_MISMATCH`, giữ `DRAFT`.<br>- Carrier bị Admin tắt (`active = false`) → `409 CARRIER_INACTIVE`, giữ `DRAFT`.<br>- Ngày nghiệp vụ không khớp `business_date(handover_due_at)` → `409 HANDOVER_BUSINESS_DATE_PASSED` (cần `PATCH handover_due_at` sang ngày mới trước khi bàn giao).<br>- Vận đơn không ở `DRAFT` → `409 SHIPMENT_STATE_CONFLICT`.<br>- Sai `expected_version` → `409 CONCURRENT_UPDATE`.<br>- Không phải `COORDINATOR` → `403 FORBIDDEN`. |
| **Hậu điều kiện** | Chuyển trách nhiệm giữ hàng sang đối tác khi và chỉ khi toàn bộ dòng khớp 100% phiếu xuất; tồn kho tại kho xuất không bị trừ/cộng thêm; chỗ cam kết của đối tác trong ngày được giữ nguyên. |

---

## 2. Tiêu chí nghiệm thu (Cho trước → Khi → Thì)

### 2.1 Tiêu chí nghiệm thu `UC-033` (Vận đơn nháp)

| Mã AC / TC | Cho trước (Given) | Khi (When) | Thì (Then) |
| --- | --- | --- | --- |
| `TV8-AC-033-01` (`TC-111`) | Coordinator đăng nhập; lô `ISSUED` chưa có vận đơn và chưa đi chuyến cũ; Carrier `active = true`, `daily_lot_limit = 2`, còn chỗ ngày D. | Gửi `POST /api/carrier-demo/shipments` với `Idempotency-Key` hợp lệ và `handover_due_at` ở tương lai trong ngày D. | Trả `201`, sinh `tracking_code` dạng `DEMO-...`, `status = "DRAFT"`, `demo = true`, `version = 1`, giữ 1 chỗ trong ngày D, ghi `AuditLog` `CARRIER_SHIPMENT_CREATED`. |
| `TV8-AC-033-02` (`TC-112`) | Đã tạo `DRAFT` thành công với `Idempotency-Key` K1 và payload P1. | Gửi lại `POST /api/carrier-demo/shipments` với (a) cùng K1 + P1; và (b) cùng K1 + payload P2 khác. | (a) Trả `201` với đúng response cũ, không tạo vận đơn thứ hai; (b) Trả `409 IDEMPOTENCY_CONFLICT`. |
| `TV8-AC-033-03` (`TC-113`) | Lô đang có 1 vận đơn `DRAFT` (hoặc lô chưa `ISSUED`, hoặc đã dispatch qua `Trip`). | Gửi `POST /api/carrier-demo/shipments` mới cho cùng lô (với key khác). | Bị chặn với `409 SHIPMENT_ALREADY_EXISTS` (hoặc `409 ALLOCATION_NOT_ISSUED` / `409 ALLOCATION_DISPATCHED_BY_LEGACY_TRIP`), không tạo bản ghi và không giữ thêm chỗ. |
| `TV8-AC-033-04` (`TC-114`) | Vận đơn đang ở `DRAFT` trên Carrier C1 ngày D1. | (a) `PATCH` đổi sang Carrier C2 hoặc ngày D2 kèm `expected_version` và `reason`; (b) `POST .../cancel` kèm `expected_version` và `reason`. | (a) Chuyển chỗ từ `(C1, D1)` sang `(C2, D2)` trong 1 transaction, tăng `version`, ghi audit; (b) Chuyển `CANCELLED`, trả chỗ `(C1, D1)`, cho phép tạo nháp mới cho lô đó. |

### 2.2 Tiêu chí nghiệm thu `UC-034` (Bàn giao nguyên lô)

| Mã AC / TC | Cho trước (Given) | Khi (When) | Thì (Then) |
| --- | --- | --- | --- |
| `TV8-AC-034-01` (`TC-115`) | Vận đơn `DRAFT`, Carrier `active = true`, ngày hiện tại (`Asia/Ho_Chi_Minh`) trùng ngày của `handover_due_at`. | Coordinator gửi `POST /api/carrier-demo/shipments/:id/handover` với `expected_version`, `evidence` và `actual_quantity` mọi dòng khớp 100% phiếu xuất. | Trả `200`, chuyển `HANDED_OVER`, có `handed_over_at`, tăng `version`, ghi `AuditLog` `CARRIER_SHIPMENT_HANDED_OVER` kèm `evidence` và `accepted_lines`; `inventories` và `inventory_movements` không đổi. |
| `TV8-AC-034-02` (`TC-116`) | Vận đơn `DRAFT` với dòng hàng xuất `10`. | Coordinator gửi `handover` với `actual_quantity = 9` (thiếu/dư) hoặc gửi `handover-rejections` kèm `reason` và dòng sai lệch. | Lệnh `handover` trả `409 HANDOVER_QUANTITY_MISMATCH`; lệnh `handover-rejections` trả `200` và ghi `AuditLog` `CARRIER_HANDOVER_REJECTED`. Cả hai trường hợp đều giữ `status = "DRAFT"` và lô còn ở kho xuất. |
| `TV8-AC-034-03` (`TC-117`) | Vận đơn `DRAFT` nhưng Carrier bị tắt `active = false`, hoặc ngày nghiệp vụ đã qua, hoặc sai `expected_version`, hoặc user là `WAREHOUSE_STAFF`/`DRIVER`. | Gọi `POST .../handover`. | Trả lỗi tương ứng (`409 CARRIER_INACTIVE`, `409 HANDOVER_BUSINESS_DATE_PASSED`, `409 CONCURRENT_UPDATE`, `403 FORBIDDEN`), vận đơn vẫn là `DRAFT`. |

### 2.3 Tiêu chí liên đới `UC-038` (Sức chứa) và `UC-039` (Hạn bàn giao)

| Mã AC / TC | Cho trước (Given) | Khi (When) | Thì (Then) |
| --- | --- | --- | --- |
| `TV8-AC-038-01` (`TC-134`, `TC-135`, `TC-136`) | Carrier còn đúng 1 chỗ trong ngày D (`daily_lot_limit = 1`). | Hai yêu cầu `POST /api/carrier-demo/shipments` cùng chạy đồng thời cho 2 lô khác nhau vào ngày D của Carrier đó. | Đúng 1 yêu cầu tạo thành công `DRAFT` (`201`), yêu cầu còn lại nhận `409 CARRIER_DAILY_CAPACITY_EXCEEDED`. Endpoint `GET /api/carrier-demo/carriers/eligible` phản ánh đúng `remaining_capacity` và `exclusion_reasons`. |
| `TV8-AC-039-01` (`TC-137`, `TC-138`) | Đơn hàng có `expected_delivery_at = T_order`; vận đơn `DRAFT` có `handover_due_at = T_handover`. | (a) Tạo/đổi `handover_due_at >= T_order` hoặc ở quá khứ; (b) Đọc list/detail vận đơn `DRAFT` trước và sau `T_handover`. | (a) Từ chối (`409 INVALID_HANDOVER_DEADLINE` hoặc `409 HANDOVER_BUSINESS_DATE_PASSED`); (b) `handover_overdue` chỉ `true` khi `status === "DRAFT" && now > handover_due_at`, không tự động hủy hay đổi trạng thái vận đơn. |

---

## 3. Sơ đồ trình tự (Checklist TV8)

### 3.1 Luồng tạo vận đơn nháp (`UC-033`) và giữ chỗ (`UC-038`)

```mermaid
sequenceDiagram
    autonumber
    actor CO as Coordinator
    participant UI as CarrierHandoverPanel
    participant API as CarrierShipmentController
    participant SVC as CarrierShipmentService
    participant DB as PostgreSQL

    CO->>UI: Chọn lô ISSUED + ngày bàn giao
    UI->>API: GET /api/carrier-demo/carriers/eligible?handover_due_at=...
    API->>SVC: eligibleCarriers(query)
    SVC->>DB: Đọc Carrier và đếm DRAFT/HANDED_OVER/RESULT_RECORDED theo ngày VN
    DB-->>SVC: Danh sách Carrier + remaining_capacity + exclusion_reasons
    SVC-->>UI: Hiển thị đối tác hợp lệ & lý do loại

    CO->>UI: Chọn Carrier + gửi Tạo vận đơn nháp
    UI->>API: POST /api/carrier-demo/shipments (Idempotency-Key)
    API->>SVC: createShipment(body, key, actorId)
    SVC->>DB: BEGIN TRANSACTION
    SVC->>DB: SELECT orders FOR UPDATE & kiểm tra User COORDINATOR active
    SVC->>DB: Advisory lock + kiểm tra carrier_command_replays
    alt Trùng key & cùng payload_hash
        DB-->>SVC: Trả response đã lưu
    else Trùng key & khác payload_hash
        SVC-->>API: 409 IDEMPOTENCY_CONFLICT
    else Lần đầu thực thi
        SVC->>DB: Kiểm tra handover_due_at > now và < order.expected_delivery_at
        SVC->>DB: SELECT allocations FOR UPDATE & SELECT carriers FOR UPDATE
        SVC->>DB: Kiểm tra ISSUED, chưa có nháp active, chưa đi Trip cũ
        SVC->>DB: Đếm committed_count trong ngày VN < carrier.daily_lot_limit
        alt Hết chỗ / Carrier tắt / sai điều kiện
            SVC-->>API: 409 (CARRIER_DAILY_CAPACITY_EXCEEDED / CARRIER_INACTIVE / ...)
        else Hợp lệ
            SVC->>DB: INSERT carrier_shipments (status=DRAFT, tracking_code=DEMO-...)
            SVC->>DB: INSERT audit_logs + INSERT carrier_command_replays
            SVC->>DB: COMMIT
            SVC-->>API: 201 CarrierShipment (DRAFT, demo=true)
        end
    end
    API-->>UI: Hiển thị mã DEMO-... và trạng thái Nháp
```

### 3.2 Luồng xác nhận bàn giao nguyên lô (`UC-034`)

```mermaid
sequenceDiagram
    autonumber
    actor CO as Coordinator
    participant UI as CarrierHandoverPanel
    participant API as CarrierShipmentController
    participant SVC as CarrierShipmentService
    participant DB as PostgreSQL

    CO->>UI: Nhập số lượng thực nhận từng dòng + chứng cứ (evidence)
    alt Xác nhận đủ nguyên lô
        UI->>API: POST /api/carrier-demo/shipments/:id/handover (expected_version, lines, evidence)
        API->>SVC: handover(id, body, actorId)
        SVC->>DB: BEGIN + lock orders, users(SHARE), carrier_shipments, carriers
        SVC->>DB: Kiểm tra version, status=DRAFT, carrier.active=true, ngày VN == business_date(handover_due_at)
        SVC->>SVC: assertHandoverMatchesAllocation(expectedItems, lines)
        alt Thiếu / dư / sai dòng
            SVC-->>API: 409 HANDOVER_QUANTITY_MISMATCH (giữ DRAFT, tồn không đổi)
        else Khớp 100% nguyên lô
            SVC->>DB: UPDATE carrier_shipments SET status=HANDED_OVER, handed_over_at=now, version+1
            SVC->>DB: INSERT audit_logs (CARRIER_SHIPMENT_HANDED_OVER, evidence, accepted_lines)
            SVC->>DB: COMMIT
            SVC-->>API: 200 CarrierShipment (HANDED_OVER)
        end
    else Phát hiện sai lệch / từ chối nhận
        UI->>API: POST /api/carrier-demo/shipments/:id/handover-rejections (expected_version, reason, lines)
        API->>SVC: rejectHandover(id, body, actorId)
        SVC->>DB: BEGIN + lock orders, users(SHARE), carrier_shipments, carriers
        SVC->>DB: Kiểm tra version, status=DRAFT, carrier.active=true, dòng thuộc lô
        SVC->>DB: INSERT audit_logs (CARRIER_HANDOVER_REJECTED, reason, rejected_lines)
        SVC->>DB: COMMIT (giữ nguyên status=DRAFT)
        SVC-->>API: 200 CarrierShipment (DRAFT)
    end
    API-->>UI: Cập nhật trạng thái hoặc thông báo giữ lô tại kho xuất
```

---

## 4. Kết quả rà chung các Use Case phối hợp & câu hỏi gửi TV1 (Khôi)

| Use Case | Phối hợp | Điểm đã rà & thống nhất kỹ thuật | Mục chờ TV1 (Khôi) chốt |
| --- | --- | --- | --- |
| **UC-036 · Ngoại lệ thu hồi trước bàn giao** | TV8 (Tuấn) & TV7 (Giao) | Nhánh đề xuất: lô `ISSUED` chưa `HANDED_OVER` và chưa dispatch `Trip` cũ có thể được Coordinator gọi `recall`; nếu đang có `DRAFT` thì hủy nháp và trả chỗ ngay trong cùng transaction, khóa `orders` & `allocations` để nếu `handover` chạy song song thì chỉ 1 hướng thành công. Kho gốc (TV7) xác nhận thực nhận / thiếu mất sau khi có yêu cầu thu hồi. | Chốt nhánh **thu hồi trước bàn giao** có đưa vào bản nộp Sprint 3 này hay không (trước khi TV8/TV7 mở rộng code phần recall). |
| **UC-038 · Sức chứa đối tác** | TV3 (Tùng) & TV8 (Tuấn) | Thống nhất `Carrier` có `active` và `daily_lot_limit` (`1..10000`, `null` = chưa cấu hình). Khi tạo `DRAFT` / `PATCH` / `cancel` / `handover`, TV8 khóa hàng `carriers` (`FOR UPDATE` theo `id asc`), tính ngày theo `Asia/Ho_Chi_Minh` từ `handover_due_at`, đếm `DRAFT + HANDED_OVER + RESULT_RECORDED`. | TV1 xác nhận mô hình đếm trực tiếp `carrier_shipments` (không tạo bảng giữ chỗ riêng) và ngưỡng giới hạn `1..10000`. |
| **UC-039 · Hai thời hạn** | TV8 (Tuấn) & TV4 (Quý) | Hạn bàn giao `CarrierShipment.handover_due_at` là mốc riêng ở Transport, phải ở tương lai khi ghi và `< Order.expected_delivery_at` (nếu đơn đã đặt hạn). Khi đọc, `handover_overdue = (status === "DRAFT" && now > handover_due_at)` không tự hủy nháp hay đổi trạng thái. | Xác nhận quy tắc ca trễ giờ trong cùng ngày: cho phép bàn giao trễ giờ nếu vẫn trong cùng ngày `Asia/Ho_Chi_Minh`; nếu đã sang ngày hôm sau thì bắt buộc `PATCH handover_due_at` (kiểm lại chỗ) trước khi bàn giao. |

---

## 5. Đề xuất thay đổi Schema & Migration gửi TV1 gom chung

Để tránh xung đột `prisma/schema.prisma` khi các thành viên làm song song, nhánh TV8 bổ sung tối thiểu các cấu trúc khớp với thiết kế chuẩn tại `origin/refactor/carrier-demo`:
- `enum carrier_shipment_status`: `DRAFT`, `HANDED_OVER`, `RESULT_RECORDED`, `CANCELLED`.
- `table carriers`: `id`, `code` (unique, `^[A-Z0-9_-]{2,30}$`), `name`, `active`, `daily_lot_limit` (`1..10000`, nullable), `version`, `created_at`, `updated_at`.
- `table carrier_shipments`: `id`, `tracking_code` (unique, prefix `DEMO-`), `allocation_id` (FK → `allocations`), `carrier_id` (FK → `carriers`), `status`, `handover_due_at`, `delivery_note`, `handed_over_at`, `version`, `created_at`, `updated_at`; kèm partial unique index `carrier_shipments_one_claim_idx` trên `(allocation_id) WHERE status <> 'CANCELLED'`.
- `table carrier_command_replays`: khóa chính `(actor_id, command, key)`, `payload_hash`, `response` để đảm bảo idempotency cho `POST /api/carrier-demo/shipments`.
- Không sửa các bảng thuộc phần của TV1 (`users`), TV4 (`orders`), TV5 (`delivery_attempts`) hay TV7 (`return_receipts`) trong nhánh riêng của TV8.

---

## 6. Truy vết & Bằng chứng kiểm thử TV8

| Use Case | Tiêu chí / TC | Mã nguồn & kiểm thử | Trạng thái |
| --- | --- | --- | --- |
| `UC-033` | `TV8-AC-033-01..04` (`TC-111..114`) | [carrier-shipment.controller.ts](../../backend/src/modules/transport/carrier-shipment.controller.ts), [carrier-shipment.service.ts](../../backend/src/modules/transport/carrier-shipment.service.ts), [carrier-shipment.validation.ts](../../backend/src/modules/transport/carrier-shipment.validation.ts), [CarrierHandoverPanel.tsx](../../frontend/src/features/transport/CarrierHandoverPanel.tsx) | Đã chạy PASS |
| `UC-034` | `TV8-AC-034-01..03` (`TC-115..117`) | [carrier-shipment.service.ts](../../backend/src/modules/transport/carrier-shipment.service.ts), [carrier-shipment.test.cjs](../../backend/test/carrier-shipment.test.cjs), [carrier-shipment.integration.test.cjs](../../backend/test/carrier-shipment.integration.test.cjs), [carrier-handover-ui.test.tsx](../../frontend/test/carrier-handover-ui.test.tsx) | Đã chạy PASS |
| `UC-038` | `TV8-AC-038-01` (`TC-134..136`) | [carrier-shipment.service.ts](../../backend/src/modules/transport/carrier-shipment.service.ts), [carrier-shipment.integration.test.cjs](../../backend/test/carrier-shipment.integration.test.cjs) | Đã chạy PASS |
| `UC-039` | `TV8-AC-039-01` (`TC-137..138`) | [carrier-shipment.service.ts](../../backend/src/modules/transport/carrier-shipment.service.ts), [carrier-shipment.integration.test.cjs](../../backend/test/carrier-shipment.integration.test.cjs) | Đã chạy PASS |

### Kết quả chạy thực tế

Chạy kiểm chứng trên nhánh `feature/tv8-uc033-034-carrier-handover` bằng Docker (`node:24.22.2-bookworm-slim` + `postgres:17-alpine`, Prisma Client `7.10.1`):

| Lệnh kiểm tra | Kết quả quan sát |
| --- | --- |
| `npx --no-install prisma validate --schema backend/prisma/schema.prisma` | PASS (schema hợp lệ) |
| `npm run check` | PASS (`tsc --noEmit` cả `@fulfillops/frontend` và `@fulfillops/backend`) |
| `npm run lint` | PASS (`eslint frontend/src backend/src --max-warnings=0`, 0 cảnh báo) |
| `npm run build` | PASS (Vite production build + NestJS build) |
| `npm run test:unit --workspace=@fulfillops/backend` | **51 PASS, 0 FAIL, 0 SKIP** (47 test nền + 4 test mới trong `carrier-shipment.test.cjs`) |
| `npm run test --workspace=@fulfillops/frontend` | `api.test.mjs`: **4 PASS, 0 FAIL**; UI suite: **22 PASS, 0 FAIL, 1 SKIP** (ca `React DOM kết nối Vite → NestJS → PostgreSQL` bỏ qua khi chạy offline không đặt `AUTH_UI_REAL_BASE_URL`; ca mới `carrier-handover-ui.test.tsx` và 4 ca `transport-ui.test.tsx` đều PASS) |
| `npm run prisma:migrate:deploy --workspace=@fulfillops/backend` & `prisma:seed` | PASS (áp dụng đủ 7 migration gồm `20261209170000_tv8_carrier_shipments` lên PostgreSQL 17 sạch) |
| `node --test --test-concurrency=1 backend/test/carrier-shipment.integration.test.cjs backend/test/transport.integration.test.cjs` | **9/9 PASS, 0 FAIL, 0 SKIP** trên PostgreSQL 17 + NestJS HTTP thật (4 nhóm kiểm thử TV8 `UC-033/034/038/039` + 5 nhóm hồi quy `transport.integration.test.cjs`) |

---

## 7. Cập nhật đối chiếu bản cuối Sprint 3 (`UC-20` & `UC-21`)

Mục này ghi lại các điều chỉnh từ bản nền Sprint 2 (`PR #1`) sang thiết kế và mã nguồn chính thức trên `main` của Sprint 3 ([02-functional-specification.md](../sprint-3/02-functional-specification.md#L601-L655), [06-system-design.md](../sprint-3/06-system-design.md)):

### 7.1 Các thay đổi nghiệp vụ chính từ Sprint 2 → Sprint 3

| Điểm thay đổi | Sprint 2 (`PR #1`) | Bản cuối Sprint 3 (`UC-20` & `UC-21`) |
| --- | --- | --- |
| Điều kiện tạo vận đơn nháp (`UC-20`) | Lô phải `ISSUED`, đối tác phải còn chỗ trong ngày (`daily_lot_limit`). | Lô chỉ cần `HELD` hoặc `ISSUED` lịch sử (cho phép tạo nháp trước khi kho xong `READY`), **gỡ bỏ hạn mức slot/ngày**, chỉ kiểm tra `carrier.active = true`. |
| Thời điểm trừ tồn kho (`DEDUCT`) | Kho trừ tồn khi đánh dấu xuất kho (`ISSUED`); bước bàn giao không đụng tồn kho. | Kho chuẩn bị tới `READY` giữ nguyên `quantity` và `reserved_quantity`. Toàn bộ trừ tồn (`DEDUCT`) chuyển sang giao dịch `handover` của `UC-21`. |
| Cập nhật liên hệ đơn (`QD-01`) | Khóa sửa sau khi xác nhận đơn. | Cho sửa SĐT/địa chỉ tới trước lần `HANDED_OVER` đầu tiên; cập nhật liên hệ làm tăng `version` của vận đơn `DRAFT` để buộc tải lại trước khi bàn giao. |

### 7.2 Sơ đồ trình tự `UC-21` — Xác nhận bàn giao trừ tồn trên bản cuối Sprint 3

```mermaid
sequenceDiagram
    autonumber
    actor CO as Coordinator
    participant API as CarrierShipmentController
    participant SVC as CarrierShipmentService
    participant DB as PostgreSQL

    CO->>API: POST /api/carrier-demo/shipments/:id/handover (expected_version, lines, evidence)
    API->>SVC: handover(id, body, actorId)
    SVC->>DB: BEGIN TRANSACTION
    SVC->>DB: Khóa orders -> users(SHARE) -> allocations -> carrier_shipments -> warehouse_tasks -> carriers
    SVC->>SVC: Kiểm tra version, status=DRAFT, carrier.active=true, task.status=READY, khớp 100% lines
    alt Lô mới HELD (Sprint 3)
        SVC->>DB: Khóa inventories theo product_id tăng dần (FOR UPDATE)
        SVC->>DB: Giảm quantity & reserved_quantity, ghi InventoryMovement (DEDUCT)
        SVC->>DB: Cập nhật allocation=ISSUED, warehouse_task=ISSUED
    else Lô lịch sử ISSUED (Sprint 2)
        SVC->>DB: assertLegacyDeduct() đối chiếu sổ DEDUCT, tuyệt đối không trừ tồn lần hai
    end
    SVC->>DB: Cập nhật carrier_shipments status=HANDED_OVER, handed_over_at=now, version+1
    SVC->>DB: Ghi AuditLog (CARRIER_SHIPMENT_HANDED_OVER) & COMMIT
    SVC-->>API: 200 CarrierShipment (HANDED_OVER)
```

### 7.3 Cơ chế chống trừ tồn hai lần & phân biệt ngoại lệ `rejectHandover` (`AC-21.2`)

1. **4 lớp chống trừ tồn hai lần:** (a) Khóa bi quan theo thứ tự cố định `orders → allocations → carrier_shipments → warehouse_tasks → carriers → inventories (product_id asc)`; (b) Kiểm tra `expected_version` và trạng thái `DRAFT`; (c) `assertLegacyDeduct()` nhận diện lô `ISSUED` cũ đã có `DEDUCT`; (d) Toàn bộ nằm trong một `db.$transaction` nguyên tử.
2. **Phân biệt hai nhánh từ chối bàn giao (`POST /api/carrier-demo/shipments/:id/handover-rejections`):**

| Tình huống | Dữ liệu kiểm đếm (`lines`) | Trạng thái vận đơn | Trạng thái `WarehouseTask` | Tồn kho (`quantity` / `reserved_quantity`) |
| --- | --- | --- | --- | --- |
| **Đối tác từ chối nhận** *(hàng tại kho đủ 100%)* | Rỗng `[]` hoặc khớp đủ 100% | Giữ `DRAFT` | **Giữ nguyên `READY`** | Giữ nguyên, không `DEDUCT` |
| **Đếm lệch kiện / thiếu thực tế** | Khác số lượng phiếu xuất | Giữ `DRAFT` | **Chuyển `BLOCKED`** kèm `reason` | Giữ nguyên, không `DEDUCT` |

- **Kiểm thử bổ sung `AC-21.2`:** [sprint3-handover.integration.test.cjs](../../backend/test/sprint3-handover.integration.test.cjs) (`TC-048 AC-21.2`) xác minh cả hai nhánh trên PostgreSQL thật.
