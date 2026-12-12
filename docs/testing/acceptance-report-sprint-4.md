# Nghiệm thu Sprint 4 và tái audit bản tích hợp Sprint 1–4

> Kết quả kiểm thử lưu theo phương án điều hành trước đây. Xem [kế hoạch ba sprint](../phan-cong.md) và [báo cáo Sprint 2](acceptance-report-sprint-2.md) để đối chiếu mốc hiện hành.

Ngày chốt bằng chứng 30/11/2026. Sprint 4 bắt đầu sau [cổng nghiệm thu Sprint 3](acceptance-report-sprint-3.md). Báo cáo này đồng thời giữ bằng chứng nghiệm thu Sprint 4 và kết quả tái audit bản tích hợp để tránh duy trì thêm một tài liệu bàn giao trùng nội dung.

## Phạm vi và nguồn gốc bằng chứng

Bản nghiệm thu ban đầu được chạy trên nhánh `integration/sprint-1-review` với HEAD nền `3088b6f1d87c333cf3b22581a9e725cb9e660cd6`. SHA-256 lịch sử `852b852201ff43317af3141cae94d9a56fac220cbf9fbe06593e8f0efe26d0cf` được tạo từ đường dẫn và digest của 138 tệp runtime/test theo thứ tự đường dẫn. Hai giá trị này nhận diện đúng cây nguồn đã sinh kết quả bên dưới, không thay thế revision hiện tại của repository.

| Phạm vi | Trước khi hoàn thiện | Trạng thái tại lần nghiệm thu |
| --- | --- | --- |
| Sprint 1 | Audit đầu có 1 PASS và 9 PARTIAL. Thiếu UI danh mục và tồn kho, truy vết batch, điều kiện vòng đời, hậu kiểm database và đồng bộ đặc tả. | Baseline v3 đạt 10 PASS. Có giao diện danh mục và lịch sử, CSV nguyên tử, optimistic version và migration có kiểm chứng provenance. [Báo cáo Sprint 1](acceptance-report-sprint-1.md) |
| Sprint 2 | Lộ trình đã nêu phân bổ và xử lý kho nhưng chưa có bằng chứng cho giữ hàng, phân công và xuất kho. | Có phân bổ nhiều kho, quyền theo kho và assignee, tác vụ BLOCKED, hủy và trả giữ, xuất đúng một lần. [Báo cáo Sprint 2](acceptance-report-sprint-2.md) |
| Sprint 3 | Vai trò DRIVER đã tồn tại nhưng chưa có nguồn lực, lịch, tải chuyến và kết quả giao hàng. | Có xe, tài xế, chuyến cùng kho, lịch nửa mở, tải từ snapshot, giao đủ, giao một phần, giao thất bại và tiến độ đơn. [Báo cáo Sprint 3](acceptance-report-sprint-3.md) |
| Sprint 4 | Phạm vi ngoại lệ mới nằm trong lộ trình, chưa có hợp đồng, thao tác và bằng chứng thực thi. | Có bảy quy tắc cảnh báo, xếp hạng ứng viên xác định, duyệt đổi kho hoặc chuyến, xác nhận trả vật lý, giao lại và tám KPI. |

Nguồn yêu cầu và quyết định nằm tại [nghiệp vụ sản phẩm](../business/business-product.md), [kiến trúc và quyết định](../architecture-fulfillment.md), [Decision Log Sprint 1](../business/decision-log-sprint-1.md), SPEC-001–006 trong thư mục `docs/specs`, RTM tích hợp và RTM theo Sprint. Tại lần chốt có 83 Acceptance Criteria tường minh và 93 ID Test Case.

## Môi trường và kết quả thực thi

Môi trường local đã ghi nhận Node 26.0.0, npm 11.12.1, PostgreSQL 16.14 và macOS. Môi trường đối chứng dùng Docker Node 24.22.2 với PostgreSQL 17.11.

| Lệnh hoặc kịch bản | Kết quả đã ghi nhận |
| --- | --- |
| `npm run setup`, `npm run build`, `npm run check`, `npm run lint` | Exit 0. Prisma Client 7.10.1, TypeScript backend/frontend, Vite production build và ESLint đạt. |
| `npx --no-install prisma validate --schema backend/prisma/schema.prisma` | Schema hợp lệ. |
| `npx --no-install openspec validate --all --strict` | 8 change đạt, 0 lỗi. |
| `node --test --test-concurrency=1 backend/test/control-alerts-dashboard.integration.test.cjs backend/test/control-recovery.integration.test.cjs` | 10 nhóm đạt trên PostgreSQL thật, gồm TC-080–099 và TC-101. |
| `npm run test:release` với PostgreSQL 16.14 | 47 unit backend, 36 tích hợp API/DB và 26 frontend. Tổng 109 đạt, 0 lỗi, 0 bỏ qua. Smoke HTTP độc lập đạt. |
| `npm run test:release` với Docker PostgreSQL 17.11 và backend Node 24.22.2 | Cùng 109 đạt, 0 lỗi, 0 bỏ qua. Seed auth/catalog và sáu migration thành công từ database Docker rỗng. |
| Bốn kịch bản browser Sprint 1–4 | TC-036/037, TC-046, TC-059 và TC-100 đạt trên hai môi trường. Chromium 158.0.8127.37, Playwright 1.58.0 và Python 3.14.0. |
| TC-034/047/102 trong `migration-upgrade.integration.test.cjs` | Đạt trên hai môi trường. Kiểm tra nâng từ baseline cũ có dữ liệu, snapshot, nguồn đơn, số dư, lịch sử mở sổ và bảng giao nhận mới. |

Runner dùng PostgreSQL loopback riêng, Origin/CSRF thực tế, dữ liệu nhân tạo và ba vai trò thật trong ứng dụng. Timer bị tắt trên tiến trình chính của runner để định thời fixture. TC-101 chạy trong tiến trình riêng với timer thật và xác nhận audit mở cảnh báo có actor hệ thống.

TC-100 kiểm một đơn đi qua hai kho, sai lệch, cảnh báo, đổi nguồn, giao một phần, xác nhận hàng về kho, giao lại đủ số và đối soát từ KPI.

| Hạng mục | PostgreSQL 16.14 | Docker PostgreSQL 17.11 |
| --- | ---: | ---: |
| Backend unit | 47 PASS | 47 PASS |
| API/DB integration | 36 PASS | 36 PASS |
| Frontend API, JSDOM và real API | 26 PASS | 26 PASS |
| Tổng | **109 PASS, 0 FAIL, 0 skip** | **109 PASS, 0 FAIL, 0 skip** |
| Smoke HTTP và TC-029 rollback CSV | PASS | PASS |
| Chromium xuyên Sprint | PASS | PASS |
| TC-102 nâng từ dữ liệu Sprint 1 | PASS | PASS |
| CSV 5.000 dòng | 2.458 ms | 4.248 ms |
| Availability p95 trong fixture | 2 ms | 3 ms |
| Exit code | 0 | 0 |

## Lệnh tái chạy

Các lệnh dưới đây là lệnh đã dùng để tạo bằng chứng chốt. Database thử phải được cấu hình theo [hướng dẫn kiểm thử phát hành](../../README.md#kiểm-thử-phát-hành).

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

Lượt Docker dùng thêm `npm run prisma:seed:catalog --workspace=@fulfillops/backend`. Compose dùng cổng loopback riêng, NestJS đã biên dịch và Vite proxy cùng một PostgreSQL. Không dùng các lệnh này trên database cần giữ dữ liệu nếu chưa kiểm tra biến môi trường.

## Phát hiện trong tái audit Sprint 4

- Alert upsert ban đầu lỗi tham số PostgreSQL text/varchar. Truy vấn đã ép kiểu rõ. TC-082 chạy hai lượt đánh giá song song, kiểm một occurrence active và giữ thời điểm mở.
- Chữ ký phương án giữ bản đầy đủ để giải thích. Unique index dùng SHA-256 cố định. Ứng viên phân bổ kiểm tồn ròng theo SKU, tính lại lượng giữ của chính đơn khi thay phương án và bỏ kho có tác vụ đang chặn của đơn.
- Hai yêu cầu trả hàng cùng key đọc cùng một receipt. Hai key khác nhau tranh cùng lượng chưa giao, hoặc hai phê duyệt tranh cùng phiếu trả, chỉ ghi số lượng hợp lệ. TC-095/096 kiểm số dư và movement sau giao dịch.
- Lô đã xuất giữ lịch sử khi dời chuyến. TC-092 kiểm membership cũ bị gỡ, membership mới được tạo, chuyến nguồn trống bị hủy, tải chuyến nhận được cập nhật và tồn kho không đổi.
- Dashboard có tám công thức dùng chung nguồn nghiệp vụ. TC-097/098 đối soát cửa sổ UTC, biên đóng/mở, mẫu số, null và danh sách ID nguồn.
- TC-041/048/067/075/091/095/096 dùng PostgreSQL thật để kiểm rollback, row lock, idempotency và cạnh tranh. Sprint 1 còn có bằng chứng HTTPS/cookie tại [báo cáo Sprint 1](acceptance-report-sprint-1.md).

## Tái audit 10 tiêu chí

Rà soát độc lập đã phát hiện khoảng trống về audit membership khi hủy chuyến, thứ tự kết quả giao cùng thời điểm, guard dòng giao, cạnh tranh hàng trả và trạng thái tài liệu trước nghiệm thu. Các khoảng trống đã được kiểm tra lại qua TC-069/070/075/095/096/102, hồi quy cuối và đồng bộ RTM.

| # | Tiêu chí | S1 | S2 | S3 | S4 | Tích hợp | Điểm kiểm chính |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Business Analysis | PASS | PASS | PASS | PASS | PASS | BP-001–013, mục tiêu, actor và phụ thuộc xuyên luồng. |
| 2 | Use Case | PASS | PASS | PASS | PASS | PASS | Catalog Sprint 1 và UC-013–030 tại SPEC-004–006. |
| 3 | User Story | PASS | PASS | PASS | PASS | PASS | Giá trị cho điều phối, kho và tài xế nối tới FR/AC. |
| 4 | Feature và FR | PASS | PASS | PASS | PASS | PASS | Đơn, kho, chuyến, ngoại lệ và báo cáo có UI/API thật. |
| 5 | Overlap và Dependency | PASS | PASS | PASS | PASS | PASS | Giữ, trả, trừ tồn, custody và tiến độ có nguồn dữ liệu xác định. |
| 6 | Decomposition | PASS | PASS | PASS | PASS | PASS | Module và biên giao dịch theo trách nhiệm, dữ liệu nối bằng FK. |
| 7 | Specification | PASS | PASS | PASS | PASS | PASS | SPEC-001–006, hợp đồng, decision log, migration và OpenSpec. |
| 8 | ID và Traceability | PASS | PASS | PASS | PASS | PASS | BP → UC → US → FEAT/FR → AC → TC → code → kết quả và chiều ngược. |
| 9 | Test Case | PASS | PASS | PASS | PASS | PASS | Luồng chính, quyền, biên, cạnh tranh, rollback, migration và bảo toàn tồn. |
| 10 | Implementation và Testing | PASS | PASS | PASS | PASS | PASS | Hai PostgreSQL thật, 109 test mỗi môi trường và Chromium xuyên Sprint. |

**Từng Sprint và bản tích hợp đạt 10 PASS, 0 PARTIAL, 0 FAIL, 0 UNVERIFIED trong phạm vi đã kiểm chứng.**

## Ranh giới kết luận

Kết quả trên chứng minh phạm vi đặc tả và nghiệm thu nội bộ tại revision đã ghi. Windows, dữ liệu sản xuất, tải lưu lượng thực và phê duyệt của stakeholder chưa được kiểm thử. Báo cáo này không tuyên bố production readiness. Các quyết định nghiệp vụ bổ sung phải được trình bày là giả định thiết kế có căn cứ khi bảo vệ đồ án.
