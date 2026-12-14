# Nghiệm thu Sprint 3 · vận chuyển và giao hàng

> Kết quả của phương án chuyến xe nội bộ trên phiên bản ghi bên dưới. Sprint 3 hiện hành có [phạm vi riêng](../phan-cong.md#sprint-3--chuẩn-hóa-và-hoàn-thiện), cần nghiệm thu theo mã nguồn tương ứng.

Ngày 30/11/2026. Cây làm việc nhánh `integration/sprint-1-review` trên HEAD nền `3088b6f1d87c333cf3b22581a9e725cb9e660cd6`. Node 26.0.0, npm 11.12.1, PostgreSQL 16.14 loopback, Chromium 158.0.8127.37. Migration và seed chạy trên database dùng một lần.

## Kiểm thử

- `npm run setup`, `npm run check`, `npm run build`, `npm run lint` và `npx --no-install openspec validate --all --strict` đạt trong quá trình kiểm chứng, bao gồm change `dieu-phoi-van-chuyen`.
- `node --test backend/test/transport.integration.test.cjs` có 5 nhóm đạt và 0 fail/skip trên schema đã migrate. Các nhóm thực thi TC-058 và TC-060–079.
- `python3 scripts/test-sprint3-browser.py` đạt TC-059. Điều phối viên lập xe/chuyến, tài xế ghi giao một phần rồi giao đủ, màn hình đơn đọc tiến độ đã giao đủ. Sổ tồn chỉ có INIT, RESERVE và DEDUCT trước chuyến.
- Kiểm thử PostgreSQL xác nhận stale version, đủ/quá tải theo gram, thiếu snapshot, sai kho/membership, lịch liền kề/trùng/đồng thời, phân quyền, delivery idempotency, rollback ở ghi result và audit, cùng bảo toàn tồn sau thành công/thất bại.

## Audit độc lập

Rà soát của làn tài liệu phát hiện mất dấu hàng khỏi audit khi hủy chuyến, thứ tự hai kết quả cùng millisecond, thiếu assertion rollback khi audit lỗi và rủi ro bản ghi giao sai lineage. Code hiện tại lưu ID lô trước/sau, dùng sequence từ version của chuyến dưới khóa, có guard SQL trên lineage, và test chặn lịch sử sửa/xóa. Lần chạy ban đầu cũng phát hiện NestJS mặc định trả 201 ở lệnh chuyển trạng thái. Các lệnh đã dùng 200 theo contract, giữ 201 cho tạo tài nguyên và ghi lần giao. Khi kiểm thử Chromium lần đầu với DB thử bản cũ, Prisma trả P2022 do schema và build khác phiên bản. Đã tạo database thử mới bằng chuỗi migration cuối để chạy lại.

| # | Tiêu chí | Đánh giá | Điểm kiểm |
| --- | --- | --- | --- |
| 1 | Business Analysis | PASS | BP-009/010 từ phần hàng ISSUED đến lịch, tải, giao thiếu và trách nhiệm người giao. |
| 2 | Use Case | PASS | UC-020–025 có actor, trigger, tiền điều kiện, luồng và kết quả sau thực hiện. |
| 3 | User Story | PASS | US-023–028 gồm điều phối nguồn lực, lập lịch, giao và xem tiến độ. |
| 4 | Feature và FR | PASS | FEAT-010–012 / FR-030–039 có API, UI và dữ liệu phù hợp. |
| 5 | Overlap và Dependency | PASS | BR-030–039 giữ đúng ranh giới trừ kho Sprint 2, không lặp vòng đời tiếp nhận đơn. |
| 6 | Decomposition | PASS | DriverProfile, Vehicle, Trip, TripAllocation và các delivery event có trách nhiệm riêng, tách validation và projection. |
| 7 | Specification | PASS | SPEC-005 và API supplement quy định lỗi, quyền, lịch, trạng thái, gram và ràng buộc nghiệp vụ. |
| 8 | ID và Traceability | PASS | RTM truy ngược từ nhóm TC-058–079 đến AC, UC/US và fixture. |
| 9 | Test Case | PASS | API/DB cover chính, biên, ngoại lệ, cạnh tranh, rollback, bảo vệ lịch sử và Chromium. |
| 10 | Implementation và Testing | PASS | S3 chạy thật với NestJS, Vite và PostgreSQL, gồm luồng phân vai và có hậu điều kiện SQL. |

Bằng chứng [SPEC](../specs/SPEC-005-transport.md), [API](../specs/SPEC-005-api-contract.md), [test catalog](test-cases-sprint-3.md), [RTM](../specs/traceability-matrix.md), [TransportService](../../backend/src/modules/transport/transport.service.ts), [migration](../../backend/prisma/migrations/20261130220000_sprint3_transport/migration.sql), [API tests](../../backend/test/transport.integration.test.cjs), [Chromium](../../scripts/test-sprint3-browser.py).
