# Bàn giao và tái audit tích hợp FulfillOps Sprint 1–4

**30/11/2026 · 10/10 tiêu chí đạt trong nghiệm thu nội bộ.**

FulfillOps đã chạy chuỗi tiếp nhận đơn, phân bổ đa kho, giữ hàng, xuất, vận chuyển, xử lý giao thiếu/thất bại, xác nhận hàng trả, duyệt giao lại và báo cáo. Mỗi Sprint có cổng kiểm thử và rà soát trước bước triển khai Sprint tiếp theo.

## 1. Trước và sau

| Phạm vi | Trước | Sau |
| --- | --- | --- |
| Sprint 1 | Audit đầu có 1 PASS và 9 PARTIAL. Thiếu UI danh mục/tồn, truy vết batch, điều kiện vòng đời, hậu kiểm database và đồng bộ Spec. | Baseline v3 có 10 PASS, danh mục và lịch sử UI, CSV nguyên tử, optimistic version, migration chứng minh provenance. [Audit Sprint 1](testing/acceptance-report-sprint-1.md) |
| Sprint 2 | Lộ trình có phân bổ/kho. Chưa có nghiệp vụ giữ, phân công và xuất đã kiểm thử. | Phân bổ nhiều kho, phân quyền theo kho và assignee, tác vụ BLOCKED, hủy/trả, xuất một lần. [Nghiệm thu Sprint 2](testing/acceptance-report-sprint-2.md) |
| Sprint 3 | Vai trò DRIVER đã xác thực. Chưa có nguồn lực chuyến, lịch/tải và kết quả giao. | Xe, tài xế, chuyến cùng kho, lịch nửa mở, tải từ snapshot, giao đủ/một phần/thất bại, tiến độ đơn. [Nghiệm thu Sprint 3](testing/acceptance-report-sprint-3.md) |
| Sprint 4 | Phạm vi ngoại lệ ở lộ trình, thiếu contract, thao tác và chứng cứ. | Bảy rule cảnh báo, ứng viên xếp hạng xác định, duyệt đổi kho/chuyến, xác nhận trả vật lý, giao lại và tám KPI. [Nghiệm thu Sprint 4](testing/acceptance-report-sprint-4.md) |

## 2. Quyết định nghiệp vụ

| Quyết định | Căn cứ và tác động |
| --- | --- |
| Từ Sprint 2, availability lấy tồn ròng. | Tránh đếm phần đã hứa cho đơn khác. Giữ và trả giữ không thay on-hand. Xuất trừ cả on-hand và reserved đúng một lần. |
| Khóa sửa đơn sau phân bổ, hủy trước xuất trong cùng giao dịch kho. | Snapshot và kế hoạch giữ phải khớp. Sau khi xuất, chuyến và quy trình ngoại lệ quản lý phần hàng vật lý. |
| Tác vụ mở ngăn điều chuyển nhân viên khỏi kho. | Để tác vụ vẫn có người có quyền xử lý. Lịch sử giữ actor và dữ liệu trước/sau. |
| Tiến độ xử lý là phép chiếu từ quy trình kho và giao. | Một đơn có thể cùng lúc có nhiều phần đang soạn hoặc đi giao. Đơn chỉ DELIVERED khi mỗi dòng nhận đủ số. |
| Dùng gram nguyên từ snapshot, khoảng lịch nửa mở, một xe/tài xế đang giao tại một thời điểm. | Tính đúng biên tải và lịch. Tồn đã được trừ trước khi chuyến chạy. |
| Điện thoại/hẹn giao nullable, nhập qua đơn thủ công. | Để tài xế được gán có thông tin cần thiết. CSV v1 giữ năm cột. Dữ liệu cũ thiếu bằng chứng tiếp tục null. |
| Xếp hạng xác định, phê duyệt rồi kiểm tra lại nguồn. | Giải thích theo thành phần điểm và tie-break. Kết quả cũ có thể bị từ chối. SPEC-006 mô tả tập ứng viên và giới hạn. |
| Chỉ receipt vật lý tăng tồn, giao lại tạo allocation có nguồn. | Bảo toàn tồn đang do xe giữ. Phiếu trả, lượng đã dùng lại và ledger có lịch sử. |
| KPI dùng cửa sổ UTC nửa mở và dữ liệu nguồn. | Người xem truy ID tham gia. Mẫu số rỗng của tỷ lệ/thời lượng trả null. |

Đây là giả định nghiệp vụ và thiết kế dựa trên SRS gốc và dữ liệu hiện có. Xem [Decision Log Sprint 1](business/decision-log-sprint-1.md), [nghiệp vụ sản phẩm](business/business-product.md), [kiến trúc](architecture-fulfillment.md) và [truy vết F04–F10](traceability-matrix.md).

## 3. Mã nguồn, dữ liệu và hồ sơ

| Phần | Tệp và phạm vi thay đổi |
| --- | --- |
| Phân tích, UC, Story, quy tắc | [Mục lục](README.md), [business-product](business/business-product.md), [kiến trúc và quyết định](architecture-fulfillment.md), [FR](functional-requirements.md), [NFR](non-functional-requirements.md) và SPEC-001–006. |
| Truy vết và kiểm thử | [RTM tích hợp](traceability-matrix.md), [RTM Sprint 4](testing/traceability-sprint-4.md), danh mục TC, báo cáo mỗi Sprint, [demo](demo-sprint-1-4.md). Có 83 AC tường minh và 93 ID TC. |
| Backend | [AppModule](../backend/src/app.module.ts), [parser](../backend/src/main.ts), [fulfillment](../backend/src/modules/fulfillment/fulfillment.service.ts), [transport](../backend/src/modules/transport/transport.service.ts), [control](../backend/src/modules/control/control.module.ts), [OrdersService](../backend/src/modules/orders/orders.service.ts) và DTO/validation/projection. |
| Database | [Prisma schema](../backend/prisma/schema.prisma), [Sprint 2](../backend/prisma/migrations/20261130200000_sprint2_warehouse_fulfillment/migration.sql), [Sprint 3](../backend/prisma/migrations/20261130220000_sprint3_transport/migration.sql), [Sprint 4](../backend/prisma/migrations/20261201010000_sprint4_control/migration.sql). Thêm bảng/cột/khóa ngoại, khóa duy nhất theo điều kiện và lịch sử append-only. |
| Frontend | [App](../frontend/src/app/App.tsx), [OrdersPage](../frontend/src/features/orders/OrdersPage.tsx), [FulfillmentPage](../frontend/src/features/fulfillment/FulfillmentPage.tsx), [TransportPage](../frontend/src/features/transport/TransportPage.tsx), [ControlPage](../frontend/src/features/control/ControlPage.tsx), API client, CSS và test thành phần. |
| Kịch bản và lệnh | [README](../README.md), [runner phát hành](../scripts/test-sprint1.mjs), scripts/test-sprint1–4-browser.py, backend/test và frontend/test. Lệnh git status --short --untracked-files=all liệt kê tệp của cây làm việc. |

## 4. Bằng chứng kiểm thử cuối

Nhánh integration/sprint-1-review, HEAD nền 3088b6f1d87c333cf3b22581a9e725cb9e660cd6 cùng thay đổi cây làm việc. SHA-256 852b852201ff43317af3141cae94d9a56fac220cbf9fbe06593e8f0efe26d0cf gom đường dẫn và digest của 138 tệp runtime/test theo thứ tự đường dẫn. Môi trường kiểm có Node 26.0.0, npm 11.12.1, PostgreSQL 16.14 cục bộ, Docker Node 24.22.2/PostgreSQL 17.11, Chromium 158.0.8127.37, Playwright 1.58.0 và Python 3.14.0 trên macOS.

```bash
npm run setup
npm run build
npm run check
npm run lint
npx --no-install prisma validate --schema backend/prisma/schema.prisma
npx --no-install openspec validate --all --strict
npm run prisma:migrate:deploy --workspace=@fulfillops/backend
npm run prisma:seed --workspace=@fulfillops/backend
npm run test:release
python3 scripts/test-sprint1-browser.py
python3 scripts/test-sprint2-browser.py
python3 scripts/test-sprint3-browser.py
python3 scripts/test-sprint4-browser.py
```

Các lệnh migrate/seed và test dùng database thử theo [hướng dẫn chạy](../README.md#kiểm-thử-phát-hành). Docker dùng Compose project và cổng loopback riêng, NestJS đã biên dịch và Vite proxy cùng một PostgreSQL. Lượt Docker chạy thêm npm run prisma:seed:catalog --workspace=@fulfillops/backend.

| Hạng mục | PostgreSQL 16.14 | Docker PostgreSQL 17.11 |
| --- | ---: | ---: |
| Backend unit | 47 PASS | 47 PASS |
| API/DB integration | 36 PASS | 36 PASS |
| Frontend API, JSDOM và real API | 26 PASS | 26 PASS |
| Tổng | **109 PASS, 0 FAIL, 0 skip** | **109 PASS, 0 FAIL, 0 skip** |
| Smoke HTTP, TC-029 rollback CSV | PASS | PASS |
| Chromium TC-036/037, TC-046, TC-059, TC-100 | PASS | PASS |
| TC-102 nâng từ dữ liệu S1 | PASS | PASS |
| CSV 5.000 dòng | 2.458 ms | 4.248 ms |
| Availability p95 trong fixture | 2 ms | 3 ms |
| Exit code | 0 | 0 |

Build/typecheck/lint/Prisma đạt và OpenSpec strict 8/8. TC-100 kiểm một đơn từ hai kho qua sai lệch, cảnh báo, đổi nguồn, giao một phần, xác nhận hàng về kho, giao lại, đủ số và đối soát từ KPI. Các TC-041/048/067/075/091/095/096 dùng PostgreSQL kiểm rollback, row lock, idempotency và cạnh tranh. Sprint 1 còn có bằng chứng HTTPS/cookie trong [báo cáo Sprint 1](testing/acceptance-report-sprint-1.md).

## 5. Tái audit 10 tiêu chí

Rà soát độc lập xác định các khoảng trống về audit membership khi hủy chuyến, thứ tự kết quả giao cùng thời điểm, guard dòng giao, cạnh tranh hàng trả và trạng thái tài liệu trước nghiệm thu. Đã kiểm tra lại qua TC-069/070/075/095/096/102, hồi quy cuối và đồng bộ RTM.

| # | Tiêu chí | S1 | S2 | S3 | S4 | Tích hợp | Điểm kiểm |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Business Analysis | PASS | PASS | PASS | PASS | PASS | BP-001–013, mục tiêu, actor và phụ thuộc xuyên luồng. |
| 2 | Use Case | PASS | PASS | PASS | PASS | PASS | Catalog S1 và UC-013–030 tại SPEC-004–006. |
| 3 | User Story | PASS | PASS | PASS | PASS | PASS | Giá trị cho điều phối, kho và tài xế nối tới FR/AC. |
| 4 | Feature và FR | PASS | PASS | PASS | PASS | PASS | Đơn, kho, chuyến, ngoại lệ và báo cáo có UI/API thật. |
| 5 | Overlap và Dependency | PASS | PASS | PASS | PASS | PASS | Tồn giữ/trả/trừ, custody và tiến độ có nguồn dữ liệu xác định. |
| 6 | Decomposition | PASS | PASS | PASS | PASS | PASS | Module và biên giao dịch theo trách nhiệm, dữ liệu nối bằng FK. |
| 7 | Specification | PASS | PASS | PASS | PASS | PASS | SPEC-001–006, hợp đồng, decision log, migration và OpenSpec. |
| 8 | ID và Traceability | PASS | PASS | PASS | PASS | PASS | BP → UC → US → FEAT/FR → AC → TC → code → kết quả và chiều ngược. |
| 9 | Test Case | PASS | PASS | PASS | PASS | PASS | Luồng chính, phân quyền, biên, cạnh tranh, rollback, migration, bảo toàn tồn. |
| 10 | Implementation và Testing | PASS | PASS | PASS | PASS | PASS | Hai PostgreSQL thật, 109 test mỗi môi trường và Chromium xuyên Sprint. |

**Từng Sprint và toàn bản tích hợp đạt 10 PASS, 0 PARTIAL, 0 FAIL, 0 UNVERIFIED trong phạm vi đã kiểm chứng.** Có thể dùng làm bản demo và bàn giao đồ án theo rubric đã cung cấp. Windows, dữ liệu sản xuất và tải lưu lượng thực chưa được kiểm thử. Trình bày các quyết định nghiệp vụ bổ sung như giả định thiết kế trong buổi bảo vệ. [Kịch bản demo](demo-sprint-1-4.md)
