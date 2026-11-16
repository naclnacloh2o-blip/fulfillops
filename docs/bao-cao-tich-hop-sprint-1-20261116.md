# Báo cáo tích hợp Sprint 1 — 16/11/2026

## Kết luận và các quyết định TV1 cần xem trước

**Sẵn sàng để review, chưa sẵn sàng merge.** Nhánh review có hai phần việc TV3/TV4 và các sửa tích hợp. Luồng đơn qua giao diện, API và PostgreSQL test đã được chạy; điều đó không chứng minh toàn bộ Sprint 1 đã hoàn thành. Chưa merge vào `main`, chưa push, chưa tạo PR.

1. **Product inactive trong đơn:** OpenSpec để ngỏ nhưng code TV4 đã có hành vi thực tế: cho giữ/giảm dòng inactive, không cho thêm dòng inactive vào đơn hiện có, và cho confirm DRAFT chứa dòng đó. TV1 cần chọn với từng thao tác: giữ/bỏ dòng; giảm quantity; sửa thông tin khác; confirm; thêm dòng inactive mới. Giữ hiện trạng code chỉ để review, không coi đó là quyết định đã duyệt. Tăng quantity của dòng inactive và tạo đơn mới với Product inactive đã được tài liệu trong repo cấm. Xem `docs/thiet-ke-du-lieu-api.md` mục 12, `openspec/changes/don-hang-csv-kiem-tra-dap-ung/tasks.md` 2.3 và `backend/src/modules/orders/orders.service.ts`.
2. **SRS và thiết kế trong repo mâu thuẫn:** SRS ngoài repo tự ghi là bản làm việc; nghiệp vụ trong repo tự ghi là nguồn chính thức, OpenSpec nêu đã đồng bộ quyết định TV1. Đề nghị TV1 xác nhận các quyết định mới và cập nhật SRS cho thống nhất, hoặc chỉ rõ điểm cần thay đổi:
   - SRS `FR-S1-06` chỉ cho sửa DRAFT; repo cho sửa CONFIRMED và giữ trạng thái. Nếu dùng SRS thì phải chặn sửa CONFIRMED; nếu dùng repo thì sửa SRS và tiêu chí nghiệm thu.
   - SRS yêu cầu AuditLog cho đổi trạng thái/điều chỉnh tồn; repo loại audit khỏi Sprint 1. Nếu bắt buộc Sprint 1 sẽ cần thống nhất phạm vi, schema/migration, API và test; nếu hoãn thì cập nhật SRS/backlog. Hiện chưa có AuditLog.
   - SRS dùng FULL/PARTIAL/NONE, đề xuất chỉ kiểm tra đơn CONFIRMED; repo dùng ENOUGH/SHORTAGE/UNKNOWN, cho kiểm tra mọi trạng thái kể cả CANCELLED. Xác nhận tên kết quả và trạng thái đơn được kiểm tra. Cả hai đều thống nhất kiểm tra chỉ đọc, không giữ/trừ/phân bổ.
   - CSV SRS là đề xuất (`order_ref`, `sku`, `/api/orders/import`, atomicity và giới hạn chưa chốt); repo khóa năm cột, `/api/order-imports/csv`, all-or-nothing, 5 MiB/5.000 record. Xác nhận cập nhật SRS theo hợp đồng repo. SRS cũng còn câu hỏi cũ về hủy CONFIRMED và trùng sản phẩm; repo đã quy định Coordinator được hủy và mỗi sản phẩm chỉ một dòng.

Không tự sửa schema, quyền hay nghiệp vụ để giải quyết các mâu thuẫn trên.

## Trạng thái Git và phạm vi

- Repository gốc: `fulfillops`, ban đầu `main` / HEAD `53e5277b94f3801e36fb727e7db4b4b065993d85`; `origin/main` local trỏ cùng commit và `ls-remote` xác nhận remote `main` cùng SHA tại thời điểm kiểm tra. Remote: `git@github.com:naclnacloh2o-blip/fulfillops.git`.
- Gốc có duy nhất một worktree và `.gitignore` đã sửa trước đó (thêm `backend/.omx`); không có file untracked. Không reset/stash/sửa nội dung này. `feature/docker-dev` local ở `4afc28d`, remote ở `cf4b4f2`; cả hai đã là tổ tiên của main, không phải phần việc cần nhập thêm.
- Thông tin remote cũ tại repo gốc chưa có hai nhánh TV3/TV4. Đã kiểm tra remote trước khi fetch; fetch vào **bản clone riêng cùng thư mục** `fulfillops-integration-review-20261116`, không ghi vào Git metadata hay working tree repo gốc. Đây là clone riêng, không phải Git worktree liên kết; branch review nằm trong clone đó.
- Nhánh `integration/sprint-1-review`, base `53e5277`. Hợp nhất TV3 trước (danh mục/tồn làm đầu vào cho đơn), rồi TV4. Merge TV3 `e0b3b7b`, merge TV4 `f6d8631`; xung đột duy nhất ở `backend/src/app.module.ts` được giải bằng đăng ký cả Products, Warehouses, Inventory và Orders, không chọn nguyên một phía. Các sửa kỹ thuật sau merge được giữ trên nhánh review; xem trạng thái Git cuối cùng để biết commit sửa.
- TV3 `origin/feature/tv3-catalog-inventory` tại `9e1320e`: `add1e8a`, `2d838a9`, `cefa509`, `8126e01`, `2db915f`, `a522881`, `9e1320e`. TV4 `origin/feature/tv4-orders-csv` tại `9d88d44`: `7391162`, `484b195`, `9d88d44`. Quan hệ commit và `docs/phan-cong.md`, `docs/giao-viec-tv3-sprint-1.md`, `docs/giao-viec-tv4-sprint-1.md` phù hợp với phạm vi được giao; commit ghi danh tính Tung Vu và hquy2106 tương ứng. Không suy ra trạng thái hoàn thành chỉ từ tên commit.
- Không phát hiện branch TV5 trong danh sách remote tại thời điểm kiểm tra. `gh` không có trên máy; connector GitHub được liên kết không có quyền tìm repository, nên chưa đối chiếu được metadata PR. Không khẳng định không có PR.

## Nguồn và cách đối chiếu

- [SRS bên ngoài repository](../../Bao_cao/FulfillOps_Business_SRS_Sprint1.md): bản làm việc; nhiều lựa chọn kỹ thuật còn đề xuất. Các mâu thuẫn quan trọng ở trên chưa được tự phân xử.
- [Nghiệp vụ Sprint 1](nghiep-vu-sprint-1.md): tự xác định là nguồn nghiệp vụ chính thức. [Thiết kế dữ liệu/API](thiet-ke-du-lieu-api.md): nguồn thiết kế dùng chung. Phần mô tả tình trạng triển khai trong hai tài liệu là ảnh chụp cũ, không thay bằng chứng chạy hiện tại.
- Các `proposal.md`, `design.md`, `specs/*/spec.md`, `tasks.md` trong `openspec/changes/` gồm acceptance scenarios; các ô task chưa đánh dấu không phải kết quả test.
- `docs/kiem-thu-sprint-1.md` là kịch bản cần kiểm tra, không phải báo cáo kết quả. Prisma schema, SQL migration, seed, code frontend/backend, tests và đường gọi liên quan được đối chiếu riêng.

## Theo thành viên và chức năng

| Phần việc | Code thực tế | Kết quả tích hợp và bằng chứng |
|---|---|---|
| Nền chung TV1/nhóm | Auth/session/cookie/CSRF, schema/migration, seed tài khoản, React shell | Có sẵn trong base; auth unit, HTTP và React/JSDOM ba role đã chạy; HTTPS/Secure và Windows chưa xác minh. |
| TV3 — Product/Warehouse | API create/list/detail/update và seed catalog | Branch gốc lệch contract snake_case, pagination, validation và giá 0; đã sửa trên nhánh tích hợp. HTTP tạo Product/Warehouse và đọc Product đã chạy. Giao diện quản lý sản phẩm/kho vẫn placeholder. |
| TV3 — Inventory | API đọc và ghi tồn | Branch gốc dùng URL/method khác thiết kế, thiếu validation/kiểm tra inactive; đã sửa theo contract. HTTP PUT/GET đã kiểm tra row 0, UNKNOWN, và sai role. Chưa có UI quản lý tồn. |
| TV4 — Order/availability | API order, snapshot/projection, availability, trang đơn | Đã nối frontend → catalog → order API; tạo đơn và xem kết quả kho thực tế trên trình duyệt test. Còn các quyết định inactive và SRS nêu trên. |
| TV4 — CSV | Import một file, parser và trang CSV | Test HTTP file hợp lệ, file sai không lưu và lỗi ghi giữa transaction rollback. Test 5.000 record thành công hai lần trên máy này; không phải bảo đảm hiệu năng ở máy khác. Chưa kiểm thử upload qua giao diện trình duyệt. |
| TV5 | Không phát hiện branch remote tương ứng | Không gán kết quả này cho TV5; chưa kiểm tra được metadata PR do máy không có `gh`. |

## Phát hiện theo mức ảnh hưởng

### Cao — chưa được duyệt: chính sách inactive

Điều kiện: Product đã nằm trong đơn rồi chuyển inactive, hoặc Coordinator thêm Product inactive vào đơn đang tồn tại. Code nhánh TV4 đã thể hiện lựa chọn như phần đầu báo cáo, trong khi OpenSpec nói chưa triển khai các lựa chọn này trước quyết định TV1. Hậu quả: dữ liệu đơn có thể được sửa hoặc xác nhận theo quy tắc chưa được duyệt. Chặn merge cho đến khi chốt, cập nhật code/đặc tả/test theo lựa chọn. Xem `backend/src/modules/orders/orders.service.ts:325` (giữ/giảm và thêm dòng), `:419` (confirm), `docs/thiet-ke-du-lieu-api.md:688-697`.

### Cao — mâu thuẫn SRS/repo về audit và CONFIRMED

SRS `Bao_cao/FulfillOps_Business_SRS_Sprint1.md:234` và `:240` yêu cầu DRAFT-only và AuditLog; `docs/thiet-ke-du-lieu-api.md:191` cho sửa CONFIRMED, còn `openspec/changes/don-hang-csv-kiem-tra-dap-ung/proposal.md:17` loại audit lịch sử. Code/schema không có AuditLog và cho sửa CONFIRMED theo repo. Nếu SRS còn hiệu lực, các thay đổi hiện tại thiếu tính truy vết hoặc cho phép sửa sai thời điểm. Cần TV1 xác nhận như trên; không coi repo hoặc SRS tự động thắng khi chưa đối chiếu.

### Vừa — catalog lớn và dữ liệu thay đổi khi tải

`frontend/src/features/orders/orders-api.ts:279` đã sửa lỗi ban đầu chỉ đọc 100 sản phẩm đầu: client đọc thêm các trang và test mock bao gồm trang thứ hai và lỗi tải trang. Hiện client tải tuần tự toàn bộ catalog vào bộ nhớ; chưa có tìm kiếm phía server, test tải lớn hoặc bảo đảm snapshot nhất quán nếu catalog thay đổi khi đang phân trang. Với catalog lớn cần kiểm thử hiệu năng và cân nhắc tìm kiếm/phân trang giao diện. Khi tải catalog thất bại, `frontend/src/features/orders/OrdersPage.tsx:489` thông báo lỗi nhưng tại `:541` vẫn cho nhập UUID thủ công; backend vẫn kiểm tra UUID và Product. Đây là điểm UX cần xem xét, chưa có nút thử tải lại riêng.

### Vừa — thời gian transaction CSV 5.000 record

`backend/src/modules/orders/orders.service.ts:585` ghi tuần tự trong interactive transaction; timeout riêng ở `:46` và `:647`. Khi thêm khóa Product, một lần thử 5.000 đơn vượt timeout mặc định 5 giây và rollback; sau khi nâng timeout riêng của import lên 30 giây, các lần thử trên máy local đã tạo 5.000 đơn/dòng trong khoảng 6,46 và 5,98 giây. Đây không phải cam kết cho máy khác, và transaction dài giữ khóa Product lâu hơn; cần đo tải, thời gian và tác động tranh chấp ở môi trường demo.

### Vừa — seed chưa phủ đủ demo theo thiết kế

`backend/prisma/seed-catalog.ts:158` giữ an toàn cho dữ liệu có sẵn: chỉ chèn Inventory cho cặp Product/Warehouse **cùng được tạo mới trong lần chạy**, để không tự tạo số tồn cho dữ liệu người dùng đã có. Vì vậy database có sẵn một phần có thể không có đủ kịch bản demo; seed chưa tạo order DRAFT/CONFIRMED/CANCELLED có snapshot như thiết kế. Seed không reset/khôi phục dữ liệu có sẵn. Dùng database demo riêng sạch khi cần bộ mẫu; bổ sung seed đơn cần thiết kế an toàn và kiểm thử trước khi tuyên bố đầy đủ.

### Thấp — trạng thái tài liệu và menu

Một số mục trạng thái trong `docs/thiet-ke-du-lieu-api.md` và OpenSpec tasks vẫn mô tả code trước tích hợp, và nhãn menu có thể ghi “đang phát triển” dù màn hình đơn đã nối. Không dùng các nhãn đó thay bằng chứng test; cập nhật cùng nhóm sau khi TV1 review.

## API contract và đường đi

| API theo thiết kế | Trạng thái trên nhánh review | Phạm vi đã kiểm tra |
|---|---|---|
| `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout` | Có trong base | HTTP auth 3/3 và React/JSDOM ba role qua Vite; chưa chứng minh HTTPS/Secure. |
| `GET/POST /api/products`, `GET/PATCH /api/products/:id` | Đã sửa snake_case, pagination/filter, validation, 0 BigInt và lỗi trùng | Tạo, đọc list, sửa giá/tên, sai dữ liệu và sai role qua HTTP; chưa bao phủ mọi trường hợp biên qua HTTP. |
| `GET/POST /api/warehouses`, `GET/PATCH /api/warehouses/:id` | Đã sửa theo shape/validation chung | Tạo và sử dụng kho qua HTTP; chưa thực hiện toàn bộ ma trận PATCH/filter qua HTTP. |
| `GET /api/warehouses/:id/inventory`, `PUT /api/warehouses/:warehouse_id/inventory/:product_id` | Đã thay API tạm của TV3 bằng route thiết kế | Kiểm tra KNOWN 0 và UNKNOWN, ghi 0, Warehouse staff bị từ chối ghi; service mock test có inactive. |
| `GET/POST /api/orders`, `GET/PATCH /api/orders/:id`, `POST .../confirm`, `POST .../cancel`, `GET .../suggest-code` | Có trong TV4; row lock bảo vệ trạng thái | Tạo, detail, snapshot, confirm đồng thời, cancel và PATCH sau cancel qua HTTP; UI tạo DRAFT cũng chạy. Các quy tắc inactive còn mở. |
| `GET /api/orders/:id/availability` | Có; Coordinator/Warehouse được phép, Driver 403 | HTTP và UI thể hiện ENOUGH/SHORTAGE/UNKNOWN; đọc-only, không reservation. |
| `POST /api/order-imports/csv` | Có; một multipart part `file` | HTTP hợp lệ/không hợp lệ, rollback khi lỗi ghi, test hai lần 5.000 records; chưa xác minh toàn bộ giới hạn/định dạng bằng browser. |

Đường đi tạo đơn thực tế: `App.tsx` → `OrdersPage.tsx` → `orders-api.ts` → đường dẫn tương đối `/api` → proxy `frontend/vite.config.ts` → guard session/role/Origin/CSRF → `OrdersController` → `OrdersService` → Prisma/PostgreSQL. Backend trả JSON; UI hiển thị DRAFT và snapshot; availability đọc Inventory hiện tại, trả kết quả cho UI, không sửa tồn. CSV đi từ `OrderCsvImportPage` qua multipart, controller/parser/service và transaction; phần UI upload chưa được thao tác trên trình duyệt trong lần này. Catalog/warehouse/inventory hiện chỉ có API, các trang quản lý tương ứng vẫn placeholder.

Quyền: Coordinator ghi; Warehouse đọc catalog/tồn/đơn tối thiểu và availability; Driver chỉ đọc đơn tối thiểu, không truy cập catalog/tồn/availability. Đã test HTTP driver 403 với catalog/availability, warehouse 403 khi ghi tồn, driver detail không chứa người nhận/địa chỉ/giá; không suy ra toàn bộ ma trận quyền đã được test.

## Database, migration và seed

Hai branch không sửa schema hoặc thêm migration; cùng dùng migration nền `20261031190000_sprint_1_foundation`. Database test sạch đã migrate thành công. Schema có bảy model User, Session, Product, Warehouse, Inventory, Order, OrderItem; unique gồm mã sản phẩm/kho/đơn và cặp kho–sản phẩm, đơn–sản phẩm. SQL migration còn có CHECK không âm/dương, mã chuẩn hóa, trạng thái/thời gian và FK `RESTRICT`; đây là ràng buộc tại database, khác với validation request trong service/controller.

Snapshot OrderItem giữ mã/tên/đơn vị/giá/khối lượng lúc thêm; test HTTP đổi catalog sau khi tạo đơn vẫn giữ tên và giá snapshot. Tồn 0 là hàng có bản ghi; missing row là UNKNOWN, không suy về 0. Availability không reserve, allocate hoặc decrement.

Seed tài khoản hiện hữu không ghi đè; seed catalog TV3 ban đầu gọi `deleteMany` và có nguy cơ xóa dữ liệu, thiếu adapter Prisma 7. Bản sửa dùng transaction và insert không ghi đè, từ chối production. Đã chạy trên database trống (5 inventory, trong đó một row 0) và chạy lại sau khi đổi một lượng tồn test: giá trị vẫn là 41. Seed demo không phải dữ liệu thật.

## Sửa kỹ thuật trên nhánh review

- `backend/src/app.module.ts`: giữ đủ module từ hai nhánh.
- `backend/src/modules/products/`, `warehouses/`, `inventory/`: đồng bộ shape JSON, filter/pagination, validation, error và route theo tài liệu đã có; không đổi schema/contract. Chuyển inventory API tạm sang URL/method theo thiết kế.
- `backend/src/modules/orders/orders.service.ts`: dùng transaction/khóa hàng PostgreSQL cho PATCH/confirm/cancel và khóa Product trước khi tạo đơn hoặc import; timeout import 30 giây sau khi test 5.000 dòng vượt ngưỡng mặc định. Không đổi lựa chọn inactive còn mở.
- `backend/src/modules/orders/orders.controller.ts`: multipart parser phân biệt boundary thật với chuỗi giống boundary bên trong CSV và từ chối request thiếu đoạn kết.
- `backend/prisma/seed-catalog.ts`, `backend/package.json`: bỏ xóa dữ liệu, seed mẫu an toàn; tài liệu README và CSV mẫu được đồng bộ với dữ liệu demo và giới hạn sử dụng.
- `frontend/src/features/orders/`: tải các trang catalog và hiển thị lỗi tải thay vì âm thầm coi lỗi là danh sách rỗng.
- `backend/test/catalog.test.cjs`, `inventory.test.cjs`, `inventory-concurrency.integration.test.cjs`, `orders-product-concurrency.integration.test.cjs`, `orders.test.cjs`, `sprint1-http.integration.cjs`: kiểm tra validation, projection, tồn, transaction và HTTP; test HTTP có tạo dữ liệu và chỉ được dùng với server/database test riêng.

## Kiểm thử và giới hạn

Môi trường: macOS, Node 26.0.0/npm 11.12.1, PostgreSQL local 16 khởi tạo ở `/private/tmp`, database test riêng `fulfillops_test_integration` và `fulfillops_test_seed`, backend cổng 3309/3310, Vite 5179/5180. Không sử dụng hoặc reset database có sẵn. Docker daemon không truy cập được trong sandbox; Windows và Docker Compose chưa được xác minh.

- `npx openspec validate --all --strict`: 5/5 change hợp lệ về cấu trúc; không chứng minh hoàn thành nghiệp vụ.
- Test PostgreSQL hai kết nối `backend/test/inventory-concurrency.integration.test.cjs`: 2/2, Product hoặc Warehouse inactive trước khi Inventory lấy khóa thì trả 422 và không ghi. `backend/test/orders-product-concurrency.integration.test.cjs`: 2/2, tạo đơn thủ công và import CSV chờ Product đổi inactive, sau đó trả lỗi và không tạo đơn.
- `npm ci`, `npm run setup`, `prisma:migrate:deploy`, `prisma:seed` và `prisma:seed:catalog`: thành công trên môi trường test. `npm run check`, `npm run lint`, `npm run build`: đạt.
- `node --test backend/test/orders.test.cjs backend/test/inventory.test.cjs backend/test/catalog.test.cjs`: 23/23; nhiều test dùng mock, không tự chứng minh HTTP/PostgreSQL.
- `npm run test:auth --workspace=@fulfillops/backend`: 10/10; `test:database`: 2/2; `test:auth:integration`: 3/3 qua Vite.
- `npm run test --workspace=@fulfillops/frontend`: 4 test API, 2 test UI mock và 2 test catalog đạt; test UI thật mặc định skip; chạy riêng `AUTH_UI_REAL_BASE_URL=... npm run test:ui --workspace=@fulfillops/frontend` đạt 3/3, gồm JSDOM → Vite → NestJS → PostgreSQL với ba role. JSDOM không thay browser thật.
- `TEST_BASE=... TEST_DATABASE_URL=... FULFILLOPS_TEST_ALLOW_WRITES=yes node backend/test/sprint1-http.integration.cjs`: đạt trên server/database test riêng. Kiểm tra quyền, CSRF/Origin, validation, snapshot, availability, 2 confirm đồng thời, CSV hợp lệ/sai và rollback khi lỗi PostgreSQL ở đơn thứ hai. Test tạo dữ liệu và tạo/xóa trigger thử tạm thời; không chạy trên database thật.
- Test thủ công trình duyệt in-app: login Coordinator demo, tạo DRAFT bằng Product từ catalog, xem snapshot và kết quả ENOUGH/SHORTAGE/UNKNOWN. Chưa kiểm thử thao tác CSV upload hoặc mọi role bằng browser thật.
- Test CSV 5.000 record sau khi khóa Product: timeout mặc định 5 giây thất bại và rollback; sau khi đặt 30 giây, 201, 5.000 orders/items, khoảng 6,46 và 5,98 giây, hai lần trên database test local. Không suy ra năng lực production hay máy khác.

Còn thiếu: xác nhận các quyết định TV1, kiểm thử catalog lớn và đầy đủ role/biên, HTTPS/Secure, Docker/Windows, seed đơn mẫu và cập nhật SRS/OpenSpec/tài liệu khi quyết định xong. Sau đó cần thành viên nhóm review, kiểm thử lại nhánh cuối rồi mới cân nhắc merge.
