# Nghiệm thu Sprint 2 · phân bổ và vận hành kho

Ngày 30/11/2026. Nhánh `integration/sprint-1-review`, HEAD nền `3088b6f1d87c333cf3b22581a9e725cb9e660cd6` cùng thay đổi làm việc Sprint 1–2. Node 26.0.0, npm 11.12.1, PostgreSQL 16.14 loopback, Chromium 158.0.8127.37, NestJS và Vite. Migration chạy trên database test mới riêng. Fixture legacy được nâng cấp trong schema test riêng.

## Kết quả chạy

| Lệnh | Kết quả đã quan sát |
| --- | --- |
| `npm run setup`, `npm run build`, `npm run check`, `npm run lint` | Sinh Prisma Client, build frontend/backend, typecheck hai workspace và lint đạt. |
| `npx --no-install openspec validate --all --strict` | Các change Sprint 1–2 đạt, gồm `phan-bo-van-hanh-kho`. |
| `npm run test:sprint1` với API/Vite/DB thực | 44 backend unit + 20 PostgreSQL integration + 18 frontend test đạt, 0 fail/skip trong lượt hồi quy trước bổ sung TC-048. Smoke HTTP và rollback CSV cũng đạt. |
| `node --test backend/test/warehouse-fulfillment.integration.test.cjs` | 5 test đạt sau khi thêm TC-048, 0 fail/skip. TC-040–045 và TC-048 đạt trên PostgreSQL thật. |
| `node --test backend/test/migration-upgrade.integration.test.cjs` | TC-034/047 đạt khi áp dụng S2 trên baseline có dữ liệu. |
| `python3 scripts/test-sprint1-browser.py` và `python3 scripts/test-sprint2-browser.py` | TC-036/037 và TC-046 đạt trên Chromium nối API/DB thật. |

## Đối chiếu độc lập

Rà soát riêng của làn giao diện phát hiện thiếu assertion cho audit và phạm vi bộ lọc. Đã bổ sung xác nhận sự kiện assign, báo sai lệch, mở lại, ready, issue và hủy trong PostgreSQL/API. Bộ lọc danh sách trả mảng rỗng khi không có phần hàng trong phạm vi. Lệnh cụ thể ngoài quyền trả 404. Rà soát bổ sung phát hiện deactivation có thể xen vào lần duyệt tồn. TC-048 xác nhận API chờ khóa kho, đọc trạng thái mới và giữ nguyên tồn khi kho đã inactive.

| # | Tiêu chí | Đánh giá | Bằng chứng đã đối chiếu |
| --- | --- | --- | --- |
| 1 | Business Analysis | PASS | BP-007/008 giải thích đơn đa kho, giữ tồn, công việc và ảnh hưởng khi hủy trong SPEC-004. |
| 2 | Use Case | PASS | UC-013–015 có actor, kích hoạt, điều kiện, nhánh lỗi và hậu điều kiện. |
| 3 | User Story | PASS | US-019–022 dẫn tới các thao tác điều phối và nhân viên kho. |
| 4 | Feature và FR | PASS | FEAT-007/008 → FR-019–022 → hai giao diện theo vai trò và API. |
| 5 | Overlap và Dependency | PASS | BR-020–024 và ADR-01/02. Availability chỉ đọc, duyệt mới giữ, xuất trừ một lần, hủy trước xuất trả lượng giữ. |
| 6 | Decomposition | PASS | Mô hình Allocation/Item/Task, tích hợp đơn qua hook hủy, cập nhật theo transaction. |
| 7 | Specification | PASS | SPEC-004 có dữ liệu, trạng thái, lỗi và hợp đồng, mở rộng từ SPEC-003. OpenSpec strict đạt. |
| 8 | ID và Traceability | PASS | RTM liên kết 7 AC với TC-040–048 và code, đọc ngược theo ID. |
| 9 | Test Case | PASS | Lỗi input, contention tồn, inactive concurrent, audit rollback, phân quyền và nâng cấp có assertion trên DB; UI có JSDOM và Chromium. |
| 10 | Implementation và Testing | PASS | Các lượt thực thi ở trên xác nhận số dư, version, movement, task, audit và kết quả UI. |

Phạm vi đánh giá là Sprint 2 trên môi trường kiểm thử cục bộ. Chứng cứ đối chiếu ở [SPEC-004](../specs/SPEC-004-warehouse-fulfillment.md), [TC](test-cases-sprint-2.md), [RTM](../specs/traceability-matrix.md), [backend](../../backend/src/modules/fulfillment/fulfillment.service.ts), [API test](../../backend/test/warehouse-fulfillment.integration.test.cjs) và [Chromium](../../scripts/test-sprint2-browser.py).

## Kiểm tra bổ sung nhánh TV7 · 11/12/2026

| Lệnh | Kết quả đã quan sát |
| --- | --- |
| `npm run test:ui --workspace=@fulfillops/frontend` | 19 đạt, 0 lỗi, 1 bỏ qua; gồm UI TC-046 và bỏ gán kho cho nhân viên. |
| `npm run setup`, `npm run check`, `npm run lint` | Prisma Client được sinh; type-check frontend/backend và lint đạt. |
| `node --check backend/test/warehouse-fulfillment.integration.test.cjs`, `git diff --check` | Đạt. |
| `node --test backend/test/warehouse-fulfillment.integration.test.cjs` | Chưa chạy trong lượt này: thiếu cấu hình PostgreSQL test riêng (`AUTH_TEST_BASE_URL`, `AUTH_TEST_DATABASE_URL`, `FULFILLOPS_TEST_ALLOW_WRITES`). TC-043 có bổ sung kiểm tra API cấm bỏ gán khi còn tác vụ mở và cho phép bỏ gán sau khi xuất; cần chạy lại trên database test để xác nhận. |

## Mốc tích hợp Sprint 2 hiện hành · commit `535777a`

Đây là kết quả ghi ngay sau khi gộp thay đổi của TV6 và TV7 tại tag `sprint-2`.

| Hạng mục | Kết quả đã quan sát |
| --- | --- |
| TV6 · phân bổ | Đã gộp phần gợi ý dự thảo phân bổ vào `allocation-draft.ts`; giao diện chỉ cho chọn kho đang active, hiển thị phần còn thiếu và khóa duyệt khi tổng chưa khớp số đặt. |
| TV7 · nhân viên kho | Đã gộp thao tác bỏ gán kho bằng `warehouse_id: null`; API chặn `409 STAFF_HAS_ACTIVE_TASKS` khi còn tác vụ mở và ghi audit cho thao tác hợp lệ. |
| Kiểm tra tĩnh và build | `npm run check`, `npm run lint` và `npm run build` đạt sau khi gộp hai phần việc. |
| Kiểm thử frontend | API `4/4` đạt; UI `24/25` đạt và `1` bỏ qua. |
| Kiểm thử backend | Unit `51/51` đạt; auth `11/11` đạt. |
| Script browser | `python3 -m py_compile scripts/test-sprint2-browser.py` đạt. |

Lượt chạy này chỉ kiểm cú pháp script trình duyệt. Kết quả tích hợp PostgreSQL được bổ sung ở mục kế tiếp.

Các phần việc tương ứng có thể đối chiếu ở [phân bổ](../../frontend/src/features/fulfillment/allocation-draft.ts), [giao diện fulfillment](../../frontend/src/features/fulfillment/FulfillmentPage.tsx), [validator](../../backend/src/modules/fulfillment/fulfillment.validation.ts) và [test UI](../../frontend/test/fulfillment-ui.test.tsx).

## Kiểm chứng PostgreSQL cô lập cho mốc `535777a`

Đã chạy lại bộ `warehouse-fulfillment.integration.test.cjs` trên một database `fulfillops_test` tạm, áp dụng toàn bộ migration và seed trước khi chạy. API dùng cùng database tạm trên loopback.

| Bộ kiểm thử | Kết quả |
| --- | --- |
| `node --test backend/test/warehouse-fulfillment.integration.test.cjs` | **5/5 đạt, 0 lỗi, 0 bỏ qua**: TC-040, TC-041, TC-042, TC-043/044/045 và TC-048. |

Các ca xác nhận phân bổ đa kho, rollback khi lỗi, tranh chấp đồng thời, phân quyền, bỏ gán kho, xử lý chênh lệch, xuất một lần, trả lượng giữ khi hủy và khóa kho inactive. Kịch bản Playwright `test-sprint2-browser.py` chưa chạy lại ở lượt này.
