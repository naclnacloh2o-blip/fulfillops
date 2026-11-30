# Báo cáo hoàn thiện và tái audit FulfillOps Sprint 1

**Ngày kiểm chứng 30/11/2026 · Baseline v3**

Bản audit đầu có **1 PASS và 9 PARTIAL**. Bản hoàn thiện được đánh giá theo 10 tiêu chí trong phạm vi Sprint 1. Nhánh làm việc là `integration/sprint-1-review`, HEAD nền `3088b6f1d87c333cf3b22581a9e725cb9e660cd6`, gồm các thay đổi đang có trong cây làm việc. Kết quả áp dụng cho cây làm việc được định danh ở cuối báo cáo. Dữ liệu thử đều giả lập. Migration chỉ được áp dụng lên DB kiểm thử riêng.

## 1. Khắc phục theo từng phát hiện

| Phát hiện trước audit | Quyết định và thay đổi | Bằng chứng |
| --- | --- | --- |
| SRS cũ khác Spec, ID và trạng thái mâu thuẫn | SRS nộp dùng baseline v3. Giữ ID lịch sử trong crosswalk và ghi căn cứ cho từng quyết định. Mỗi UC có actor, mục tiêu, trigger, tiền điều kiện, luồng chính/thay thế/lỗi và hậu điều kiện | [Bối cảnh nghiệp vụ trong repo](../business/business-context.md), [UC](../use-cases/use-case-catalog.md), [DEC-001–013](../business/decision-log-sprint-1.md), [RTM](../specs/traceability-matrix.md) |
| Catalog và tồn chỉ có API | Điều phối viên duy trì sản phẩm/kho và cập nhật tồn trên UI. Nhân viên kho đọc tồn theo cặp và phân biệt số 0 đã ghi nhận với UNKNOWN. Driver chỉ có trang đơn tối thiểu | [App](../../frontend/src/app/App.tsx), [CatalogInventoryPage](../../frontend/src/features/catalog/CatalogInventoryPage.tsx), TC-004/007–016/033/036 |
| Có version nhưng vẫn cho ghi đè tồn | Bắt buộc version trên cặp đang có. Cho phép 0 hoặc bỏ version khi chưa có bản ghi. UI đọc riêng cặp để tránh dùng dữ liệu cũ hoặc thiếu do phân trang. Ghi tồn và ledger trong một transaction | [InventoryService](../../backend/src/modules/inventory/inventory.service.ts), [TC-033/034](../../backend/test/release-acceptance.integration.test.cjs) |
| Không tra được mã lô và lịch sử | Tìm đơn theo mã lô và mở đúng lô sau import. Điều phối viên đọc audit đơn và biến động tồn theo trang. Audit sửa đơn lưu dữ liệu trước/sau và ghi cùng transaction. Hủy hỗ trợ lý do | [OrdersService](../../backend/src/modules/orders/orders.service.ts), [OrdersPage](../../frontend/src/features/orders/OrdersPage.tsx), [UI CSV](../../frontend/src/features/orders/OrderCsvImportPage.tsx), TC-034/035/037 |
| Vòng đời và lượng giữ có hai cách hiểu | DRAFT và CONFIRMED còn sửa được. CANCELLED chỉ đọc, vẫn xem availability để tham khảo. Kiểm tra dùng on-hand từng kho active, theo SHORTAGE → UNKNOWN → ENOUGH. Sửa qua UI gửi version để tránh ghi đè | [BR-004/005/007/010](../business/business-rules.md), [SPEC-003](../specs/SPEC-003-orders-csv-availability.md), TC-021–025/030/031/035/037 |
| CSV sai contract lỗi, thiếu bằng chứng rollback | Một file năm cột. Lỗi 422/409 trả tổng, số detail và cờ còn lỗi. Lỗi cú pháp xác định dòng vật lý. Sau tranh chấp unique, tra DB để chỉ đúng dòng trùng. DB lỗi bất ngờ trả 500 và rollback | [Parser](../../backend/src/modules/orders/csv-import.parser.ts), [Transaction nhập lô](../../backend/src/modules/orders/csv-order-import.ts), TC-026–029 |
| Nguồn đơn cũ bị suy đoán, thiếu số dư mở sổ | Migration bổ sung đặt MANUAL cũ thiếu bằng chứng về NULL. Giữ CSV_IMPORT đã ghi và MANUAL có sự kiện tạo đơn. Tồn đã có số dư nhưng chưa có ledger được mở sổ với actor NULL. Seed mới ghi INIT. Trigger chặn sửa, xóa và truncate lịch sử | [Migration hòa giải](../../backend/prisma/migrations/20261130160000_sprint1_reconcile_history/migration.sql), [Fixture nâng cấp](../../backend/test/migration-upgrade.integration.test.cjs), TC-034 |
| Logic snapshot/tổng tiền lặp, list tải mọi dòng | Dùng chung snapshot, phép nhân nguyên và ghi audit. Tách transaction import khỏi OrdersService. List đọc cột dẫn xuất, detail đọc snapshot. Giữ PK dòng cũ khi sửa. Trả số tiền dạng thập phân kể cả vượt ngưỡng ký pháp mũ của Decimal | [order-write](../../backend/src/modules/orders/order-write.ts), [Projection](../../backend/src/modules/orders/orders.projection.ts), TC-017/021/032/035 |
| Metadata và trường kỹ thuật chưa rõ phạm vi | Login lưu peer IP/UA và last_login_at cùng session. Kết nối Prisma dùng UTC sau khi test phát hiện lệch 7 giờ. Timestamp cũ giữ nguyên khi thiếu căn cứ. Phone, SLA, reservation và last-used có ranh giới trong DEC-002/008/009/013 | [AuthService](../../backend/src/modules/auth/auth.service.ts), [DatabaseService](../../backend/src/database/database.service.ts), TC-039 |
| NFR thiếu ngưỡng, TC chưa nối kết quả | 13 NFR có tiêu chí và cách đo. Health UI báo riêng trạng thái hai thành phần. Có runner nghiệp vụ và kịch bản Chrome. Kiểm tra dữ liệu sau thao tác và khi bị từ chối | [NFR](../non-functional-requirements.md), [Runner](../../scripts/test-sprint1.mjs), [Browser](../../scripts/test-sprint1-browser.py) |

## 2. Truy vết và kiểm tra tài liệu

Có **6 BP, 12 UC, 6 Feature, 15 Story, 18 FR, 13 NFR, 36 AC và 39 TC**. Kiểm tra tự động không phát hiện ID định nghĩa trùng trong mỗi danh mục. Cả 36 AC xuất hiện trong Spec, RTM và danh mục test. Cả 39 TC có mã trong test hoặc kịch bản thực thi. Truy từ kết quả chạy đến assertion, AC, nguồn nghiệp vụ và code tại [RTM](../specs/traceability-matrix.md). Phần 2 của RTM nối các ID SRS, test và WBS cũ sang v3.

Một TC có thể dựa trên nhiều mức kiểm tra. Số TC có mã không được cộng vào tổng test runner. Kịch bản PostgreSQL/HTTP kiểm cả mutation và hậu điều kiện DB. Unit test xác nhận vị trí lỗi đúng nếu unique conflict phát sinh sau preflight. Rollback khi lỗi ghi giữa chừng được kiểm trên PostgreSQL thật.

## 3. Kết quả thực thi và môi trường

- Host macOS 14.5 arm64, Node.js 26.0.0, npm 11.12.1, PostgreSQL 16.14, timezone server Asia/Ho_Chi_Minh. NestJS/Vite và DB riêng chạy qua loopback.
- Chrome headless 158.0.8127.37 qua Playwright. Kiểm thử ba vai trò bằng dữ liệu trong DB test.
- Docker Engine 29.2.0, Compose 5.0.2, Node 24.22.2-bookworm-slim, PostgreSQL 17.11-alpine. Project QA dùng cổng và volume riêng.

| Kiểm tra | Kết quả |
| --- | --- |
| npm run setup, check, lint, build | Exit 0. Prisma Client được sinh từ schema hiện tại. |
| OpenSpec validate --all --strict và Docker Compose config | 5/5 change qua. Cấu hình Compose hợp lệ. |
| Prisma migrate deploy và seed user/catalog | 3/3 migration trên DB sạch, 3 tài khoản demo. Chạy seed catalog lần nữa vẫn có 5 số dư và 5 movement DEMO_SEED. |
| npm run test:sprint1 | **74 qua, 0 lỗi, 0 skip**. Backend unit/service 44, integration 16, frontend 14. Kịch bản HTTP riêng qua TC-029 với lỗi ở đơn thứ hai và truy vấn DB xác nhận cả hai đơn bị rollback. |
| PLAYWRIGHT_CHANNEL=chrome python3 scripts/test-sprint1-browser.py | Tạo/sửa sản phẩm, tạo kho, tồn UNKNOWN → 0 → điều chỉnh, xem ledger. Tạo đơn thủ công, xác nhận và sửa. Nhập CSV, xem đúng lô, kiểm tra đáp ứng, hủy có lý do và xem lịch sử. Kiểm tra hạn chế UI của cả ba vai trò. |
| HTTPS loopback | Vite preview sau reverse proxy TLS cục bộ với chứng chỉ tự ký. Chrome kiểm cookie __Host-, Secure, SameSite=Lax, quyền đọc cookie CSRF và login → reload → logout. |
| Profile demo TC-038 | CSV 5.000 dòng qua HTTP + DB mất **3.837 ms** trên một lần đo. Availability **p95 2 ms** qua 30 GET tuần tự trên đơn hai sản phẩm và kho seed/fixture. Ngưỡng tương ứng 30 giây và 5 giây. Health healthy và unavailable đều qua assertion. |
| Nâng cấp dữ liệu | Fixture áp dụng chuỗi SQL trong schema thử riêng. Giữ PK, tổng nguyên lớn, số dư cũ và nguồn đã biết. Trường chưa biết về NULL. Ledger/audit từ chối UPDATE/DELETE. |
| Docker Compose trên macOS | Build mới, migrate/seed và đạt trạng thái healthy. Sau compose down/up, cả 5 số dư seed được giữ trong volume. Chạy lại 74 test, 0 lỗi, 0 skip, cộng rollback HTTP và Chrome xuyên ba container. CSV 5.000 dòng mất 4.425 ms. Availability p95 3 ms qua 30 request. |

Lệnh chạy và biến môi trường tại [README](../../README.md#chạy-nghiệm-thu-sprint-1). Runner dùng API/Vite đã dựng, AUTH_TEST_BASE_URL, AUTH_UI_REAL_BASE_URL, AUTH_TEST_DATABASE_URL và FULFILLOPS_TEST_ALLOW_WRITES=yes. Docker dùng compose build, up, migration và seed trong cùng project QA. Windows và benchmark tải production chưa được thực hiện. HTTPS loopback không chứng minh cấu hình TLS của môi trường triển khai thực.

## 4. Tái audit 10 tiêu chí

| # | Tiêu chí | Trước | Sau | Căn cứ |
| --- | --- | --- | --- | --- |
| 1 | Business Analysis | PASS | PASS | Bối cảnh, mục tiêu, sáu vấn đề, quan hệ nhân quả, đối tượng và ranh giới mô phỏng. [Business Problems](../business/business-problems.md) |
| 2 | Use Case | PARTIAL | PASS | 12 UC có điều kiện, luồng chính/thay thế/lỗi và hậu điều kiện. Tách cập nhật, xác nhận và hủy. [UC](../use-cases/use-case-catalog.md) |
| 3 | User Story | PARTIAL | PASS | Story gắn giá trị người sử dụng, gồm tra cứu catalog, xem sổ, đối soát đơn và trạng thái kết nối. [Các Spec](../README.md#1-cấu-trúc-tài-liệu-theo-quy-trình-phát-triển) |
| 4 | Feature & FR | PARTIAL | PASS | 18 FR có nguồn, tác nhân, UC và Spec. UI và API thực thi sáu nhóm feature. [FR](../functional-requirements.md), TC-035–038 |
| 5 | Overlap & Dependency | PARTIAL | PASS | Nguồn tồn chung, vòng đời, validation, snapshot, audit và ranh giới Sprint sau được hòa giải. [Overlap](../business/overlap-analysis.md) |
| 6 | Decomposition | PARTIAL | PASS | Luồng vòng đời riêng, parse CSV tách khỏi ghi lô, snapshot/audit dùng chung, ca quyền/biên/đồng thời có test riêng. [Transaction nhập lô](../../backend/src/modules/orders/csv-order-import.ts), [Logic ghi chung](../../backend/src/modules/orders/order-write.ts) |
| 7 | Specification | PARTIAL | PASS | Ba SPEC v3, 18 FR, 13 NFR, API, vòng đời và schema cùng quyết định. OpenSpec strict 5/5. [Mục lục](../README.md), [API](../thiet-ke-du-lieu-api.md) |
| 8 | ID & Traceability | PARTIAL | PASS | 36/36 AC nối TC có test thực thi, crosswalk cũ–mới và kết quả theo bản chạy. [RTM](../specs/traceability-matrix.md) |
| 9 | Test Case | PARTIAL | PASS | Ca đúng, sai, biên, RBAC, version, migration, rollback và browser. Có hậu kiểm DB. [TC](test-cases-sprint-1.md), [Integration](../../backend/test/release-acceptance.integration.test.cjs) |
| 10 | Implementation & Testing | PARTIAL | PASS | Build/typecheck/lint, PostgreSQL, REST, ba vai trò trên Chrome, TLS loopback và Compose macOS. Phạm vi là Sprint 1 local/demo. [Bộ chạy](../../scripts/test-sprint1.mjs) |

**Tổng trong phạm vi nghiệm thu Sprint 1 local/demo: 10 PASS, 0 PARTIAL, 0 FAIL, 0 UNVERIFIED.** Tương thích Windows, tải production và topology triển khai thật vẫn chưa được xác minh. Phần migrate dữ liệu thực tế cần dùng bản sao đã sao lưu nếu nhóm bàn giao trên DB cũ. Lượt thực hiện chưa merge hoặc publish nhánh.

## 5. Nhóm file bàn giao

- Hồ sơ bên ngoài: Bao_cao/FulfillOps_Business_SRS_Sprint1.md.
- Tài liệu trong repo: docs/README.md, docs/business/, docs/use-cases/, docs/specs/, catalog FR/NFR, thiết kế dữ liệu/API và hồ sơ Sprint. RTM, test catalog, báo cáo, các change OpenSpec liên quan và README.
- Database/backend: schema Prisma, migration hòa giải, seed catalog, database service, các module auth, health, inventory, orders và phần snapshot/ghi lô.
- Frontend: App, catalog, orders, shared API client và styles.
- Kiểm thử: backend/test/, frontend/test/, runner, kịch bản browser và npm scripts.

## 6. Định danh và danh mục file

Dấu vân tay SHA-256 của 159 file đầu vào trong cây làm việc và SRS nộp là
`28082d99bd681f451b86b1b5bb04512d7b8daec31a859f6694ec37c8b420e704`. Phép tính sắp đường dẫn theo thứ tự từ điển, nối lần lượt đường dẫn UTF-8, byte NUL và SHA-256 nhị phân của nội dung từng file. Danh sách lấy từ git ls-files gồm file tracked và file chưa ignore đang tồn tại, bỏ thư mục công cụ và chính báo cáo kết quả. SRS ngoài repo được thêm với đường dẫn tương đối tới root.

Danh sách dưới đây so bản nghiệm thu với HEAD nền và gồm các thay đổi đã có lúc bắt đầu audit. Mục vắng là báo cáo tích hợp cũ đã bị xóa trước lượt thực hiện.

| Trạng thái | File |
| --- | --- |
| Chỉnh ngoài repo | Hồ sơ nộp Sprint 1 tại `Bao_cao/FulfillOps_Business_SRS_Sprint1.md` trong thư mục đồ án. Đọc [baseline nghiệp vụ trong repo](../business/business-context.md). |
| Chỉnh | [.gitignore](../../.gitignore) |
| Chỉnh | [README.md](../../README.md) |
| Chỉnh | [backend/package.json](../../backend/package.json) |
| Thêm | [backend/prisma/migrations/20261129150000_production_audit_traceability/migration.sql](../../backend/prisma/migrations/20261129150000_production_audit_traceability/migration.sql) |
| Thêm | [backend/prisma/migrations/20261130160000_sprint1_reconcile_history/migration.sql](../../backend/prisma/migrations/20261130160000_sprint1_reconcile_history/migration.sql) |
| Chỉnh | [backend/prisma/schema.prisma](../../backend/prisma/schema.prisma) |
| Chỉnh | [backend/prisma/seed-catalog.ts](../../backend/prisma/seed-catalog.ts) |
| Chỉnh | [backend/src/database/database.service.ts](../../backend/src/database/database.service.ts) |
| Chỉnh | [backend/src/main.ts](../../backend/src/main.ts) |
| Chỉnh | [backend/src/modules/auth/api-error.ts](../../backend/src/modules/auth/api-error.ts) |
| Chỉnh | [backend/src/modules/auth/auth.controller.ts](../../backend/src/modules/auth/auth.controller.ts) |
| Chỉnh | [backend/src/modules/auth/auth.service.ts](../../backend/src/modules/auth/auth.service.ts) |
| Chỉnh | [backend/src/modules/health/health.controller.ts](../../backend/src/modules/health/health.controller.ts) |
| Chỉnh | [backend/src/modules/inventory/inventory.controller.ts](../../backend/src/modules/inventory/inventory.controller.ts) |
| Chỉnh | [backend/src/modules/inventory/inventory.service.ts](../../backend/src/modules/inventory/inventory.service.ts) |
| Chỉnh | [backend/src/modules/inventory/inventory.validation.ts](../../backend/src/modules/inventory/inventory.validation.ts) |
| Chỉnh | [backend/src/modules/orders/csv-import.parser.ts](../../backend/src/modules/orders/csv-import.parser.ts) |
| Thêm | [backend/src/modules/orders/csv-order-import.ts](../../backend/src/modules/orders/csv-order-import.ts) |
| Thêm | [backend/src/modules/orders/order-write.ts](../../backend/src/modules/orders/order-write.ts) |
| Chỉnh | [backend/src/modules/orders/orders.controller.ts](../../backend/src/modules/orders/orders.controller.ts) |
| Chỉnh | [backend/src/modules/orders/orders.projection.ts](../../backend/src/modules/orders/orders.projection.ts) |
| Chỉnh | [backend/src/modules/orders/orders.service.ts](../../backend/src/modules/orders/orders.service.ts) |
| Chỉnh | [backend/src/modules/orders/orders.types.ts](../../backend/src/modules/orders/orders.types.ts) |
| Chỉnh | [backend/src/modules/orders/orders.validation.ts](../../backend/src/modules/orders/orders.validation.ts) |
| Chỉnh | [backend/test/auth-api.integration.test.cjs](../../backend/test/auth-api.integration.test.cjs) |
| Chỉnh | [backend/test/auth-security.test.cjs](../../backend/test/auth-security.test.cjs) |
| Chỉnh | [backend/test/database.integration.test.cjs](../../backend/test/database.integration.test.cjs) |
| Chỉnh | [backend/test/inventory-concurrency.integration.test.cjs](../../backend/test/inventory-concurrency.integration.test.cjs) |
| Chỉnh | [backend/test/inventory.test.cjs](../../backend/test/inventory.test.cjs) |
| Thêm | [backend/test/migration-upgrade.integration.test.cjs](../../backend/test/migration-upgrade.integration.test.cjs) |
| Chỉnh | [backend/test/orders-product-concurrency.integration.test.cjs](../../backend/test/orders-product-concurrency.integration.test.cjs) |
| Chỉnh | [backend/test/orders.test.cjs](../../backend/test/orders.test.cjs) |
| Thêm | [backend/test/release-acceptance.integration.test.cjs](../../backend/test/release-acceptance.integration.test.cjs) |
| Chỉnh | [backend/test/sprint1-http.integration.cjs](../../backend/test/sprint1-http.integration.cjs) |
| Thêm | [docs/README.md](../README.md) |
| Vắng trong cây làm việc | `docs/bao-cao-tich-hop-sprint-1-20261116.md` |
| Thêm | [docs/business/business-context.md](../business/business-context.md) |
| Thêm | [docs/business/business-problems.md](../business/business-problems.md) |
| Thêm | [docs/business/business-rules.md](../business/business-rules.md) |
| Thêm | [docs/business/decision-log-sprint-1.md](../business/decision-log-sprint-1.md) |
| Thêm | [docs/business/overlap-analysis.md](../business/overlap-analysis.md) |
| Thêm | [docs/functional-requirements.md](../functional-requirements.md) |
| Chỉnh | [docs/giao-viec-tv3-sprint-1.md](../giao-viec-tv3-sprint-1.md) |
| Chỉnh | [docs/giao-viec-tv4-sprint-1.md](../giao-viec-tv4-sprint-1.md) |
| Chỉnh | [docs/giao-viec-tv5-sprint-1.md](../giao-viec-tv5-sprint-1.md) |
| Chỉnh | [docs/huong-dan-tv3-tv5-sprint-1.md](../huong-dan-tv3-tv5-sprint-1.md) |
| Chỉnh | [docs/kiem-thu-sprint-1.md](../kiem-thu-sprint-1.md) |
| Chỉnh | [docs/nghiep-vu-sprint-1.md](../nghiep-vu-sprint-1.md) |
| Thêm | [docs/non-functional-requirements.md](../non-functional-requirements.md) |
| Chỉnh | [docs/phan-cong.md](../phan-cong.md) |
| Thêm | [docs/specs/SPEC-001-authentication-rbac.md](../specs/SPEC-001-authentication-rbac.md) |
| Thêm | [docs/specs/SPEC-002-catalog-inventory.md](../specs/SPEC-002-catalog-inventory.md) |
| Thêm | [docs/specs/SPEC-003-orders-csv-availability.md](../specs/SPEC-003-orders-csv-availability.md) |
| Chỉnh | [docs/sprint-1.md](../sprint-1.md) |
| Thêm | [docs/testing/acceptance-report-sprint-1.md](acceptance-report-sprint-1.md) |
| Thêm | [docs/testing/test-cases-sprint-1.md](test-cases-sprint-1.md) |
| Chỉnh | [docs/thiet-ke-du-lieu-api.md](../thiet-ke-du-lieu-api.md) |
| Thêm | [Ma trận truy vết](../specs/traceability-matrix.md) |
| Thêm | [docs/use-cases/use-case-catalog.md](../use-cases/use-case-catalog.md) |
| Chỉnh | [frontend/package.json](../../frontend/package.json) |
| Chỉnh | [frontend/src/app/App.tsx](../../frontend/src/app/App.tsx) |
| Thêm | [frontend/src/features/catalog/CatalogInventoryPage.tsx](../../frontend/src/features/catalog/CatalogInventoryPage.tsx) |
| Thêm | [frontend/src/features/catalog/catalog-api.ts](../../frontend/src/features/catalog/catalog-api.ts) |
| Chỉnh | [frontend/src/features/orders/OrderCsvImportPage.tsx](../../frontend/src/features/orders/OrderCsvImportPage.tsx) |
| Chỉnh | [frontend/src/features/orders/OrdersPage.tsx](../../frontend/src/features/orders/OrdersPage.tsx) |
| Chỉnh | [frontend/src/features/orders/orders-api.ts](../../frontend/src/features/orders/orders-api.ts) |
| Chỉnh | [frontend/src/shared/api/client.ts](../../frontend/src/shared/api/client.ts) |
| Chỉnh | [frontend/src/styles.css](../../frontend/src/styles.css) |
| Chỉnh | [frontend/test/auth-ui.test.tsx](../../frontend/test/auth-ui.test.tsx) |
| Thêm | [frontend/test/catalog-inventory-ui.test.tsx](../../frontend/test/catalog-inventory-ui.test.tsx) |
| Thêm | [frontend/test/order-workflow-ui.test.tsx](../../frontend/test/order-workflow-ui.test.tsx) |
| Chỉnh | [frontend/test/orders-api.test.ts](../../frontend/test/orders-api.test.ts) |
| Chỉnh | [openspec/changes/don-hang-csv-kiem-tra-dap-ung/design.md](../../openspec/changes/don-hang-csv-kiem-tra-dap-ung/design.md) |
| Chỉnh | [openspec/changes/don-hang-csv-kiem-tra-dap-ung/proposal.md](../../openspec/changes/don-hang-csv-kiem-tra-dap-ung/proposal.md) |
| Chỉnh | [openspec/changes/don-hang-csv-kiem-tra-dap-ung/specs/nhap-don-hang-csv/spec.md](../../openspec/changes/don-hang-csv-kiem-tra-dap-ung/specs/nhap-don-hang-csv/spec.md) |
| Chỉnh | [openspec/changes/don-hang-csv-kiem-tra-dap-ung/specs/quan-ly-don-hang/spec.md](../../openspec/changes/don-hang-csv-kiem-tra-dap-ung/specs/quan-ly-don-hang/spec.md) |
| Chỉnh | [openspec/changes/don-hang-csv-kiem-tra-dap-ung/tasks.md](../../openspec/changes/don-hang-csv-kiem-tra-dap-ung/tasks.md) |
| Chỉnh | [openspec/changes/quan-ly-san-pham-kho-ton/specs/danh-muc-san-pham-kho/spec.md](../../openspec/changes/quan-ly-san-pham-kho-ton/specs/danh-muc-san-pham-kho/spec.md) |
| Chỉnh | [openspec/changes/quan-ly-san-pham-kho-ton/specs/ton-kho-hien-tai/spec.md](../../openspec/changes/quan-ly-san-pham-kho-ton/specs/ton-kho-hien-tai/spec.md) |
| Chỉnh | [openspec/changes/quan-ly-san-pham-kho-ton/tasks.md](../../openspec/changes/quan-ly-san-pham-kho-ton/tasks.md) |
| Chỉnh | [openspec/changes/xac-thuc-phan-quyen-co-ban/specs/xac-thuc-phan-quyen/spec.md](../../openspec/changes/xac-thuc-phan-quyen-co-ban/specs/xac-thuc-phan-quyen/spec.md) |
| Chỉnh | [openspec/changes/xac-thuc-phan-quyen-co-ban/tasks.md](../../openspec/changes/xac-thuc-phan-quyen-co-ban/tasks.md) |
| Chỉnh | [package.json](../../package.json) |
| Thêm | [scripts/test-sprint1-browser.py](../../scripts/test-sprint1-browser.py) |
| Thêm | [scripts/test-sprint1.mjs](../../scripts/test-sprint1.mjs) |
