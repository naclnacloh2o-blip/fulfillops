# DOC-06 · Thiết kế hệ thống Điều phối thực hiện đơn hàng

Các sơ đồ được lập từ nền nhánh `sprint-3` (`4a3e2c4`, chốt quyết định `QD-01..05` ngày 13/12) và **đã đồng bộ với bản cải tiến V2 trên `main` (`d155780`)**, giữ nguyên đúng 03 Sprint và 25 Use Case lõi (`UC-01..25`). Luồng cài đặt cục bộ lấy từ cấu hình Compose trong repo. Xem [đặc tả thay đổi V2 (DOC-07)](07-delta-spec-v2.md) và [bằng chứng chạy theo từng phiên bản](ket-qua-kiem-thu-tich-hop.md).

[Yêu cầu nghiệp vụ](01-business-requirements.md) · [Đặc tả chức năng](02-functional-specification.md) · [NFR](03-non-functional-requirements.md) · [Ca kiểm thử](04-test-cases.md) · [Delta Spec V2](07-delta-spec-v2.md) · [Kết quả theo commit](ket-qua-kiem-thu-tich-hop.md)

---

## 1. Kiến trúc Tổng thể và Ranh giới Không chồng lấn

### 1.1. Kiến trúc kỹ thuật tổng thể

React/Vite cung cấp giao diện cho `ADMIN`, `COORDINATOR` và `WAREHOUSE_STAFF`. NestJS phục vụ các API qua prefix `/api`, kiểm phiên, vai trò và phạm vi kho ở phía máy chủ. Các module dùng chung một PostgreSQL qua Prisma. Thành phần giả lập ghi kết quả theo dòng trong module đối soát.

### 1.1.1. Sơ đồ thành phần

```mermaid
flowchart LR
    Web["React · App và các trang theo vai trò"]
    subgraph API["NestJS · AppModule"]
        Auth["Auth · phiên, vai trò, CSRF"]
        Admin["Admin · tài khoản và đối tác"]
        Catalog["Products · Warehouses · Inventory"]
        Orders["Orders · đơn, gợi ý mã và CSV"]
        Fulfillment["Fulfillment · giữ hàng, đơn lịch sử và tác vụ"]
        Transport["Transport · vận đơn, bàn giao và trips chỉ đọc"]
        Reconcile["Reconciliation · giả lập, hàng hoàn, đối soát"]
        AlertInbox["AlertInbox · cảnh báo chỉ đọc (V2 overlay)"]
        Data["DatabaseService · PrismaClient"]
        Auth --> Admin & Catalog & Orders & Fulfillment & Transport & Reconcile & AlertInbox
        Orders -->|"gọi hàm giữ hàng"| Fulfillment
        Reconcile -->|"gọi hàm giữ hàng bổ sung"| Fulfillment
        Auth & Admin & Catalog & Orders & Fulfillment & Transport & Reconcile & AlertInbox --> Data
    end
    Web -->|"/api"| Auth
    Data --> PG[("PostgreSQL")]
```

[Điều hướng frontend](../../frontend/src/app/App.tsx) · [Module lắp ghép](../../backend/src/app.module.ts) · [Guard NestJS](../../backend/src/modules/auth/auth.module.ts) · [Kết nối Prisma](../../backend/src/database/database.service.ts) *(Lưu ý: `ControlModule` cũ với các controller ghi Alert/Recommendation/Dashboard/Returns không được import vào `AppModule`; `TransportModule` chỉ mở `CarrierShipmentController`, `GET /transport/orders/:id/progress` và hai endpoint chỉ đọc tương thích lịch sử `GET /transport/trips*`).*

### 1.1.2. Sơ đồ triển khai cục bộ

```mermaid
flowchart LR
    Browser["Máy người dùng · trình duyệt"]
    subgraph Dev["Docker Compose · máy chạy demo"]
        FE["frontend · Vite 5173"]
        BE["backend · NestJS 3000"]
        PG[("postgres · PostgreSQL 17 · 5432")]
        Vol[("fulfillops_postgres_data")]
        FE -->|"HTTP /api qua proxy"| BE
        BE -->|"DATABASE_URL · mạng Compose"| PG
        PG --- Vol
    end
    Browser -->|"http://localhost:5173"| FE
```

Compose công bố cổng trên loopback (`postgres:17-alpine` trong `compose.yaml`). GitHub Actions CI chạy trên `postgres:16` (`.github/workflows/ci.yml`); các lượt kiểm chứng cô lập trên macOS chạy PostgreSQL 16.14. Migration, seed và bootstrap Admin chạy từ service backend. [Compose](../../compose.yaml) · [Proxy Vite](../../frontend/vite.config.ts) · [Hướng dẫn demo](../../README.md#luồng-demo-sprint-3) · [Báo cáo nghiệm thu](ket-qua-kiem-thu-tich-hop.md#4-hướng-dẫn-tái-lập-kết-quả-kiểm-thử-trên-máy-local-không-cần-docker)

### 1.1.3. Sơ đồ lớp dịch vụ

```mermaid
classDiagram
    class InventoryController {
        +listMovements(warehouseId, productId, query)
    }
    class InventoryService {
        +listMovements(warehouseId, productId, query)
    }
    class OrdersService {
        +suggestCode()
        +confirmOrder()
        +reallocateOrder()
        +cancelOrder()
    }
    class FulfillmentService {
        +assignStaff()
        +approveOrder()
        +updateTask()
    }
    class TransportController {
        +orderProgress()
        +listTrips()
        +getTrip()
    }
    class CarrierShipmentService {
        +createShipment()
        +handover()
        +rejectHandover()
    }
    class ReconciliationService {
        +recordResult()
        +recordReturn()
        +supplement()
        +closeShort()
    }
    class DatabaseService {
        +checkConnection()
        +onModuleDestroy()
    }
    class PrismaClient
    DatabaseService --|> PrismaClient
    InventoryController ..> InventoryService
    InventoryService ..> DatabaseService : read-only movement queries
    OrdersService ..> DatabaseService
    FulfillmentService ..> DatabaseService
    TransportController ..> DatabaseService : progress & legacy read-only trips
    CarrierShipmentService ..> DatabaseService
    ReconciliationService ..> DatabaseService
```

`reserveOrderAllocation` là hàm dùng chung trong giao dịch của `OrdersService`, `FulfillmentService.approveOrder` (nhánh tương thích đơn lịch sử `CONFIRMED` chưa có phân bổ) và `ReconciliationService`. `TransportController` phục vụ `GET /api/transport/orders/:id/progress` (đang dùng) cùng hai endpoint chỉ đọc tương thích lịch sử `GET /api/transport/trips*` (không có màn hình UI). Sơ đồ lớp riêng của overlay `AlertInboxController` / `AlertsService` nằm tại [Mục 24-A](#24-a-alert-inbox-tối-giản). [Hàm dùng chung](../../backend/src/modules/fulfillment/reserve-order-allocation.ts) · [Lớp truy cập dữ liệu](../../backend/src/database/database.service.ts)

### 1.2. Phân định ranh giới giữa các cặp Use Case dễ nhầm lẫn

| Cặp Use Case | Sự phân định trách nhiệm rõ ràng (Không chồng lấn) |
| :--- | :--- |
| `UC-15` vs `UC-16` | `UC-15` đọc khả năng đáp ứng theo kho và không xếp khoảng cách. `UC-16` thực thi phân bổ và giữ tồn cho kho đủ mọi dòng do điều phối viên chọn. |
| `UC-14` vs `UC-16` | `UC-14` sở hữu **vòng đời đơn hàng** (`DRAFT`, `CONFIRMED`, `CANCELLED` và thông tin đơn); `UC-16` sở hữu **nghiệp vụ phân bổ và giữ/giải phóng tồn giữ**. Khi xác nhận hoặc hủy đơn, hai nghiệp vụ phối hợp trong cùng một giao dịch nguyên tử. |
| `UC-03` vs `UC-17` vs `UC-18` | `UC-03` (`ADMIN`) quản lý **tài khoản, mật khẩu và vai trò**; `UC-17` (`COORDINATOR`) quản lý **nhân viên kho thuộc biên chế kho nào**; `UC-18` (`COORDINATOR`) quản lý **phân công và chuyển giao từng nhiệm vụ cụ thể** trong kho đó. |
| `UC-09` vs `UC-10` | `UC-09` thực hiện **ghi nhận khởi tạo/điều chỉnh số dư tồn thực tế** (`INIT`, `ADJUST`); `UC-10` hoàn toàn **chỉ đọc lịch sử** của cả 6 loại biến động, không thực thi lại nghiệp vụ. |
| `UC-19` vs `UC-21` | `UC-19` (`WAREHOUSE_STAFF`) kết thúc ở mốc **chuẩn bị hàng sẵn sàng bàn giao (`READY`) mà chưa trừ tồn**; `UC-21` (`COORDINATOR`) xác nhận **bàn giao thành công cho đối tác (`HANDED_OVER`) và trừ tồn thực tế (`DEDUCT`)**. |
| `UC-20` vs `UC-21` | `UC-20` **tạo, sửa, hủy thông tin vận đơn** trước bàn giao (không đổi tồn thực tế hay tồn giữ); `UC-21` **chuyển giao trách nhiệm giữ hàng vật lý** và thực hiện `DEDUCT`. |
| `UC-22` vs `UC-23` | `UC-22` ghi nhận **kết quả giao hàng giả lập** (giao lỗi không cộng tồn); `UC-23` (`WAREHOUSE_STAFF`) xác nhận **hàng vật lý thực tế quay về kho gốc** và cộng tồn `RETURN` cho hàng tốt. |
| `UC-24` vs `UC-16` | `UC-24` kiểm tra kho gốc đã nhận đủ phần chưa giao của lần trước và tính trần giao bổ sung. Sau đó nghiệp vụ tái sử dụng `UC-16` cùng chuỗi `UC-19 → UC-20 → UC-21`. `UC-16` cũng hủy riêng lô bổ sung chưa bàn giao khi khách dừng nhận. |
| `UC-24` vs `UC-25` | `UC-24` áp dụng khi thống nhất **tiếp tục giao bổ sung** phần còn thiếu; `UC-25` áp dụng khi thống nhất **dừng giao và khép lại đơn** ở kết quả `CLOSED_SHORT` sau khi đã đối soát sạch. |

### 1.3. Ranh giới trách nhiệm cập nhật tồn kho theo Use Case

| Nghiệp vụ | Use Case chịu trách nhiệm | Tồn thực tế (`quantity`) | Tồn giữ (`reserved_quantity`) | Loại biến động |
| :--- | :--- | :--- | :--- | :--- |
| Khởi tạo / Điều chỉnh tồn | `UC-09` | Thay đổi (`>= reserved`) | Không trực tiếp thay đổi | `INIT` / `ADJUST` |
| Đánh giá đáp ứng | `UC-15` | Không đổi | Không đổi | Không có |
| Giữ tồn khi xác nhận đơn | `UC-16` phối hợp `UC-14` | Không đổi | Tăng | `RESERVE` |
| Hủy đơn trước bàn giao | `UC-14` phối hợp `UC-16` | Không đổi | Giảm | `RELEASE` |
| Phân bổ lại trước bàn giao | `UC-16` | Không đổi | Cập nhật kho cũ / kho mới | `RELEASE` & `RESERVE` |
| Soạn hàng tới `READY` | `UC-19` | Không đổi | Không đổi | Không có |
| Tạo / sửa / hủy vận đơn | `UC-20` | Không đổi | Không đổi | Không có |
| Bàn giao thất bại (tiếp tục xử lý) | `UC-21` | Không đổi | Không đổi | Không có |
| **Bàn giao thành công** | **`UC-21` (Duy nhất)** | **Giảm** | **Giảm** | **`DEDUCT`** |
| Giả lập kết quả giao | `UC-22` | Không đổi | Không đổi | Không có |
| Thực nhận hàng hoàn | `UC-23` | Tăng (chỉ hàng tốt) | Không đổi | `RETURN` |
| Giao bổ sung | `UC-24` tái sử dụng `UC-16` | Không đổi khi duyệt | Tăng khi giữ | `RESERVE` |
| Đóng đơn giao thiếu | `UC-25` | Không trực tiếp thay đổi | Phải được giải quyết trước khi đóng | Không có |

---

## 2. Hệ thống Sơ đồ Nghiệp vụ và Trạng thái Mục tiêu

### 2.1. Sơ đồ Use Case Tổng thể (`UC-01` .. `UC-25`)

Ba tác nhân và phạm vi ca sử dụng theo [DOC-02](02-functional-specification.md). Quyền theo kho và dữ liệu của nhân viên được kiểm tại API.

```mermaid
flowchart LR
    ADMIN["ADMIN"]
    COORD["COORDINATOR"]
    STAFF["WAREHOUSE_STAFF"]

    subgraph SYS["Hệ thống Điều phối thực hiện đơn hàng (06 Cụm - 14 Feature - 25 Use Case)"]
        subgraph C1["Cụm 1: Định danh, Phân quyền & Đối tác"]
            UC01["UC-01: Xác thực & quản lý phiên"]
            UC02["UC-02: Kiểm soát quyền truy cập"]
            UC03["UC-03: Quản lý tài khoản & phân quyền"]
            UC04["UC-04: Quản lý danh mục đối tác vận chuyển"]
        end

        subgraph C2["Cụm 2: Danh mục & Tồn kho"]
            UC05["UC-05: Tra cứu danh mục sản phẩm"]
            UC06["UC-06: Tra cứu danh mục kho hàng"]
            UC07["UC-07: Quản lý danh mục SP & kho hàng"]
            UC08["UC-08: Tra cứu tồn kho"]
            UC09["UC-09: Khởi tạo & điều chỉnh tồn kho"]
            UC10["UC-10: Tra cứu lịch sử biến động tồn"]
        end

        subgraph C3["Cụm 3: Tiếp nhận & Quản lý Đơn hàng"]
            UC11["UC-11: Tạo đơn hàng thủ công"]
            UC12["UC-12: Nhập đơn hàng từ CSV"]
            UC13["UC-13: Lọc đơn theo kết quả, hạn giao và xem tiến độ từng sản phẩm"]
            UC14["UC-14: Quản lý vòng đời đơn hàng"]
            UC15["UC-15: Kiểm tra kho đủ hàng"]
        end

        subgraph C4["Cụm 4: Phân bổ & Thực thi Tác vụ Kho"]
            UC16["UC-16: Phân bổ đơn hàng & giữ tồn"]
            UC17["UC-17: Quản lý nhân sự theo kho"]
            UC18["UC-18: Điều phối nhiệm vụ kho"]
            UC19["UC-19: Soạn hàng & chuẩn bị bàn giao"]
        end

        subgraph C5["Cụm 5: Điều phối Vận đơn & Vận chuyển"]
            UC20["UC-20: Lập & quản lý vận đơn"]
            UC21["UC-21: Xác nhận bàn giao đối tác"]
            UC22["UC-22: Giả lập kết quả giao hàng"]
        end

        subgraph C6["Cụm 6: Hàng hoàn, Đối soát & Kết thúc"]
            UC23["UC-23: Xác nhận thực nhận hàng hoàn"]
            UC24["UC-24: Đối soát & giao bổ sung"]
            UC25["UC-25: Đóng đơn giao thiếu"]
        end

        subgraph V2O["V2 Overlay chỉ đọc (Ngoài 25 UC lõi)"]
            UC026A["UC-026-A: Xem hộp thông báo chỉ đọc"]
        end
    end

    ADMIN --> UC01
    ADMIN --> UC02
    ADMIN --> UC03
    ADMIN --> UC04

    COORD --> UC01
    COORD --> UC02
    COORD --> UC05
    COORD --> UC06
    COORD --> UC07
    COORD --> UC08
    COORD --> UC09
    COORD --> UC10
    COORD --> UC11
    COORD --> UC12
    COORD --> UC13
    COORD --> UC14
    COORD --> UC15
    COORD --> UC16
    COORD --> UC17
    COORD --> UC18
    COORD --> UC20
    COORD --> UC21
    COORD --> UC22
    COORD --> UC24
    COORD --> UC25
    COORD -.-> UC026A

    STAFF --> UC01
    STAFF --> UC02
    STAFF --> UC05
    STAFF --> UC06
    STAFF --> UC08
    STAFF --> UC13
    STAFF --> UC19
    STAFF --> UC23
```

*(Ghi chú đồng bộ V2: 25 Use Case lõi `UC-01..UC-25` giữ nguyên phạm vi 3 Sprint; `UC-026-A` nằm ở vùng overlay chỉ đọc tách riêng — `SPEC-006:FEAT-013` không gộp vào `FEAT-13` Hàng hoàn; Chế độ Sáng/Tối thuộc yêu cầu giao diện `DOC-03 §2.1`, không phải UC nghiệp vụ riêng; giữ hàng đơn lịch sử là nhánh ngoại lệ tương thích của `UC-16`).*

### 2.2. Sơ đồ Hoạt động (Activity Diagram) — Luồng Thực hiện Đơn hàng Chính thức

```mermaid
flowchart TD
    S1["1. Coordinator tạo đơn DRAFT thủ công (UC-11) hoặc nhập CSV (UC-12)"] --> S2["2. Hệ thống đánh giá khả năng đáp ứng các kho active (UC-15)"]
    S2 --> C1{"Có kho đơn lẻ đáp ứng 100%?"}
    C1 -->|"Không"| E1["Báo chưa đủ điều kiện xác nhận & chi tiết thiếu hàng"]
    E1 --> S1
    C1 -->|"Có"| S3["Liệt kê kho đủ 100% theo mã kho. Điều phối viên chọn một kho"]
    S3 --> S5["5. Xác nhận đơn CONFIRMED + Phân bổ + Giữ tồn RESERVE + Tạo nhiệm vụ nguyên tử (UC-14 & UC-16)"]
    S5 --> S6["6. Coordinator phân công nhân viên đúng kho (UC-18)"]
    S6 --> S7["7. Warehouse Staff soạn hàng, kiểm đếm, đóng gói (UC-19)"]
    S7 --> C2{"Đủ hàng thực tế?"}
    C2 -->|"Thiếu / Sai lệch"| B1["Báo BLOCKED -> Coordinator rà soát (UC-18 / UC-16 / UC-14 / UC-09)"]
    B1 --> S7
    C2 -->|"Đủ 100%"| S8["8. Warehouse Staff xác nhận READY - chưa trừ tồn (UC-19)"]
    S8 --> S9["9. Điều phối viên chọn hoặc lập vận đơn nháp với đối tác active (UC-20)"]
    S9 --> S10["10. Kiểm đếm bàn giao nguyên lô cho đối tác (UC-21)"]
    S10 --> C3{"Kết quả kiểm đếm bàn giao?"}
    C3 -->|"Đối tác từ chối (hàng vẫn đủ)"| B2["Giữ READY, không trừ tồn & giữ nguyên tồn giữ -> Đổi đối tác / bàn giao lại (UC-20)"]
    B2 --> S9
    C3 -->|"Thiếu / Sai lệch hàng thực tế"| B3["Không trừ tồn & giữ tồn giữ -> Chuyển nhiệm vụ về BLOCKED rà soát tại kho (UC-18)"]
    B3 --> B1
    C3 -->|"Nhận đủ 100%"| S11["11. Chuyển HANDED_OVER + Trừ tồn thực tế & giảm tồn giữ DEDUCT nguyên tử (UC-21)"]
    S11 --> S12["12. Simulator nội bộ ghi kết quả giao hàng theo dòng (UC-22)"]
    S12 --> C4{"Đã giao đủ mọi dòng của đơn?"}
    C4 -->|"Có"| S13["13. Kết quả đơn DELIVERED"]
    C4 -->|"Chưa"| S14["14. Kho gốc kiểm đếm hàng thực nhận. Chỉ hàng tốt ghi RETURN (UC-23)"]
    S14 --> C5{"Tiếp tục giao bổ sung?"}
    C5 -->|"Có, còn hàng đang về"| S14
    C5 -->|"Có, kho đã nhận đủ hàng hoàn"| S14B["Giữ hàng tại kho gốc trong giới hạn còn thiếu từng mặt hàng"]
    S14B --> S6
    S14B -->|"Khách đổi ý trước bàn giao"| CANCELSUP["Hủy lần bù, nhiệm vụ và vận đơn nháp. Giải phóng hàng giữ"]
    CANCELSUP --> C6
    C5 -->|"Dừng giao"| C6{"Còn lô, tác vụ, tồn giữ hoặc hàng ngoài kho chưa đối soát?"}
    C6 -->|"Còn việc hoặc hàng có thể thu hồi"| S14
    C6 -->|"Không còn việc mở, hàng mất có chứng cứ"| S14C["Ghi đúng lô, dòng, số lượng, lý do và chứng cứ vào AuditLog"]
    S14C --> S15["15. Đóng đơn giao thiếu CLOSED_SHORT (UC-25)"]
    C6 -->|"Đã xử lý hết"| S15
```

Vận đơn nháp có thể lập khi lô đang giữ hàng. Điều kiện `READY` được kiểm ở lúc bàn giao. Sơ đồ thể hiện nhánh giao thiếu đã có bằng chứng Chromium. Các nhánh giao bù và khai báo mất được kiểm thêm ngày 13/12 trên bản làm việc.

### 2.3. Sơ đồ Trình tự (Sequence Diagram) — Hai Giao dịch Nguyên tử Trọng yếu

#### (a) Xác nhận đơn hàng đồng thời Phân bổ 1 kho và Giữ tồn (`UC-14` + `UC-16`)

```mermaid
sequenceDiagram
    autonumber
    actor CO as Coordinator
    participant ORD as OrdersService
    participant DB as PostgreSQL

    CO->>ORD: GET /api/orders/:id/availability
    ORD->>DB: Đọc OrderItems + Kho active + Tồn khả dụng (qty - reserved)
    DB-->>ORD: Kết quả từng kho (ENOUGH / SHORTAGE / UNKNOWN)
    ORD-->>CO: Kết quả từng kho và distance_ranking UNAVAILABLE

    CO->>ORD: POST /api/orders/:id/confirm với warehouse_id
    ORD->>DB: BEGIN TRANSACTION
    ORD->>DB: Khóa đơn, kiểm DRAFT và gọi reserveOrderAllocation
    ORD->>DB: Kiểm lại kho active và đủ tồn mọi dòng dưới khóa
    alt Kho không còn đủ 100% hoặc dữ liệu không hợp lệ
        ORD->>DB: ROLLBACK
        ORD-->>CO: Từ chối xác nhận (Đơn giữ nguyên DRAFT, chưa giữ tồn)
    else Đủ 100% tồn khả dụng
        ORD->>DB: Tạo Allocation + AllocationItems + WarehouseTask (PENDING)
        ORD->>DB: Tăng Inventory.reserved_quantity (quantity thực tế giữ nguyên)
        ORD->>DB: Ghi RESERVE, chuyển Order CONFIRMED và ghi AuditLog
        ORD->>DB: COMMIT
        ORD-->>CO: Xác nhận & giữ tồn thành công
    end
```

#### (b) Xác nhận bàn giao nguyên lô cho đối tác và Trừ tồn `DEDUCT` (`UC-21`)

```mermaid
sequenceDiagram
    autonumber
    actor CO as Coordinator
    participant TR as CarrierShipmentService
    participant DB as PostgreSQL

    CO->>TR: POST /api/carrier-demo/shipments/:id/handover
    TR->>DB: BEGIN TRANSACTION
    TR->>DB: Khóa và kiểm phiên bản vận đơn DRAFT, đối tác active và khớp từng dòng
    alt Xung đột, lệch hàng hoặc lô HELD chưa READY
        TR->>DB: ROLLBACK
        TR-->>CO: Trả lỗi và giữ số dư
    else Lô HELD và tác vụ READY
        TR->>DB: Giảm quantity và reserved_quantity, ghi DEDUCT từng mặt hàng
        TR->>DB: Lưu Allocation và WarehouseTask là ISSUED
        TR->>DB: Lưu vận đơn HANDED_OVER, ghi audit và COMMIT
        TR-->>CO: Bàn giao thành công
    else Lô ISSUED lịch sử có DEDUCT hợp lệ
        TR->>DB: Kiểm sổ kho, lưu vận đơn HANDED_OVER và audit
        TR->>DB: COMMIT với số dư cũ
        TR-->>CO: Bàn giao lô lịch sử
    end
```

Khi đối tác từ chối hoặc phát hiện sai lệch, điều phối viên ghi lý do qua `POST /api/carrier-demo/shipments/:id/handover-rejections`. Vận đơn giữ `DRAFT`. Với lô đủ hàng đang `READY`, hệ thống ghi audit và giữ tác vụ `READY`. Với số đếm lệch trên lô `HELD`, tác vụ `READY` hoặc `IN_PROGRESS` chuyển `BLOCKED`. Hai nhánh đều giữ số dư tồn. [Controller](../../backend/src/modules/transport/carrier-shipment.controller.ts) · [Giao dịch bàn giao](../../backend/src/modules/transport/carrier-shipment.service.ts)

### 2.3-A. Tra cứu có lọc lịch sử biến động (`UC-10`)

```mermaid
sequenceDiagram
    autonumber
    actor CO as Coordinator
    participant UI as CatalogInventoryPage
    participant API as InventoryController
    participant SVC as InventoryService
    participant DB as PostgreSQL

    CO->>UI: Chọn kho–sản phẩm, loại và ngày tùy chọn
    UI->>API: GET /api/warehouses/:warehouseId/inventory/:productId/movements?page=&page_size=&movement_type=&from=&to=
    API->>SVC: listMovements(warehouseId, productId, query)
    SVC->>DB: SELECT movements + count theo cặp và filter
    DB-->>SVC: newest-first page, total
    SVC-->>API: items + pagination
    API-->>UI: Movement page
    UI-->>CO: Hiển thị lịch sử và giữ filter khi chuyển trang
```

`from` là mốc UTC bao gồm; `to` là mốc UTC loại trừ. Ngày kết thúc trên UI được đổi thành đầu ngày kế tiếp theo `Asia/Ho_Chi_Minh`. Luồng chỉ đọc endpoint sẵn có, không ghi nghiệp vụ và không thay đổi ERD, bảng hay migration.

---

## 3. Rà soát và Thiết kế Trạng thái Nghiệp vụ Mục tiêu

### 3.1. Bảng trạng thái chuẩn của các thực thể nghiệp vụ

| Thực thể | Tập trạng thái mục tiêu | Quy tắc chuyển đổi và ý nghĩa tồn kho |
| :--- | :--- | :--- |
| `Order` (Vòng đời tiếp nhận) | `DRAFT` → `CONFIRMED` / `CANCELLED`; `CONFIRMED` → `CANCELLED` *(chỉ trước khi có lô `HANDED_OVER`)* | `DRAFT` chưa giữ tồn. `CONFIRMED` lần đầu bắt buộc đã có phân bổ và giữ đủ tồn. `CANCELLED` giải phóng tồn giữ (`RELEASE`), không cộng tồn thực tế. |
| `FulfillmentOutcome` (Kết quả thực hiện đơn) | Đang thực hiện → `DELIVERED` hoặc `CLOSED_SHORT` *(hoặc `CANCELLED` khi đơn hủy trước bàn giao)* | `DELIVERED` khi tổng giao thành công bằng 100% số đặt mọi dòng. `CLOSED_SHORT` khi chưa giao đủ nhưng đã đối soát xong toàn bộ lô/tồn giữ/hàng ngoài kho và thống nhất kết thúc. |
| `Allocation` (Lô phân bổ) | `HELD` → Hoàn tất bàn giao (`ISSUED` trong DB tại mốc `HANDED_OVER`) / `CANCELLED` | `HELD` biểu thị hàng đang được giữ tồn tại kho. **Không còn hành động chuyển `ISSUED` để trừ tồn trước bàn giao tại `UC-19`**; ở tầng PostgreSQL/Prisma, mã enum `ISSUED` được tái sử dụng để biểu diễn trạng thái hoàn tất bàn giao ngay trong giao dịch `UC-21` (cùng lúc `DEDUCT`, khớp sơ đồ §2.3b và giữ tương thích migration `NFR-10`). |
| `WarehouseTask` (Nhiệm vụ kho) | `PENDING` → `ASSIGNED` → `IN_PROGRESS` ↔ `BLOCKED` → `READY` → Hoàn tất bàn giao (`ISSUED` trong DB) / `CANCELLED` | `READY` là hàng đã soạn/đóng gói xong tại kho, chưa trừ tồn thực tế và giữ nguyên `reserved_quantity`. Nhiệm vụ chỉ chuyển sang mã hoàn tất bàn giao (`ISSUED` trong schema) khi `UC-21` thành công. |
| `CarrierShipment` (Vận đơn) | `DRAFT` → `HANDED_OVER` → `RESULT_RECORDED`; hoặc `DRAFT` → `CANCELLED` | `DRAFT` là vận đơn chưa bàn giao (tạo/sửa/hủy không đổi tồn và không nhả tồn giữ của đơn). `HANDED_OVER` là mốc chuyển trách nhiệm giữ hàng sang đối tác và thực hiện `DEDUCT`. |
| `DeliveryResult` (Kết quả giao của lô) | `FAILED`, `PARTIAL`, `DELIVERED` | Tối đa một kết quả cuối cùng trên mỗi vận đơn `HANDED_OVER`. Nếu giữ mã `FULL` ở tầng lưu trữ chi tiết dòng/lô để tương thích dữ liệu cũ thì ánh xạ 1–1 sang `DELIVERED` cấp lô và không tạo hai mã cùng nghĩa ở cùng một cấp. |
| `ReturnReceipt` (Phiếu thực nhận hoàn) | `CONFIRMED` | Ghi nhận theo từng đợt kiểm đếm vật lý tại kho gốc sau kết quả `PARTIAL`/`FAILED`; chỉ phần hàng đủ điều kiện sử dụng mới sinh biến động `RETURN` cộng `quantity`. |

### 3.2. Sơ đồ Trạng thái Trọng tâm (Nhiệm vụ kho & Vận đơn)

```mermaid
stateDiagram-v2
    [*] --> PENDING: UC-14 & UC-16 xác nhận đơn + giữ tồn (RESERVE)
    PENDING --> ASSIGNED: UC-18 phân công nhân viên đúng kho
    ASSIGNED --> IN_PROGRESS: UC-19 bắt đầu soạn hàng
    IN_PROGRESS --> BLOCKED: UC-19 báo thiếu hàng / sai lệch
    READY --> BLOCKED: UC-19 hoặc UC-21 phát hiện thiếu/sai lệch hàng trước bàn giao
    BLOCKED --> ASSIGNED: UC-18 gỡ chặn sau rà soát
    IN_PROGRESS --> READY: UC-19 chuẩn bị đủ 100% (Chưa trừ tồn)
    READY --> HANDED_OVER_DONE: UC-21 bàn giao đủ 100% (Trừ tồn DEDUCT)
    PENDING --> CANCELLED: UC-14 hủy đơn / UC-16 phân bổ lại (RELEASE)
    ASSIGNED --> CANCELLED: UC-14 hủy đơn / UC-16 phân bổ lại (RELEASE)
    IN_PROGRESS --> CANCELLED: UC-14 hủy đơn / UC-16 phân bổ lại (RELEASE)
    BLOCKED --> CANCELLED: UC-14 hủy đơn / UC-16 phân bổ lại (RELEASE)
    READY --> CANCELLED: UC-14 hủy đơn / UC-16 phân bổ lại (RELEASE)
```

---

## 4. Mô hình Dữ liệu Mục tiêu (Target ERD)

Mô hình dữ liệu mục tiêu tập trung đúng vào các thực thể thuộc phạm vi chính thức (loại bỏ khỏi thiết kế nghiệp vụ mới các cấu trúc chuyến xe/tài xế nội bộ, cảnh báo/xếp hạng đề xuất, hạn mức slot đối tác và thu hồi trước bàn giao):

```mermaid
erDiagram
    USER ||--o{ SESSION : owns
    WAREHOUSE ||--o{ USER : assigns_staff
    WAREHOUSE ||--o{ INVENTORY : stores
    PRODUCT ||--o{ INVENTORY : tracked_in
    WAREHOUSE ||--o{ INVENTORY_MOVEMENT : logs
    PRODUCT ||--o{ INVENTORY_MOVEMENT : logs
    ORDER ||--|{ ORDER_ITEM : contains
    PRODUCT ||--o{ ORDER_ITEM : snapshotted_by
    ORDER ||--o{ ALLOCATION : allocated_to
    WAREHOUSE ||--o{ ALLOCATION : fulfills
    ALLOCATION ||--|{ ALLOCATION_ITEM : contains
    ORDER_ITEM ||--o{ ALLOCATION_ITEM : covered_by
    ALLOCATION ||--|| WAREHOUSE_TASK : prepares
    USER ||--o{ WAREHOUSE_TASK : executes
    CARRIER ||--o{ CARRIER_SHIPMENT : transports
    ALLOCATION ||--o{ CARRIER_SHIPMENT : tracked_by
    CARRIER_SHIPMENT ||--o| DELIVERY_ATTEMPT : records_result
    DELIVERY_ATTEMPT ||--|{ DELIVERY_RESULT_LINE : details
    ALLOCATION_ITEM ||--o{ DELIVERY_RESULT_LINE : evaluated_on
    DELIVERY_ATTEMPT ||--o{ RETURN_RECEIPT : reconciled_by
    WAREHOUSE ||--o{ RETURN_RECEIPT : receives_at
    RETURN_RECEIPT ||--|{ RETURN_RECEIPT_LINE : classifies
    ALLOCATION_ITEM ||--o{ RETURN_RECEIPT_LINE : counted_for
    USER ||--o{ AUDIT_LOG : performs
```

Bộ lọc UC-10 chỉ truy vấn các bản ghi `INVENTORY_MOVEMENT` hiện có; không thêm entity, quan hệ, cột, bảng hoặc migration. Bảng `OPERATIONAL_ALERT` sẵn có được tái sử dụng chỉ đọc cho overlay V2 và trình bày tách biệt tại [Mục 24-A](#24-a-alert-inbox-tối-giản) mà không thay đổi Target ERD lõi.

---

## 5. Nhóm Giao diện Lập trình (API) ở Mức Thiết kế Dự kiến

| Cụm | Nhóm năng lực API mục tiêu | Vai trò được phép | Hành vi cốt lõi cần bảo đảm |
| :---: | :--- | :--- | :--- |
| **1** | Xác thực phiên (`/api/auth/*`) | Cả 3 vai trò | Đăng nhập, khôi phục phiên 8h, đăng xuất phiên hiện tại, bảo vệ `Origin`/`CSRF`. |
| **1** | Quản trị tài khoản (`/api/admin/users*`) | `ADMIN` | Tra cứu, tạo, sửa, đặt lại mật khẩu, khóa/mở khóa, đổi vai trò (thu hồi phiên, bảo vệ `ADMIN` cuối, kiểm nhiệm vụ mở khi đổi role khỏi Staff). |
| **1** | Quản trị đối tác (`/api/admin/carriers*`) | `ADMIN` | Tra cứu, tạo, sửa thông tin, ngừng/kích hoạt đối tác (mã bất biến, không còn `daily_lot_limit`). |
| **2** | Danh mục sản phẩm & kho (`/api/products*`, `/api/warehouses*`) | `COORDINATOR` (đọc/ghi), `WAREHOUSE_STAFF` (đọc theo phạm vi) | Staff xem toàn bộ sản phẩm ẩn giá và chỉ xem kho được gán; Coordinator sửa được mã SP/kho, cảnh báo khi ngừng hoạt động hoặc đổi đơn vị tính. |
| **2** | Tồn kho & lịch sử biến động (`/api/warehouses/:warehouseId/inventory/...`) | `COORDINATOR` (đọc/ghi/lịch sử), `WAREHOUSE_STAFF` (đọc kho mình) | Hiển thị tồn thực tế/giữ/khả dụng, `KNOWN(0)` vs `UNKNOWN`; chỉnh tồn kèm lý do (kể cả kho/SP `inactive`, cấm `< reserved`); lọc read-only theo ngày/loại trên lịch sử của cặp kho–sản phẩm đã chọn bằng endpoint hiện có. |
| **3** | Tiếp nhận, đánh giá & vòng đời đơn (`/api/orders*`, `/api/orders/suggest-code`, `/api/order-imports/csv`) | `COORDINATOR` (toàn quyền), `WAREHOUSE_STAFF` (tra cứu giới hạn theo kho; chặn `suggest-code` `403`) | Tạo đơn nháp/CSV không giữ tồn, gợi ý mã `dh-YYYYMMDD-NNN` theo ngày Việt Nam (chống ghi đè mã nhập tay), cho chỉnh đơn giá trước xác nhận; lọc tiến độ & hạn giao VN trước phân trang; hiển thị các kho đủ 100% để điều phối viên chọn; xác nhận nguyên tử cùng giữ tồn 1 kho; sau xác nhận chỉ sửa SĐT/địa chỉ kèm `reason` đến trước lần bàn giao thành công đầu tiên; hủy đơn trước bàn giao. |
| **4** | Phân bổ, nhân sự & nhiệm vụ kho (`/api/fulfillment*`, kèm nhánh lịch sử `POST /api/fulfillment/orders/:id/approve`) | `COORDINATOR`, `WAREHOUSE_STAFF` (soạn hàng) | Phân bổ ban đầu 1 kho & phân bổ lại trước bàn giao; nhánh tương thích `POST /api/fulfillment/orders/:id/approve` chỉ giữ hàng 1 kho đủ 100% cho đơn `CONFIRMED` lịch sử chưa có phân bổ (chống duyệt lặp `409`); gán/chuyển/gỡ kho nhân sự; phân công/chuyển giao có lý do/gỡ `BLOCKED` nhiệm vụ; Staff soạn hàng tới `READY` không trừ tồn. |
| **5** | Vận đơn, bàn giao & tiến độ (`/api/carrier-demo/*`, `GET /api/transport/orders/:id/progress`; kèm tương thích chỉ đọc `GET /api/transport/trips*`) | `COORDINATOR` *(progress: + `WAREHOUSE_STAFF`)* | Lập/sửa/hủy vận đơn cho lô hợp lệ không đổi tồn (không slot, không trả `daily_lot_limit`); xác nhận bàn giao đủ 100% nguyên lô khi `READY` đồng thời trừ tồn `DEDUCT`; xem tiến độ nhiều SKU chỉ đọc. Hai endpoint `GET /api/transport/trips` và `GET /api/transport/trips/:id` chỉ đọc bản ghi chuyến lịch sử cho `COORDINATOR` (không có màn hình UI; toàn bộ route ghi/đội xe trả `404`). |
| **6** | Hàng hoàn, giao bổ sung & đóng đơn (`/api/reconciliation*`) | `WAREHOUSE_STAFF` (nhận hoàn), `COORDINATOR` (đối soát/giao bổ sung/đóng thiếu) | Kho gốc nhận hoàn kèm `AuditLog.reason`; chỉ tạo giao bổ sung tại kho gốc sau khi nhận đủ phần chưa giao của lần trước; hủy riêng lô bổ sung bằng `POST /api/reconciliation/orders/:id/supplements/:allocationId/cancel` với `{ reason }`; đóng thiếu bằng `POST /api/reconciliation/orders/:id/close-short` với `{ reason, losses? }`. Mỗi dòng `losses` có `allocation_item_id`, `quantity`, `reason`, `evidence`; dữ liệu được kiểm tra rồi ghi vào `AuditLog`, không tạo bảng mới. |
| **V2 Overlay** | Hộp thư cảnh báo chỉ đọc (`GET /api/control/alerts`) | `COORDINATOR` *(chặn `ADMIN`/`WAREHOUSE_STAFF` `403`)* | Đọc phân trang `OperationalAlert` theo trạng thái (`OPEN`, `ACKNOWLEDGED`, `RESOLVED`); không đăng ký route ghi/Control Plane cũ (`404`); chi tiết xem [Mục 24-A](#24-a-alert-inbox-tối-giản). |

---

## 6. Đối chiếu lịch sử trước khi tích hợp Sprint 3

Các mức P0/P1/P2 dưới đây là ưu tiên khi lập kế hoạch ở mốc `63879ba`. Để biết lỗi nào còn tồn tại, xem [kết quả kiểm thử theo phiên bản](ket-qua-kiem-thu-tich-hop.md). Các hành vi của nhánh thử nghiệm đối tác được ghi riêng trong cột hiện trạng.

| Mức ưu tiên | Thành phần / Module | Hành vi tại mốc cũ | Thay đổi dự kiến lúc lập kế hoạch |
| :---: | :--- | :--- | :--- |
| **P0 (Trọng yếu)** | **Thời điểm trừ tồn `DEDUCT` (`fulfillment` & `transport`)** | Nhân viên kho gọi hành động `issue` trên `WarehouseTask` chuyển `READY → ISSUED` và **trừ tồn `DEDUCT` trước khi bàn giao**; `handover` chỉ đổi trạng thái vận đơn mà không trừ tồn; tạo vận đơn bắt buộc `Allocation.status === ISSUED`. | Loại bỏ bước trừ tồn trước bàn giao tại `UC-19` (kết thúc ở `READY`); cho phép `UC-20` lập vận đơn trên lô phân bổ hợp lệ chưa bàn giao; chuyển toàn bộ logic giảm `quantity` + `reserved_quantity` và ghi `DEDUCT` sang giao dịch `handover` của `UC-21` (bắt buộc nhiệm vụ đã `READY` và nhận đủ 100% lô). |
| **P0 (Trọng yếu)** | **Xác nhận đơn & Phân bổ 1 kho nguyên tử (`orders` & `fulfillment`)** | `POST /api/orders/:id/confirm` chỉ đổi đơn sang `CONFIRMED` chưa giữ tồn; sau đó `POST /api/fulfillment/orders/:id/approve` mới chia đơn qua nhiều kho. | Hợp nhất xác nhận đơn lần đầu (`UC-14`) với phân bổ vào **đúng 1 kho đáp ứng 100%** và giữ tồn `RESERVE` + tạo `Allocation`/`WarehouseTask` (`UC-16`) trong cùng một giao dịch nguyên tử; `UC-15` chỉ hiển thị các kho đủ để `COORDINATOR` tự chọn. |
| **P1 (Cao)** | **Phân quyền trường dữ liệu & Phạm vi kho (`products`, `warehouses`, `inventory`, `orders`)** | `projectProduct` đang trả `current_unit_price_vnd` cho cả `WAREHOUSE_STAFF`; API kho, tồn kho và danh sách đơn chưa lọc cứng theo `warehouseId` của `WAREHOUSE_STAFF`. | Ẩn trường giá bán sản phẩm khi người gọi là `WAREHOUSE_STAFF` (`UC-05`); bắt buộc lọc/chặn tại Backend để `WAREHOUSE_STAFF` chỉ đọc được kho, tồn kho và đơn hàng thuộc đúng kho mình được gán (`UC-02, UC-06, UC-08, UC-13`). |
| **P1 (Cao)** | **Quy tắc `INACTIVE` & Cảnh báo danh mục (`inventory`, `products`, `warehouses`)** | `InventoryService.setInventory` đang ném lỗi `422` chặn ghi tồn khi kho hoặc sản phẩm `inactive` và cho phép bỏ trống `reason`; cập nhật danh mục chưa trả cảnh báo khi đổi đơn vị tính còn tồn hoặc khi tắt đối tượng còn tồn/nghiệp vụ mở. | Cho phép `UC-09` khởi tạo/điều chỉnh tồn kiểm kê trên kho/sản phẩm `inactive` với `reason` bắt buộc; bổ sung kiểm tra cảnh báo và ghi lịch sử khi đổi đơn vị tính còn tồn hoặc ngừng hoạt động đối tượng còn tồn/việc đang xử lý (`UC-07`). |
| **P1 (Cao)** | **Đơn giá trước xác nhận, sửa thông tin nhận hàng, phân bổ lại & hủy đơn (`orders`, `fulfillment`, `control`)** | Tạo/sửa đơn chỉ lấy giá cứng từ catalog; sau phân bổ khóa toàn bộ sửa đơn và chặn hủy khi đã `ISSUED`; phân bổ lại đang gắn với module `Recommendation` cũ. | Cho phép điều chỉnh đơn giá khi đơn còn `DRAFT` (`UC-11, UC-14`); sau `CONFIRMED` khóa SP/số lượng/giá nhưng cho sửa số điện thoại và địa chỉ đến trước lần `HANDED_OVER` đầu tiên, kể cả đã có vận đơn nháp hoặc đối tác từ chối nhận; cập nhật liên hệ tăng phiên bản vận đơn nháp để buộc tải lại trước bàn giao; mở hủy đơn (`UC-14`) và phân bổ lại trực tiếp (`UC-16`) tới trước mốc `HANDED_OVER` (đồng bộ hủy vận đơn chưa bàn giao). |
| **P1 (Cao)** | **Loại bỏ hạn mức slot, thu hồi trước bàn giao & tín hiệu hoàn riêng (`transport`, `admin`, `prisma`)** | `Carrier` có `daily_lot_limit`, kiểm đếm/khóa slot theo ngày và chặn bàn giao khác ngày kế hoạch (`HANDOVER_BUSINESS_DATE_PASSED`). Nhánh thử nghiệm có API `recall` trước bàn giao và `simulator/return-expected`. | Gỡ bỏ kiểm tra hạn mức/slot ngày trên đối tác và vận đơn (`UC-04, UC-20, UC-21`), gỡ bỏ chức năng thu hồi trước bàn giao và kích hoạt `return-expected` riêng. |
| **P1 (Cao)** | **Giả lập `PARTIAL` & Giao bổ sung (`transport`, `fulfillment`)** | Trên nhánh thử nghiệm, `Simulator` từ chối kịch bản `PARTIAL` nếu lô không có dòng nào số lượng `>= 2`; giao bổ sung đang bị chặn bởi `MAX_DELIVERY_RETRIES = 2` và dùng luồng riêng. | Cập nhật `Simulator` (`UC-22`) cho phép `PARTIAL` trên lô có nhiều dòng số lượng `1` (một số dòng giao `1`, dòng khác giao `0`); bỏ giới hạn cứng `MAX_DELIVERY_RETRIES` và đồng bộ công thức kiểm soát số lượng giao bổ sung (`UC-24`) tái sử dụng chu trình `UC-16`. |
| **P2 (Trung bình)** | **Bộ lọc lịch sử biến động & Dọn module cũ (`inventory`, `transport`, `control`)** | `listMovements` mới tra theo từng cặp `(warehouseId, productId)` chưa lọc theo thời gian/loại biến động; code vẫn còn các controller/service `Trip`, `Vehicle`, `Driver`, `Alert`, `Recommendation`, `Dashboard`. | Mở rộng bộ lọc tra cứu lịch sử biến động (`UC-10`); vô hiệu hóa hoặc gỡ bỏ an toàn các route ghi của mô hình vận tải nội bộ, cảnh báo/đề xuất và dashboard cũ sau khi đối chiếu dữ liệu lịch sử. |

**Cập nhật UC-10:** mô tả P2 ở trên là ảnh chụp kế hoạch lịch sử, không còn phản ánh đầy đủ mã nguồn hiện tại: endpoint `listMovements` đã nhận filter thời gian/loại; thay đổi hiện tại chỉ đưa các filter đó lên UI theo cặp kho–sản phẩm đang chọn. Phần dọn module/route cũ là việc riêng ngoài phạm vi này; không kích hoạt lại bất kỳ API hay nghiệp vụ legacy nào.

---

## 7. Rủi ro và Nguyên tắc Bảo toàn Tương thích Dữ liệu Cũ

Trong trường hợp nâng cấp trên cơ sở dữ liệu đã phát sinh dữ liệu từ kiến trúc cũ (nơi đơn từng chia nhiều kho, `Allocation` đã mang trạng thái `ISSUED` kèm trừ tồn trước bàn giao, hoặc có dữ liệu `Trip`, hạn mức slot và `retry_no`), giai đoạn triển khai Backend và Migration bắt buộc tuân thủ 5 chốt chặn an toàn sau:

1. **Tuyệt đối không trừ tồn lần hai:** Mọi lô lịch sử đã ở trạng thái `ISSUED` và đã có bản ghi `InventoryMovement(DEDUCT)` theo kiến trúc cũ phải được nhận diện rõ từ sổ biến động thực tế; nếu chuyển tiếp sang bước bàn giao/đối soát thì không được phát sinh `DEDUCT` lần thứ hai.
2. **Không tự động cộng tồn giả:** Không tự ý viết script cộng ngược lại tồn kho khi chưa có nghiệp vụ thực nhận hàng hoàn hợp lệ hoặc đối soát kiểm kê có kiểm toán.
3. **Bảo toàn lịch sử phân bổ đa kho và chuyến cũ:** Các đơn lịch sử đã từng phân bổ qua nhiều kho hoặc đi qua `Trip` cũ được giữ nguyên để đọc và đối soát tiến độ (`UC-13`), không xóa cứng và không viết lại dữ liệu lịch sử để giả vờ chúng được tạo theo quy tắc 1 kho mới.
4. **Bảo toàn tuyệt đối chứng từ kiểm toán:** Giữ nguyên toàn bộ `AuditLog`, `InventoryMovement` và snapshot `OrderItem` đã lưu; các cột cũ không còn dùng trong luồng mới (như `daily_lot_limit`, `recall_requested_at`, `retry_no`) chỉ ngừng sử dụng ở tầng nghiệp vụ hoặc xử lý migration không phá hủy sau khi đã kiểm kê dữ liệu thật.
5. **Kiểm kê trạng thái trung gian trước khi chuyển đổi:** Trước khi áp dụng mã nguồn Backend mới lên một cơ sở dữ liệu đang chạy, phải kiểm kê các lô đang ở trạng thái trung gian (`HELD`, `ISSUED` chưa bàn giao, vận đơn `DRAFT` hoặc `HANDED_OVER`) để xử lý chuyển tiếp nhất quán, không áp đặt máy móc quy tắc mới làm kẹt các lô dở dang.

## 24-A. Alert inbox tối giản

Phần tích hợp này là overlay chỉ đọc trên Alert đã có trong schema thử nghiệm; không thay đổi Target ERD chính thức, không tạo `UserNotification` hoặc bảng mới. `AlertInboxModule` chỉ đăng ký danh sách Alert cho Coordinator. Các controller ghi Alert, Recommendation, Dashboard và Control ReturnReceipt không được đăng ký cùng module. API Fulfillment, Transport và Reconciliation có sẵn trên `main` không bị thay đổi bởi PR này.

### ERD overlay — tái sử dụng Alert

```mermaid
erDiagram
    USER o|--o{ OPERATIONAL_ALERT : acknowledges
    USER o|--o{ OPERATIONAL_ALERT : resolves

    OPERATIONAL_ALERT {
      uuid id PK
      string rule_code
      string entity_type
      uuid entity_id
      enum severity
      enum status
      json evidence
      timestamptz first_detected_at
      timestamptz last_detected_at
      uuid acknowledged_by FK nullable
      uuid resolved_by FK nullable
    }
```

`entity_id` là tham chiếu logic tới record nguồn (`ORDER`, `WAREHOUSE_TASK`, `ALLOCATION` trong Sprint 3 hiện hành; và `TRIP` lịch sử theo `NFR-10`), không thêm FK hoặc mutation vào `Order`, `Allocation`, `CarrierShipment`, `Trip` hay `ReturnReceipt`. Inbox không ghi bảng riêng để theo dõi đã đọc.

### Class diagram

```mermaid
classDiagram
    class AlertInboxController {
        +list(query)
    }
    class AlertInboxModule
    class AlertsService {
        +list(query)
        +evaluate()
        +scheduledEvaluation()
    }
    class DatabaseService
    AlertInboxModule --> AlertInboxController
    AlertInboxModule --> AlertsService
    AlertInboxController ..> AlertsService : read-only list
    AlertsService ..> DatabaseService : existing alert queries
```

### Sequence diagram

```mermaid
sequenceDiagram
    participant Timer as Alert scheduler
    participant Service as AlertsService
    participant DB as PostgreSQL
    participant User as Coordinator
    participant API as AlertInboxController
    participant UI as NotificationsPage

    Timer->>Service: scheduledEvaluation()
    Service->>DB: đọc workflow Sprint 3 (orders, tasks, carrier_shipments, returns) + dữ liệu lịch sử & upsert/auto-resolve OperationalAlert
    DB-->>Service: Alert occurrences hiện có
    User->>UI: Mở trang Thông báo
    UI->>API: GET /api/control/alerts
    API->>Service: list(query)
    Service->>DB: đọc OperationalAlert
    DB-->>Service: trang Alert
    Service-->>API: {items, page, page_size, total}
    API-->>UI: danh sách chỉ đọc
```

Ca kiểm thử chính thức áp dụng cho bản V2 nằm tại [DOC-04 · `TC-101-A`](04-test-cases.md#tc-101-a--hộp-thư-cảnh-báo-vận-hành-chỉ-đọc-tự-làm-mới-an-toàn-và-chặn-control-plane-cũ) *(bản lưu lịch sử gốc tại [test-cases-sprint-4.md](../testing/test-cases-sprint-4.md#tc-101-a--alert-inbox-không-đăng-ký-control-plane-cũ))*. Xem bảng phân loại đầy đủ 7 quy tắc cảnh báo của `AlertsService` (`5` hiện hành gồm `DELIVERY_FAILED_OR_PARTIAL` bám `carrier_shipments`, `TRANSPORT_DATA_MISSING` bỏ báo giả khối lượng tùy chọn, `ORDER_DELIVERY_OVERDUE` lọc `CLOSED_SHORT`, cùng `2` quy tắc chỉ phục vụ dữ liệu lịch sử `NFR-10`) tại [DOC-02 Mục 3](02-functional-specification.md#3-phần-mở-rộng-v2-ngoài-25-use-case-lõi-read-only-overlay).
