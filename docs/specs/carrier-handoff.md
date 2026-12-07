# Các use case Carrier cần triển khai

Mục tiêu là theo dõi từng lô đã xuất từ lúc tạo vận đơn đến khi bàn giao, giao xong hoặc đối soát hàng trả. Lấy `main` làm nền tích hợp. [Bản Carrier chạy được](https://github.com/naclnacloh2o-blip/fulfillops/tree/refactor/carrier-demo) và [đặc tả tham khảo](https://github.com/naclnacloh2o-blip/fulfillops/blob/refactor/carrier-demo/docs/specs/SPEC-007-carrier-demo.md) dùng để tra luồng.

| Người | Use case tự triển khai | Ca phải chạy được | Đầu ra cho checklist |
| --- | --- | --- | --- |
| TV3 · Vũ Đức Tùng | UC-032 · Quản lý danh mục đối tác | Tạo và sửa đối tác, đặt giới hạn theo ngày, ngừng hoạt động. Đối tác đã tắt không nhận lô mới. | Bổ sung phần đối tác vào ERD theo schema đã chốt. |
| TV8 · Trần Ngọc Tuấn | UC-033/034 · Tạo vận đơn nháp và bàn giao | Lô đã xuất có tối đa một nháp hợp lệ. Kiểm đếm thiếu giữ nháp, nhận đủ nguyên lô mới chuyển trách nhiệm giữ hàng. | Vẽ một sơ đồ trình tự cho luồng tạo nháp và bàn giao. |
| TV5 · Lương Tuấn Anh | UC-035 · Ghi kết quả giao giả lập | Tạo kết quả đủ, một phần hoặc thất bại theo từng dòng sau bàn giao. Gửi lại cùng yêu cầu trả kết quả cũ. | Ghi dữ liệu mẫu và kết quả chạy ba ca giao đủ, giao một phần và giao thất bại. |
| TV7 · Trần Ngọc Giao | UC-041 · Xác nhận thực nhận hàng hoàn | Kho gốc đối soát số đã nhận. Chỉ lượng đủ điều kiện cộng tồn, mỗi lượng được ghi đúng một lần. | Chụp màn hình phiếu nhận hàng hoàn kèm số tồn trước và sau. |
| TV6 · Phan Trung Kiên | UC-042 · Giao lại hoặc đóng đơn thiếu | Duyệt lô giao lại từ lượng đủ điều kiện. Lượt chỉ tính khi xuất. Đóng thiếu cần đối soát và chứng cứ. | Bổ sung dòng truy vết UC-042 → tiêu chí nghiệm thu → ca kiểm thử. |

TV1 chốt quy tắc, hợp đồng dữ liệu, vai trò, schema chung và thứ tự ghép. TV2 phụ trách giao diện dùng chung. TV4 bàn giao CSV và phối hợp phần tiến độ đơn. Các use case còn lại tiếp tục rà trong đặc tả.

## Trước khi code

1. Rà từng use case được giao theo tác nhân, điều kiện bắt đầu, luồng chính, ngoại lệ và kết quả cuối. Nếu vướng logic, ghi một tình huống cụ thể cùng câu hỏi để TV1 chốt.
2. Đề xuất tiêu chí nghiệm thu theo mẫu **Cho trước → Khi → Thì**. Có ít nhất một ca thành công và một ca lỗi hoặc bị chặn cho mỗi use case. Phần **Thì** cần nêu kết quả có thể kiểm tra.

## Khi bàn giao

Mở nhánh từ `main`, tự triển khai, viết test theo tiêu chí đã chốt và mở PR. Trong PR ghi mã use case, kết quả chạy thực tế và link đầu ra trong cột checklist để tổng hợp đóng góp.

Dùng dữ liệu thử ở đầu vào của use case để bắt đầu song song. Ghép theo thứ tự danh mục → vận đơn và bàn giao → kết quả → thực nhận → giao lại hoặc đóng thiếu.
