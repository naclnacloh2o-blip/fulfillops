# Nghiệm thu Sprint 4 · kiểm soát ngoại lệ và báo cáo

Ngày 30/11/2026. Sprint 4 bắt đầu sau [cổng nghiệm thu Sprint 3](acceptance-report-sprint-3.md). Bản cuối là cây làm việc nhánh integration/sprint-1-review trên HEAD nền 3088b6f1d87c333cf3b22581a9e725cb9e660cd6. SHA-256 của 138 tệp runtime/test là 852b852201ff43317af3141cae94d9a56fac220cbf9fbe06593e8f0efe26d0cf.

## Môi trường và kết quả thực thi

| Lệnh hoặc kịch bản | Kết quả |
| --- | --- |
| npm run setup, npm run build, npm run check, npm run lint | Exit 0. Prisma Client 7.10.1, TypeScript backend/frontend, Vite production build và ESLint. |
| npx --no-install prisma validate --schema backend/prisma/schema.prisma | Schema hợp lệ. |
| npx --no-install openspec validate --all --strict | 8 change đạt, 0 lỗi. |
| node --test --test-concurrency=1 backend/test/control-alerts-dashboard.integration.test.cjs backend/test/control-recovery.integration.test.cjs | 10 nhóm đạt trên PostgreSQL thật, gồm TC-080–099 và TC-101. |
| npm run test:release với PostgreSQL 16.14 | 47 unit backend + 36 tích hợp API/DB + 26 frontend = 109 đạt, 0 lỗi, 0 bỏ qua. Smoke HTTP độc lập cũng đạt. |
| npm run test:release với Docker PostgreSQL 17.11 và backend Node 24.22.2 | Cùng 109 đạt, 0 lỗi, 0 bỏ qua. Seed auth/catalog và sáu migration thành công từ database Docker rỗng. |
| python3 scripts/test-sprint4-browser.py | TC-100 đạt trên cả hai môi trường. Chromium 158.0.8127.37, Playwright 1.58.0, Python 3.14.0. |
| TC-034/047/102 trong migration-upgrade.integration.test.cjs | Đạt trên cả hai môi trường. Kiểm tra nâng từ baseline cũ có dữ liệu, snapshot, nguồn đơn, số dư, lịch sử mở sổ và bảng giao nhận mới. |

Runner dùng PostgreSQL loopback riêng, Origin/CSRF thực tế, dữ liệu nhân tạo và ba vai trò thật trong ứng dụng. Tắt timer trên tiến trình chính của runner để định thời fixture. TC-101 khởi động một tiến trình riêng, dùng timer thật và xác nhận audit mở cảnh báo có actor hệ thống. Log tóm tắt và lệnh tái chạy tại [bàn giao](../ban-giao-sprint-1-4.md).

## Phát hiện trong tái audit và thay đổi

- Alert upsert ban đầu lỗi tham số PostgreSQL text/varchar. Truy vấn đã ép kiểu rõ và TC-082 chạy hai lần đánh giá song song, kiểm một occurrence active và giữ thời điểm mở.
- Chữ ký phương án giữ bản đầy đủ để giải thích. Unique index dùng SHA-256 cố định thay vì toàn bộ chuỗi dài. Ứng viên phân bổ kiểm tồn ròng theo SKU, tính lại lượng giữ của chính đơn khi thay phương án và bỏ kho có tác vụ đang chặn của đơn.
- Hai yêu cầu trả hàng cùng key đọc cùng một receipt. Hai key khác nhau tranh cùng số chưa giao, hoặc hai phê duyệt tranh cùng phiếu trả, chỉ ghi số lượng được phép. TC-095/096 đọc số dư và movement sau giao dịch.
- Lô đã xuất giữ lịch sử khi dời chuyến. TC-092 kiểm membership bị gỡ và membership mới, chuyến nguồn bị hủy sau khi trống, tải chuyến nhận cập nhật và không thay tồn.
- Dashboard có tám công thức dùng chung nguồn nghiệp vụ. TC-097/098 đối soát cửa sổ UTC, biên đóng/mở, mẫu số, null và danh sách ID nguồn.

## Đánh giá cuối

| # | Tiêu chí | Kết quả | Bằng chứng |
| --- | --- | --- | --- |
| 1 | Business Analysis | PASS | BP-011–013, mục tiêu phát hiện sớm, điều phối có trách nhiệm và đối soát KPI. [Nghiệp vụ](../business/business-product.md) |
| 2 | Use Case | PASS | UC-026–030 gồm giám sát, gợi ý, phê duyệt đổi nguồn/chuyến, nhận trả và đối soát. [SPEC-006](../specs/SPEC-006-exceptions-control.md) |
| 3 | User Story | PASS | US-029–035 nối actor, nhu cầu và giá trị đến AC-FR040–049. [RTM](traceability-sprint-4.md) |
| 4 | Feature và FR | PASS | FEAT-013–015 và FR-040–049 chạy qua giao diện và API. [ControlPage](../../frontend/src/features/control/ControlPage.tsx) |
| 5 | Overlap và Dependency | PASS | Alert đọc dữ liệu nguồn, phê duyệt kiểm quy tắc kho/chuyến, custody thay đổi khi xác nhận hàng về. [Kiến trúc](../architecture-fulfillment.md) |
| 6 | Decomposition | PASS | Tách cảnh báo, xếp hạng/duyệt, nhận trả, KPI và validation. [ControlModule](../../backend/src/modules/control/control.module.ts) |
| 7 | Specification | PASS | SPEC-006 có vòng đời, actor, dữ liệu, quy tắc, lỗi, API, AC và OpenSpec strict đạt. [Hợp đồng](../specs/SPEC-006-api-contract.md) |
| 8 | ID và Traceability | PASS | 21 AC nối tới TC-080–102, code, migration và kết quả ở hai chiều. [RTM](traceability-sprint-4.md) |
| 9 | Test Case | PASS | Biên, quyền, fault injection, cạnh tranh, scheduler, migration và UI thật. [TC](test-cases-sprint-4.md) |
| 10 | Implementation và Testing | PASS | PG16, Docker PG17, 109 test mỗi môi trường, TC-100 và TC-102 đạt. [Bàn giao](../ban-giao-sprint-1-4.md) |

**Tổng Sprint 4 đạt 10 PASS, 0 PARTIAL, 0 FAIL, 0 UNVERIFIED trong phạm vi nghiệm thu nội bộ.**
