# Phân tích Nghiệp vụ Cấp Sản phẩm FulfillOps

[Đề xuất mô hình đối tác giao hàng giả lập](carrier-demo.md) bổ sung BO-08/09, BP-014/015 và BR-048–055. Phần dưới ghi baseline của ba Sprint chính thức và phần mở rộng ngoại lệ mang nhãn Sprint 4 trong hồ sơ.

- **Document ID:** `BIZ-PRODUCT-001`
- **Version:** `1.0`
- **Status:** Design baseline cho Sprint 2–4; chưa phải xác nhận của khách hàng/giảng viên
- **Phạm vi:** Mối quan hệ nghiệp vụ từ tiếp nhận đơn đến phân bổ, kho, vận chuyển, ngoại lệ và báo cáo
- **Nguồn đang có:** `business-context.md`, `business-problems.md`, `business-rules.md`, `SPEC-001..003`, mô hình dữ liệu Sprint 1 và phạm vi Sprint 2–4 do chủ dự án cung cấp

> Các nội dung từ `BP-007` trở đi là **quyết định/giả định thiết kế có lý do**, được dùng làm cơ sở Specification-Driven Development. Chúng không được trình bày như yêu cầu đã được bên liên quan phê duyệt. Trạng thái triển khai và kiểm thử phải được ghi riêng trong ma trận truy vết và báo cáo nghiệm thu.

## 1. Bối cảnh và mục tiêu cấp sản phẩm

FulfillOps hỗ trợ một chuỗi nghiệp vụ liên tục:

```text
Tiếp nhận đơn
  → kiểm tra dữ liệu/tồn
  → phân bổ theo kho và giữ hàng
  → nhiệm vụ kho và xuất hàng
  → gom phần hàng đã xuất vào chuyến
  → ghi nhận kết quả giao từng dòng
  → phát hiện ngoại lệ, đề xuất và phê duyệt điều phối lại
  → tổng hợp chỉ số từ dữ liệu nguồn
```

Mục tiêu cấp sản phẩm là biến nhu cầu đã xác nhận thành phần hàng có thể truy vết, chuẩn bị, giao và đối soát mà không:

- giữ hoặc trừ một đơn vị hàng nhiều lần;
- gán một phần hàng cho nhiều chuyến đang hoạt động;
- vượt tải trọng hoặc xếp trùng lịch tài xế/phương tiện;
- tăng tồn chỉ vì giao thất bại mà chưa xác nhận hàng vật lý đã trả về kho;
- để thuật toán đề xuất tự thay đổi dữ liệu nghiệp vụ khi chưa có người có thẩm quyền phê duyệt.

## 2. Business Problems mở rộng (`BP-007` .. `BP-013`)

| ID | Vấn đề nghiệp vụ | Nguyên nhân và hệ quả | Mục tiêu giải quyết | Sprint |
|---|---|---|---|---|
| `BP-007` | **Không có kế hoạch phân bổ nhiều kho có bảo toàn số lượng** | Availability Sprint 1 chỉ đọc tồn. Nếu tách dòng đơn thủ công, tổng số phân bổ có thể thiếu/thừa hoặc trùng. | Mỗi `OrderItem` có tổng dòng phân bổ được duyệt bằng đúng nhu cầu; mỗi `Allocation` thuộc một đơn và một kho. | 2 |
| `BP-008` | **Giữ, giải phóng, xuất tồn và nhiệm vụ kho dễ lệch nhau** | Nếu reservation, task và movement được cập nhật ở các giao dịch rời rạc, lỗi giữa chừng sẽ làm reserved/tồn/task mâu thuẫn. | Khóa dữ liệu theo thứ tự cố định; reservation và task cùng transaction; khi issue thì trừ `quantity` và `reserved_quantity` đúng một lần. | 2 |
| `BP-009` | **Không kiểm soát được tải trọng và xung đột lịch vận chuyển** | Chưa có quan hệ chính thức giữa phần hàng đã xuất, chuyến, tài xế và phương tiện; khối lượng Product có thể thay đổi sau khi tạo đơn. | Dùng Allocation `ISSUED` là đơn vị xếp chuyến, snapshot khối lượng từ dòng đơn, chặn quá tải và khoảng lịch giao nhau. | 3 |
| `BP-010` | **Kết quả giao từng phần không phản ánh chính xác tiến độ đơn** | Một Allocation có nhiều dòng và có thể được thử giao nhiều lần. Trạng thái Boolean “đã giao/chưa giao” làm mất giao từng phần và nguy cơ cộng dồn vượt số đã xuất. | Lưu kết quả theo lần giao và dòng Allocation; `delivered_quantity` là tổng cộng dồn có giới hạn; trạng thái fulfillment của đơn được suy ra. | 3 |
| `BP-011` | **Ngoại lệ bị phát hiện muộn và không có vòng đời xử lý** | Nhiệm vụ quá hạn, bị chặn, chuyến trễ hoặc giao thất bại nếu chỉ nằm trong màn hình từng module thì Coordinator không có hàng đợi chung để xử lý. | Sinh Alert idempotent từ trạng thái nguồn, có mức độ, bằng chứng, acknowledge/resolve và audit. | 4 |
| `BP-012` | **Điều phối lại có thể phá vỡ tồn, reservation hoặc xếp chuyến** | Thay phân bổ sau khi đã xuất hàng có thể giữ/trừ lại; đổi chuyến sau khởi hành có thể nhân đôi phần hàng. Đề xuất không giải thích được khó kiểm soát. | Chỉ thay Allocation trước issue và chỉ đổi chuyến trước departure; đề xuất deterministic, có thành phần điểm, phê duyệt thủ công và transaction nguyên tử. | 4 |
| `BP-013` | **Dashboard có nguy cơ không đối soát được với giao dịch nguồn** | Lưu KPI như dữ liệu độc lập hoặc không chốt mẫu số/tử số khiến số liệu thay đổi không giải thích được. | Mỗi KPI có công thức, time window, timezone, mẫu số/tử số; tính từ bảng nghiệp vụ/audit hiện hành. | 4 |

## 3. Quan hệ nguyên nhân – hệ quả và phụ thuộc Sprint

```mermaid
flowchart LR
    S1["Sprint 1: Order + snapshot + Inventory + Audit"] --> BP7["BP-007: Allocation đúng số lượng"]
    BP7 --> BP8["BP-008: Reservation + WarehouseTask + Issue nguyên tử"]
    BP8 --> BP9["BP-009: Trip từ Allocation ISSUED"]
    BP9 --> BP10["BP-010: DeliveryResult theo dòng"]
    BP8 --> BP11["BP-011: Alert từ workflow kho"]
    BP9 --> BP11
    BP10 --> BP11
    BP11 --> BP12["BP-012: Recommendation + phê duyệt điều phối lại"]
    BP7 --> BP12
    BP8 --> BP12
    BP9 --> BP12
    BP10 --> BP13["BP-013: KPI đối soát được"]
    BP11 --> BP13
```

| Hợp đồng giao tiếp | Producer | Consumer | Bất biến bắt buộc |
|---|---|---|---|
| Order đã chốt nhu cầu | Sprint 1 | Sprint 2 | Chỉ `CONFIRMED` mới được phân bổ; dòng đơn giữ snapshot giá/quy cách/khối lượng. |
| Allocation đã issue | Sprint 2 | Sprint 3 | Thuộc chính xác một Order và Warehouse; tồn đã bị trừ đúng một lần; không sửa số lượng. |
| Trip/Delivery result | Sprint 3 | Sprint 4 | Trip chỉ chứa Allocation cùng kho; mỗi lần giao có actor/time/reason; tổng giao không vượt số đã issue. |
| Workflow source | Sprint 2–3 | Sprint 4 | Alert và KPI đọc dữ liệu nguồn, không tự tạo một trạng thái song song. |
| Recommendation đã phê duyệt | Sprint 4 | Sprint 2–3 | Lệnh phê duyệt mang `expected_version`; service sở hữu nghiệp vụ thực thi trong transaction và ghi AuditLog. |

## 4. Actor, mục tiêu và thẩm quyền

| Actor | Mục tiêu | Quyền trong Sprint 2–4 | Giới hạn |
|---|---|---|---|
| `COORDINATOR` | Đảm bảo đơn được phân bổ, xếp chuyến và xử lý ngoại lệ | Duyệt/thay phân bổ; tạo chuyến; gán tài xế/phương tiện; acknowledge/resolve alert; phê duyệt recommendation; xem dashboard | Không được thay Allocation đã `ISSUED`; không được đổi chuyến đã khởi hành; không tăng tồn khi chưa xác nhận nhận hàng trả. |
| `WAREHOUSE_STAFF` | Chuẩn bị và bàn giao hàng đúng theo phân bổ | Nhận task của kho mình; ghi tiến độ/chênh lệch; issue sau khi đủ điều kiện; xác nhận hàng vật lý trả về kho được gán | Không duyệt phân bổ, không tự điều phối lại, không thao tác kho khác. |
| `DRIVER` | Nhận chuyến được gán và báo kết quả giao có bằng chứng | Xem chuyến của mình; bắt đầu chuyến; báo full/partial/fail theo dòng; hoàn tất chuyến | Không xem giá/tổng tiền; không tự gán chuyến hay sửa tồn/phân bổ. |
| **System scheduler** (actor hệ thống) | Phát hiện quy tắc thời gian/trạng thái | Đánh giá alert idempotent và sinh recommendation dự thảo | Không tự phê duyệt hay mutation allocation/trip/inventory. |

## 5. Feature & User Story Index

### 5.1 Sprint 2 — Phân bổ và vận hành kho

Phần này là chỉ mục giao tiếp; chi tiết và ID chính thức thuộc `SPEC-004`.

| Feature | User Story | Giá trị nghiệp vụ |
|---|---|---|
| `FEAT-007` — Allocation & Reservation | `US-019` Lập và duyệt kế hoạch chia dòng đơn qua nhiều kho (`UC-013`) | Cam kết đúng số lượng và nhìn thấy kho nào chịu trách nhiệm. |
| `FEAT-007` | `US-022` Hủy đơn/phân bổ trước issue và giải phóng reservation (`UC-015`) | Tránh reservation mồ côi; hủy sau issue bị chặn. |
| `FEAT-008` — Warehouse Task | `US-020` Nhân viên kho nhận và xử lý nhiệm vụ theo Allocation (`UC-014`) | Biến kế hoạch thành công việc có chủ sở hữu và vòng đời rõ ràng. |
| `FEAT-008` | `US-021` Coordinator truy vết chênh lệch và hàng đã issue (`UC-014`) | Chỉ xuất hàng đúng điều kiện; ghi tồn và movement một lần. |

### 5.2 Sprint 3 — Vận chuyển và giao hàng

| Feature | User Story | Acceptance Criteria | Spec |
|---|---|---|---|
| `FEAT-010` — Transport Resources | `US-023` Quản lý hồ sơ phương tiện/tài xế và trạng thái hoạt động | `AC-FR030-01`, `AC-FR031-01` | `SPEC-005` |
| `FEAT-011` — Trip Planning | `US-024` Lập chuyến từ Allocation `ISSUED` cùng kho, không quá tải/xung đột lịch | `AC-FR032-01..AC-FR035-01` | `SPEC-005` |
| `FEAT-011` | `US-025` Quản lý vòng đời chuyến và membership | `AC-FR036-01..02` | `SPEC-005` |
| `FEAT-012` — Delivery Execution | `US-026` Tài xế thực hiện chuyến đúng assignment | `AC-FR037-01..02` | `SPEC-005` |
| `FEAT-012` | `US-027` Tài xế báo full/partial/fail theo dòng phần hàng | `AC-FR038-01..03` | `SPEC-005` |
| `FEAT-012` | `US-028` Xem fulfillment status của đơn được suy ra từ dữ liệu kho/vận chuyển | `AC-FR039-01..02` | `SPEC-005` |

### 5.3 Sprint 4 — Ngoại lệ, đề xuất và báo cáo

| Feature | User Story | Acceptance Criteria | Spec |
|---|---|---|---|
| `FEAT-013` — Alerts | `US-029` Phát hiện và gom ngoại lệ có bằng chứng | `AC-FR040-01..03` | `SPEC-006` |
| `FEAT-013` | `US-030` Acknowledge/resolve alert có actor và lý do | `AC-FR041-01..02` | `SPEC-006` |
| `FEAT-014` — Recommendations & Reallocation | `US-031` Nhận danh sách phương án xếp hạng có thể giải thích | `AC-FR042-01..AC-FR043-02` | `SPEC-006` |
| `FEAT-014` | `US-032` Phê duyệt thay Allocation trước issue | `AC-FR044-01..02` | `SPEC-006` |
| `FEAT-014` | `US-033` Phê duyệt đổi chuyến trước departure | `AC-FR045-01..02` | `SPEC-006` |
| `FEAT-014` | `US-034` Nhận hàng trả về trước khi tăng tồn | `AC-FR046-01..AC-FR047-01` | `SPEC-006` |
| `FEAT-015` — Operations Dashboard | `US-035` Xem KPI có công thức và phạm vi thời gian rõ ràng | `AC-FR048-01..AC-FR049-01` | `SPEC-006` |

## 6. Bất biến bảo toàn và Single Source of Truth

### 6.1 Bảo toàn số lượng

1. Với mỗi `OrderItem`, một kế hoạch được duyệt phải thỏa `SUM(AllocationItem.quantity) = OrderItem.quantity`.
2. Với mỗi Inventory: `0 <= reserved_quantity <= quantity`.
3. Duyệt Allocation: tăng `reserved_quantity`; hủy/giải phóng trước issue: giảm `reserved_quantity`; issue: giảm cả `quantity` và `reserved_quantity` cùng một số lượng, trong một transaction, và ghi `InventoryMovement(DEDUCT)` đúng một lần.
4. Tạo/chỉnh sửa/hủy/khởi hành Trip **không bao giờ** thay đổi Inventory.
5. Trên mỗi `AllocationItem`: `SUM(delivered_quantity của các DeliveryResultLine hợp lệ) <= issued_quantity`.
6. Kết quả `FAILED` không làm tăng tồn. Chỉ `ReturnReceipt` đã xác nhận hàng vật lý mới tạo movement tăng tồn; mỗi receipt/line chỉ được ghi tồn một lần.

### 6.2 Sở hữu quy tắc

| Quy tắc | Nguồn sở hữu | Module khác phải làm gì |
|---|---|---|
| Số lượng on-hand/reserved, version và ledger | Inventory service | Allocation/Reallocation gọi transaction domain; không tự viết công thức tồn. |
| Vòng đời Allocation và WarehouseTask | Fulfillment service (`SPEC-004`) | Transport chỉ đọc Allocation `ISSUED`; Control chỉ gọi command có version. |
| Membership, capacity, schedule và vòng đời Trip | Transport service (`SPEC-005`) | Recommendation không tự sửa join; phê duyệt gọi command transport. |
| Kết quả giao cộng dồn | Delivery service (`SPEC-005`) | Dashboard/Alert chỉ đọc view/kết quả nguồn. |
| Alert và Recommendation | Control service (`SPEC-006`) | Không lặp lại state workflow nguồn; lưu evidence/version lúc tính. |
| Actor, before/after, reason | AuditLog dùng chung | Mọi command phê duyệt/mutation ghi audit trong cùng transaction. |

## 7. Phân tích chồng chéo, mâu thuẫn và cách xử lý

| Phát hiện | Rủi ro | Quyết định xử lý |
|---|---|---|
| `Shipment` và `Allocation` đều có thể đại diện cho “phần hàng” | Hai thực thể cùng lưu số lượng/trạng thái sẽ lệch nhau. | Không tạo `Shipment` lặp. Allocation `ISSUED` là shipment unit; `TripAllocation` chỉ là membership join. |
| Order `status` Sprint 1 là intake lifecycle, trong khi Sprint 2–3 cần fulfillment lifecycle | Gán `IN_TRANSIT/DELIVERED` vào `OrderStatus` làm hỏng quy tắc `DRAFT/CONFIRMED/CANCELLED`. | Giữ `Order.status` cho intake; API trả `fulfillment_status` dạng projection được suy ra từ Allocation/Task/Trip/Delivery, không tạo SSOT thứ hai. |
| Delivery failure và return-to-stock dễ bị coi là một sự kiện | Tồn ảo: hàng còn trên xe nhưng hệ thống đã tăng kho. | Tách `DeliveryResult(FAILED)` khỏi `ReturnReceipt(CONFIRMED)`; chỉ receipt tạo movement. |
| Recommendation có thể trùng logic với Allocation/Trip service | Hai nơi kiểm tra capacity/reservation khác nhau. | Recommendation chỉ mô phỏng và lưu giải thích; lúc approve phải gọi command gốc và kiểm tra lại trên dữ liệu đã khóa. |
| Alert có thể trùng hàng loạt mỗi lần scheduler chạy | Nhiễu Alert cho cùng một lỗi, không biết cái nào cần xử lý. | Khóa duy nhất logic trên `(rule_code, entity_type, entity_id)` khi Alert còn `OPEN/ACKNOWLEDGED`; cập nhật `last_detected_at` thay vì tạo mới. |
| Capacity tính từ `Product.unit_weight_kg` hiện tại | Catalog thay đổi làm chuyến cũ bỗng quá tải/nhẹ hơn. | Dùng `OrderItem.unit_weight_kg_snapshot`; quy đổi sang gram nguyên trước khi nhân/cộng. Thiếu snapshot thì chặn READY và sinh ngoại lệ dữ liệu. |

## 8. Quyết định/giả định thiết kế cấp sản phẩm

| ID | Quyết định | Lý do/căn cứ | Phạm vi và ảnh hưởng |
|---|---|---|---|
| `PDEC-001` | Mỗi Allocation thuộc một Order và một Warehouse; một Order có thể có nhiều Allocation. | Phù hợp chia đơn qua nhiều kho nhưng vẫn có đơn vị bàn giao rõ ràng. | `SPEC-004`, membership Trip, audit. |
| `PDEC-002` | Sau issue, Allocation bất biến về kho/dòng/số lượng và chính là shipment unit. | Tồn đã bị trừ; sửa phần hàng sau đó sẽ phá ledger. | Sprint 2–4; không tạo bảng Shipment trùng. |
| `PDEC-003` | Một Trip có duy nhất một kho xuất phát. | Giảm mâu thuẫn bàn giao và cho phép kiểm tra membership đơn giản, có thể kiểm thử. | Trip chỉ nhận Allocation `ISSUED` cùng `warehouse_id`. |
| `PDEC-004` | Khối lượng tính bằng gram nguyên từ snapshot kg 3 chữ số thập phân. | Tránh sai số floating point và thay đổi catalog. | Capacity DB/API; `SPEC-005`. |
| `PDEC-005` | Khoảng lịch là nửa mở `[start_at, end_at)`; hai khoảng xung đột nếu `a.start < b.end AND b.start < a.end`. | Cho phép chuyến sau bắt đầu đúng lúc chuyến trước kết thúc. | Driver/vehicle schedule; test boundary. |
| `PDEC-006` | Giao partial/fail được lưu thành attempt/line bất biến; tổng giao là cộng dồn. | Hỗ trợ giao lại và audit mà không ghi đè lịch sử. | Delivery, fulfillment status, dashboard. |
| `PDEC-007` | `Order.status` và projection `fulfillment_status` là hai khái niệm riêng; fulfillment được suy ra, không ghi đè intake status. | Intake cancellation/confirmation khác tiến độ thực hiện. | API projection/UI và truy vấn tổng hợp. |
| `PDEC-008` | Ranking Sprint 4 chạy offline trên dữ liệu nội bộ, deterministic, không ML/LLM. | Dễ giải thích, lặp lại và bảo vệ đồ án; dự án chưa có dữ liệu huấn luyện/chất lượng. | Recommendation engine; `SPEC-006`. |
| `PDEC-009` | Recommendation không có side effect; chỉ Coordinator phê duyệt, service nguồn kiểm tra lại. | Tách “gợi ý” khỏi “lệnh nghiệp vụ” và chống đề xuất cũ. | RBAC, concurrency, audit. |
| `PDEC-010` | Thay Allocation chỉ trước issue; đổi Trip chỉ trước departure. | Đây là ranh giới cuối cùng có thể đảo ngược an toàn mà không bịa vị trí hàng vật lý. | Reallocation API, error codes, alert. |
| `PDEC-011` | Giao thất bại không đồng nghĩa hàng đã về kho. | Tránh tồn ảo và lập kế hoạch giao lại trên hàng chưa kiểm đếm. | ReturnReceipt, InventoryMovement, Alert. |
| `PDEC-012` | Dashboard tính từ bảng nghiệp vụ/audit theo cùng timezone, không lưu KPI như SSOT thứ hai. | Cho phép truy ngược tới giao dịch nguồn. | `FEAT-015`, test đối soát DB. |

## 9. Tiêu chí dừng và bằng chứng bắt buộc

Tài liệu này chỉ chứng minh Business Analysis và đầu vào thiết kế. Mỗi Sprint chỉ được coi là hoàn thành khi ma trận truy vết chỉ ra được:

```text
BP → UC → FEAT/US → AC → FR → TC → source/migration → kết quả test mới chạy
```

Sự tồn tại của ID/Spec/TC không đồng nghĩa với đã triển khai hoặc đã kiểm chứng.
