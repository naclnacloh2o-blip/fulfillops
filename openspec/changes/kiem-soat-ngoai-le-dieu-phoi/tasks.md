## 1. Gate và thiết kế

- [x] 1.1 Xác minh Sprint 3 có acceptance evidence TC-058..079 trên PostgreSQL và Chromium; không bắt đầu migration/code Sprint 4 nếu gate chưa đạt.
- [x] 1.2 Chốt schema additive, index/partial unique, state transition, API/error/type contract theo `SPEC-006` và `SPEC-006-api-contract`.
- [x] 1.3 Đặc tả TC-080..099 trước implementation và xây dựng fixture/assertion API/DB theo danh mục.

## 2. Alerts

- [x] 2.1 Triển khai migration/model/evaluator idempotent và rule catalog; chạy TC-080..083.
- [x] 2.2 Triển khai list/filter/acknowledge/resolve/audit theo version; chạy TC-084..085.

## 3. Recommendations và approval

- [x] 3.1 Triển khai deterministic candidate generation, hard constraints, rank components và no-option response; chạy TC-086..089.
- [x] 3.2 Triển khai pre-issue Allocation replacement qua fulfillment command, concurrency/rollback/audit; chạy TC-090..091.
- [x] 3.3 Triển khai pre-departure Trip reassignment qua transport command, membership constraint và no-inventory assertion; chạy TC-092..093.

## 4. Return và recovery

- [x] 4.1 Bổ sung movement `RETURN`, ReturnReceipt/idempotency/custody checks và UI kho; chạy TC-094..095.
- [x] 4.2 Triển khai recovery allocation có lineage và outstanding cap, không sửa Allocation issued; chạy TC-096.

## 5. Dashboard và metadata

- [x] 5.1 Triển khai metric queries, zero-denominator, drill-down và Coordinator UI; chạy TC-097..098.
- [x] 5.2 Xác minh manual phone/deadline, CSV v1 và legacy null/data completeness; chạy TC-099.

## 6. Tích hợp và nghiệm thu

- [x] 6.1 Chạy build, typecheck, lint, OpenSpec validate, unit/API/integration/concurrency/browser và full regression Sprint 1–4.
- [x] 6.2 Cập nhật RTM bằng source/migration/test result thực tế; không đánh dấu implemented/verified trước khi có bằng chứng.
- [x] 6.3 Audit độc lập Sprint 4 và luồng E2E S1→S4, ghi rõ môi trường, revision, lệnh và kết quả.
- [x] 6.4 Kiểm chứng scheduler TC-101, Chromium TC-100 và migration từ dữ liệu cũ TC-102.
