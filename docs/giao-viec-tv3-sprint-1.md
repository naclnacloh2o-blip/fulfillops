# Giao việc Sprint 1 — TV3 Vũ Đức Tùng

> Tài liệu phân công/kịch bản theo thời điểm lập kế hoạch. Đối chiếu hành vi hiện hành với [baseline v3](README.md), quyết định [BR/DEC](business/decision-log-sprint-1.md) và [danh mục kiểm thử](testing/test-cases-sprint-1.md).
Tùng phụ trách WBS 1.5, 1.6 và 1.10: sản phẩm, kho, tồn kho và dữ liệu mẫu. Phần của Tùng phải dùng ứng dụng React, backend NestJS, PostgreSQL và lịch sử migration chung của dự án. Không tạo ứng dụng, server, database hay bảng khác cho feature này.

## 1. Đọc yêu cầu theo đúng thứ tự

1. Đọc [phân công hiện tại](phan-cong.md#tv3--vũ-đức-tùng-sản-phẩm-kho-và-tồn) để nắm phạm vi của mình và phần phụ thuộc với TV4, TV5.

2. Đọc [nghiệp vụ Sprint 1](nghiep-vu-sprint-1.md), tập trung mục 1, 2, 3 và 6. Cần hiểu rõ mã được chuẩn hóa chữ thường, đơn vị tính cố định, giá VND, khối lượng kg tùy chọn, sản phẩm và kho chỉ ngừng hoạt động chứ không xóa cứng, tồn bằng 0 khác với chưa có bản ghi tồn.

3. Repository hiện không có file riêng mang tên SRS. Vì vậy, dùng [nghiệp vụ Sprint 1](nghiep-vu-sprint-1.md) làm nguồn yêu cầu nghiệp vụ và [thiết kế dữ liệu/API](thiet-ke-du-lieu-api.md) làm nguồn thiết kế chính thức. Nếu nhóm có SRS ngoài repository, gửi TV1 đối chiếu trước khi lấy làm căn cứ code.

4. Trong [thiết kế dữ liệu/API](thiet-ke-du-lieu-api.md), đọc mục 3.3, 3.4, 4, 5, 7.1, 7.2 và 9. Đây là nơi quy định field, quyền, endpoint, request, response, pagination, lỗi và dữ liệu mẫu.

5. Đọc lần lượt OpenSpec [proposal](../openspec/changes/quan-ly-san-pham-kho-ton/proposal.md), [design](../openspec/changes/quan-ly-san-pham-kho-ton/design.md), [spec danh mục sản phẩm và kho](../openspec/changes/quan-ly-san-pham-kho-ton/specs/danh-muc-san-pham-kho/spec.md), [spec tồn kho](../openspec/changes/quan-ly-san-pham-kho-ton/specs/ton-kho-hien-tai/spec.md) và [tasks](../openspec/changes/quan-ly-san-pham-kho-ton/tasks.md). Mỗi Scenario là một hành vi phải có test hoặc bằng chứng kiểm tra.

## 2. Đọc code nền trước khi tạo module

1. Mở [Prisma schema](../backend/prisma/schema.prisma) và [migration nền](../backend/prisma/migrations/20261031190000_sprint_1_foundation/migration.sql). Ba model Product, Warehouse và Inventory đã tồn tại; không tạo lại bảng hoặc lịch sử migration khác.

2. Mở [DatabaseService](../backend/src/database/database.service.ts), [AppModule](../backend/src/app.module.ts) và [hướng dẫn module backend](../backend/src/modules/README.md). Module mới phải dùng DatabaseService chung và được đăng ký trong AppModule.

3. Mở [auth decorators](../backend/src/modules/auth/auth.decorators.ts), [auth guards](../backend/src/modules/auth/auth.guards.ts) và [API error](../backend/src/modules/auth/api-error.ts). Mỗi endpoint phải khai báo role; không chỉ ẩn nút ở frontend.

4. Mở [App.tsx](../frontend/src/app/App.tsx), [API client chung](../frontend/src/shared/api/client.ts), [hướng dẫn feature frontend](../frontend/src/features/README.md) và [styles chung](../frontend/src/styles.css). Thêm feature vào ứng dụng hiện có, không tạo React app, Vite config hoặc `package.json` mới.

## 3. Làm Product trước

Trước khi sửa code, cập nhật `main` và tạo branch `feature/tv3-catalog-inventory` theo [quy trình nhóm](huong-dan-nhom.md).

1. Tạo module nghiệp vụ dưới `backend/src/modules/` theo cấu trúc controller, service và validation hiện có của NestJS. Tên thư mục và điểm đăng ký cần thống nhất với TV1 trước khi sửa AppModule vì đây là file chung.

2. Làm `GET /api/products`, `GET /api/products/:id`, `POST /api/products` và `PATCH /api/products/:id` theo contract mục 7.1.

3. Kiểm tra `product_code` sau trim và lowercase, không trùng; `unit` chỉ nhận danh sách đã duyệt; giá VND là số nguyên không âm và trả về dạng chuỗi; khối lượng có thể null, nếu có phải lớn hơn 0, không quá 100.000 kg và tối đa ba chữ số thập phân.

4. Coordinator được đọc và ghi; Warehouse Staff chỉ được đọc; Driver phải nhận `403`. Sprint 1 không có DELETE, muốn ngừng bán thì cập nhật `active=false`.

5. Sản phẩm inactive không được dùng khi tạo đơn mới hoặc tăng số lượng đặt. Các tình huống sửa đơn cũ còn mở do TV1 quyết định và TV4 triển khai; Tùng chỉ cần bảo đảm API sản phẩm trả trạng thái active chính xác và không làm mất dữ liệu cũ.

## 4. Làm Warehouse sau Product

1. Làm `GET /api/warehouses`, `GET /api/warehouses/:id`, `POST /api/warehouses` và `PATCH /api/warehouses/:id` theo contract mục 7.2.

2. Chuẩn hóa và kiểm tra duy nhất `warehouse_code`; tên và địa chỉ không được rỗng; địa chỉ tối đa 500 ký tự. Warehouse inactive không tham gia thao tác tồn mới hoặc availability mới nhưng dữ liệu lịch sử vẫn đọc được.

3. Áp dụng quyền giống catalog: Coordinator được ghi, Warehouse Staff chỉ đọc, Driver bị chặn. Không tạo DELETE cho kho.

## 5. Làm Inventory sau khi Product và Warehouse ổn định

1. Làm `GET /api/warehouses/:id/inventory` và `PUT /api/warehouses/:warehouse_id/inventory/:product_id` theo contract.

2. Mỗi cặp kho–sản phẩm chỉ có tối đa một bản ghi; quantity phải là số nguyên không âm. Không cho cập nhật tồn khi sản phẩm hoặc kho inactive.

3. Giữ đúng hai trường hợp khác nhau: có bản ghi quantity bằng 0 là tồn đã biết bằng 0; không có bản ghi là `UNKNOWN`. Khi lọc một sản phẩm chưa có bản ghi tồn tại kho, response phải thể hiện trạng thái theo contract, không tự tạo quantity 0.

4. Không làm lịch sử nhập xuất, giữ hàng, trừ hàng hoặc phân bổ trong Sprint 1.

## 6. Nối giao diện vào frontend chung

1. Tạo feature con cho sản phẩm và tồn kho bên dưới `frontend/src/features/`, sau đó nối vào các route placeholder đang có trong App.tsx. Khi cần sửa App.tsx hoặc styles dùng chung, báo TV2 và TV1 để tránh xung đột với TV4.

2. Màn hình phải có trạng thái tải, rỗng, lỗi, không có quyền, active/inactive và phân biệt quantity 0 với UNKNOWN. Các form tạo/sửa phải hiển thị lỗi validation từ API.

3. Dùng API client chung; không tạo client HTTP hoặc dữ liệu mock cố định thay cho backend thật.

## 7. Chuẩn bị dữ liệu mẫu và phối hợp

1. Phối hợp TV1 trước khi sửa [seed chung](../backend/prisma/seed.cjs). Seed phải chạy lại không tạo bản ghi trùng và không chứa dữ liệu thật hay secret.

2. Chuẩn bị ít nhất hai kho active và nhiều sản phẩm active để tạo ba tình huống: một kho đủ toàn bộ mặt hàng, một kho thiếu ít nhất một mặt hàng, và một cặp kho–sản phẩm hoàn toàn chưa có Inventory để TV4/TV5 kiểm tra UNKNOWN.

3. Thống nhất với Hoàng Bình Ngọc Quý cách dùng `product_id`, `product_code`, trạng thái active, snapshot và dữ liệu tồn. Quý phải dùng đúng Product, Warehouse, Inventory và Database chung, không tạo bảng hoặc nguồn tồn riêng.

4. Báo TV1 trước khi thay Prisma schema, tạo migration, sửa AppModule, App.tsx, seed chung, API contract hoặc quyền. Nếu schema hiện tại thiếu, mô tả lý do và ảnh hưởng trong Pull Request; không tự sửa migration đã merge.

## 8. Kiểm thử và tạo Pull Request

1. Viết test cho mã trùng sau chuẩn hóa, unit sai, giá và kg sai, địa chỉ rỗng, quantity âm hoặc không nguyên, cặp inventory trùng, product/kho inactive, quyền của ba role và race/unique conflict.

2. Kiểm tra riêng trường hợp quantity 0 và không có Inventory. Chạy API với PostgreSQL thật trên database development/test an toàn, không chỉ mock service.

3. Chạy `npm run lint`, `npm run check`, `npm run build`, test feature mới và test hiện có liên quan. Chạy `npx --no-install openspec validate quan-ly-san-pham-kho-ton --strict` nếu có sửa OpenSpec.

4. Tạo branch từ main mới nhất, ví dụ `feature/tv3-catalog-inventory`. Pull Request phải ghi WBS, endpoint/màn hình đã làm, dữ liệu hoặc migration ảnh hưởng, lệnh và kết quả test, phần còn thiếu và cách TV4/TV5 dùng dữ liệu mẫu.

## Kết quả cần bàn giao

1. API Product, Warehouse và Inventory đúng contract, đúng quyền và chạy với PostgreSQL thật.

2. Màn hình sản phẩm, kho và tồn kho được nối vào frontend chung, có đầy đủ trạng thái tải, rỗng, lỗi và không có quyền.

3. Seed dữ liệu mẫu chạy lại an toàn, tạo được tình huống đủ hàng, thiếu hàng và chưa có thông tin tồn kho.

4. Test validation, quyền, active/inactive và zero/UNKNOWN có kết quả rõ ràng; lint, typecheck và build đạt.

5. Pull Request có thể review, nêu rõ file chung đã sửa và thông tin cần Hoàng Bình Ngọc Quý, Lương Tuấn Anh dùng để tích hợp và kiểm thử.
