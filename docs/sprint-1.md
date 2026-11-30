# Điều phối Sprint 1

Mục tiêu: có phiên bản tích hợp cho luồng đăng nhập → sản phẩm/kho/tồn → đơn thủ công hoặc CSV → kiểm tra khả năng đáp ứng và trình bày. Phạm vi nghiệp vụ ở [nghiệp vụ Sprint 1](nghiep-vu-sprint-1.md); người phụ trách ở [phân công](phan-cong.md); kết quả mong đợi ở [kiểm thử](kiem-thu-sprint-1.md).

## Trạng thái hiện tại

- Baseline tích hợp đã có auth, catalog, tồn, đơn, CSV và availability; trạng thái hoàn thành chỉ lấy từ báo cáo kiểm thử mới nhất, không từ dòng mô tả này.
- Contract v3 và quyết định nghiệp vụ đã khóa tại [decision log](business/decision-log-sprint-1.md), [Specification](specs/) và [thiết kế dữ liệu/API](thiet-ke-du-lieu-api.md). Không còn điểm mở về Product inactive, vòng đời đơn, availability hay CSV.
- Cấu hình Docker đã được merge vào `main`. TV1 cho biết hệ thống đã chạy trên Windows và macOS; repository chưa ghi chi tiết cấu hình và kết quả lần chạy Windows để kiểm chứng độc lập.
- Trạng thái thực hiện từng task và thời hạn theo bảng theo dõi của nhóm; repository không tự chứng minh tiến độ của các thành viên.

## Điều phối và chặn công việc

TV1 theo dõi task, phụ thuộc và vướng mắc trong công cụ/bảng nhóm đang dùng; ghi ít nhất người phụ trách, WBS, trạng thái, đầu vào còn chờ, mốc dự kiến, PR/commit và người phối hợp. Không tự coi các giá trị chưa cập nhật là đã hoàn thành.

- Các thành viên có thể đọc nghiệp vụ/spec, chạy môi trường, thiết kế UI và chuẩn bị ca kiểm thử song song.
- Dùng chung response/pagination/kiểu tiền trong contract. Route/state chung, guard, client và test auth đã có; vẫn cần kiểm tra Origin, cookie/CSRF và tích hợp trên môi trường cụ thể, bổ sung test cho feature mới.
- Migration đầu đã có; TV1 review mọi thay đổi schema/migration tiếp theo, TV3/TV4 góp ý. Không tạo các lịch sử migration cạnh tranh.
- TV3 cung cấp sản phẩm/kho/tồn và seed giả; TV4 nối đơn/CSV/đáp ứng; TV5 chạy lại luồng tích hợp.
- Cuối sprint, ghi phiên bản Git, kết quả kiểm thử, lỗi còn lại và kịch bản trình bày. Không gọi kết quả là triển khai production.
