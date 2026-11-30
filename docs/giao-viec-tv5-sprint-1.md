# Giao việc Sprint 1 — TV5 Lương Tuấn Anh

> Tài liệu phân công/kịch bản theo thời điểm lập kế hoạch. Đối chiếu hành vi hiện hành với [baseline v3](README.md), quyết định [BR/DEC](business/decision-log-sprint-1.md) và [danh mục kiểm thử](testing/test-cases-sprint-1.md).
Anh phụ trách WBS 1.11: kiểm thử, nghiệm thu Sprint 1 và chuẩn bị trình bày. Anh không phải tự xây một feature backend/frontend mới. Công việc chính là biến yêu cầu và Acceptance Criteria thành test case có thể chạy lại, kiểm tra từng Pull Request và ghi bằng chứng theo đúng commit.

## 1. Đọc yêu cầu và Acceptance Criteria

1. Đọc [phân công hiện tại](phan-cong.md#tv5--lương-tuấn-anh-kiểm-thử-và-chuẩn-bị-trình-bày) và [kịch bản kiểm thử T01–T15](kiem-thu-sprint-1.md#kịch-bản-kiểm-thử). Đây là điểm bắt đầu để biết phạm vi, người phải sửa lỗi và kết quả mong đợi.

2. Đọc [nghiệp vụ Sprint 1](nghiep-vu-sprint-1.md), tập trung vai trò và quyền, quy tắc dữ liệu, vòng đời đơn, availability và CSV một file. Đọc [thiết kế dữ liệu/API](thiet-ke-du-lieu-api.md), tập trung mục 4 đến 8 để biết request, response, status code và lỗi mong đợi.

3. Repository hiện không có file riêng mang tên SRS. Dùng tài liệu nghiệp vụ làm nguồn yêu cầu và tài liệu thiết kế/API làm nguồn kỹ thuật. Nếu nhóm cung cấp SRS bên ngoài, báo TV1 đối chiếu trước khi dùng làm expected result.

4. Đọc Acceptance Criteria trong OpenSpec [xác thực và phân quyền](../openspec/changes/xac-thuc-phan-quyen-co-ban/specs/xac-thuc-phan-quyen/spec.md), [danh mục sản phẩm và kho](../openspec/changes/quan-ly-san-pham-kho-ton/specs/danh-muc-san-pham-kho/spec.md), [tồn kho](../openspec/changes/quan-ly-san-pham-kho-ton/specs/ton-kho-hien-tai/spec.md), [đơn hàng](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/specs/quan-ly-don-hang/spec.md), [CSV](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/specs/nhap-don-hang-csv/spec.md) và [availability](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/specs/kiem-tra-dap-ung/spec.md).

5. Mã F01–F03 chỉ được tìm thấy trong bản kế hoạch cũ `Ke_hoach_Agile_FulfillOps.xlsx.inspect.ndjson`, không nằm trong repository và dùng WBS khác tài liệu hiện hành. Dùng mapping đó để nhóm test: F01 là auth; F02 là đơn hàng/CSV; F03 là catalog/inventory và phần chuẩn bị availability. Dùng [phân công hiện hành](phan-cong.md) để xác định owner: availability do Hoàng Bình Ngọc Quý triển khai, còn Vũ Đức Tùng cung cấp Product, Warehouse và Inventory. Khi báo cáo phải ghi cả mã F01/F02/F03 tham khảo và WBS hiện hành để tránh chuyển việc sai người.

## 2. Xem test hiện có và chạy baseline

1. Đọc [test bảo mật auth](../backend/test/auth-security.test.cjs), [test HTTP auth](../backend/test/auth-api.integration.test.cjs), [test database](../backend/test/database.integration.test.cjs), [test API client frontend](../frontend/test/api.test.mjs) và [test UI auth](../frontend/test/auth-ui.test.tsx).

2. Đọc [README chung](../README.md), [README backend](../backend/README.md), [README frontend](../frontend/README.md) và các script trong [package.json](../package.json), [backend/package.json](../backend/package.json), [frontend/package.json](../frontend/package.json) để biết điều kiện môi trường và lệnh chạy.

3. Trước khi kiểm tra Pull Request mới, ghi commit, hệ điều hành, Node/npm, PostgreSQL/Docker, cấu hình test không chứa secret và kết quả baseline. Chạy `npm run lint`, `npm run check`, `npm run build`, `npm run test --workspace=@fulfillops/frontend` và `npm run test:auth --workspace=@fulfillops/backend`. Các test integration/database cần biến môi trường riêng; đọc README và source test trước, chỉ dùng database test an toàn.

4. Không ghi PASS cho một luồng chỉ vì build hoặc test auth đạt. Feature chưa có hoặc dependency chưa sẵn sàng phải ghi BLOCKED cùng lý do.

## 3. Lập Test Case F01 — đăng nhập và phân quyền

1. Chuyển T01, T02 và T15 cùng Scenario auth thành test đăng nhập đúng/sai, username trim/lowercase, session 8 giờ, refresh giữ phiên, logout thu hồi đúng phiên, nhiều phiên độc lập, user inactive, role và endpoint bị chặn.

2. Kiểm tra ba role Coordinator, Warehouse Staff và Driver; kiểm tra frontend ẩn/hiện menu đúng, đồng thời gọi API trực tiếp để chắc backend vẫn chặn sai quyền.

3. Kiểm tra lỗi Origin và CSRF theo test hiện có; không ghi cookie, token, password hoặc secret vào báo cáo lỗi.

4. Ghi rõ phần nào chạy trên Windows, phần nào chạy trên macOS. Thông tin “hệ thống chạy được” không thay kết quả test theo commit cụ thể.

## 4. Lập Test Case F02 — đơn hàng và CSV

1. Chuyển T05–T09 và T13 cùng OpenSpec TV4 thành test đơn nhiều item, mã trùng, item trùng, quantity sai, snapshot, tổng tiền lớn, DRAFT/CONFIRMED/CANCELLED và projection theo role.

2. Kiểm tra sản phẩm inactive không được thêm vào đơn mới hoặc tăng quantity. Đơn đã CONFIRMED trước khi product inactive vẫn giữ snapshot, tiếp tục xử lý và không mất dữ liệu.

3. Việc thêm product inactive vào đơn đã tồn tại, giảm quantity của dòng inactive và trường hợp DRAFT có product vừa inactive chưa được TV1 chốt đầy đủ. Ghi BLOCKED cho expected result của thao tác giữ, giảm, bỏ dòng hoặc confirm; không tự chọn kết quả.

4. Chuẩn bị CSV hợp lệ, sai header, thừa/trùng cột, BOM, quoted newline, order data không nhất quán, duplicate pair, product thiếu/inactive, quantity sai, order code đã tồn tại, file quá 5 MiB, quá 5.000 record và hơn 100 lỗi. Xác nhận file sai không tạo bất kỳ order/item nào.

5. Khi API Product của TV3 chưa có, chuẩn bị fixture để test validator độc lập và ghi rõ giới hạn. Nghiệm thu cuối phải dùng product thật trong database chung.

## 5. Lập Test Case F03 — sản phẩm, kho, tồn và phần availability liên quan

1. Chuyển T03, T04, T10, T11 và T14 cùng OpenSpec TV3 và spec availability của TV4 thành test Product, Warehouse, Inventory và kết quả đáp ứng.

2. Kiểm tra tạo/xem/sửa/ngừng Product và Warehouse, quyền theo role, mã trùng sau chuẩn hóa, unit sai, giá VND, kg nullable, địa chỉ bắt buộc và inactive.

3. Kiểm tra Inventory số nguyên không âm, cặp warehouse–product duy nhất, quantity 0 và không có record là hai trường hợp khác nhau, product/kho inactive không được cập nhật tồn. Kiểm tra seed chạy lại không trùng và tạo được đủ dữ liệu ENOUGH, SHORTAGE, UNKNOWN.

4. Kiểm tra availability cho kho đủ, thiếu, chưa có record, vừa thiếu vừa UNKNOWN, nhiều kho và tồn thay đổi. Xác nhận hệ thống không cộng kho, không giữ/trừ hàng và Driver nhận `403`.

5. Kiểm tra đơn CANCELLED vẫn xem được availability dựa trên snapshot và tồn hiện tại; việc xem không đổi trạng thái đơn, không phục hồi đơn và không thay đổi tồn.

6. Ghi rõ ownership khi báo lỗi: lỗi Product/Warehouse/Inventory gửi Vũ Đức Tùng; lỗi tính availability, quyền xem availability hoặc dùng snapshot đơn gửi Hoàng Bình Ngọc Quý.

## 6. Chuẩn bị dữ liệu và cách ghi kết quả

1. Dùng ba tài khoản demo theo role từ seed local; không chép password, cookie hoặc secret vào test case. Chuẩn bị nhiều product, ít nhất hai kho active, Inventory đủ/thiếu/0/missing, đơn hợp lệ, đơn sai và các file CSV ở mục 5.

2. Mỗi test case phải có mã, feature F01/F02/F03, WBS hoặc OpenSpec Scenario, điều kiện, dữ liệu vào, bước thực hiện, kết quả mong đợi, kết quả thực tế, trạng thái PASS/FAIL/BLOCKED, commit, môi trường và link lỗi.

3. Với FAIL, ghi thao tác tái hiện ngắn nhất, request/response đã che dữ liệu nhạy cảm, ảnh hoặc log cần thiết, mức ảnh hưởng và người phụ trách: lỗi catalog/inventory gửi Vũ Đức Tùng; lỗi order/CSV/availability gửi Hoàng Bình Ngọc Quý; lỗi nền/auth/UI chung báo TV1/TV2.

4. Sau khi lỗi được sửa, chạy lại test gốc và các test liên quan rồi ghi RETEST PASS hoặc RETEST FAIL trên commit mới. Không sửa expected result để biến lỗi thành PASS.

## 7. Kiểm thử Pull Request và luồng tích hợp

1. Với PR của Vũ Đức Tùng, kiểm tra trước Product, Warehouse, Inventory, role, validation, seed và zero/UNKNOWN. Ghi rõ dependency nào còn chờ.

2. Với PR của Hoàng Bình Ngọc Quý, kiểm tra đơn thủ công, projection, CSV và availability. Có thể dùng fixture để kiểm tra sớm, nhưng kết quả nghiệm thu cuối phải chạy với API và PostgreSQL thật cùng dữ liệu TV3.

3. Sau khi tích hợp, chạy lại toàn bộ luồng: đăng nhập → tạo sản phẩm → tạo kho → nhập tồn → tạo hoặc nhập đơn → xác nhận → xem availability → đổi tồn và kiểm tra lại → hủy đơn và xem availability tham khảo → logout.

4. Chạy lại test ba role, frontend → backend → PostgreSQL và khôi phục môi trường từ migration/seed. Ghi commit tích hợp; không trộn kết quả của nhiều commit thành một lần nghiệm thu.

## 8. Chuẩn bị demo Sprint 1

1. Dùng [kịch bản trình bày 8 bước](kiem-thu-sprint-1.md#kịch-bản-trình-bày--8-bước) làm khung. Chuẩn bị sẵn dữ liệu demo nhỏ, dễ nhớ, có một kho đủ, một kho thiếu và một cặp UNKNOWN.

2. Chuẩn bị một CSV hợp lệ và một CSV sai có lỗi rõ ràng. Kiểm tra trước đường dẫn file, trạng thái database và tài khoản demo trên máy trình bày.

3. Viết hướng dẫn chạy ngắn cho Windows và macOS dựa trên README chung, gồm clone/pull commit, `.env` local, database/migration/seed, khởi động frontend/backend và URL mở. Không chép secret vào hướng dẫn.

4. Chạy rehearsal trên đúng commit demo, ghi lỗi còn lại và phương án xử lý nếu một bước bị BLOCKED. Đây là demo Sprint 1, không gọi là triển khai production.

## Kết quả cần bàn giao

1. Danh sách Test Case F01, F02, F03 có nguồn Acceptance Criteria, dữ liệu, expected result và trạng thái rõ ràng; ghi cả WBS/owner hiện hành vì mapping mã feature lấy từ kế hoạch cũ.

2. Báo cáo kết quả theo commit và môi trường, phân biệt PASS, FAIL, BLOCKED; không để lộ secret hoặc dữ liệu cá nhân.

3. Danh sách lỗi có bước tái hiện, bằng chứng cần thiết, người phụ trách và kết quả kiểm thử lại sau sửa.

4. Kết quả kiểm thử tích hợp frontend, API và PostgreSQL thật cho luồng Sprint 1 sau khi PR TV3/TV4 được ghép.

5. Kịch bản demo, dữ liệu demo, CSV mẫu và hướng dẫn chạy trên Windows/macOS đủ để nhóm thực hiện lại trên commit đã chốt.
