# Hướng dẫn bắt đầu Sprint 1 cho TV3, TV4 và TV5

> Tài liệu phân công/kịch bản theo thời điểm lập kế hoạch. Đối chiếu hành vi hiện hành với [baseline v3](README.md), quyết định [BR/DEC](business/decision-log-sprint-1.md) và [danh mục kiểm thử](testing/test-cases-sprint-1.md).
Tài liệu giao việc và cách bắt đầu, đối chiếu repository tại commit `4afc28d` trên `main`. Nguồn chính thức về **nghiệp vụ** là [nghiệp vụ Sprint 1](nghiep-vu-sprint-1.md); **API và dữ liệu** là [thiết kế dữ liệu/API](thiet-ke-du-lieu-api.md); **acceptance scenarios** nằm trong OpenSpec bên dưới; **người phụ trách** theo [phân công](phan-cong.md). Nếu có chỗ khác nhau, báo TV1; tài liệu này không tự thay quyết định nghiệp vụ.

## 1. Có thể bắt đầu đến đâu?

| Người | Phạm vi theo phân công | Bắt đầu ngay | Đang chờ |
|---|---|---|---|
| TV3 — Vũ Đức Tùng | WBS 1.5, 1.6, 1.10: sản phẩm, kho, tồn, dữ liệu mẫu | Đọc spec, code và test product, warehouse, inventory theo contract và schema hiện có; frontend kết nối API | Phối hợp TV1 khi thay file chung; mọi thay đổi schema/migration cần review; tích hợp với đơn cần TV4 |
| TV4 — Hoàng Bình Ngọc Quý | WBS 1.7–1.9: đơn thủ công, CSV, availability | Code các quy tắc và API đã chốt, parser/validator CSV, UI và test độc lập với fixture; phối hợp sớm để dùng dữ liệu thật | TV1 chốt trường hợp DRAFT tại §3; chạy đầu-cuối cần product/warehouse/inventory và dữ liệu mẫu của TV3 |
| TV5 — Lương Tuấn Anh | WBS 1.11: kiểm thử, chuẩn bị trình bày | Đọc tiêu chí, chuẩn bị ca test và dữ liệu giả/CSV, chạy test auth hiện có, chuẩn bị báo lỗi và kịch bản demo | Không thể nghiệm thu feature chưa tồn tại; cần build/commit tích hợp và dữ liệu TV3, luồng TV4 |

TV5 chịu trách nhiệm kiểm thử và chuẩn bị trình bày; tài liệu phân công không khẳng định TV5 phải làm một feature backend/frontend riêng. Các task test tự động cho TV5 ở đây là **gợi ý phối hợp**, không tự biến thành phân công bắt buộc.

**Bức tranh tích hợp:** TV3 tạo product + warehouse + inventory → TV4 chọn product tạo order, dùng inventory để tính availability → TV5 thử luồng thật và báo lại TV3/TV4; TV1 review contract, dữ liệu chung và điều phối tích hợp, TV2 phối hợp shell UI. Một người có thể dùng dữ liệu fixture trong test để làm song song; kết quả tích hợp chỉ đạt khi dùng API và PostgreSQL thật trên commit đã ghép.

## 2. Nền hiện có và giới hạn

- Cùng một repo, React/Vite ở `frontend/`, NestJS ở `backend/`, PostgreSQL mỗi môi trường; mỗi người có database local riêng nhưng **cùng thiết kế và lịch sử migration**. Không tạo app React/server Nest mới, package hay nguồn dữ liệu nghiệp vụ riêng.
- Schema bảy model và migration đầu đã có tại [`schema.prisma`](../backend/prisma/schema.prisma) và [`migration.sql`](../backend/prisma/migrations/20261031190000_sprint_1_foundation/migration.sql); seed hiện tạo tài khoản demo, chưa thay thế seed dữ liệu catalog/đơn. Không tạo lại bảng đã có. Khi cần thay schema, trao đổi TV1, sửa schema và tạo migration theo quy trình chung sau review; không tự reset/xóa dữ liệu dùng chung.
- Auth gồm `/api/auth/login`, `/api/auth/me`, `/api/auth/logout`. [`App.tsx`](../frontend/src/app/App.tsx) có login, workspace và điều hướng; các mục nghiệp vụ đang là placeholder, không phải feature đã xong. [`client.ts`](../frontend/src/shared/api/client.ts) là client dùng chung. Backend có [`DatabaseService`](../backend/src/database/database.service.ts), auth guard và prefix `/api`; các module nghiệp vụ và API tương ứng chưa có.
- Quyền, JSON `snake_case`, lỗi, pagination, tiền VND dạng chuỗi, CSV một file đã mô tả trong contract. Thiết kế trên giấy không chứng minh API đã chạy. Xem [README](../README.md) để chạy; theo thông tin TV1, Windows và macOS đã chạy được, nhưng repository chưa chứa bằng chứng chi tiết của lượt kiểm thử Windows mới. Các test nghiệp vụ mới chưa có kết quả.
- [`sprint-1.md`](sprint-1.md) và [`kiem-thu-sprint-1.md`](kiem-thu-sprint-1.md) ghi trạng thái hiện tại; repo có test auth/frontend, chưa có bộ test product/order.
- Migration đầu hiện đã có. Cần đối chiếu và kiểm thử migration đã có, không tạo lại; khi TV1 xác minh kết quả thì cập nhật trạng thái task tương ứng.
- Repo không có file riêng tên SRS được nhận diện trong cấu trúc đã kiểm tra. Hướng dẫn này dùng nghiệp vụ Sprint 1 và contract là nguồn yêu cầu hiện có; nếu nhóm có SRS ngoài repo, TV1 cần đối chiếu và cung cấp bản chuẩn trước khi khẳng định đã kiểm tra SRS đó. Các mục WBS dưới đây là mã phân công hiện có, không tự đặt mã User Story.

## 3. Một điểm cần TV1 chốt trước phần phụ thuộc

TV1 đã chốt: được kiểm tra availability của đơn CANCELLED theo tồn hiện tại để tham khảo, không khôi phục đơn hoặc đổi tồn; không thêm sản phẩm inactive vào đơn mới hoặc tăng số lượng đã đặt; đơn đã CONFIRMED trước khi sản phẩm inactive tiếp tục được chuẩn bị/giao, giữ thông tin lịch sử.

**Còn mở:** khi đơn DRAFT có dòng sản phẩm sau đó chuyển inactive, xử lý giữ dòng, sửa giảm số lượng và xác nhận thế nào? Việc thêm sản phẩm inactive vào đơn đã có hoặc giảm quantity của dòng inactive cũng chưa được chốt. Không được tự suy. **Đề xuất để TV1 cân nhắc:** giữ đơn nháp và hiển thị cảnh báo; không tăng quantity; chỉ cho xác nhận khi người điều phối đã bỏ hoặc thay sản phẩm inactive bằng sản phẩm active. Việc giảm quantity của dòng inactive cần TV1 nói rõ. Đề xuất này chưa được duyệt.

TV1 cập nhật nghiệp vụ, contract và OpenSpec sau khi quyết định. TV4 làm các nhánh còn lại; TV5 đánh dấu test phần chưa chốt BLOCKED, không tự đặt expected.

## 4. Cách làm chung trước khi code

1. Clone repo, làm theo [README](../README.md) cho hệ điều hành của mình, tạo `.env` riêng và database local theo hướng dẫn; không gửi `.env`, mật khẩu hoặc dữ liệu cá nhân lên Git/AI. Xác nhận login với các role, chạy migration/seed trên database local được chỉ định.
2. Mở terminal tại thư mục gốc, cập nhật main và tạo branch của mình:

   ```bash
   git switch main
   git pull --ff-only origin main
   git switch -c feature/tv3-catalog-inventory
   ```

   TV4 thay tên bằng `feature/tv4-orders-csv` hoặc tách branch nhỏ theo task; TV5 nếu tạo file kiểm thử/tài liệu dùng `test/tv5-sprint1`. Tên là gợi ý, không phải quy định bắt buộc. Không chạy lệnh khi có thay đổi chưa lưu/commit mà chưa hiểu ảnh hưởng.
3. Đọc yêu cầu + scenario + contract trước khi sửa. Các đường dẫn module mới ở dưới là **gợi ý, chưa tồn tại**. Nối vào app/backend chung; không tạo project mới.
4. Mỗi PR tập trung một phần có thể review; ghi WBS, mục đích, API/schema ảnh hưởng, lệnh kiểm thử, kết quả và phần chưa xong. Có người khác review, TV1 điều phối merge. Khi hai người đụng `App.tsx`, `app.module.ts`, schema hoặc seed: báo nhau, chia PR/điểm nối, cập nhật branch theo quy trình nhóm, giải quyết conflict cùng người liên quan; không ghi đè code của nhau.
5. Chạy tối thiểu `npm run lint`, `npm run check`, `npm run build`, test hiện có phù hợp và test feature mới. Chạy `npx --no-install openspec validate <tên-change> --strict` khi sửa spec; validation cấu trúc không thay test hành vi. `npm run test --workspace=@fulfillops/frontend`, `npm run test:auth --workspace=@fulfillops/backend` hiện có; test API/DB tích hợp có biến môi trường riêng, đọc README/test trước khi chạy. Không chạy test phá hủy trên database chung.
6. Commit, push **branch của mình**, tạo PR vào main theo quy trình nhóm. Ví dụ `git add <file>`, `git commit -m "..."`, `git push -u origin <ten-branch>`; kiểm tra `git status` và diff trước. Khi spec hoặc contract cần đổi, thảo luận TV1 rồi cập nhật nguồn liên quan trong PR được review.

## 5. TV3 — Sản phẩm, kho, tồn và dữ liệu mẫu

### Đọc theo thứ tự

1. [Phân công TV3](phan-cong.md#tv3--vũ-đức-tùng-sản-phẩm-kho-và-tồn), [nghiệp vụ §1–3](nghiep-vu-sprint-1.md#1-bối-cảnh-và-phạm-vi) và §6.
2. [Thiết kế §3.3–3.4, §4–5, §7.1–7.2, §9](thiet-ke-du-lieu-api.md#33-product) để xem field, quyền, API, ví dụ request/response và seed.
3. OpenSpec [proposal](../openspec/changes/quan-ly-san-pham-kho-ton/proposal.md), [design](../openspec/changes/quan-ly-san-pham-kho-ton/design.md), [spec danh mục](../openspec/changes/quan-ly-san-pham-kho-ton/specs/danh-muc-san-pham-kho/spec.md), [spec tồn](../openspec/changes/quan-ly-san-pham-kho-ton/specs/ton-kho-hien-tai/spec.md), [tasks](../openspec/changes/quan-ly-san-pham-kho-ton/tasks.md); đọc từng Scenario như một test cần có.
4. `backend/prisma/schema.prisma` và migration để biết Product/Warehouse/Inventory đã có; `backend/src/database/database.service.ts`, `backend/src/modules/auth/auth.controller.ts`, `auth.decorators.ts`, `auth.guards.ts`, `api-error.ts` để tái sử dụng database/quyền/lỗi; `backend/src/app.module.ts` để biết nơi đăng ký module. `frontend/src/app/App.tsx`, `frontend/src/shared/api/client.ts`, `frontend/src/features/README.md`, `frontend/src/styles.css` là chỗ tìm entrypoint, client và style chung.

### Thứ tự làm và đầu ra

1. Đối chiếu Product/Warehouse/Inventory hiện có với contract; ghi vấn đề thiếu cho TV1, không tự tạo migration riêng. Đặt test dữ liệu giả để kiểm tra unique/FK/quantity trên database test.
2. Tạo module nghiệp vụ trong `backend/src/modules/` **đường dẫn con dự kiến**, đăng ký trong `app.module.ts`; dùng `DatabaseService` thay kết nối mới. Làm trước API product `GET list/detail`, `POST`, `PATCH`, sau đó warehouse tương tự và tồn `GET /api/warehouses/:id/inventory`, `PUT /api/warehouses/:warehouse_id/inventory/:product_id`. Method, field và lỗi theo §7.1–7.2. Khai báo `@Authorized(...)` từng endpoint; các guard global sẽ từ chối nếu thiếu role.
3. Kiểm tra mã trim/lowercase và duy nhất, unit cố định, giá VND nguyên, kg nullable tối đa ba số lẻ, address bắt buộc; product/kho inactive thay xóa cứng. Coordinator ghi, warehouse chỉ đọc, driver bị chặn; kiểm thử cả bằng gọi API trực tiếp.
4. Với tồn, số nguyên không âm; **có record quantity 0** khác **không có record UNKNOWN**. Không ghi tồn cho product/kho inactive. Thống nhất với TV4: dùng Product/Warehouse/Inventory chung, mã/ID và dữ liệu thực; không cung cấp bảng tồn thứ hai.
5. Làm màn hình product/kho/tồn tại thư mục con dự kiến `frontend/src/features/`, dùng API client chung; phối hợp TV2/TV4 khi thay placeholder và router chung. Thể hiện loading/error/empty, inactive, unknown và quyền.
6. Mở rộng seed giả chạy lại an toàn, phối hợp TV1 với `backend/prisma/seed.cjs` hiện có, tạo ví dụ đủ/thiếu/unknown cho TV4/TV5; không chứa dữ liệu thật. Gửi TV4 danh sách API đã chạy, dữ liệu test và phiên bản commit/PR.

**Nghiệm thu:** mọi Scenario hai spec đạt; API đúng contract, test quyền/validation/trùng/race/zero–unknown/inactive đạt; seed chạy lại an toàn; UI gọi API thật; frontend → backend → PostgreSQL chạy trên migration chung. TV5 có thể tái hiện trên commit được review.

## 6. TV4 — Đơn thủ công, một CSV và availability

### Đọc theo thứ tự

1. [Phân công TV4](phan-cong.md#tv4--hoàng-bình-ngọc-quý-đơn-hàng-csv-và-đáp-ứng), [nghiệp vụ §2–3](nghiep-vu-sprint-1.md#2-thuật-ngữ-và-quy-tắc-dữ-liệu), §5–7.
2. [Thiết kế §3.5–3.7, §4–5, §7.3–7.4, §8 và §12](thiet-ke-du-lieu-api.md#35-order-và-orderitem); xem cả request/response, mã lỗi, projection, giới hạn và điểm còn mở. Xem [CSV mẫu](mau/order_import.csv).
3. OpenSpec [proposal](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/proposal.md), [design](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/design.md), spec [đơn](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/specs/quan-ly-don-hang/spec.md), [CSV](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/specs/nhap-don-hang-csv/spec.md), [availability](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/specs/kiem-tra-dap-ung/spec.md), [tasks](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/tasks.md).
4. Đọc các file schema, module, guard, error, client và App chung như TV3. Đặc biệt xem Order/OrderItem đã có; các file order trong `backend/src/modules/` và `frontend/src/features/` là **dự kiến**, chưa có.

### Thứ tự làm và đầu ra

1. Phối hợp TV3 thống nhất cách lấy sản phẩm active, định danh, snapshot và tồn; dùng schema/database chung. Dùng fixture trong test để phát triển song song; fixture không thay thế kiểm thử với API, dữ liệu và seed thật của TV3.
2. Viết backend đơn: tạo DRAFT nhiều item; mã đơn bắt buộc duy nhất; từ chối item trùng trong đơn và quantity không dương; lấy snapshot giá/tên/đơn vị/khối lượng. Làm list/detail theo projection từng role, suggest-code, create, patch, confirm, cancel theo contract §7.3. Coordinator ghi; warehouse/driver chỉ đọc thông tin tối thiểu, không lộ người nhận/địa chỉ/giá. Sửa quantity giữ snapshot; CONFIRMED sửa hợp lệ vẫn CONFIRMED; CANCELLED chỉ đọc. Nhánh DRAFT có sản phẩm chuyển inactive tại §3 chưa chốt, không giả định.
3. Làm nhập CSV đúng **một file** với năm cột theo §8, UTF-8/BOM, quoted CSV, giới hạn 5 MiB/5.000 record, nhóm order code, bắt trùng cặp, không ghi đè order cũ; lỗi nêu dòng/cột/lý do không tiết lộ dữ liệu nhạy cảm, tối đa 100 lỗi. Kiểm tra toàn bộ rồi transaction tạo DRAFT; lỗi thì rollback tất cả. Không thêm preview Sprint 1. Phối hợp TV1 trước khi thêm thư viện parser nếu cần.
4. Làm availability theo từng kho active và từng item: `ENOUGH`, `SHORTAGE`, `UNKNOWN`; shortage ưu tiên dù còn unknown, chi tiết giữ cả hai. Không ghép kho, giữ hàng hay sửa tồn. Coordinator/warehouse được xem, driver `403`; đọc tồn hiện tại từ nguồn chung. Đơn CANCELLED vẫn được xem kết quả tham khảo từ tồn hiện tại, không thay đổi trạng thái hay tồn.
5. Nối UI đơn/CSV/availability vào app chung, dùng client chung và dữ liệu thật. Phối hợp TV2/TV3 khi sửa `App.tsx`; gửi TV5 request/response và fixture hợp lệ/sai, commit và cách chạy.

**Nghiệm thu:** scenario ba spec đạt sau khi quy tắc DRAFT còn mở được quyết định; test snapshot, vòng đời, projection, CSV atomic/quoted/limit/lỗi, availability và quyền đạt; UI gọi API thật; kiểm tra lại với dữ liệu TV3 trên phiên bản đã tích hợp. Không gọi mock là kết quả tích hợp.

## 7. TV5 — Kiểm thử và chuẩn bị trình bày

### Đọc và chuẩn bị

1. [Phân công TV5](phan-cong.md#tv5--lương-tuấn-anh-kiểm-thử-và-chuẩn-bị-trình-bày), [kịch bản T01–T15](kiem-thu-sprint-1.md#kịch-bản-kiểm-thử), nghiệp vụ §1–3 và §5–7.
2. Đọc tất cả Scenario trong OpenSpec của TV3/TV4 ở trên và [auth](../openspec/changes/xac-thuc-phan-quyen-co-ban/specs/xac-thuc-phan-quyen/spec.md); đối chiếu API contract §4–8 cho dữ liệu/expected response. Khi spec không đủ để định expected result, báo TV1, nhất là điểm DRAFT ở §3.
3. Xem `backend/test/auth-security.test.cjs`, `backend/test/auth-api.integration.test.cjs`, `backend/test/database.integration.test.cjs`, `frontend/test/` và README để biết test hiện có; không nhầm test auth đã pass với test nghiệp vụ đã pass.

### Thứ tự thực hiện

1. Chuẩn bị bảng ca kiểm thử theo T01–T15: ID, WBS/scenario, điều kiện, input giả, bước, expected, actual, PASS/FAIL/BLOCKED, commit, hệ điều hành, môi trường và link lỗi. Chuẩn bị CSV đúng, sai header, duplicate, product inactive, file quá giới hạn, quoted newline và lỗi nhiều dòng; dùng dữ liệu giả. Chưa có feature thì đánh dấu BLOCKED, không ghi PASS.
2. Chạy lại auth/role hiện có, ghi commit và môi trường. Trao đổi TV3 về data đủ/thiếu/unknown, TV4 về danh sách endpoint và thời điểm có PR thử; chuẩn bị test ngay từ PR nhỏ.
3. Khi TV3 xong từng phần, test product/kho/tồn với quyền, inactive, quantity 0/không có record. Khi TV4 xong, test đơn, snapshot, projection, CSV atomic, availability và quyền; kiểm tra lỗi API trực tiếp lẫn UI. Với điểm DRAFT còn mở, chờ quyết định, không tự đặt expected.
4. Sau khi PR ghép, dùng migration/seed chung trên database test an toàn, chạy luồng đăng nhập → product/kho/tồn → đơn hoặc CSV → availability; ghi commit, test lại lỗi đã sửa. Chuẩn bị [kịch bản trình bày 8 bước](kiem-thu-sprint-1.md#kịch-bản-trình-bày--8-bước), ghi giới hạn còn lại.

**Nghiệm thu:** có kết quả tái hiện được cho các scenario áp dụng, bằng chứng commit/môi trường, danh sách lỗi và retest; kiểm thử đầu-cuối thật sau khi TV3/TV4 đã ghép. Việc TV5 tự viết test tự động hay nhận thêm implementation cần nhóm thống nhất, không mặc định là phân công hiện tại.

## 8. Thứ tự ghép và kiểm tra cuối

1. TV1 chốt điểm DRAFT còn mở, review schema/API chung; TV3 ưu tiên product + warehouse + inventory + seed; TV4 đồng thời làm các quy tắc order/CSV độc lập; TV5 chuẩn bị và test sớm.
2. Review PR nhỏ và ghép nền dữ liệu TV3; TV4 kết nối product, tồn và seed thật; phối hợp TV2 tại shell frontend. TV1 điều phối file chung và migration; không merge ép khi contract khác nhau.
3. TV5 chạy test trên commit đã ghép: ba role, UI/API/DB, lỗi validation, CSV rollback, snapshot/vòng đời, enough/shortage/unknown; TV3/TV4 sửa lỗi của mình, TV1/TV2 hỗ trợ nền.
4. Kết thúc khi scenario liên quan đạt, PR có review, không có lỗi chặn demo, tài liệu/contract/spec phản ánh hành vi thực tế, và TV5 ghi kết quả theo commit. Nếu một phần chưa xong phải nêu rõ giới hạn, không kết luận toàn Sprint 1 đã hoàn thành.
