# Giao việc Sprint 1 — TV4 Hoàng Bình Ngọc Quý

> Tài liệu phân công/kịch bản theo thời điểm lập kế hoạch. Đối chiếu hành vi hiện hành với [baseline v3](README.md), quyết định [BR/DEC](business/decision-log-sprint-1.md) và [danh mục kiểm thử](testing/test-cases-sprint-1.md).
Quý phụ trách WBS 1.7, 1.8 và 1.9: đơn hàng thủ công, nhập đơn bằng một file CSV và kiểm tra khả năng đáp ứng theo kho. Phần của Quý phải dùng Product, Warehouse, Inventory, frontend, backend và PostgreSQL chung của dự án; không tạo nguồn sản phẩm hoặc tồn kho thứ hai.

## 1. Đọc yêu cầu theo đúng thứ tự

1. Đọc [phân công hiện tại](phan-cong.md#tv4--hoàng-bình-ngọc-quý-đơn-hàng-csv-và-đáp-ứng) để hiểu đầu vào cần nhận từ TV3 và đầu ra TV5 sẽ kiểm thử.

2. Đọc [nghiệp vụ Sprint 1](nghiep-vu-sprint-1.md), tập trung mục 2, 3, 5, 6 và 7. Cần hiểu snapshot dòng đơn, trạng thái DRAFT/CONFIRMED/CANCELLED, projection theo role, UNKNOWN khác quantity 0 và nguyên tắc CSV atomic.

3. Repository hiện không có file riêng mang tên SRS. Dùng tài liệu nghiệp vụ trên làm nguồn yêu cầu và [thiết kế dữ liệu/API](thiet-ke-du-lieu-api.md) làm nguồn thiết kế. Nếu có SRS ngoài repository, gửi TV1 đối chiếu trước khi code khác contract hiện tại.

4. Trong tài liệu thiết kế, đọc mục 3.5, 3.6, 3.7, 4, 5, 7.3, 7.4, 8 và 12. Đọc kỹ request/response, mã lỗi, projection, giới hạn file và hai quy tắc liên quan sản phẩm inactive.

5. Đọc lần lượt OpenSpec [proposal](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/proposal.md), [design](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/design.md), [spec quản lý đơn](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/specs/quan-ly-don-hang/spec.md), [spec nhập CSV](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/specs/nhap-don-hang-csv/spec.md), [spec availability](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/specs/kiem-tra-dap-ung/spec.md) và [tasks](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/tasks.md).

## 2. Kiểm tra nền hiện có trước khi code

1. Mở [Prisma schema](../backend/prisma/schema.prisma) và [migration nền](../backend/prisma/migrations/20261031190000_sprint_1_foundation/migration.sql). Order và OrderItem đã tồn tại; Product, Warehouse và Inventory cũng đã nằm trong cùng schema. Không tạo lại các bảng này hoặc một database riêng.

2. Mở [DatabaseService](../backend/src/database/database.service.ts), [AppModule](../backend/src/app.module.ts), [hướng dẫn module backend](../backend/src/modules/README.md), [auth decorators](../backend/src/modules/auth/auth.decorators.ts), [auth guards](../backend/src/modules/auth/auth.guards.ts) và [API error](../backend/src/modules/auth/api-error.ts). Module đơn phải dùng database, quyền và error envelope chung.

3. Mở [App.tsx](../frontend/src/app/App.tsx), [API client chung](../frontend/src/shared/api/client.ts), [hướng dẫn feature frontend](../frontend/src/features/README.md) và [styles chung](../frontend/src/styles.css). Các route đơn hàng và nhập CSV hiện mới là điểm nối; không tạo React app hoặc client khác.

4. Kiểm tra API Product, Warehouse, Inventory của TV3 trên Pull Request hoặc branch tích hợp. Khi API chưa có, có thể dùng fixture trong unit test để làm song song, nhưng không đưa mock cố định vào kết quả nghiệm thu.

## 3. Làm đơn hàng thủ công trước

Trước khi sửa code, cập nhật `main` và tạo branch `feature/tv4-orders-csv` theo [quy trình nhóm](huong-dan-nhom.md).

1. Tạo module nghiệp vụ dưới `backend/src/modules/`, theo cấu trúc controller, service và validation của NestJS. Thống nhất với TV1 tên module và điểm đăng ký trước khi sửa AppModule.

2. Làm theo thứ tự `GET /api/orders/suggest-code`, `POST /api/orders`, `GET /api/orders`, `GET /api/orders/:id`, `PATCH /api/orders/:id`, `POST /api/orders/:id/confirm`, rồi `POST /api/orders/:id/cancel`.

3. Đơn mới phải là DRAFT, có mã duy nhất sau trim/lowercase, người nhận, địa chỉ giao bắt buộc và ít nhất một item. Một sản phẩm không được lặp trong cùng đơn; quantity phải là số nguyên dương.

4. Khi thêm sản phẩm, lấy snapshot mã, tên, đơn vị, giá và khối lượng từ Product hiện tại. Sửa quantity của dòng cũ giữ snapshot; thêm hoặc đổi sản phẩm lấy snapshot mới. Không đọc giá hiện tại để ghi đè lịch sử cũ.

5. Coordinator được tạo, sửa, xác nhận và hủy. Warehouse Staff và Driver chỉ đọc projection tối thiểu; không được thấy người nhận, địa chỉ giao hoặc giá. Backend phải thực thi quyền, không chỉ ẩn giao diện.

6. CONFIRMED vẫn được sửa hợp lệ và giữ trạng thái CONFIRMED. CANCELLED chỉ được đọc, không được sửa, khôi phục, xác nhận lại hoặc hủy lại.

## 4. Xử lý sản phẩm INACTIVE đúng phạm vi đã thống nhất

1. Sản phẩm inactive không được thêm vào đơn mới và không được tăng quantity của dòng đã có. Việc thêm sản phẩm inactive vào đơn đã tồn tại chưa chốt; hỏi TV1 trước khi triển khai nhánh đó.

2. Đơn đã CONFIRMED trước khi sản phẩm chuyển inactive vẫn giữ nguyên snapshot, tiếp tục được chuẩn bị và giao; không xóa dòng hoặc làm mất thông tin đơn cũ. Việc sửa các trường hoặc giảm quantity của dòng inactive vẫn cần TV1 làm rõ; không tự đặt quy tắc.

3. Với đơn DRAFT có sản phẩm vừa chuyển inactive, TV1 chưa chốt toàn bộ hành vi. Không tự quyết việc giữ nguyên, giảm quantity, bỏ dòng hay xác nhận. Tách nhánh validation này rõ ràng và báo TV1 trước khi hoàn thành PATCH/confirm cho trường hợp đó.

## 5. Làm nhập đơn bằng một file CSV

1. Dùng đúng năm cột trong [CSV mẫu](mau/order_import.csv): `order_code`, `recipient_name`, `delivery_address`, `product_code`, `quantity`. Thứ tự cột có thể đổi, nhưng không được thiếu, trùng hoặc thừa.

2. Parser phải hỗ trợ UTF-8, BOM và quoted field có xuống dòng; giới hạn 5 MiB và 5.000 data record. Mỗi record là một dòng hàng; các record cùng order code tạo một đơn DRAFT.

3. Dùng validator chung của đơn để kiểm tra order code, địa chỉ, product active, quantity và cặp order–product trùng. CSV không cập nhật order đã tồn tại và không nhận giá hoặc khối lượng từ file.

4. Kiểm tra toàn bộ file trước khi ghi. Nếu có lỗi thì rollback toàn bộ; trả tối đa 100 lỗi đầu gồm row, field và reason, đồng thời báo còn lỗi nếu bị cắt. Không phản chiếu dữ liệu người nhận nhạy cảm trong lỗi.

5. File hợp lệ tạo toàn bộ order/item trong một transaction và trả số đơn, số dòng hàng. Sprint 1 không có preview riêng và không lưu file CSV gốc.

6. Nếu cần thêm thư viện parser, trao đổi TV1 trước khi đổi dependency hoặc `package.json` chung.

## 6. Làm kiểm tra khả năng đáp ứng

1. Đọc Inventory của TV3 cho từng kho active và từng item của đơn. Có bản ghi và đủ là ENOUGH; có bản ghi nhưng thiếu là SHORTAGE; không có bản ghi là UNKNOWN.

2. Một kho có ít nhất một dòng thiếu thì kết luận SHORTAGE, kể cả còn dòng UNKNOWN; nếu không thiếu nhưng còn UNKNOWN thì kết luận UNKNOWN. Response vẫn giữ chi tiết cả dòng thiếu và dòng chưa có dữ liệu.

3. Không cộng tồn của nhiều kho, không giữ hàng, không trừ tồn và không thay đổi Inventory. Mỗi lần xem phải tính lại từ tồn hiện tại.

4. Coordinator và Warehouse Staff được xem availability; Driver phải nhận `403`.

5. Đơn CANCELLED vẫn được kiểm tra availability để tham khảo bằng snapshot của đơn và tồn kho hiện tại. Kết quả không khôi phục đơn, không đổi trạng thái, không sửa quantity và không thay đổi tồn.

## 7. Nối giao diện và phối hợp với TV3

1. Tạo feature con dưới `frontend/src/features/` cho danh sách, chi tiết, tạo/sửa đơn, nhập CSV và availability. Nối vào route placeholder của App.tsx; phối hợp TV2 và TV1 trước khi sửa shell, route hoặc styles chung.

2. Giao diện phải có loading, empty, error, no-permission, trạng thái đơn, lỗi validation theo dòng CSV và kết quả ENOUGH/SHORTAGE/UNKNOWN theo từng kho.

3. Thống nhất với Vũ Đức Tùng định dạng `product_id`, `product_code`, trạng thái active, API Product/Warehouse/Inventory, cách biểu diễn quantity 0 và UNKNOWN, cùng bộ seed đủ/thiếu/chưa có tồn.

4. Có thể viết service và test bằng fixture trước khi PR TV3 sẵn sàng. Trước nghiệm thu phải kết nối API, schema, migration, seed và PostgreSQL thật của dự án.

5. Báo TV1 trước khi đổi Prisma schema, migration, AppModule, App.tsx, API contract, quyền, error code hoặc dependency chung. Không sửa migration đã merge.

## 8. Kiểm thử và tạo Pull Request

1. Viết test cho mã đơn trùng, đơn không item, item trùng, quantity sai, snapshot, các transition, projection theo role, product inactive và CANCELLED.

2. Viết test CSV cho header thiếu/thừa/trùng, BOM, quoted newline, file quá giới hạn, order-level data không khớp, product sai/inactive, duplicate pair, hơn 100 lỗi và rollback toàn bộ.

3. Viết test availability cho đủ, thiếu, UNKNOWN, vừa thiếu vừa UNKNOWN, nhiều kho, tồn thay đổi, quyền và đơn CANCELLED. Trường hợp DRAFT có product inactive chỉ hoàn tất expected result sau khi TV1 chốt.

4. Chạy `npm run lint`, `npm run check`, `npm run build`, test feature mới và test hiện có phù hợp. Chạy `npx --no-install openspec validate don-hang-csv-kiem-tra-dap-ung --strict` nếu sửa OpenSpec.

5. Tạo branch từ main mới nhất, ví dụ `feature/tv4-orders-csv`. Pull Request phải ghi WBS, endpoint/màn hình, dữ liệu hoặc file chung ảnh hưởng, lệnh và kết quả test, dependency vào PR TV3, phần đang chờ TV1 và cách TV5 kiểm tra.

## Kết quả cần bàn giao

1. Người điều phối tạo, xem, sửa, xác nhận và hủy đơn đúng vòng đời; Warehouse Staff và Driver chỉ thấy projection được phép.

2. Nhập được một CSV hợp lệ thành các đơn DRAFT; CSV sai trả lỗi hữu ích và không lưu một phần.

3. Xem được ENOUGH, SHORTAGE và UNKNOWN theo từng kho bằng Inventory thật; đơn CANCELLED chỉ xem tham khảo, không gây thay đổi dữ liệu.

4. Sản phẩm inactive không được thêm vào đơn mới hoặc tăng quantity; đơn CONFIRMED cũ vẫn giữ snapshot và tiếp tục xử lý. Nhánh DRAFT inactive được ghi rõ là chờ quyết định nếu TV1 chưa chốt.

5. API, giao diện, test và Pull Request dùng database thật, tích hợp với dữ liệu của Vũ Đức Tùng và đủ thông tin để Lương Tuấn Anh kiểm thử.
