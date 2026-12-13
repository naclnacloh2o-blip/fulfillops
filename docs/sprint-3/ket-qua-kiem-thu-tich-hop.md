# Điều phối thực hiện đơn hàng — Nghiệm thu tích hợp Sprint 3

Ngày chạy 12/12/2026 (giờ Việt Nam). Nhánh triển khai `sprint-3`. Mốc bắt đầu `762c6cc`, đối chiếu `main` tại `63879ba` và commit của tag `sprint-2` tại `535777a`. Các commit ban đầu giữ nguyên tác giả. Các chỉnh sửa SRS và hồ sơ song song nằm ngoài các commit kỹ thuật.

## Thay đổi cần đồng bộ vào hồ sơ

| Chủ trì | BP / BO, BR | UC, AC và ca kiểm thử | Hợp đồng và minh chứng đề nghị cập nhật |
| --- | --- | --- | --- |
| TV1, TV2 | BP-01, BO-02, BR-01–03, BR-09 | UC-01–03, AC-01.1–03.4, TC-001–011, NFR-01–03 | Chỉ ba vai trò có phiên. API trả bản ghi đơn và tác vụ theo nhân viên đang được giao và kho hiện tại. Ẩn giá và thông tin khách ở API của kho. Quy trình đổi quyền và bàn giao nhiệm vụ áp dụng trên tài khoản Admin. |
| TV3, TV2 | BP-02/03, BO-01/03/08, BR-04–09 | UC-04–10, AC-04.1–10.2, TC-012–024 | `/api/admin/carriers` quản trị mã đối tác viết hoa, tên, trạng thái và phiên bản. Kiểm kê bắt buộc lý do, cho phép đối tượng ngừng hoạt động. Lịch sử lọc theo loại, thời gian và cặp kho–sản phẩm. Cảnh báo khi ngừng hoạt động hoặc đổi đơn vị tính trong tình huống còn tồn hay nghiệp vụ. |
| TV4, TV6, TV2 | BP-04/05, BO-03–05, BR-06/07/09–16 | UC-11–16, AC-11.1–16.4, TC-025–038, NFR-04/05 | Đơn thủ công nhận số điện thoại và đơn giá VND dạng chuỗi nguyên. CSV hỗ trợ cột số điện thoại và mẫu năm cột lịch sử. API xác nhận nhận đúng một `warehouse_id`. API phân bổ lại nhận `allocation_id`, `warehouse_id` và `reason`. Cập nhật sơ đồ tuần tự giữ tồn và hủy chứng từ. |
| TV7, TV8, TV2 | BP-06/07, BO-05/06, BR-02/04/06/07/09/17–20 | UC-17–21, AC-17.1–21.4, TC-039–050, NFR-04–06/10 | Tác vụ soạn kết thúc ở `READY`. Vận đơn nháp có thể tạo khi đang giữ hàng. Khớp từng dòng và ghi `DEDUCT` nguyên tử tại bàn giao. Đối tác từ chối kiện đủ giữ `READY`, lệch kiện chuyển `BLOCKED`. Bỏ nghiệp vụ giữ chỗ theo ngày. |
| TV5, TV7, TV6, TV2 | BP-08, BO-07/08, BR-02/04/06/07/09/15/16/21–24 | UC-22–25, AC-22.1–25.3, TC-051–059, NFR-03–06 | `/api/reconciliation` nối kết quả với vận đơn và dòng phân bổ. Kho gốc ghi số thực nhận tốt và hỏng theo dòng. Trần bổ sung trừ phần đã giao và phần đang xử lý. Kết thúc `CLOSED_SHORT` được chiếu từ `closed_short_at` trong schema nền và giữ nguyên trạng thái xác nhận gốc. |

**Quyết định phạm vi đã có trong SRS.** Kho A có 3, kho B có 2, đơn cần 5. Tổng tồn sẵn có là 5 nhưng từng kho đều thiếu. Điều phối viên xem được thiếu hụt theo kho, yêu cầu xác nhận bị từ chối, đơn giữ nguyên `DRAFT`, tồn giữ vẫn bằng 0. Khi một kho riêng có đủ 5, hệ thống tạo một lô và một tác vụ trong cùng giao dịch xác nhận. Đây là thay đổi so với phân bổ đa kho ở Sprint 2.

## Quyết định QD-01 và bốn điểm còn chờ

| Điểm cần chốt | Hành vi bản tích hợp | Lựa chọn đề xuất và ca nghiệm thu sau khi chốt |
| --- | --- | --- |
| `QD-01` · Mốc khóa điện thoại và địa chỉ | **Đã chốt và triển khai:** `COORDINATOR` sửa được hai trường liên hệ trên đơn `CONFIRMED` trước khi tạo thành công vận đơn `DRAFT` đầu tiên; các trường khác giữ khóa. | Vận đơn đã hủy vẫn đánh dấu mốc khóa; chuyến nội bộ cũ cũng khóa từ lần đầu gắn lô. PATCH và tạo vận đơn cùng khóa Order để phân xử thứ tự. UC-14 · AC-14.3 · TC-035; ca API tích hợp TC-103. |
| `QD-02` · Nguồn dữ liệu khoảng cách | API hiển thị các kho đủ hàng theo mã kho và báo chưa có xếp hạng khoảng cách. Điều phối viên chọn kho đủ. | Dùng tọa độ bộ demo sau khi xác minh nguồn và quy tắc tính khoảng cách. Thử kho gần nhất thiếu hàng, có kho đủ xa hơn và địa chỉ thiếu tọa độ. UC-15 · AC-15.2 · TC-031. |
| `QD-03` · Hủy một lô bổ sung trước bàn giao | Hủy toàn đơn sau khi đã bàn giao bị chặn. Lô bổ sung giữ nguyên quy trình hiện có. | Thêm lệnh hủy riêng một lô với lý do. Thử hủy cùng lúc với bàn giao, kiểm đúng một `RELEASE`, hủy nhiệm vụ/vận đơn nháp và khôi phục trần bổ sung. UC-16/25 · AC-16.3/16.4, AC-25.1 · mở rộng TC-036/037/050/058. |
| `QD-04` · Chọn kho và thời điểm giao bổ sung | Luồng đã kiểm tra dùng kho gốc sau khi đối soát thực nhận phần thiếu của lô ban đầu. Trần từng dòng tính cả lô bổ sung đang mở. | Duyệt việc chọn kho khác đang hoạt động và giữ hàng trước khi nhận hoàn. Thử đủ/thiếu hàng, từng dòng có kho gốc khác nhau, và hai yêu cầu tranh cùng trần. UC-24 · AC-24.1–24.3 · TC-056/057. |
| `QD-05` · Chứng cứ không thể thu hồi | Đóng thiếu chờ mọi phần hàng ngoài kho được đối soát thực nhận. | Duyệt dữ liệu theo lô và dòng hàng, số lượng, lý do và mã hoặc liên kết chứng cứ. Thử chứng cứ thiếu, sai lô, vượt lượng ngoài kho và chứng cứ hợp lệ kèm audit. UC-25 · AC-25.1/25.2 · TC-058/059. |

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
- Dùng bảng truy vết phía trên khi cập nhật DOC-01/02/04/05/06, lưu các dòng ca có bằng chứng và để mở năm quyết định.

## Kết quả thực chạy

Mã được kiểm `4a3e2c442a743d11acd10be25dae8324badc6299`. Các commit ghi báo cáo và hướng dẫn demo giữ cùng mã ứng dụng đã kiểm. Không có thay đổi Prisma sau nền `762c6cc`. Bản dựng cài đủ chín migration trên PostgreSQL mới và kiểm tra nâng cấp riêng từ schema lịch sử bằng fixture.

| Lệnh hoặc bằng chứng | Phạm vi | Mong đợi và kết quả thực tế | Kết quả |
| --- | --- | --- | --- |
| `npm run check`, `npm run lint`, `npm run build`, `git diff --check` | NFR-12, TC-060 | Frontend và backend kiểm kiểu, lint, build thành công, diff sạch lỗi khoảng trắng. | PASS |
| `npm run test:unit --workspace=@fulfillops/backend` | Quy tắc đơn, tồn, quyền, vận đơn và đối soát | 69/69 ca đạt. | PASS |
| `npm run test --workspace=@fulfillops/frontend` với Vite/API local | API client, UI theo vai trò, danh mục, đơn, nhiệm vụ, vận đơn, nhận hoàn | 4/4 ca API client và 29/29 ca TS/React, gồm ca đăng nhập/khôi phục/đăng xuất qua Vite và PostgreSQL. | PASS |
| `npm run test:sprint3` | Các kịch bản HTTP và DB mục tiêu, xem các dòng bên dưới | 22/22 ca đạt trên PostgreSQL 16.14, cổng API 5313 của lượt chạy cuối. | PASS |
| `npm run test:admin:integration --workspace=@fulfillops/backend` | TC-001/003/006/008–011 | 6/6 trên DB mới. Tạo Admin lần đầu an toàn khi chạy lại, phiên tách theo thiết bị, staff ẩn giá, thu hồi phiên khi đổi quyền và chuyển nhiệm vụ trước đổi vai trò. | PASS |
| `node --test --test-name-pattern='readiness reflects' backend/test/release-acceptance.integration.test.cjs` | NFR-11 | API sức khỏe trả 200 khi DB kết nối được và 503 khi cấu hình tới cổng DB không mở. Phản hồi và log không lộ chuỗi kết nối. | PASS |
| `test/sprint3-orders.integration.test.cjs` | TC-005–007, TC-025/026/029–038, TC-103, NFR-03–06 | Đơn thiếu một kho giữ `DRAFT`, tranh tồn chỉ một đơn thắng, lỗi audit rollback, và lô/vận đơn cũ bị hủy đồng bộ khi phân bổ lại. TC-103 kiểm mốc sửa liên hệ trước/sau vận đơn và yêu cầu đồng thời. | Các ca cũ PASS trên nhánh đã thử; TC-103 QD-01 PASS ngày 13/12/2026 trên PostgreSQL thử riêng. |
| `test/sprint3-handover*.integration.test.cjs` | TC-044/045/047–050, TC-060 | READY giữ số dư, giao song song chỉ ghi một `DEDUCT`, đua hủy chỉ phát sinh một trong `DEDUCT` hoặc `RELEASE`. Audit lỗi trả lô về READY và vận đơn nháp. Lô `ISSUED` có `DEDUCT` từ trước vẫn giữ nguyên số dư và số dòng sổ khi bàn giao. | PASS |
| `test/reconciliation.integration.test.cjs` | TC-051/053–059 | Chặn sai vai trò và ghi kết quả trùng. Chỉ kho gốc nhận hoàn. Nhận nhiều đợt tốt/hỏng có lý do, phát lại cùng khóa giữ cùng mã phiếu, hai yêu cầu vượt số hoàn chỉ một yêu cầu thắng. Trần giao bổ sung đúng từng dòng và đóng thiếu bị chặn khi còn việc hoặc hàng ngoài kho. | PASS trên nhánh đã thử. TC-059 nhánh chứng cứ thất lạc chờ TV1. |
| `test/sprint3-csv-http.integration.test.cjs`, phép đo trong `test/sprint3-orders.integration.test.cjs` | TC-027/028/060, NFR-07/08 | Nhập CSV 5.000 dòng trong 7,252 giây so với ngưỡng 30 giây. Đánh giá đáp ứng p95 42,9 ms trên 30 yêu cầu HTTP, dữ liệu thử 12 kho × 24 mặt hàng, ngưỡng 5 giây. | PASS trên dữ liệu mẫu |
| `python3 scripts/test-sprint3-integration-browser.py` | Luồng qua UI và API, UC-02/11/14/16/18–23/25, TC-052 | Đơn `s3-browser-9f18e73909`, ID `8e80a66c-467f-4145-90a8-24d972051afa`. Hai mặt hàng mỗi dòng 1. Giữ hàng và soạn đến READY, bàn giao, ghi PARTIAL 1/2, nhận 1 hàng hỏng tại kho gốc rồi đóng `CLOSED_SHORT`; lượng ngoài kho còn 0. Staff bị chặn ở màn hình quản trị đối tác. [Ảnh READY](minh-chung/sprint-3-ready.png) · [Ảnh CLOSED_SHORT](minh-chung/sprint-3-closed-short.png). | PASS |

### Hồi quy hợp đồng cũ và phần chưa xác minh

- Lượt chạy `npm run test:acceptance --workspace=@fulfillops/backend` trên bản tích hợp trước khi sửa fixture cuối ghi 12 đạt, 38 lỗi. Bộ này trộn ca cũ với tệp mới. Các ca cũ vẫn gửi xác nhận thiếu kho/chia nhiều kho, thao tác `issue`, đăng nhập `DRIVER`, sửa chuyến nội bộ, dùng hạn mức theo ngày và kiểm kê thiếu lý do. Ca readiness ở lượt cũ thiếu cấu hình CSRF cho tiến trình con và đã chạy lại đạt. Dùng kết quả 22/22 của `test:sprint3` cho hợp đồng hiện hành.
- Đối chiếu trực tiếp tại tag `sprint-2`: `backend/src/modules/orders/orders.service.ts` chỉ chuyển trạng thái xác nhận. `backend/test/warehouse-fulfillment.integration.test.cjs` TC-040/043–045 mong phân bổ chia kho và trừ tồn ở `issue`. `backend/test/carrier-shipment.integration.test.cjs` TC-134–138 mong kiểm hạn mức và loại đối tác chưa cấu hình slot. Dữ liệu cũ được kiểm riêng bằng `migration-upgrade.integration.test.cjs` và ca bàn giao `ISSUED`.
- Kết quả này chỉ ghi các nhánh đã chạy. Ma trận đầy đủ 60 TC vẫn cần đối chiếu chi tiết theo từng nhánh; QD-02–05 còn chờ duyệt. Hiệu năng đo trên mẫu local. Nghiệm thu trên bản sao DB đang vận hành và kiểm thử ngắt mạng ngoài ở cấp máy chưa được thực hiện.

### Bổ sung QD-01 · 13/12/2026

Trên nhánh `feat/qd01-pr` cập nhật từ `main`, đã migrate 9 migration và seed 3 tài khoản vào PostgreSQL 17 thử riêng (`fulfillops_test_qd01`, loopback 127.0.0.1:55432). API chạy tại 127.0.0.1:3100. `npm run setup`, `npm run check`, build frontend/backend và lint PASS; backend unit 69/69 PASS, frontend 28 PASS và 1 SKIP. `sprint3-orders.integration.test.cjs` 5/5 PASS. Ca `TC-103` từ chối sửa trường khóa, cho sửa liên hệ trước vận đơn, khóa sau tạo `CarrierShipment DRAFT` và sau hủy, phân xử PATCH chạy đồng thời với tạo vận đơn, đối chiếu version, snapshot và audit. Bộ frontend ban đầu lỗi môi trường sandbox khi Node lấy thông tin tài khoản Windows (`uv_os_get_passwd`); chạy lại ngoài sandbox PASS.
