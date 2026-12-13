# Ma trận truy vết yêu cầu — Điều phối thực hiện đơn hàng

**RTM-S1-001 v3.0**. Ma trận giữ nguyên mã của Sprint 1, Sprint 2 và các thử nghiệm vận tải trước đây. Đọc phạm vi hiện hành trong [kế hoạch ba sprint](../phan-cong.md).

Dùng [Business Problems](../business/business-problems.md), [Use Cases](../use-cases/use-case-catalog.md), [FR](../functional-requirements.md), [NFR](../non-functional-requirements.md) và [danh mục kiểm thử](../testing/test-cases-sprint-1.md) để truy hai chiều. Các cột AC và TC dưới đây dùng hậu tố trong phạm vi cùng Story: ví dụ `01→001` tại `FEAT-001-US-01` nối `FEAT-001-US-01-AC-01` với `TC-001`. Mã TC chỉ tới tên bài test hoặc nhánh kịch bản thực thi. [Kết quả nghiệm thu theo phiên bản](../testing/acceptance-report-sprint-1.md) ghi mức kiểm thử thực tế của lần chạy.

## 1. Yêu cầu nghiệp vụ đến mã nguồn và kiểm thử

| Business Problem | Use Case | Feature / User Story | FR | AC → TC | Spec | Mã nguồn và dữ liệu | Bằng chứng thực thi |
| --- | --- | --- | --- | --- | --- | --- | --- |
| BP-005/006 | UC-001/002 | FEAT-001 / FEAT-001-US-01 | FR-001/002 | 01→001; 02→002; 03→003; 04→039 | SPEC-001 | [AuthService](../../backend/src/modules/auth/auth.service.ts), [AuthController](../../backend/src/modules/auth/auth.controller.ts), users/sessions | [Auth HTTP](../../backend/test/auth-api.integration.test.cjs), [hậu kiểm DB](../../backend/test/release-acceptance.integration.test.cjs) |
| BP-005 | UC-002 | FEAT-001 / FEAT-001-US-02 | FR-003 | 01→004; 02→005; 03→006 | SPEC-001 | [Guards](../../backend/src/modules/auth/auth.guards.ts), [cookies](../../backend/src/modules/auth/auth-security.service.ts), sessions | [Guard/cookie unit](../../backend/test/auth-security.test.cjs), [Auth HTTP](../../backend/test/auth-api.integration.test.cjs) |
| BP-002/006 | UC-004 | FEAT-002 / FEAT-002-US-01 | FR-005 | 01→007; 02→008; 03→009/036 | SPEC-002 | [ProductsController](../../backend/src/modules/products/products.controller.ts), [Catalog UI](../../frontend/src/features/catalog/CatalogInventoryPage.tsx), products | [Catalog integration](../../backend/test/release-acceptance.integration.test.cjs), [browser](../../scripts/test-sprint1-browser.py) |
| BP-002/005 | UC-003/004 | FEAT-002 / FEAT-002-US-02 | FR-006 | 01→010/036; 02→011 | SPEC-002 | [WarehousesController](../../backend/src/modules/warehouses/warehouses.controller.ts), [Catalog UI](../../frontend/src/features/catalog/CatalogInventoryPage.tsx), warehouses | [Warehouse integration](../../backend/test/release-acceptance.integration.test.cjs), [browser](../../scripts/test-sprint1-browser.py) |
| BP-002/005 | UC-003 | FEAT-002 / FEAT-002-US-03 | FR-004 | 01→011/036 | SPEC-002 | [Catalog UI](../../frontend/src/features/catalog/CatalogInventoryPage.tsx), products/warehouses | [Catalog integration](../../backend/test/release-acceptance.integration.test.cjs), [browser](../../scripts/test-sprint1-browser.py) |
| BP-001/004 | UC-005 | FEAT-003 / FEAT-003-US-01 | FR-007 | 01→012/036 | SPEC-002 | [listInventory](../../backend/src/modules/inventory/inventory.service.ts), inventories | [Inventory unit](../../backend/test/inventory.test.cjs), [browser](../../scripts/test-sprint1-browser.py) |
| BP-001/006 | UC-005 | FEAT-003 / FEAT-003-US-02 | FR-008 | 01→013/016; 02→014/033/036; 03→015; 04→033/036 | SPEC-002 | [setInventory](../../backend/src/modules/inventory/inventory.service.ts), inventories/inventory_movements | [Inventory unit](../../backend/test/inventory.test.cjs), [PostgreSQL race](../../backend/test/inventory-concurrency.integration.test.cjs), [hậu kiểm DB](../../backend/test/release-acceptance.integration.test.cjs) |
| BP-001/006 | UC-005 | FEAT-003 / FEAT-003-US-03 | FR-009 | 01→034/036; 02→034 | SPEC-002 | [listMovements](../../backend/src/modules/inventory/inventory.service.ts), [Migration](../../backend/prisma/migrations/20261130160000_sprint1_reconcile_history/migration.sql), inventory_movements | [Ledger HTTP + DB](../../backend/test/release-acceptance.integration.test.cjs), [Legacy migration](../../backend/test/migration-upgrade.integration.test.cjs) |
| BP-002/006 | UC-006 | FEAT-004 / FEAT-004-US-01 | FR-010 | 01→017/032; 02→018/019; 03→020 | SPEC-003 | [OrdersService](../../backend/src/modules/orders/orders.service.ts), [snapshot và audit dùng chung](../../backend/src/modules/orders/order-write.ts), orders/order_items/audit_logs | [Order HTTP + DB](../../backend/test/release-acceptance.integration.test.cjs), [PostgreSQL race](../../backend/test/orders-product-concurrency.integration.test.cjs), [unit](../../backend/test/orders.test.cjs) |
| BP-002/006 | UC-009/010/011 | FEAT-004 / FEAT-004-US-02 | FR-013/014/015 | 01→021; 02→022; 03→023/024/037; 04→035 | SPEC-003 | [OrdersService](../../backend/src/modules/orders/orders.service.ts), [OrdersPage](../../frontend/src/features/orders/OrdersPage.tsx), [snapshot và audit dùng chung](../../backend/src/modules/orders/order-write.ts), orders/order_items/audit_logs | [Order HTTP + DB](../../backend/test/release-acceptance.integration.test.cjs), [browser](../../scripts/test-sprint1-browser.py) |
| BP-005 | UC-008 | FEAT-004 / FEAT-004-US-03 | FR-012 | 01→025; 02→035/032 | SPEC-003 | [Projection](../../backend/src/modules/orders/orders.projection.ts), orders/order_items | [Role integration](../../backend/test/release-acceptance.integration.test.cjs) |
| BP-006 | UC-008/009/010/011 | FEAT-004 / FEAT-004-US-04 | FR-016 | 01→035/037 | SPEC-003 | [Audit service](../../backend/src/modules/orders/orders.service.ts), audit_logs | [Audit HTTP + DB](../../backend/test/release-acceptance.integration.test.cjs), [browser](../../scripts/test-sprint1-browser.py) |
| BP-003/002 | UC-007/008 | FEAT-005 / FEAT-005-US-01 | FR-011/012 | 01→026/027; 02→028/029; 03→035/037 | SPEC-003 | [CSV parser](../../backend/src/modules/orders/csv-import.parser.ts), [transaction nhập lô](../../backend/src/modules/orders/csv-order-import.ts), [CSV UI](../../frontend/src/features/orders/OrderCsvImportPage.tsx), orders/order_items/audit_logs | [CSV HTTP + DB](../../backend/test/release-acceptance.integration.test.cjs), [DB fault](../../backend/test/sprint1-http.integration.cjs), [browser](../../scripts/test-sprint1-browser.py) |
| BP-004/001 | UC-012 | FEAT-006 / FEAT-006-US-01 | FR-017 | 01→030; 02→031 | SPEC-003 | [getOrderAvailability](../../backend/src/modules/orders/orders.service.ts), orders/order_items/warehouses/inventories | [Availability HTTP + DB](../../backend/test/release-acceptance.integration.test.cjs) |
| BP-001/006 | UC-005/008 | FEAT-003/004/005 | FR-008/009/012/016 | Provenance và số dư → 034/035 | SPEC-002/003 | [Migration](../../backend/prisma/migrations/20261130160000_sprint1_reconcile_history/migration.sql), [seed](../../backend/prisma/seed-catalog.ts), history | [Legacy migration](../../backend/test/migration-upgrade.integration.test.cjs), [hậu kiểm DB](../../backend/test/release-acceptance.integration.test.cjs) |
| BP-005/006 | UC-001/002 và nền tảng | FEAT-001 / FEAT-001-US-03 | FR-018 | 01→038 | SPEC-001, OpenSpec nền tảng | [HealthController](../../backend/src/modules/health/health.controller.ts), [Compose](../../compose.yaml), [runner](../../scripts/test-sprint1.mjs) | [Health/NFR](../../backend/test/release-acceptance.integration.test.cjs), [log nghiệm thu](../testing/acceptance-report-sprint-1.md) |

### NFR và kiểm tra chéo

| NFR | Test và bằng chứng |
| --- | --- |
| NFR-001/002 | TC-001/002/039, phản hồi chỉ có thông tin phiên được công bố, parity lỗi thông tin và rà log test |
| NFR-003 | TC-003/005/006/038/039, hash phiên, cookie, xác minh thời điểm trong DB và HTTPS local |
| NFR-004/005 | TC-013–015/019/021/023/029/033/034/035, hậu điều kiện khi lỗi ghi hoặc có tranh chấp |
| NFR-006 | TC-027/038, đo CSV hợp lệ 5.000 dòng và availability p95 |
| NFR-007 | TC-026/027/028/029, parser và HTTP |
| NFR-008 | TC-038, health live và DB unavailable |
| NFR-009 | RTM này và TC-033/034/035/039 |
| NFR-010 | TC-038, build/check/lint/OpenSpec/runner |
| NFR-011 | TC-036/037, UI và browser |
| NFR-012 | TC-034, số dư ban đầu, nguồn thiếu căn cứ và dữ liệu bảo toàn |
| NFR-013 | TC-039, epoch PostgreSQL và ISO trên login/me |

## 2. Đối chiếu ID cũ → v3

QD-01 trong bảng quyết định đầu vào nêu `UC-14 · AC-14.3 · TC-035`. Trong repo này `UC-014` và `TC-035` đã có nghĩa khác. Bản tích hợp giữ nguyên các ID đó và truy QD-01 bằng `UC-009/021`, `AC-QD01-01`, `TC-103`; `TC-035` vẫn là ca hồi quy optimistic lock/audit.

Các ID cũ dưới đây dùng để đọc hồ sơ trước audit. Một ID cũ có thể dẫn đến nhiều mục mới vì phạm vi được phân rã hoặc quyết định đã thay đổi.

| ID cũ | ID hiện hành | Quyết định hoặc lưu ý |
| --- | --- | --- |
| F01 | FEAT-001 | Xác thực/RBAC. AC quyền tạo đơn gốc thuộc cả FR-003 và ngữ cảnh FR-010. |
| F02 | FEAT-004/005 | Tách vòng đời đơn khỏi nhập CSV. |
| F03 | FEAT-002/003/006 | Tách catalog, tồn và đánh giá theo đơn. |
| UC-S1-01/02 | UC-001/002, theo thứ tự | Login và phiên/đăng xuất. |
| UC-S1-03/04/05 | UC-003/004/005, theo thứ tự | Tra catalog, ghi catalog, tồn và đối soát. |
| UC-S1-06/07/08 | UC-006/007/008, theo thứ tự | Đơn tay, CSV và xem/truy vết đơn. |
| UC-S1-09/10/11/12 | UC-009/010/011/012, theo thứ tự | Sửa, xác nhận, hủy, availability. |
| US-S1-01 | FEAT-004-US-01 | Tạo đơn thủ công và bảo toàn snapshot. |
| US-S1-02 | FEAT-005-US-01 | CSV, atomicity và batch. |
| US-S1-03 | FEAT-006-US-01 | Kiểm tra khả năng đáp ứng chỉ đọc. |
| FR-S1-01/02 | FR-001/003, theo thứ tự | Quyền phiên tách riêng FR-002. |
| FR-S1-03 | FR-004/005/006/007/008/009 | Catalog và tồn, gồm UI và ledger. |
| FR-S1-04/05/06 | FR-010/012/013, theo thứ tự | Quyết định v3 từng cho sửa nội dung CONFIRMED; `DEC-014`/QD-01 giới hạn còn phone/address trước vận đơn đầu tiên (hoặc Trip nội bộ). |
| FR-S1-07 | FR-014 | Xác nhận độc lập với availability. |
| FR-S1-08/09 | FR-011 | Contract CSV và phản hồi lỗi. |
| FR-S1-10/11 | FR-017 | Tính theo dòng và kết luận theo kho. |
| FR-S1-12 | FR-008/009/014/015/016 | Ledger và audit có thể tra theo vai trò. |
| NFR-S1-01/02/03 | NFR-004, NFR-001/002/003, NFR-011 | Theo thứ tự từng nhóm. |
| NFR-S1-04/05/06/07 | NFR-009, NFR-004/005, NFR-006/007, NFR-010 | Theo thứ tự từng nhóm. |
| AC-01 | FEAT-004-US-01-AC-01 | Đơn DRAFT và snapshot. |
| AC-02/03 | FEAT-004-US-01-AC-02 | Validate input/SKU và không ghi một phần. |
| AC-04 | FEAT-001-US-02-AC-01 | Quyền backend trên API tạo đơn. Ánh xạ gốc F01→AC-04 chỉ phản ánh kiểm tra quyền chéo. |
| AC-05 | FEAT-005-US-01-AC-01 | Nhập từ mẫu đã công bố. |
| AC-06/07/08 | FEAT-005-US-01-AC-02 | Sai header, SKU/quantity và mâu thuẫn thông tin. |
| AC-09/10/11/12 | FEAT-006-US-01-AC-01 | Trạng thái v3, đọc lại, không ghép kho hoặc reserve. |
| T01/02/03 | TC-001–006; TC-004/011/025/031; TC-007–011/015 | Theo thứ tự từng nhóm. |
| T04/05/06 | TC-012–016/033; TC-017–019; TC-021–024 | Theo thứ tự từng nhóm. |
| T07/08/09 | TC-017/021/022; TC-026/027/035; TC-028/029 | Theo thứ tự từng nhóm. |
| T10/11/12 | TC-030/031; TC-030; TC-034/038 | Theo thứ tự từng nhóm. |
| T13/14/15 | TC-032; TC-012/015; TC-003/005/006 | Theo thứ tự từng nhóm. |
| BO-01/02 (SRS gốc) | BO-01/02 v3 | Quản lý tập trung và khả năng đáp ứng. |
| BO-03/04/05/06 (SRS gốc) | BO-05/06 v3 và roadmap | Phân bổ, nhiệm vụ, vận chuyển, cảnh báo. BO-03 v3 là bảo vệ dữ liệu. |
| BO-07 (SRS gốc) | BO-04 v3 | Lịch sử thay đổi và đối soát. |
| BR-01/02/03 (SRS gốc) | BR-006, BR-005, BR-010 | Quantity dòng đơn, khóa cặp tồn, khả năng đáp ứng chỉ đọc. |
| BR-04–11 (SRS gốc) | DEC-002 và roadmap Sprint 2–4 | Phân bổ, giữ hàng, nhặt/đóng gói, giao vận và duyệt đề xuất còn thuộc Sprint sau. |
| BR-12 (SRS gốc) | BR-012 | Actor, thời gian, biến động và lịch sử đơn. |
| WBS 1.1–1.4 | FR-001–003/018, NFR-001–003/008/010/013 | Yêu cầu nền, thiết kế dùng chung, điều hướng, môi trường và xác thực. |
| WBS 1.5/1.6/1.10 | FR-004–009, NFR-012 | Catalog, tồn, fixture và migration. |
| WBS 1.7/1.8/1.9 | FR-010–017 | Đơn thủ công, nhập CSV và availability. |
| WBS 1.11 | TC-001–039, NFR-009/010 | Kiểm thử tích hợp và trình bày. |

## 3. Cập nhật ma trận khi thay đổi

1. Từ BP hoặc BR, xác định UC, FR và AC chịu tác động.
2. Đổi TC, mã nguồn, schema/migration cùng thay đổi. Dùng cột thực thi để tìm assertion và hậu điều kiện.
3. Đưa kết quả chạy mới vào báo cáo theo phiên bản, môi trường và phạm vi thực thi.

## Sprint 2 · phân bổ và vận hành kho

[BP/UC/US/FR/AC trong SPEC-004](SPEC-004-warehouse-fulfillment.md) và [test case](../testing/test-cases-sprint-2.md). Kết quả thực thi được đối chiếu theo ID TC trên [báo cáo nghiệm thu](../testing/acceptance-report-sprint-2.md).

| BP | UC | US | FEAT / FR | AC | TC | Thực thi và điểm kiểm |
| --- | --- | --- | --- | --- | --- | --- |
| BP-007 | UC-013 | US-019 | FEAT-007 / FR-019 | AC-FR019-01 | TC-040 | [approveOrder](../../backend/src/modules/fulfillment/fulfillment.service.ts) và [TC-040](../../backend/test/warehouse-fulfillment.integration.test.cjs) |
| BP-007 | UC-013 | US-019 | FEAT-007 / FR-019 | AC-FR019-02 | TC-041, TC-042, TC-048 | [approveOrder](../../backend/src/modules/fulfillment/fulfillment.service.ts) và [TC-041/042/048](../../backend/test/warehouse-fulfillment.integration.test.cjs) |
| BP-008 | UC-014 | US-020, US-021 | FEAT-008 / FR-020 | AC-FR020-01 | TC-043 | [updateTask](../../backend/src/modules/fulfillment/fulfillment.service.ts) và [TC-043](../../backend/test/warehouse-fulfillment.integration.test.cjs) |
| BP-008 | UC-014 | US-021 | FEAT-008 / FR-021 | AC-FR021-01 | TC-044 | [updateTask](../../backend/src/modules/fulfillment/fulfillment.service.ts) và [TC-044](../../backend/test/warehouse-fulfillment.integration.test.cjs) |
| BP-007 | UC-015 | US-022 | FEAT-007 / FR-022 | AC-FR022-01 | TC-045 | [releaseOrderFulfillmentForCancellation](../../backend/src/modules/fulfillment/fulfillment-order-hooks.ts) và [TC-045](../../backend/test/warehouse-fulfillment.integration.test.cjs) |
| BP-008 | UC-014 | US-020, US-021 | FEAT-008 / FR-020 | AC-FR020-02 | TC-046 | [FulfillmentPage](../../frontend/src/features/fulfillment/FulfillmentPage.tsx), [JSDOM](../../frontend/test/fulfillment-ui.test.tsx) và [Chromium TC-046](../../scripts/test-sprint2-browser.py) |
| BP-007 | UC-013 | US-019 | FEAT-007 / FR-019 | AC-FR019-03 | TC-047 | [Nâng schema có dữ liệu cũ](../../backend/test/migration-upgrade.integration.test.cjs) |

## Sprint 3 · vận chuyển

[SPEC-005](SPEC-005-transport.md), [hợp đồng](SPEC-005-api-contract.md), [danh mục TC](../testing/test-cases-sprint-3.md). Mỗi mã TC dưới đây dẫn ngược tới AC qua cùng hàng. Trạng thái của các ca được cập nhật ở báo cáo nghiệm thu.

| BP | UC | US | FEAT / FR | AC | TC | Assertion / implementation |
| --- | --- | --- | --- | --- | --- | --- |
| BP-009 | UC-020 | US-023 | FEAT-010 / FR-030 | AC-FR030-01 | TC-060/061 | [API/DB resources](../../backend/test/transport.integration.test.cjs) |
| BP-009 | UC-020 | US-023 | FEAT-010 / FR-031 | AC-FR031-01, AC-FR031-02 | TC-062 | [API/DB resources](../../backend/test/transport.integration.test.cjs) |
| BP-009 | UC-021 | US-024 | FEAT-011 / FR-032 | AC-FR032-01 | TC-063 | [Kiểm tra lập chuyến](../../backend/test/transport.integration.test.cjs) |
| BP-009 | UC-021 | US-024 | FEAT-011 / FR-033 | AC-FR033-01 | TC-064/065 | [Kiểm tra tải và snapshot](../../backend/test/transport.integration.test.cjs) |
| BP-009 | UC-021 | US-024 | FEAT-011 / FR-034 | AC-FR034-01 | TC-066/067 | [Kiểm tra cạnh tranh lịch](../../backend/test/transport.integration.test.cjs) |
| BP-009 | UC-021 | US-024 | FEAT-011 / FR-035 | AC-FR035-01 | TC-068 | [Kiểm tra membership](../../backend/test/transport.integration.test.cjs) |
| BP-009 | UC-022 | US-025 | FEAT-011 / FR-036 | AC-FR036-01, AC-FR036-02 | TC-069/070 | [Version, READY và hủy](../../backend/test/transport.integration.test.cjs) |
| BP-010 | UC-023 | US-026 | FEAT-012 / FR-037 | AC-FR037-01 | TC-071 | [Phân quyền chuyến](../../backend/test/transport.integration.test.cjs) |
| BP-010 | UC-023 | US-026 | FEAT-012 / FR-037 | AC-FR037-02, AC-FR037-03 | TC-072 | [Khởi hành và chống trùng tài nguyên](../../backend/test/transport.integration.test.cjs) |
| BP-010 | UC-023 | US-026 | FEAT-012 / FR-037 | AC-FR037-04 | TC-058 | [OrdersService](../../backend/src/modules/orders/orders.service.ts), [metadata](../../backend/test/transport.integration.test.cjs) |
| BP-002/009 | UC-009/021 | FEAT-004-US-02 / US-024 | FR-013/032 | AC-QD01-01 | TC-103; TC-035/040/058 hồi quy | [OrdersService](../../backend/src/modules/orders/orders.service.ts), [CarrierShipmentService](../../backend/src/modules/transport/carrier-shipment.service.ts), [PostgreSQL test](../../backend/test/sprint3-orders.integration.test.cjs) |
| BP-010 | UC-023/024/025 | US-026/027/028 | FEAT-012 / FR-037 | AC-FR037-05 | TC-059 | [Chromium vận chuyển](../../scripts/test-sprint3-browser.py) |
| BP-010 | UC-024/025 | US-027 | FEAT-012 / FR-038 | AC-FR038-01 | TC-073 | [Kết quả từng dòng](../../backend/test/transport.integration.test.cjs) |
| BP-010 | UC-024/025 | US-027 | FEAT-012 / FR-038 | AC-FR038-02 | TC-074/075 | [Retry, tranh chấp và rollback](../../backend/test/transport.integration.test.cjs) |
| BP-010 | UC-024/025 | US-027 | FEAT-012 / FR-038 | AC-FR038-03 | TC-076 | [Hoàn tất có hàng chưa giao](../../backend/test/transport.integration.test.cjs) |
| BP-010 | UC-025 | US-028 | FEAT-012 / FR-039 | AC-FR039-01 | TC-077 | [Projection](../../backend/test/transport.integration.test.cjs) |
| BP-010 | UC-025 | US-028 | FEAT-012 / FR-039 | AC-FR039-02 | TC-078/079 | [Tổng giao và DB](../../backend/test/transport.integration.test.cjs) |

## Sprint 4 · kiểm soát ngoại lệ và báo cáo

Gate Sprint 3 đã đạt theo [acceptance-report-sprint-3.md](../testing/acceptance-report-sprint-3.md). Source/migration Sprint 4 nằm tại `backend/src/modules/control`, migration `20261201010000_sprint4_control`, `frontend/src/features/control` và các command Fulfillment/Transport được tái sử dụng. Đợt kiểm thử riêng trên PostgreSQL 16 ngày 30/11/2026 đạt **10/10 nhóm**, gồm scheduler, race ReturnReceipt khác key và hai approval recovery cạnh tranh. `TC-100` cũng đạt trên Chromium thật nối Vite → NestJS → PostgreSQL. Full Docker regression và kết quả chạy lại `TC-102` được chốt tại [acceptance-report-sprint-4.md](../testing/acceptance-report-sprint-4.md); không suy ra PASS từ việc test file tồn tại.

| Nhóm | AC / TC | Source và test thực tế | Trạng thái |
|---|---|---|---|
| Alert rules/lifecycle/scheduler | `AC-FR040-01..04`, `AC-FR041-01..02`; `TC-080..085`, `TC-101` | [AlertsService](../../backend/src/modules/control/alerts.service.ts), [alert/dashboard PostgreSQL test](../../backend/test/control-alerts-dashboard.integration.test.cjs) | `EXECUTED_PASS` |
| Ranking, replacement, trip reassignment | `AC-FR042-01..AC-FR045-02`; `TC-086..093` | [RecommendationsService](../../backend/src/modules/control/recommendations.service.ts), [recovery PostgreSQL test](../../backend/test/control-recovery.integration.test.cjs) | `EXECUTED_PASS` |
| Confirmed return và recovery | `AC-FR046-01..AC-FR047-01`; `TC-094..096` | [ReturnsService](../../backend/src/modules/control/returns.service.ts), [S4 migration](../../backend/prisma/migrations/20261201010000_sprint4_control/migration.sql), [recovery PostgreSQL test](../../backend/test/control-recovery.integration.test.cjs) | `EXECUTED_PASS` |
| Dashboard và metadata | `AC-FR048-01..02`, `AC-FR049-01`; `TC-097..099` | [DashboardService](../../backend/src/modules/control/dashboard.service.ts), [alert/dashboard PostgreSQL test](../../backend/test/control-alerts-dashboard.integration.test.cjs) | `EXECUTED_PASS` |
| UI tích hợp ba vai trò | `AC-FR048-03`; `TC-100` | [ControlPage](../../frontend/src/features/control/ControlPage.tsx), [Chromium script](../../scripts/test-sprint4-browser.py) | `EXECUTED_PASS` |
| Nâng cấp bảo toàn dữ liệu | `NFR-012`; `TC-102` | [migration test](../../backend/test/migration-upgrade.integration.test.cjs) | `IMPLEMENTED / EXECUTED_PASS` |

### Yêu cầu, tiêu chí nghiệm thu và kiểm thử

| BP | UC | Feature / User Story | FR / AC | TC | Thiết kế implementation SSOT | Trạng thái |
|---|---|---|---|---|---|---|
| `BP-011` | `UC-026` | `FEAT-013` / `US-029` | `FR-040` / `AC-FR040-01` | `TC-080`, `TC-081` | `AlertEvaluator` + rule catalog; Alert evidence đọc Task/Trip/Order/Delivery, không mutation source | Đã chạy PASS |
| `BP-011` | `UC-026` | `FEAT-013` / `US-029` | `FR-040` / `AC-FR040-02` | `TC-082` | Partial unique active alert + transactional upsert | Đã chạy PASS |
| `BP-011` | `UC-026` | `FEAT-013` / `US-029` | `FR-040` / `AC-FR040-03` | `TC-083` | Deadline evaluator dùng UTC instant, null không match | Đã chạy PASS |
| `BP-011` | `UC-026` | `FEAT-013` / `US-030` | `FR-041` / `AC-FR041-01` | `TC-084` | `AlertsController/Service` Coordinator-only, expected version, AuditLog | Đã chạy PASS |
| `BP-011` | `UC-026` | `FEAT-013` / `US-030` | `FR-041` / `AC-FR041-02` | `TC-085` | Alert occurrence history; resolve tách source workflow | Đã chạy PASS |
| `BP-012` | `UC-027` | `FEAT-014` / `US-031` | `FR-042` / `AC-FR042-01` | `TC-086` | `RecommendationEngine`, DB snapshot, canonical signature, no command dispatch khi generate | Đã chạy PASS |
| `BP-012` | `UC-027` | `FEAT-014` / `US-031` | `FR-042` / `AC-FR042-02` | `TC-087` | Allocation hard-gate + lexicographic rank theo `BR-041` | Đã chạy PASS |
| `BP-012` | `UC-027` | `FEAT-014` / `US-031` | `FR-043` / `AC-FR043-01` | `TC-088` | Trip hard-gate + lexicographic rank theo `BR-042` | Đã chạy PASS |
| `BP-012` | `UC-027` | `FEAT-014` / `US-031` | `FR-043` / `AC-FR043-02` | `TC-089` | `NO_FEASIBLE_OPTION` có constraint reasons, zero side effect | Đã chạy PASS |
| `BP-012` | `UC-028` | `FEAT-014` / `US-032` | `FR-044` / `AC-FR044-01` | `TC-090` | Lệnh applyAllocationReplacement trên RecommendationsService; release/reserve/task/movement/audit cùng transaction | Đã chạy PASS |
| `BP-012` | `UC-028` | `FEAT-014` / `US-032` | `FR-044` / `AC-FR044-02` | `TC-091` | Order→Allocation/Task→Inventory lock order; pre-issue/stale gate; rollback | Đã chạy PASS |
| `BP-012` | `UC-029` | `FEAT-014` / `US-033` | `FR-045` / `AC-FR045-01` | `TC-092` | Transport-owned reassign command; partial unique active membership; no inventory write | Đã chạy PASS |
| `BP-012` | `UC-029` | `FEAT-014` / `US-033` | `FR-045` / `AC-FR045-02` | `TC-093` | Pre-departure/stale/resource conflict gate, transaction lock | Đã chạy PASS |
| `BP-012` | `UC-030` | `FEAT-014` / `US-034` | `FR-046` / `AC-FR046-01` | `TC-094` | Return service scoped kho; InventoryMovement `RETURN`; physical receipt required | Đã chạy PASS |
| `BP-012` | `UC-030` | `FEAT-014` / `US-034` | `FR-046` / `AC-FR046-02` | `TC-095` | Outstanding formula, idempotency key, row locks, rollback | Đã chạy PASS |
| `BP-012` | `UC-030` | `FEAT-014` / `US-034` | `FR-047` / `AC-FR047-01` | `TC-096` | Recovery allocation lineage + returned-unused cap; dùng lại reserve/task/issue rules | Đã chạy PASS |
| `BP-013` | `UC-030` | `FEAT-015` / `US-035` | `FR-048` / `AC-FR048-01` | `TC-097` | Dashboard queries UTC `[from,to)`, numerator/denominator/value/unit, RBAC | Đã chạy PASS |
| `BP-013` | `UC-030` | `FEAT-015` / `US-035` | `FR-048` / `AC-FR048-02` | `TC-098` | Drill-down tới source IDs; không mutable KPI SSOT | Đã chạy PASS |
| `BP-013` | `UC-030` | `FEAT-015` / `US-035` | `FR-049` / `AC-FR049-01` | `TC-099` | Order manual validation/audit; CSV v1 compatibility; null/deadline projection/privacy | Đã chạy PASS |
| BP-011 | UC-026 | FEAT-013 / US-029 | FR-040 / AC-FR040-04 | TC-101 | [Scheduler thật](../../backend/test/control-alerts-dashboard.integration.test.cjs) | Đã chạy PASS |
| BP-013 | UC-030 | FEAT-015 / US-035 | FR-048 / AC-FR048-03 | TC-100 | [Chromium ba vai trò](../../scripts/test-sprint4-browser.py) | Đã chạy PASS |
| BP-013 | UC-030 | FEAT-015 / US-035 | NFR-012 / AC-FR049-01 | TC-102 | [Di trú giữ dữ liệu cũ](../../backend/test/migration-upgrade.integration.test.cjs) | Đã chạy PASS |

### Từ Test Case về yêu cầu

| TC | AC nguồn | Nhóm assertion bắt buộc | Kết quả thực thi |
|---|---|---|---|
| `TC-080` | `AC-FR040-01` | 7 rule, evidence, no PII, no source mutation | `EXECUTED_PASS` |
| `TC-081` | `AC-FR040-01` | False-positive/state/time boundary | `EXECUTED_PASS` |
| `TC-082` | `AC-FR040-02` | Parallel evaluator, active uniqueness, evidence refresh | `EXECUTED_PASS` |
| `TC-083` | `AC-FR040-03` | Null/UTC/offset boundary, no fabricated deadline | `EXECUTED_PASS` |
| `TC-084` | `AC-FR041-01` | RBAC, stale version, transitions, audit | `EXECUTED_PASS` |
| `TC-085` | `AC-FR041-02` | Resolve does not mutate source, recurrence history | `EXECUTED_PASS` |
| `TC-086` | `AC-FR042-01` | Reproducibility, no network, no side effect | `EXECUTED_PASS` |
| `TC-087` | `AC-FR042-02` | Allocation hard gates, rank tuple, tie-break | `EXECUTED_PASS` |
| `TC-088` | `AC-FR043-01` | Trip hard gates, rank tuple, tie-break | `EXECUTED_PASS` |
| `TC-089` | `AC-FR043-02` | No-option reasons and source unchanged | `EXECUTED_PASS` |
| `TC-090` | `AC-FR044-01` | Atomic release/replace/reserve, conservation, audit | `EXECUTED_PASS` |
| `TC-091` | `AC-FR044-02` | Stale/issued/race/fault rollback | `EXECUTED_PASS` |
| `TC-092` | `AC-FR045-01` | Atomic membership reassignment, no inventory write | `EXECUTED_PASS` |
| `TC-093` | `AC-FR045-02` | Post-departure/stale/start race | `EXECUTED_PASS` |
| `TC-094` | `AC-FR046-01` | Scope, physical receipt, RETURN movement | `EXECUTED_PASS` |
| `TC-095` | `AC-FR046-02` | Quantity boundary/idempotency/race/fault rollback | `EXECUTED_PASS` |
| `TC-096` | `AC-FR047-01` | Recovery lineage, cap, original immutability | `EXECUTED_PASS` |
| `TC-097` | `AC-FR048-01` | 8 metric formulas/window/zero/RBAC | `EXECUTED_PASS` |
| `TC-098` | `AC-FR048-02` | Drill-down/source reconciliation | `EXECUTED_PASS` |
| `TC-099` | `AC-FR049-01` | Manual metadata, CSV regression, privacy/completeness | `EXECUTED_PASS` |
| `TC-100` | `AC-FR048-03` | Chromium ba vai trò, xử lý ngoại lệ, recovery, ledger/KPI source | `EXECUTED_PASS` |
| `TC-101` | `AC-FR040-04` | Scheduler dùng server clock, system actor, không gọi manual evaluate | `EXECUTED_PASS` |
| `TC-102` | `NFR-012`, `AC-FR049-01` | Chuỗi migration giữ provenance/snapshot/số dư, không bịa dữ liệu | `EXECUTED_PASS` |

## Đối chiếu lộ trình SRS

| Mã lộ trình cũ | Đặc tả áp dụng |
| --- | --- |
| F04–F06 | FEAT-007/008 và FR-019–022 tại SPEC-004. Giữ hàng, phân bổ đa kho, tác vụ và hủy nguyên tử. |
| F07–F08 | FEAT-010–012 và FR-030–039 tại SPEC-005. Nguồn lực, lịch, chuyến và kết quả giao. |
| F09 | Quy tắc xử lý sai lệch Sprint 2, ngoại lệ giao nhận Sprint 3, FEAT-013/014 tại SPEC-006 cho cảnh báo và điều phối có duyệt. |
| F10 | FEAT-015 và FR-048/049 tại SPEC-006. Tám KPI và nguồn dữ liệu đối soát. |

Mã Story/AC của Sprint 1 giữ định dạng phân cấp v3 để bảo toàn liên kết đến audit và bài test cũ. Story và AC mới dùng `US-nnn` và `AC-FRnnn-nn`. Đọc [quy ước ID](README.md#quy-ước-id) và [danh mục User Story](user-stories.md).
