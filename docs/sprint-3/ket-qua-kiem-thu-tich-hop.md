# Điều phối thực hiện đơn hàng — Nghiệm thu tích hợp Sprint 3

Ngày chạy 12/12/2026 (giờ Việt Nam). Nhánh triển khai `sprint-3`. Mốc bắt đầu `762c6cc`, đối chiếu `main` tại `63879ba` và commit của tag `sprint-2` tại `535777a`. Các commit ban đầu giữ nguyên tác giả. Các chỉnh sửa SRS và hồ sơ song song nằm ngoài các commit kỹ thuật.

## Tích hợp PR #7 ngày 14/12/2026

Bản ghép `667aa0b` với [PR #7 của Trần Ngọc Giao](https://github.com/naclnacloh2o-blip/fulfillops/pull/7) (`93a3d45`) dùng `assign` cho lần phân công đầu tiên và `transfer` khi đổi người phụ trách. Điều phối viên phải chọn người khác cùng kho đang hoạt động và ghi lý do. Nhiệm vụ giữ nguyên trạng thái và lượng hàng giữ.

Trên Node.js 26 và PostgreSQL 16 riêng, kiểm kiểu, lint, build và kiểm tra thay đổi bằng Git đều đạt. Bộ quản trị đạt 6/6. Lệnh `npm run test:release` đạt 71/71 bài đơn vị máy chủ, 4/4 bài API giao diện, 38/38 bài TypeScript và giao diện, 40/40 bài tích hợp. Tổng 159/159 bài tự động, không bỏ qua bài nào.

- [TC-042](../../backend/test/sprint3-fulfillment.integration.test.cjs) kiểm tra người phụ trách bị khóa khi đang soạn, lý do bắt buộc, nhật ký và từ chối chuyển nhiệm vụ đã hủy.
- [TC-040–043](../../backend/test/sprint3-task-lifecycle.integration.test.cjs) kiểm tra phân công lần đầu, sai lệch, mở lại và chuyển giao khi sẵn sàng. Chặn sai vai trò, sai kho, tài khoản bị khóa và chọn lại chính người cũ.
- [Giao diện](../../frontend/test/fulfillment-ui.test.tsx) kiểm tra chuyển giao khi đang soạn hoặc bị chặn. Lý do chuyển giao và lý do mở lại được nhập riêng.

## Tích hợp PR #6 ngày 14/12/2026

Bản ghép `810a6a8` và [PR #6 của Nguyễn Duy Anh](https://github.com/naclnacloh2o-blip/fulfillops/pull/6) (`57bc007`) áp dụng QD-01 đến lần bàn giao thành công đầu tiên. [TC-035](../../backend/test/sprint3-orders.integration.test.cjs) kiểm tra cả lúc hủy vận đơn nháp và lúc tạo nháp đồng thời với sửa địa chỉ. Hai thao tác này đều cho phép cập nhật liên hệ. Nếu đã bàn giao, hệ thống khóa sửa.

Trên Node.js 26 và PostgreSQL 16 riêng, kiểm kiểu, lint và build đạt. Kiểm thử quản trị đạt 6/6 trước khi chạy `npm run test:release` với 70/70 bài đơn vị máy chủ, 4/4 bài API phía giao diện, 36/36 bài giao diện và 39/39 bài tích hợp. Tổng 155/155 bài tự động trên máy, không bỏ qua bài nào.

## QD-01 và TC-035 ngày 13/12/2026

Trên bản làm việc từ `810a6a8`, Node.js 26 và PostgreSQL 16 riêng, `npm run test:release` đạt 70/70 bài đơn vị máy chủ, 4/4 bài API phía giao diện, 36/36 bài TypeScript và giao diện, 38/38 bài tích hợp. Không bỏ qua bài nào. Lượt chạy gồm cả hai tệp kiểm thử bổ sung về danh mục và nhiệm vụ kho chưa được Git theo dõi. Tổng 148 bài tự động không tương đương 60 ca đặc tả.

- [Đơn hàng](../../backend/test/sprint3-orders.integration.test.cjs) cho phép đổi địa chỉ trước khi lập vận đơn, giữ nguyên điện thoại, hàng và số dư kho.
- [TC-035 với PostgreSQL](../../backend/test/sprint3-handover-legacy.integration.test.cjs) xác nhận điều phối viên sửa được khi vận đơn còn nháp và sau khi đối tác từ chối. Hệ thống lưu lịch sử, chặn nhân viên kho, trường ngoài phạm vi, số điện thoại bị xóa và sửa sau bàn giao. Hai yêu cầu cùng phiên bản chỉ một yêu cầu thành công. Nếu liên hệ thay đổi, người bàn giao phải tải lại vận đơn.
- [Giao diện đơn](../../frontend/test/order-workflow-ui.test.tsx) và [chi tiết vận đơn](../../frontend/test/carrier-handover-ui.test.tsx) kiểm tra trường được sửa, thời điểm ẩn nút và địa chỉ, điện thoại hiển thị. Sau khi khóa thêm nút gợi ý mã và yêu cầu giữ số điện thoại đã có, chạy lại hai tệp đạt 5/5. Kiểm kiểu, lint và build đạt. Các bài giao diện QD-01 dùng dữ liệu mô phỏng.

## Thay đổi cần đồng bộ vào hồ sơ

| Chủ trì | BP / BO, BR | UC, AC và ca kiểm thử | Hợp đồng và minh chứng đề nghị cập nhật |
| --- | --- | --- | --- |
| TV1, TV2 | BP-01, BO-02, BR-01–03, BR-09 | UC-01–03, AC-01.1–03.4, TC-001–011, NFR-01–03 | Chỉ ba vai trò có phiên. API trả bản ghi đơn và tác vụ theo nhân viên đang được giao và kho hiện tại. Ẩn giá và thông tin khách ở API của kho. Quy trình đổi quyền và bàn giao nhiệm vụ áp dụng trên tài khoản Admin. |
| TV3, TV2 | BP-02/03, BO-01/03/08, BR-04–09 | UC-04–10, AC-04.1–10.2, TC-012–024 | `/api/admin/carriers` quản trị mã đối tác viết hoa, tên, trạng thái và phiên bản. Kiểm kê bắt buộc lý do, cho phép đối tượng ngừng hoạt động. Lịch sử lọc theo loại, thời gian và cặp kho–sản phẩm. Cảnh báo khi ngừng hoạt động hoặc đổi đơn vị tính trong tình huống còn tồn hay nghiệp vụ. |
| TV4, TV6, TV2 | BP-04/05, BO-03–05, BR-06/07/09–16 | UC-11–16, AC-11.1–16.4, TC-025–038, NFR-04/05 | Đơn thủ công nhận số điện thoại và đơn giá VND dạng chuỗi nguyên. CSV hỗ trợ cột số điện thoại và mẫu năm cột lịch sử. API xác nhận nhận đúng một `warehouse_id`. API phân bổ lại nhận `allocation_id`, `warehouse_id` và `reason`. Cập nhật sơ đồ tuần tự giữ tồn và hủy chứng từ. |
| TV7, TV8, TV2 | BP-06/07, BO-05/06, BR-02/04/06/07/09/17–20 | UC-17–21, AC-17.1–21.4, TC-039–050, NFR-04–06/10 | Tác vụ soạn kết thúc ở `READY`. Vận đơn nháp có thể tạo khi đang giữ hàng. Khớp từng dòng và ghi `DEDUCT` nguyên tử tại bàn giao. Đối tác từ chối kiện đủ giữ `READY`, lệch kiện chuyển `BLOCKED`. Bỏ nghiệp vụ giữ chỗ theo ngày. |
| TV5, TV7, TV6, TV2 | BP-08, BO-07/08, BR-02/04/06/07/09/15/16/21–24 | UC-22–25, AC-22.1–25.3, TC-051–059, NFR-03–06 | `/api/reconciliation` nối kết quả với vận đơn và dòng phân bổ. Kho gốc ghi số thực nhận tốt và hỏng theo dòng. Trần bổ sung trừ phần đã giao và phần đang xử lý. Kết thúc `CLOSED_SHORT` được chiếu từ `closed_short_at` trong schema nền và giữ nguyên trạng thái xác nhận gốc. |

**Quyết định phạm vi đã có trong SRS.** Kho A có 3, kho B có 2, đơn cần 5. Tổng tồn sẵn có là 5 nhưng từng kho đều thiếu. Điều phối viên xem được thiếu hụt theo kho, yêu cầu xác nhận bị từ chối, đơn giữ nguyên `DRAFT`, tồn giữ vẫn bằng 0. Khi một kho riêng có đủ 5, hệ thống tạo một lô và một tác vụ trong cùng giao dịch xác nhận. Đây là thay đổi so với phân bổ đa kho ở Sprint 2.

## Kiểm tra bổ sung ngày 13/12/2026

Bản làm việc trên nền `22c02f8`, chưa commit. Dùng Node.js 26, PostgreSQL 16 riêng và Chrome trên macOS. Tại lượt chạy này, **QD-01 vẫn chờ quyết định** và bản chạy khóa sửa điện thoại, địa chỉ lúc xác nhận đơn. Quy tắc hiện hành sau đó đã chốt mốc khóa tại lần bàn giao thành công đầu tiên; kết quả trong mục này không phải bằng chứng đạt cho hợp đồng QD-01 mới.

| Tình huống | Kết quả quan sát trên bản làm việc | Bằng chứng |
| --- | --- | --- |
| QD-02 · Chọn kho | Chỉ chọn một kho đủ hàng, không tính khoảng cách. | [Đơn hàng](../../backend/test/sprint3-orders.integration.test.cjs) và bước chọn kho trên Chrome. |
| QD-03 · Khách đổi ý | Hủy riêng lần giao bù trước bàn giao, hủy cả nhiệm vụ và vận đơn nháp. Hàng giữ được giải phóng một lần. Nếu hủy và bàn giao cùng lúc, chỉ một thao tác thành công. | [Ca QD-03](../../backend/test/reconciliation.integration.test.cjs) và [kiểm thử giao diện](../../frontend/test/reconciliation-ui.test.tsx). |
| QD-04 · Chờ nhận hoàn | Từ chối kho khác. Sau lần giao bù vẫn thiếu, hệ thống chặn lần tiếp theo đến khi kho gốc ghi nhận đủ hàng hoàn. | Ca QD-03/04 và TC-053/056/057 trong bộ đối soát. |
| QD-05 · Hàng mất | Đơn 10, khách nhận 7, kho nhận lại 2 tốt, mất 1. Tồn tăng từ 90 lên 92, giữ nguyên khi đóng đơn. Lưu chứng cứ trong nhật ký, chặn nhận lại hàng đã báo mất và chặn giao bù sau đóng. Thiếu chứng cứ, sai dòng, sai số lượng hoặc lặp dòng đều bị từ chối. | Ca QD-05 trong bộ đối soát và kiểm thử giao diện. |

Kiểm tra kiểu, lint và build đều đạt. Lệnh `npm run test:release` đạt 69/69 ca đơn vị backend, 4/4 ca API frontend, 31/31 ca giao diện và 27/27 ca tích hợp Sprint 3, không bỏ qua ca nào. Riêng TC-031, kho 1 thiếu, kho 2 và 3 đủ, kho 4 ngừng hoạt động. Chọn kho 3 thì chỉ kho 3 giữ hàng. Các con số trên đếm bài kiểm thử tự động. Chưa xác nhận đủ mọi nhánh của 60 TC trong SRS.

Chrome đã chạy qua bàn giao, ghi kết quả giao thiếu, nhận hàng hỏng và đóng đơn (`s3-browser-a60fb0713e`). Hai lượt kiểm thêm bằng biến thể tạm của kịch bản Chrome đã tạo rồi hủy giao bù (`s3-browser-f010d58022`) và đóng thiếu kèm bằng chứng mất hàng (`s3-browser-e605b6ed2a`). Các ảnh ở cuối tài liệu thuộc lượt cũ.

## Kiểm tra sau sửa nhận hoàn và chọn lô ngày 13/12/2026

Bản làm việc chưa commit trên nền `22c02f8`, Node 26, PostgreSQL 16 tách riêng, Chrome trên macOS. Kiểm kiểu, lint, build và `npm run test:release` đạt 70/70 ca đơn vị backend, 4/4 ca API frontend, 34/34 ca TypeScript và giao diện, 27/27 ca tích hợp Sprint 3. Không bỏ qua ca nào. Đây là số bài tự động, chưa xác nhận mọi nhánh của 60 TC.

- [Ca giao diện nhận hoàn](../../frontend/test/reconciliation-ui.test.tsx) mô phỏng mất phản hồi sau khi lưu. Gửi lại ngay trong phiếu đang mở dùng cùng mã yêu cầu, đợt nhận tiếp theo dùng mã mới. Ca khai báo mất phân biệt hai vận đơn cùng sản phẩm.
- [Ca giao diện vận đơn](../../frontend/test/carrier-handover-ui.test.tsx) dùng dữ liệu mô phỏng để kiểm tra nhãn lô, yêu cầu trang 2 và tìm theo sản phẩm.
- [Chrome](../../scripts/test-sprint3-integration-browser.py) chạy đơn `s3-browser-7556bb593b`, tìm lô theo mã đơn, bàn giao, giao một phần, nhận lại 1 hàng hỏng, đóng thiếu và đọc lại lý do “Vỡ bao bì”. [TC-054](../../backend/test/reconciliation.test.cjs) kiểm riêng đơn 10 áo giao 7, hoàn 2 tốt và 1 hỏng, tổng thực nhận 3.

## Kiểm tra bổ sung TV7 · chuyển giao tác vụ · 14/12/2026

Đã bổ sung hành động API `transfer` có lý do bắt buộc cho tác vụ đang mở, cùng UI điều phối và ghi nhận người giao/người nhận trong `AuditLog`. Kiểm tra `npm run check`, `npm run lint`, `npm run build`, `git diff --check`, Backend unit đạt **71/71** và Frontend đạt **4/4 API, 34/34 TypeScript/React (1 ca bị skip theo cấu hình hiện có)**.

Đã chạy API integration case `TC-042` trên PostgreSQL 17 tạm thời, riêng biệt và không dùng volume lưu trữ; database `fulfillops_test_tv7` được migrate từ đầu và seed demo. `node --test --test-concurrency=1 backend/test/sprint3-fulfillment.integration.test.cjs` đạt **1/1**. Ca xác nhận chuyển giao từ nhân viên bị khóa, giữ nguyên trạng thái và tồn giữ, ghi đúng audit, từ chối thiếu lý do và chặn chuyển giao task đã kết thúc. Cổng API và PostgreSQL được dành riêng cho lượt test; không dùng DB demo/development.

## Chạy lại

Môi trường thử là Node.js 26.0.0, npm 11.12.1, PostgreSQL 16.14 và Google Chrome 159 trên macOS. Dùng cấu hình local theo [README](../../README.md), với `DATABASE_URL` trỏ đến cơ sở dữ liệu PostgreSQL riêng có tên bắt đầu bằng `fulfillops_test`. Cấp cấu hình phiên cho API và khai báo origin của Vite trong `AUTH_ALLOWED_ORIGINS`.

```sh
npm run setup
npm run prisma:migrate:deploy --workspace=@fulfillops/backend
npm run prisma:seed --workspace=@fulfillops/backend
npm run check
npm run lint
npm run build
npm run test:unit --workspace=@fulfillops/backend
npm run test --workspace=@fulfillops/frontend
npm run test:sprint3
```

`test:sprint3` đọc `AUTH_TEST_BASE_URL`, `AUTH_TEST_DATABASE_URL` và `FULFILLOPS_TEST_ALLOW_WRITES=yes`. Dùng origin thử `http://localhost:5173` cho bộ ca HTTP. Chạy `npm run test:admin:integration --workspace=@fulfillops/backend` trên một DB thử mới đã migrate và seed. Bộ Admin tự tạo tài khoản đầu tiên.

Để chạy Chromium, đặt `AUTH_UI_REAL_BASE_URL` tới Vite local và dùng cùng DB thử của API. Chạy `python3 scripts/test-sprint3-integration-browser.py` trong môi trường có Playwright và `psql`. `PLAYWRIGHT_CHANNEL=chrome` chọn Chrome đã cài. `SPRINT3_BROWSER_PROOF_DIR` có thể đặt tới thư mục ảnh nghiệm thu. Bản chạy demo trực tiếp cần Admin khởi tạo bằng `npm run admin:bootstrap --workspace=@fulfillops/backend` và tạo đối tác đang hoạt động qua giao diện Admin.

## Nội dung PR để TV1 duyệt

**Tiêu đề:** Sprint 3 — Giữ hàng, bàn giao và đối soát đơn hàng

**Nguồn:** `sprint-3`. **Đích:** chờ TV1 xác nhận nhánh tích hợp.

- Đề nghị TV1 review ranh giới giao dịch, khóa đồng thời, quyền, bảo toàn dữ liệu và phạm vi chuyển đổi. TV2 review UI. TV3 review danh mục và tồn. TV4/TV6 review xác nhận và phân bổ. TV7/TV8 review nhiệm vụ, sổ kho và bàn giao. TV5/TV7/TV6 review Simulator, hàng hoàn và đối soát.
- Triển khai theo lịch sử migration hiện có, gồm hai migration Sprint 3 về tài khoản và đối soát. Trước khi chuyển DB đang hoạt động, kiểm kê chuyến còn mở, lô `HELD` và `ISSUED`, vận đơn `DRAFT` và `HANDED_OVER` dở dang. Đường đọc lịch sử chuyến vẫn dành cho điều phối viên. Đối chiếu `InventoryMovement` trước khi đưa lô `ISSUED` cũ qua bàn giao.
- Dùng bảng truy vết phía trên khi cập nhật DOC-01/02/04/05/06 và ghi riêng bằng chứng theo mốc. Xem kết quả chạy lại TC-035 ở đầu báo cáo.

## Kết quả thực chạy

Phần dưới ghi lại lượt ngày 12/12/2026, trước khi cập nhật bốn quy tắc.

Mã được kiểm `4a3e2c442a743d11acd10be25dae8324badc6299`. Các commit ghi báo cáo và hướng dẫn demo giữ cùng mã ứng dụng đã kiểm. Không có thay đổi Prisma sau nền `762c6cc`. Bản dựng cài đủ chín migration trên PostgreSQL mới và kiểm tra nâng cấp riêng từ schema lịch sử bằng fixture.

| Lệnh hoặc bằng chứng | Phạm vi | Mong đợi và kết quả thực tế | Kết quả |
| --- | --- | --- | --- |
| `npm run check`, `npm run lint`, `npm run build`, `git diff --check` | NFR-12, TC-060 | Frontend và backend kiểm kiểu, lint, build thành công, diff sạch lỗi khoảng trắng. | PASS |
| `npm run test:unit --workspace=@fulfillops/backend` | Quy tắc đơn, tồn, quyền, vận đơn và đối soát | 69/69 ca đạt. | PASS |
| `npm run test --workspace=@fulfillops/frontend` với Vite/API local | API client, UI theo vai trò, danh mục, đơn, nhiệm vụ, vận đơn, nhận hoàn | 4/4 ca API client và 29/29 ca TS/React, gồm ca đăng nhập/khôi phục/đăng xuất qua Vite và PostgreSQL. | PASS |
| `npm run test:sprint3` | Các kịch bản HTTP và DB mục tiêu, xem các dòng bên dưới | 22/22 ca đạt trên PostgreSQL 16.14, cổng API 5313 của lượt chạy cuối. | PASS |
| `npm run test:admin:integration --workspace=@fulfillops/backend` | TC-001/003/006/008–011 | 6/6 trên DB mới. Tạo Admin lần đầu an toàn khi chạy lại, phiên tách theo thiết bị, staff ẩn giá, thu hồi phiên khi đổi quyền và chuyển nhiệm vụ trước đổi vai trò. | PASS |
| `node --test --test-name-pattern='readiness reflects' backend/test/release-acceptance.integration.test.cjs` | NFR-11 | API sức khỏe trả 200 khi DB kết nối được và 503 khi cấu hình tới cổng DB không mở. Phản hồi và log không lộ chuỗi kết nối. | PASS |
| `test/sprint3-orders.integration.test.cjs` | TC-005–007, TC-025/026/029–038, NFR-03–06 | Đơn thiếu một kho giữ `DRAFT`, tranh tồn chỉ một đơn thắng, lỗi audit rollback, và lô/vận đơn cũ bị hủy đồng bộ khi phân bổ lại. API chỉ trả tác vụ và dữ liệu đơn cần thiết cho người được giao. | PASS trên nhánh đã thử cho hợp đồng tại thời điểm chạy. TC-035 cần chạy lại sau khi QD-01 chốt mốc khóa tại lần bàn giao thành công đầu tiên. |
| `test/sprint3-handover*.integration.test.cjs` | TC-044/045/047–050, TC-060 | READY giữ số dư, giao song song chỉ ghi một `DEDUCT`, đua hủy chỉ phát sinh một trong `DEDUCT` hoặc `RELEASE`. Audit lỗi trả lô về READY và vận đơn nháp. Lô `ISSUED` có `DEDUCT` từ trước vẫn giữ nguyên số dư và số dòng sổ khi bàn giao. | PASS |
| `test/reconciliation.integration.test.cjs` | TC-051/053–059 | Chặn sai vai trò và ghi kết quả trùng. Chỉ kho gốc nhận hoàn. Nhận nhiều đợt tốt/hỏng có lý do, phát lại cùng khóa giữ cùng mã phiếu, hai yêu cầu vượt số hoàn chỉ một yêu cầu thắng. Trần giao bổ sung đúng từng dòng và đóng thiếu bị chặn khi còn việc hoặc hàng ngoài kho. | PASS trên nhánh đã thử. Lượt này chưa thử mất hàng. Xem lượt 13/12 ở trên. |
| `test/sprint3-csv-http.integration.test.cjs`, phép đo trong `test/sprint3-orders.integration.test.cjs` | TC-027/028/060, NFR-07/08 | Nhập CSV 5.000 dòng trong 7,252 giây so với ngưỡng 30 giây. Đánh giá đáp ứng p95 42,9 ms trên 30 yêu cầu HTTP, dữ liệu thử 12 kho × 24 mặt hàng, ngưỡng 5 giây. | PASS trên dữ liệu mẫu |
| `python3 scripts/test-sprint3-integration-browser.py` | Luồng qua UI và API, UC-02/11/14/16/18–23/25, TC-052 | Đơn `s3-browser-9f18e73909`, ID `8e80a66c-467f-4145-90a8-24d972051afa`. Hai mặt hàng mỗi dòng 1. Giữ hàng và soạn đến READY, bàn giao, ghi PARTIAL 1/2, nhận 1 hàng hỏng tại kho gốc rồi đóng `CLOSED_SHORT`; lượng ngoài kho còn 0. Staff bị chặn ở màn hình quản trị đối tác. [Ảnh READY](minh-chung/sprint-3-ready.png) · [Ảnh CLOSED_SHORT](minh-chung/sprint-3-closed-short.png). | PASS |

### Hồi quy hợp đồng cũ và phần chưa xác minh

- Lượt chạy `npm run test:acceptance --workspace=@fulfillops/backend` trên bản tích hợp trước khi sửa fixture cuối ghi 12 đạt, 38 lỗi. Bộ này trộn ca cũ với tệp mới. Các ca cũ vẫn gửi xác nhận thiếu kho/chia nhiều kho, thao tác `issue`, đăng nhập `DRIVER`, sửa chuyến nội bộ, dùng hạn mức theo ngày và kiểm kê thiếu lý do. Ca readiness ở lượt cũ thiếu cấu hình CSRF cho tiến trình con và đã chạy lại đạt. Dùng kết quả 22/22 của `test:sprint3` cho hợp đồng hiện hành.
- Đối chiếu trực tiếp tại tag `sprint-2`: `backend/src/modules/orders/orders.service.ts` chỉ chuyển trạng thái xác nhận. `backend/test/warehouse-fulfillment.integration.test.cjs` TC-040/043–045 mong phân bổ chia kho và trừ tồn ở `issue`. `backend/test/carrier-shipment.integration.test.cjs` TC-134–138 mong kiểm hạn mức và loại đối tác chưa cấu hình slot. Dữ liệu cũ được kiểm riêng bằng `migration-upgrade.integration.test.cjs` và ca bàn giao `ISSUED`.
- Kết quả này chỉ ghi các nhánh đã chạy. Ma trận đầy đủ 60 TC vẫn cần đối chiếu chi tiết theo từng nhánh; tại ngày 12/12, cả năm điểm còn chờ duyệt. Hiệu năng đo trên mẫu local. Nghiệm thu trên bản sao DB đang vận hành và kiểm thử ngắt mạng ngoài ở cấp máy chưa được thực hiện.
