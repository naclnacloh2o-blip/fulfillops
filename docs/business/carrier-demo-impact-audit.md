# Audit hiện trạng và bản đồ tác động · mô hình đối tác giao hàng giả lập

> Tài liệu này giữ bằng chứng rà soát runtime của CR-001 trước khi thu gọn. Các phương án triển khai v0.2 trong phần dưới dùng để truy lịch sử. Phạm vi hiện hành tại [CR-001 v0.3](../specs/carrier-demo-final-review.md).

## 1. Phạm vi, baseline và cách đọc bằng chứng

Tài liệu này là kết quả **Gate A của Bước 1**. Nó mô tả cây nguồn tại revision `61b78a7455f938f8364987db683753fc153aad23` trên nhánh đặc tả `refactor/carrier-demo`. Không có kết luận nào trong tài liệu này xác nhận mô hình đối tác đã được triển khai hoặc kiểm thử.

Lịch sử được đối chiếu theo ba mốc:

| Revision | Ý nghĩa được kiểm chứng từ Git | Cách sử dụng trong thay đổi này |
| --- | --- | --- |
| `3088b6f1d87c333cf3b22581a9e725cb9e660cd6` | Nền Sprint 1; báo cáo Sprint 3/4 ghi đây là HEAD nền của lần nghiệm thu tích hợp | Giữ để truy lịch sử, không dùng làm nền cho luồng mới |
| `9fce8e63812cc232c3e41cc5ad62bc8697a02061` | Thêm vận hành kho, vận chuyển, ngoại lệ, migration, UI, test và hồ sơ nghiệm thu Sprint 1–4 trong cùng revision | Nguồn của runtime và bằng chứng Sprint 2–4 hiện hành |
| `61b78a7455f938f8364987db683753fc153aad23` | Tổ chức lại mục lục, RTM, User Story và hồ sơ; UI đổi chữ tiêu đề/nhãn, backend nghiệp vụ giữ từ `9fce8e6` | Baseline thực tế của bộ Spec mới |

Checkout chỉ định sạch và đang ở `main`, trỏ cùng SHA với `origin/main` đã lưu cục bộ. Kiểm tra trực tiếp bằng `git ls-remote --heads origin main refactor/carrier-demo` trả `61b78a7455f938f8364987db683753fc153aad23` cho main và không có ref đích ở remote tại thời điểm kiểm tra. Nhánh đích mới được tạo trong worktree riêng từ SHA này.

Các tham chiếu dòng bên dưới áp dụng cho đúng revision `61b78a7`. Link tương đối là nguồn có thể mở trực tiếp từ tài liệu này.

### 1.1. Trạng thái tác động

| Nhãn | Nghĩa trong đợt thay đổi |
| --- | --- |
| `KEEP` | Giữ hành vi và nguồn dữ liệu chuẩn; chỉ nối thêm hợp đồng hoặc truy vết khi cần |
| `MODIFY` | Hành vi đang hoạt động phải đổi theo Spec mới |
| `ADD` | Baseline chưa có entity, quyền, API, UI hoặc test đáp ứng yêu cầu |
| `DEPRECATE` | Giữ khả năng đọc và hoàn tất dữ liệu lịch sử, không dùng để tạo nghiệp vụ mới |
| `REMOVE FROM ACTIVE SCOPE` | Không còn xuất hiện trong luồng tạo mới hoặc điều hướng nghiệp vụ mới; lịch sử không bị xóa |

### 1.2. Mức bằng chứng

- **Implemented** nghĩa là có đường code/schema hiện hữu.
- **Test present** nghĩa là tìm thấy test hoặc kịch bản, chưa tự suy ra kết quả.
- **Recorded pass** nghĩa là báo cáo nghiệm thu đã ghi lệnh, môi trường và kết quả tại revision lịch sử. Bằng chứng Sprint 3 nằm ở [acceptance-report-sprint-3.md](../testing/acceptance-report-sprint-3.md#kiểm-thử), dòng 3–14. Bằng chứng tích hợp nằm ở [acceptance-report-sprint-4.md](../testing/acceptance-report-sprint-4.md#môi-trường-và-kết-quả-thực-thi), dòng 18–48.
- **Specified** nghĩa là hành vi mới chỉ có trong bộ tài liệu Bước 1.
- **Unverified** nghĩa là chưa có lần chạy mới trên nhánh `refactor/carrier-demo` hoặc repository không đủ bằng chứng để xác nhận.

## 2. Kết luận audit ưu tiên

| Ưu tiên | Phát hiện | Bằng chứng | Kết luận cho Spec mới |
| --- | --- | --- | --- |
| 1 | Baseline chỉ có ba role `COORDINATOR`, `WAREHOUSE_STAFF`, `DRIVER`; chưa có `ADMIN` | [auth.types.ts](../../backend/src/modules/auth/auth.types.ts), dòng 1–8; [schema.prisma](../../backend/prisma/schema.prisma), dòng 11–16; [auth-api.ts](../../frontend/src/features/auth/auth-api.ts), dòng 1–6 | `ADD` Admin và tách quyền quản trị khỏi quyền vận hành |
| 2 | `DRIVER` được gọi trực tiếp danh sách và chi tiết **mọi đơn**. Service chỉ thu hẹp tìm kiếm/PII, không lọc theo chuyến được gán | [orders.controller.ts](../../backend/src/modules/orders/orders.controller.ts), dòng 224–249; [orders.service.ts](../../backend/src/modules/orders/orders.service.ts), dòng 237–309 | `MODIFY`: bỏ DRIVER khỏi API đơn dùng chung trong active scope; lịch sử chuyến cung cấp projection riêng khi cần |
| 3 | Runtime đang sở hữu xe, tài xế và Trip nội bộ; không có Carrier, CarrierShipment, handover hoặc simulator | [schema.prisma](../../backend/prisma/schema.prisma), dòng 362–473; [transport.controller.ts](../../backend/src/modules/transport/transport.controller.ts), dòng 22–168 | `DEPRECATE` đường tạo mới Trip nội bộ; `ADD` catalog đối tác, vận đơn, bàn giao và sự kiện giả lập |
| 4 | Control đang ghi trực tiếp dữ liệu do Fulfillment/Inventory sở hữu, trái với ranh giới mong muốn “Control gọi command của module sở hữu” | [recommendations.service.ts](../../backend/src/modules/control/recommendations.service.ts), dòng 985–1011 và 1140–1218; [returns.service.ts](../../backend/src/modules/control/returns.service.ts), dòng 268–276 | `MODIFY`: Spec Bước 2 phải đặt command và bất biến tại module sở hữu, Control chỉ orchestration/phê duyệt |
| 5 | Mô hình lịch sử đã có idempotency, append-only, active-membership uniqueness và return receipt; các cơ chế này là tài sản cần tái sử dụng | [Sprint 3 migration](../../backend/prisma/migrations/20261130220000_sprint3_transport/migration.sql), dòng 38–95; [Sprint 4 migration](../../backend/prisma/migrations/20261201010000_sprint4_control/migration.sql), dòng 54–93 | `KEEP` nguyên tắc, `MODIFY` khóa và lineage để áp dụng cho vận đơn |
| 6 | Bằng chứng nghiệm thu cũ xác nhận mô hình xe/tài xế, không xác nhận mô hình đối tác | [acceptance-report-sprint-3.md](../testing/acceptance-report-sprint-3.md), dòng 1–29; [acceptance-report-sprint-4.md](../testing/acceptance-report-sprint-4.md), dòng 100–102 | Giữ hồ sơ bất biến; tạo TC và báo cáo riêng cho change mới |

## 3. Bản đồ tác động theo bề mặt

### 3.1. Xác thực, phiên, role và Admin

| Phân loại | Bề mặt hiện tại | Bằng chứng và mức xác minh | Tác động bắt buộc ở Bước 2 |
| --- | --- | --- | --- |
| `KEEP` | Session cookie, xác thực lại mỗi request và chặn user `active=false` | [auth.service.ts](../../backend/src/modules/auth/auth.service.ts), dòng 83–115; Implemented; test hiện diện ở `auth-api.integration.test.cjs` và `auth-security.test.cjs`; recorded pass trong báo cáo Sprint 4 | Dùng làm nền cho khóa tài khoản có hiệu lực từ request kế tiếp |
| `KEEP` | Role guard tại API và CSRF/Origin trên lệnh ghi | [auth.guards.ts](../../backend/src/modules/auth/auth.guards.ts), dòng 37–97; Implemented + recorded pass lịch sử | Mọi endpoint Admin/carrier/shipment phải khai báo role và vẫn qua guard |
| `ADD` | `ADMIN`, bootstrap Admin demo, quản lý user/role/active và audit | Baseline không có role hoặc controller/service Admin; seed chỉ có ba user tại [seed.cjs](../../backend/prisma/seed.cjs), dòng 26–30 | Thêm role xuyên schema, migration, backend/frontend type, nav, seed, API/UI và test |
| `MODIFY` | Đổi role khi còn phiên | Session đọc role mới từ DB ở mỗi request, [auth.service.ts](../../backend/src/modules/auth/auth.service.ts), dòng 83–115. Repository chưa có command đổi role | Spec chọn hiệu lực ở request kế tiếp và ghi audit. Test phải chứng minh phiên cũ không giữ quyền cũ |
| `MODIFY` | Khóa user khi còn nhiệm vụ | Auth chặn account inactive nhưng chưa có quy trình chuyển giao task/shipment | Khóa đăng nhập/phát sinh thao tác ngay; việc đang dở phải được điều phối viên chuyển giao theo command riêng |
| `ADD` | Quyền tách riêng `ACCOUNT_ADMIN` và `CARRIER_CATALOG_ADMIN` | Baseline dùng enum role thô và decorator role | Bản đầu có thể ánh xạ cả hai capability vào `ADMIN`, nhưng API/service phải kiểm tra theo trách nhiệm đã Spec hóa |

### 3.2. Đơn, catalog, tồn, phân bổ và kho

| Phân loại | Nguồn chuẩn hiện tại | Bằng chứng | Quyết định tác động |
| --- | --- | --- | --- |
| `KEEP` | `Order.status` cho vòng đời tiếp nhận đơn | [schema.prisma](../../backend/prisma/schema.prisma), dòng 30–36 và 257–313 | Không thêm trạng thái giao hàng vào `Order.status`; tính tiến độ từ allocation + delivery results |
| `KEEP` | Product, Warehouse, Inventory là nguồn catalog/tồn | [schema.prisma](../../backend/prisma/schema.prisma), dòng 202–255 | Carrier không tạo nguồn tồn thứ hai |
| `KEEP` | Allocation theo order + warehouse + generation, item là phần hàng từng dòng | [schema.prisma](../../backend/prisma/schema.prisma), dòng 315–360 | Allocation `ISSUED` tiếp tục là “lô” đầu vào của vận đơn |
| `KEEP` | Availability dùng `quantity - reservedQuantity`, không ghi giữ | [orders.service.ts](../../backend/src/modules/orders/orders.service.ts), dòng 823–920 | Tạo vận đơn/bàn giao không gọi availability và không đổi tồn |
| `KEEP` | WarehouseTask và xuất kho là owner của mốc chuẩn bị/xuất | [schema.prisma](../../backend/prisma/schema.prisma), dòng 476–521; [SPEC-004](../specs/SPEC-004-warehouse-fulfillment.md) | Chỉ lô `ISSUED` được tạo vận đơn; nhận trả mới tăng tồn |
| `MODIFY` | Projection tiến độ đơn đang đọc DeliveryAttempt theo Trip | [SPEC-005](../specs/SPEC-005-transport.md#br-039--fulfillment-projection-của-order) và `orders.service.ts`/`transport.projection.ts` | Đọc cả lịch sử Trip và kết quả CarrierShipment, không double-count cùng lineage |
| `MODIFY` | DRIVER đọc list/detail đơn chung | [orders.controller.ts](../../backend/src/modules/orders/orders.controller.ts), dòng 224–249 | API đơn mới chỉ dành cho Coordinator/Warehouse theo phạm vi; dữ liệu giao nhận lấy qua projection vận đơn |

### 3.3. Vận chuyển nội bộ và mô hình đối tác

| Phân loại | Thành phần | Hiện trạng | Tác động |
| --- | --- | --- | --- |
| `DEPRECATE` | `DriverProfile` | Hồ sơ gắn 1–1 với User role DRIVER, active/version/license; [schema.prisma](../../backend/prisma/schema.prisma), dòng 362–373 | Chỉ dùng để đọc/hoàn tất lịch sử; không tạo cho luồng carrier mới |
| `DEPRECATE` | `Vehicle` | Catalog xe nội bộ, payload và active; [schema.prisma](../../backend/prisma/schema.prisma), dòng 375–387 | Giữ dữ liệu lịch sử, bỏ khỏi tiêu chí chọn carrier bản đầu |
| `DEPRECATE` | `Trip` | Gắn trực tiếp warehouse, driver, vehicle, lịch và trạng thái; [schema.prisma](../../backend/prisma/schema.prisma), dòng 389–419 | Không dùng làm vận đơn đối tác. Trip mở có đường hoàn tất/hủy chuyển tiếp riêng |
| `DEPRECATE` | `TripAllocation` | Membership append-history với `removedAt`; partial unique index chặn hai membership active, [Sprint 3 migration](../../backend/prisma/migrations/20261130220000_sprint3_transport/migration.sql), dòng 30–60 | Giữ quan hệ cũ. CarrierShipment cần FK trực tiếp tới Allocation và ràng buộc “tối đa một vận đơn active” riêng |
| `MODIFY` | `DeliveryAttempt`/`DeliveryResultLine` | Append-only, retry theo `(trip,idempotencyKey)`, sequence và guard lineage; [schema.prisma](../../backend/prisma/schema.prisma), dòng 440–473; [Sprint 3 migration](../../backend/prisma/migrations/20261130220000_sprint3_transport/migration.sql), dòng 38–95 | Quy tắc quantity/idempotency được tái sử dụng; sự kiện mới phải tham chiếu shipment/handover và lưu nguồn `DEMO_SERVICE` và actor nội bộ kích hoạt |
| `REMOVE FROM ACTIVE SCOPE` | API tạo/sửa xe, driver, trip và start bằng DRIVER | [transport.controller.ts](../../backend/src/modules/transport/transport.controller.ts), dòng 22–168 | Ẩn khỏi nav và luồng tạo mới sau cutover; đọc lịch sử và hoàn tất chuyến đang giao theo chính sách chuyển tiếp đề xuất |
| `ADD` | `Carrier` | Không có model/API/UI | Danh mục do Admin quản lý, có `accepting_new_shipments/version` và lịch sử audit |
| `ADD` | `CarrierShipment` | Không có model/API/UI | Một allocation `ISSUED` liên kết đúng carrier, mã `DEMO-...`, lifecycle create → handover → in-transit → result; một đơn hai kho có hai vận đơn |
| `ADD` | Handover evidence | Trip `start` hiện gộp mốc rời kho, chưa có actual received quantity/carrier confirmation | Lưu actor, thời điểm, carrier, item scope, chứng cứ demo và sai lệch; bản đầu chỉ bàn giao nguyên lô |
| `ADD` | Simulator nội bộ | Không có service/kịch bản carrier | Chạy không cần Internet/token/API thật, sinh mã và event xác định trước; mọi output hiển thị “vận chuyển giả lập” |

### 3.4. Kết quả giao, hàng trả, ngoại lệ và KPI

| Phân loại | Hiện trạng | Bằng chứng | Tác động |
| --- | --- | --- | --- |
| `KEEP` | FULL/PARTIAL/FAILED theo dòng, delivered quantity cộng dồn và reason | [schema.prisma](../../backend/prisma/schema.prisma), dòng 138–143 và 460–473; SPEC-005 `BR-036`; recorded pass TC-073–079 | Mang invariant sang event vận đơn và thêm source/provenance |
| `KEEP` | Tạo/lập chuyến/giao thất bại không đổi tồn; nhận trả mới tăng tồn | [SPEC-006](../specs/SPEC-006-exceptions-control.md#br-046--failed-delivery-custody-và-confirmed-return); [returns.service.ts](../../backend/src/modules/control/returns.service.ts), dòng 268–276 | CarrierShipment create/handover/result không đổi inventory; ReturnReceipt confirmed mới ghi RETURN movement |
| `MODIFY` | ReturnReceipt liên kết Allocation, chưa liên kết lần giao/vận đơn cụ thể | [schema.prisma](../../backend/prisma/schema.prisma), dòng 613–644 | Thêm provenance từ shipment/delivery event và kiểm quantity qua nhiều lần giao lại |
| `MODIFY` | `TRIP_REASSIGNMENT` ranking và approval | [recommendations.validation.ts](../../backend/src/modules/control/recommendations.validation.ts), dòng 48–78; [recommendations.service.ts](../../backend/src/modules/control/recommendations.service.ts), dòng 241–279 | Active scope đổi thành carrier reassignment trước handover; giữ loại cũ để xử lý lịch sử |
| `KEEP` | Alert/Recommendation là bằng chứng và đề xuất có version | [schema.prisma](../../backend/prisma/schema.prisma), dòng 543–610 | Alert mới đọc shipment/handover/results; Recommendation phải gọi owner command khi apply |
| `MODIFY` | KPI hiện dùng Trip/DeliveryAttempt | [dashboard.service.ts](../../backend/src/modules/control/dashboard.service.ts) và SPEC-006 mục 9 | KPI đọc union lịch sử cũ + mô hình mới, phân biệt nguồn để tránh double-count |
| `ADD` | Quá hạn đơn đang giao, mất/hỏng, tranh chấp, hàng trả không đủ điều kiện nhập tồn | Baseline không có compensation/quality/dispute entities | Bản đầu ghi ngoại lệ và người xử lý; đền bù, quality grading và đóng đơn giao thiếu ở roadmap, không tự triển khai |

### 3.5. API, UI và hợp đồng client

| Phân loại | Bề mặt | Bằng chứng | Tác động |
| --- | --- | --- | --- |
| `KEEP` | Client dùng một request layer, backend vẫn là modular monolith | `frontend/src/shared/api/client.ts`, `backend/src/app.module.ts` | Không tạo app/database riêng cho simulator |
| `MODIFY` | App nav phân nhánh ba role | [App.tsx](../../frontend/src/app/App.tsx), vùng dòng 470–540; role type tại [auth-api.ts](../../frontend/src/features/auth/auth-api.ts), dòng 1–6 | Thêm Admin nav, nhãn demo, carrier/shipment screens; bỏ thao tác xe/tài xế khỏi active nav |
| `MODIFY` | `TransportPage` điều khiển resources/trips và driver execution | [TransportPage.tsx](../../frontend/src/features/transport/TransportPage.tsx), dòng 128–250; [transport-api.ts](../../frontend/src/features/transport/transport-api.ts), dòng 114–219 | Chuyển thành luồng vận đơn/handover/simulator cho Coordinator. Màn lịch sử Trip vẫn đọc được khi cần |
| `ADD` | API đọc carrier/shipment | Không có contract | Spec phải ghi search fields, exact/contains, filters, sort, pagination, empty/error và legacy projection |
| `ADD` | API command carrier/shipment | Không có contract | Spec phải ghi role, state gate, expected version, idempotency, retry/race, transaction, audit và error code |

### 3.6. Seed, migration và dữ liệu cũ

| Phân loại | Hiện trạng | Tác động |
| --- | --- | --- |
| `KEEP` | Sáu migration lịch sử và enum/table cũ; migration Sprint 3/4 có trigger/partial index | Không sửa migration đã phát hành; thêm migration mới |
| `MODIFY` | `user_role` PostgreSQL enum chỉ có ba role | Migration thêm `ADMIN` có rollback/compatibility được mô tả; Prisma/frontend/backend đồng bộ |
| `ADD` | Carrier, shipment, handover/event/source và constraints | Thêm FK `RESTRICT`, version, unique tracking code và partial unique active shipment per allocation |
| `KEEP` | Trip/driver/vehicle/delivery history và ReturnReceipt cũ | Không backfill carrier giả. Dữ liệu thiếu carrier/tracking giữ thiếu rõ ràng |
| `ADD` | Cutover marker hoặc quy tắc xác định đường cũ/mới | Vận đơn mới dùng model mới sau cutover. Trip mở trước cutover chỉ hoàn tất/hủy theo đường cũ đã duyệt |
| `MODIFY` | Seed chỉ thêm user nếu username chưa tồn tại và không reset password | [seed.cjs](../../backend/prisma/seed.cjs), dòng 13–30 và 70–106. Thêm Admin, carrier demo, kịch bản simulator và dữ liệu riêng có thể tạo lại, không dùng secret hãng thật |
| `ADD` | Upgrade test có dữ liệu Trip mở, DeliveryAttempt, ReturnReceipt và audit | Test hiện tại chỉ xác nhận bảng mới rỗng khi nâng ở [migration-upgrade.integration.test.cjs](../../backend/test/migration-upgrade.integration.test.cjs), dòng 51–52; cần fixture lịch sử giàu dữ liệu cho cutover |

## 4. Ma trận ownership và overlap phải sửa

| Dữ liệu/quy tắc | Owner chuẩn sau thay đổi | Module được ghi | Consumer/hợp đồng | Bất biến và test cần chứng minh |
| --- | --- | --- | --- | --- |
| Order intake/status | Orders | Orders | Fulfillment đọc qua query/service | CarrierShipment không sửa `Order.status`; TC projection đa lô |
| Allocation và recovery lineage | Fulfillment | Fulfillment command | Orders/Transport/Control đọc; Control apply qua command | Tổng allocation không vượt order; stale/issued/race rollback |
| Reserve/deduct/return inventory | Inventory + Warehouse Operations | Owner command trong transaction | Fulfillment/Returns gọi hợp đồng | Chỉ issue trừ, confirmed return cộng; ledger đối soát |
| WarehouseTask/ISSUED | Warehouse Operations | Fulfillment service hiện hữu | CarrierShipment creation đọc điều kiện | Chưa ISSUED bị từ chối; không đổi task khi tạo vận đơn |
| Carrier catalog | Admin/Carrier module mới | Admin command | Coordinator đọc/filter active accepting carrier | Inactive không nhận mới nhưng lịch sử vẫn đọc được |
| CarrierShipment/handover/result | Transport/Carrier module mới | Owner command | Control alert/ranking/KPI đọc | Một active per allocation; state/version/idempotency/quantity |
| ReturnReceipt | Warehouse Operations | Returns command thông qua inventory owner | Control/KPI/Transport đọc provenance | Không nhận quá outstanding; duplicate/race/rollback |
| Recommendation/Alert | Control | Control chỉ ghi recommendation/alert/decision | Apply gọi command của owner | Generate zero side effect; apply revalidate owner state |
| User/role/active/session | Auth + Admin | Admin command; Auth đọc mỗi request | Mọi module qua guard | Khóa/đổi role có hiệu lực request kế tiếp; audit và task handoff |

### 4.1. Overlap cụ thể trong baseline

1. **Control ↔ Fulfillment/Inventory.** `RecommendationsService` trực tiếp cập nhật WarehouseTask/Allocation, tạo Allocation và ghi Inventory/InventoryMovement tại dòng 985–1011 và 1140–1218. Đây là hành vi implemented và đã có recorded pass, nhưng ownership chưa đạt mô hình mới. Bước 2 phải tái sử dụng owner command hoặc chuyển logic invariant vào owner service trước khi Control gọi.
2. **Control ↔ Transport.** Xác minh lại ở Bước 1.1: [RecommendationsService](../../backend/src/modules/control/recommendations.service.ts) dòng 241–260 gọi `transferTripFromControl`/`replanFromControl`; [TransportService](../../backend/src/modules/transport/transport.service.ts) dòng 912–1133 thực hiện mutation Trip/TripAllocation. Đây là dependency hợp lệ và làm mẫu cho carrier replan. Các vi phạm ghi trực tiếp thuộc nhánh Allocation/Inventory/Return nêu trên và dưới đây.
3. **Returns ↔ Inventory.** `ReturnsService` tự tăng Inventory và tạo movement. Spec mới phải định nghĩa đây là transaction owner hợp lệ hoặc chuyển sang Inventory command duy nhất; không để thêm một đường thứ ba khi shipment được bổ sung.
4. **Orders ↔ Transport.** Orders projection đọc dữ liệu giao để tính tiến độ. Nó được phép đọc nguồn chuẩn nhưng không ghi delivery state. Công thức mới phải union lineage cũ/mới và có TC chống double-count.
5. **Frontend ↔ Backend.** Ẩn nút theo role đang tồn tại, nhưng backend decorator/service vẫn là nguồn quyền. Admin và simulator trigger phải kiểm tại API, không chỉ ở nav.

## 5. Mâu thuẫn tài liệu – code và cách xử lý trong Spec

| Mâu thuẫn | Bằng chứng | Cách xử lý |
| --- | --- | --- |
| Sprint 1 ghi DRIVER đọc đơn là giới hạn tạm, Sprint 3 có trip-scoped projection nhưng API `/orders` vẫn cho DRIVER đọc mọi đơn | [phan-cong.md](../phan-cong.md), dòng 65–69; [orders.controller.ts](../../backend/src/modules/orders/orders.controller.ts), dòng 224–249 | Active carrier scope bỏ quyền đọc chung; history driver chỉ qua Trip API/projection |
| README/mục lục gọi Sprint 4 như Sprint chính thức thứ tư, yêu cầu sản phẩm chỉ có ba Sprint chính thức | [README.md](../../README.md), dòng 7–16; [docs/README.md](../README.md) | Sửa mục lục sản phẩm để gọi Sprint 4 là phần mở rộng sau Sprint 3, không sửa kết quả nghiệm thu lịch sử |
| Bản audit ban đầu diễn giải nhầm nhánh tái điều phối Trip | Đối chiếu lại controller/service tại mục 4.1 ghi nhận Transport là writer. Control trực tiếp ghi nhánh Allocation và Return. | Giữ hợp đồng Transport, thay đường ghi còn chồng chéo, có test theo từng nhánh |
| Prisma schema chỉ biểu diễn index thường cho membership active, còn migration có partial unique index | [schema.prisma](../../backend/prisma/schema.prisma), dòng 435–436; [migration](../../backend/prisma/migrations/20261130220000_sprint3_transport/migration.sql), dòng 58–60 | ERD/Spec phải ghi DB-only partial constraint; migration mới dùng cùng nguyên tắc và test trực tiếp PostgreSQL |
| Báo cáo Sprint 3/4 nói revision nền `3088b6f` dù code hoàn chỉnh được commit cùng `9fce8e6` | [acceptance-report-sprint-3.md](../testing/acceptance-report-sprint-3.md), dòng 3; [acceptance-report-sprint-4.md](../testing/acceptance-report-sprint-4.md), dòng 7 | Giữ nguyên bằng chứng lịch sử, giải thích “HEAD nền/cây nguồn” và lấy `61b78a7` làm baseline change mới |

## 6. Bề mặt kiểm thử và trạng thái bằng chứng

| Nhóm | Test hiện hữu | Bằng chứng hiện tại | Yêu cầu mới tối thiểu |
| --- | --- | --- | --- |
| Auth/RBAC | `auth-api.integration`, `auth-security`, `auth-ui` | Test present + recorded pass cho ba role | Admin CRUD, capability, khóa/đổi role với phiên đã cấp, audit, task handoff |
| Order/CSV/availability | `orders`, `sprint1-http`, product/inventory concurrency, browser S1 | Test present + recorded pass lịch sử | Hồi quy; DRIVER bị chặn direct order API; projection carrier đa lô |
| Fulfillment/warehouse | `warehouse-fulfillment.integration`, browser S2 | Test present + recorded pass | CarrierShipment chỉ từ ISSUED; create/handover không đổi tồn/task |
| Transport nội bộ | `transport.integration`, `transport-ui`, browser S3 | Test present + recorded pass cho Trip | Giữ regression legacy/cutover; thêm carrier/shipment API/DB/UI |
| Control/return/KPI | `control-recovery`, `control-alerts-dashboard`, ranking, UI, browser S4 | Test present + recorded pass | Alert/recommendation/KPI theo shipment; owner-command contract; source provenance |
| Migration | `migration-upgrade.integration` | Recorded pass nâng nền cũ, nhưng fixture không chứng minh cutover Trip mở phong phú | Database trống + DB cũ có Trip/attempt/return/audit/open work; IDs và balances giữ nguyên |
| Offline demo | Browser scripts dùng local services | Không có bằng chứng chạy với outbound Internet bị ngắt hoặc kiểm network tới hãng thật | Browser scenario hai kho, partial/failed, return/retry; capture network chứng minh zero external carrier request |

Tại Bước 1, toàn bộ test mới cho carrier mang trạng thái `Specified` hoặc `Planned`. Không Test Case nào được ghi `Passed` chỉ vì tên file hoặc AC đã tồn tại.

## 7. Danh mục file/module dự kiến đổi ở Bước 2

Đây là impact map, chưa cấp quyền sửa runtime trong Bước 1.

- `backend/prisma/schema.prisma`, migration mới, `seed.cjs` và fixture demo.
- `backend/src/modules/auth/*` và module Admin mới cho user/carrier catalog.
- `backend/src/modules/transport/*` cho shipment, handover, simulator event, legacy reader/cutover.
- `backend/src/modules/control/*` cho carrier alert/recommendation/return provenance/KPI và owner-command boundary.
- `backend/src/modules/orders/*` cho quyền DRIVER và progress projection.
- `backend/src/modules/fulfillment/*`, `inventory/*` tại các owner command được Control/Returns tái sử dụng.
- `frontend/src/app/App.tsx`, auth role type, màn Admin và transport/carrier, client contracts.
- Backend unit/API/PostgreSQL tests, frontend/JSDOM tests, migration-upgrade test và Chromium offline scenario.

## 8. Tiêu chí hoàn tất Gate A

- Baseline, trạng thái checkout và SHA remote kiểm tra trực tiếp được ghi rõ.
- Runtime Sprint 1–4 được phân loại `KEEP`, `MODIFY`, `ADD`, `DEPRECATE` hoặc `REMOVE FROM ACTIVE SCOPE`.
- Có bằng chứng file/dòng cho quyền DRIVER, schema Trip, migration/seed, Control direct writes, API/UI và báo cáo test.
- Bằng chứng lịch sử được giữ riêng với hành vi mới `Specified`; chưa tuyên bố implementation hoặc pass cho carrier.
- Ownership, overlap, migration/cutover và bề mặt test bị tác động đã được xác định để nối sang Spec, API, WBS và RTM.

Các câu hỏi nghiệp vụ cần quyết định và phương án đề xuất nằm trong hồ sơ quyết định của change. Tài liệu audit không thay thế Spec hành vi hoặc phê duyệt Bước 2.
