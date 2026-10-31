# Điều phối Sprint 1

Mục tiêu: có phiên bản tích hợp cho luồng đăng nhập → sản phẩm/kho/tồn → đơn thủ công hoặc CSV → kiểm tra khả năng đáp ứng và trình bày. Phạm vi nghiệp vụ ở [nghiệp vụ Sprint 1](nghiep-vu-sprint-1.md); người phụ trách ở [phân công](phan-cong.md); kết quả mong đợi ở [kiểm thử](kiem-thu-sprint-1.md).

## Trạng thái hiện tại

- Đã có frontend đăng nhập/workspace, backend auth, bảy model, migration đầu và seed ba tài khoản demo. Các API sản phẩm, kho, tồn, đơn, CSV và availability của TV3/TV4 chưa triển khai.
- Thiết kế và ba OpenSpec nghiệp vụ đã được chuẩn bị; API contract chi tiết ở [thiết kế dữ liệu/API](thiet-ke-du-lieu-api.md). Chưa kiểm chứng bảo mật/môi trường bằng implementation, và còn câu hỏi nghiệp vụ về availability của đơn đã hủy.
- Nhánh phát triển Docker đã có; chưa xác nhận kiểm thử Docker trên Windows và chưa coi nhánh là đã merge vào `main`.
- Trạng thái thực hiện từng task và thời hạn theo bảng theo dõi của nhóm; repository không tự chứng minh tiến độ của các thành viên.

## Điều phối và chặn công việc

TV1 theo dõi task, phụ thuộc và vướng mắc trong công cụ/bảng nhóm đang dùng; ghi ít nhất người phụ trách, WBS, trạng thái, đầu vào còn chờ, mốc dự kiến, PR/commit và người phối hợp. Không tự coi các giá trị chưa cập nhật là đã hoàn thành.

- Các thành viên có thể đọc nghiệp vụ/spec, chạy môi trường, thiết kế UI và chuẩn bị ca kiểm thử song song.
- Dùng chung response/pagination/kiểu tiền trong contract. Route/state chung, cấu hình Origin của môi trường tích hợp, kiểm thử cookie/CSRF và công cụ kiểm thử cần được xác định/kiểm tra khi triển khai; không mặc định đã có trong code.
- TV1 điều phối schema và migration đầu; TV3/TV4 góp ý. Không tạo các lịch sử migration cạnh tranh.
- TV3 cung cấp sản phẩm/kho/tồn và seed giả; TV4 nối đơn/CSV/đáp ứng; TV5 chạy lại luồng tích hợp.
- Cuối sprint, ghi phiên bản Git, kết quả kiểm thử, lỗi còn lại và kịch bản trình bày. Không gọi kết quả là triển khai production.
