# Phân công theo feature

> Tài liệu phân công/kịch bản theo thời điểm lập kế hoạch. Đối chiếu hành vi hiện hành với [baseline v3](README.md), quyết định [BR/DEC](business/decision-log-sprint-1.md) và [danh mục kiểm thử](testing/test-cases-sprint-1.md).
Tài liệu này ghi trách nhiệm và phụ thuộc hiện có; theo dõi tình trạng thực tế tại [Sprint 1](sprint-1.md). Kết quả là mục tiêu thực hiện, không có nghĩa feature đã được triển khai. TV1 là người quản lý duy nhất.

Mọi thành viên dùng cùng frontend, backend, database theo môi trường và lịch sử migration. Đọc [nghiệp vụ](nghiep-vu-sprint-1.md), [thiết kế dữ liệu/API](thiet-ke-du-lieu-api.md), [quy trình nhóm](huong-dan-nhom.md) và [kiểm thử](kiem-thu-sprint-1.md).

| Feature | WBS | Phụ trách | OpenSpec và đầu ra tích hợp |
|---|---|---|---|
| Nền tảng, yêu cầu, thiết kế, giao diện và tài khoản | 1.1–1.4 | TV1 + TV2; TV1 quản lý và thiết kế chung | [Xác thực/phân quyền](../openspec/changes/xac-thuc-phan-quyen-co-ban/proposal.md); TV1 backend auth, TV2 frontend auth |
| Sản phẩm, kho, tồn, dữ liệu mẫu | 1.5, 1.6, 1.10 | TV3 | [Sản phẩm/kho/tồn](../openspec/changes/quan-ly-san-pham-kho-ton/proposal.md); dữ liệu chung cho TV4 và TV5 |
| Đơn thủ công, CSV, đáp ứng | 1.7–1.9 | TV4 | [Đơn/CSV/đáp ứng](../openspec/changes/don-hang-csv-kiem-tra-dap-ung/proposal.md); dùng dữ liệu TV3, cung cấp luồng cho TV5 |
| Kiểm thử và trình bày | 1.11 | TV5 | [Kịch bản tích hợp](kiem-thu-sprint-1.md); gửi lỗi có bước tái hiện cho nhóm liên quan |

Feature auth đã có; frontend bắt đầu tại [frontend/README.md](../frontend/README.md), backend tại [backend/README.md](../backend/README.md). [Prisma schema](../backend/prisma/schema.prisma) có bảy model nền; feature sản phẩm/đơn và API tương ứng chưa được triển khai. Không tạo project hay database riêng cho feature.


## TV1 — Nguyễn Minh Khôi: Product Manager, kiến trúc và tích hợp

- **WBS 1.1:** chốt phạm vi, thuật ngữ, actor, quyền, trạng thái, lỗi và tiêu chí nghiệm thu cùng TV2; yêu cầu TV5 kiểm tra tính kiểm thử được.
- **WBS 1.2:** thiết kế/duyệt ERD, API, CSV, xác thực, migration và dữ liệu mẫu; TV1 phụ trách migration đầu, TV3/TV4 góp ý. Chỉ tạo migration sau khi tài liệu và OpenSpec đã đồng bộ/review.
- **WBS 1.4:** cùng TV2 xây đăng nhập và quyền theo OpenSpec được duyệt; TV1 phụ trách backend xác thực, TV2 phụ trách giao diện và kết nối. Người dùng tự đăng ký/quên mật khẩu chưa thuộc phạm vi Sprint 1.
- **Đầu vào:** kế hoạch, quyết định sản phẩm của TV1, ví dụ và câu hỏi từ TV2–TV5. **Đầu ra:** quyết định và spec được duyệt; API/ERD đủ để nhóm triển khai; thứ tự tích hợp, review và bản trình bày.
- **Phối hợp:** trực tiếp hỗ trợ TV3/TV4 khi cần; review schema, migration, API và các file chung; điều phối xử lý conflict và TV1 merge PR. Quản lý thay đổi ảnh hưởng đến dữ liệu, API và các file dùng chung.
- **Xong khi:** TV3/TV4 hiểu đầu vào–đầu ra, TV5 viết được expected result, các PR cần thiết được review, luồng tích hợp chạy được trên phiên bản Git xác định. Kiểm thử Windows Docker chưa được xác nhận.

## TV2 — Nguyễn Duy Anh: luồng giao diện và tài khoản

- **WBS 1.1, 1.3, 1.4:** cùng TV1 chốt tiêu chí; thiết kế bố cục, điều hướng, trạng thái tải/lỗi/rỗng; xây frontend đăng nhập và kết nối backend do TV1 phụ trách.
- **Bắt đầu:** `frontend/src/app/App.tsx`, `frontend/src/features/README.md`, tài liệu nghiệp vụ và API được TV1 duyệt. App hiện dùng History API cho các route nền; TV3/TV4 thay placeholder và nối màn hình theo contract chung.
- **Đầu vào:** quyền, luồng và contract của TV1. **Đầu ra:** màn hình dùng chung, giao diện đăng nhập, nguyên tắc bố cục giúp TV3/TV4 ghép feature; xác minh Docker trên Windows cùng TV1 khi thuận tiện.
- **Phối hợp:** TV3/TV4 nối màn hình của họ; TV5 kiểm tra các trạng thái UI. Không tạo app React, client API hoặc `package.json` riêng.

## TV3 — Vũ Đức Tùng: sản phẩm, kho và tồn

- **WBS 1.5, 1.6, 1.10:** quản lý sản phẩm/kho/tồn và dữ liệu mẫu; đơn vị cố định, giá VND, khối lượng kg tùy chọn theo contract. Không làm lịch sử nhập/xuất.
- **Bắt đầu:** [nghiệp vụ](nghiep-vu-sprint-1.md), [thiết kế dữ liệu và API](thiet-ke-du-lieu-api.md), `frontend/src/features/README.md`, `backend/src/modules/README.md`, `backend/prisma/schema.prisma`; chỉ thêm model/migration theo thiết kế TV1 duyệt.
- **Đầu vào:** mã/field, quyền và API do TV1 chốt; UI chung của TV2. **Đầu ra:** dữ liệu sản phẩm, kho, tồn thật và cách dùng thống nhất để TV4 kiểm tra đáp ứng; dữ liệu mẫu có thể tạo lại để TV5 kiểm thử.
- **Phối hợp:** TV1 hỗ trợ schema/API/tích hợp; TV2 phối hợp giao diện; TV4 xác nhận mã và ý nghĩa dữ liệu; TV5 thử đủ/thiếu/chưa có dữ liệu. Phân biệt không có bản ghi tồn với tồn đã khai báo bằng 0.

## TV4 — Hoàng Bình Ngọc Quý: đơn hàng, CSV và đáp ứng

- **WBS 1.7, 1.8, 1.9:** đơn thủ công, nhập CSV, kiểm tra khả năng đáp ứng; CSV vẫn thuộc Sprint 1. Đơn và chi tiết đơn là hai bảng theo thiết kế được duyệt.
- **Bắt đầu:** [nghiệp vụ](nghiep-vu-sprint-1.md), [thiết kế dữ liệu và API](thiet-ke-du-lieu-api.md) và contract do TV1 duyệt; dùng `frontend/src/features/`, `backend/src/modules/` và Prisma chung, không tạo nguồn tồn thứ hai.
- **Đầu vào:** API/mã sản phẩm, kho, tồn của TV3; vòng đời đơn của TV1; [contract CSV](thiet-ke-du-lieu-api.md#8-contract-một-file-csv), xử lý toàn bộ hoặc không lưu gì. **Đầu ra:** luồng đơn/CSV và availability dùng dữ liệu thật để TV5 kiểm tra.
- **Phối hợp:** TV1 hỗ trợ API/schema/tích hợp; TV2 hỗ trợ UI; TV3 cung cấp dữ liệu thực; TV5 chuẩn bị file đúng/sai. Mock chỉ giúp làm song song; phải nối API/database thật trước khi kết luận tích hợp đạt.

## TV5 — Lương Tuấn Anh: kiểm thử và chuẩn bị trình bày

- **WBS 1.11:** đọc tiêu chí đã duyệt, chuẩn bị ca đúng/sai, test data và file CSV mẫu; test từng phần sớm rồi test luồng tích hợp.
- **Bắt đầu:** [kịch bản kiểm thử](kiem-thu-sprint-1.md), các kịch bản trong tài liệu kiểm thử và OpenSpec liên quan.
- **Đầu vào:** tiêu chí của TV1/TV2, dữ liệu TV3, luồng đơn TV4. **Đầu ra:** kết quả pass/fail theo commit, lỗi có bước tái hiện, kiểm tra lại sau sửa và kịch bản trình bày.
- **Phối hợp:** trả lỗi theo đúng nhóm; TV1 quyết định ưu tiên. Không gọi code chưa có, test runner hay CI là đã tồn tại.

## TV6 — Phan Trung Kiên: phân bổ và giữ hàng, Sprint 2

- **WBS 2.1–2.4:** phân tích quy tắc, dữ liệu phần hàng, đề xuất phân bổ và phê duyệt/giữ hàng; chuẩn bị kiểm thử Sprint 2. Những quyết định schema/API và nghiệp vụ chung do TV1 chốt.
- **Đầu vào:** đơn đã xác nhận, tồn kho và ranh giới Sprint 1; phối hợp TV1/TV4. **Đầu ra dự kiến:** phần hàng sau phê duyệt để TV7 sử dụng. Sprint 1 không tự thực hiện giữ hàng.

## TV7 — Trần Ngọc Giao: nhân viên và nhiệm vụ kho, Sprint 2

- **WBS 2.5–2.8 và phối hợp 2.9:** nhân viên/lịch, nhiệm vụ kho, chênh lệch/sự cố và đề xuất nhân viên phù hợp. Phụ thuộc phần hàng từ TV6 và quy tắc TV1 chốt.
- **Đầu ra dự kiến:** nhiệm vụ và trạng thái chuẩn bị hàng; không tự giả định nhiệm vụ này đã có ở Sprint 1.

## TV8 — Trần Ngọc Tuấn: tài xế, xe và chuyến, Sprint 3

- **WBS 3.1–3.4:** tài xế/xe/lịch, tạo chuyến, phân công, cập nhật kết quả; phối hợp TV4/TV7 và TV1. Phần giao vận là kế hoạch cần tinh chỉnh sau Sprint 2.
- **Sprint 1:** vai trò tài xế có quyền xem đơn và dòng hàng theo ma trận đã duyệt để kiểm chứng, không coi danh sách chung là chuyến đã phân công và không tự xây chức năng cập nhật giao hàng.
- **Sprint 4:** cùng TV1/TV2 phụ trách nhóm H; TV5 phối hợp kiểm thử theo kế hoạch gốc.

## Tiêu chí kết quả và giới hạn sprint sau

- TV1–TV4: phần được giao đáp ứng scenario trong OpenSpec, có hướng dẫn kiểm tra và được ghép vào hệ thống chung; TV5 có thể chạy lại. TV5 ghi kết quả theo phiên bản Git, báo lỗi và kiểm tra lại.
- TV6–TV8: trách nhiệm ở trên là phạm vi kế hoạch các sprint tiếp theo; chưa mặc định có module, API, spec hoặc tiêu chí chi tiết sẵn. Khi đến sprint tương ứng, dùng đầu ra thực tế của sprint trước để thiết kế và kiểm thử.
- Kết nối dữ liệu giả chỉ hỗ trợ phát triển song song; thành công tích hợp cần frontend gọi API thật và dùng database theo migration chung trên phiên bản đã ghép.
