# Các use case Carrier cần triển khai

Mục tiêu là theo dõi từng lô đã xuất từ lúc tạo vận đơn đến khi bàn giao, giao xong hoặc đối soát hàng trả. Lấy `main` làm nền tích hợp. [Bản Carrier chạy được](https://github.com/naclnacloh2o-blip/fulfillops/tree/refactor/carrier-demo) và [đặc tả tham khảo](https://github.com/naclnacloh2o-blip/fulfillops/blob/refactor/carrier-demo/docs/specs/SPEC-007-carrier-demo.md) dùng để tra luồng.

| Người | Use case tự triển khai | Ca phải chạy được |
| --- | --- | --- |
| TV3 · Vũ Đức Tùng | UC-032 · Quản lý danh mục đối tác | Tạo và sửa đối tác, đặt giới hạn theo ngày, ngừng hoạt động. Đối tác đã tắt không nhận lô mới. |
| TV8 · Trần Ngọc Tuấn | UC-033/034 · Tạo vận đơn nháp và bàn giao | Lô đã xuất có tối đa một nháp hợp lệ. Kiểm đếm thiếu giữ nháp, nhận đủ nguyên lô mới chuyển trách nhiệm giữ hàng. |
| TV5 · Lương Tuấn Anh | UC-035 · Ghi kết quả giao giả lập | Tạo kết quả đủ, một phần hoặc thất bại theo từng dòng sau bàn giao. Gửi lại cùng yêu cầu trả kết quả cũ. |
| TV7 · Trần Ngọc Giao | UC-041 · Xác nhận thực nhận hàng hoàn | Kho gốc đối soát số đã nhận. Chỉ lượng đủ điều kiện cộng tồn, mỗi lượng được ghi đúng một lần. |
| TV6 · Phan Trung Kiên | UC-042 · Giao lại hoặc đóng đơn thiếu | Duyệt lô giao lại từ lượng đủ điều kiện. Lượt chỉ tính khi xuất. Đóng thiếu cần đối soát và chứng cứ. |

TV1 chốt quy tắc, hợp đồng dữ liệu, vai trò, schema chung và thứ tự ghép. TV2 phụ trách giao diện dùng chung. TV4 bàn giao CSV và phối hợp phần tiến độ đơn. Các use case còn lại tiếp tục rà trong đặc tả.

Mỗi người mở nhánh từ `main`, làm một PR cho phần mình, tự viết test và demo một luồng đúng cùng một tình huống bị chặn. Dùng dữ liệu thử ở đầu vào của use case để bắt đầu song song. Ghép theo thứ tự danh mục → vận đơn và bàn giao → kết quả → thực nhận → giao lại hoặc đóng thiếu.
