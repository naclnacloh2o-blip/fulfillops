# Sprint 1 — Nhóm C: Đơn hàng, CSV và kiểm tra tồn

## Nguồn kế hoạch

- 1.7 Tạo và quản lý đơn hàng thủ công — TV4.
- 1.8 Nhập đơn hàng từ file CSV — TV4.
- 1.9 Kiểm tra khả năng đáp ứng theo kho — TV4.
- TV1 và TV2 phối hợp; tích hợp theo API contract và dùng dữ liệu của Nhóm B.

## Mục tiêu

Cho phép người điều phối đưa đơn hàng vào FulfillOps bằng biểu mẫu hoặc file CSV, xem lại đơn và kiểm tra kho nào có khả năng đáp ứng dựa trên dữ liệu tồn kho hiện tại.

## Luồng tạo đơn thủ công

1. Người điều phối mở biểu mẫu tạo đơn.
2. Nhập thông tin đơn và chọn một hoặc nhiều sản phẩm cùng số lượng.
3. Hệ thống kiểm tra dữ liệu theo quy tắc đã chốt.
4. Nếu hợp lệ, hệ thống lưu đơn và chi tiết đơn.
5. Người điều phối xem lại được đơn đã lưu.

## Luồng nhập CSV

1. Người điều phối chọn file theo mẫu đã công bố.
2. Hệ thống đọc và kiểm tra cấu trúc cùng dữ liệu từng dòng.
3. Hệ thống hiển thị kết quả nhập, bao gồm lỗi đủ cụ thể để người dùng sửa.
4. Các đơn hợp lệ được lưu theo quy tắc xử lý lỗi đã chốt.

CSV là đầu việc 1.8 trong kế hoạch Sprint 1 và vẫn thuộc phạm vi. Nếu cần thay đổi mức ưu tiên hoặc chuyển sprint, TV1 phải cập nhật kế hoạch và thông báo cho cả nhóm.

## Luồng kiểm tra khả năng đáp ứng

1. Hệ thống lấy các sản phẩm và số lượng của đơn.
2. Hệ thống đọc tồn kho do Nhóm B quản lý.
3. Hệ thống tính và hiển thị khả năng đáp ứng theo từng kho theo quy tắc đã chốt.
4. Kết quả này là thông tin phục vụ điều phối; Sprint 2 mới xử lý đề xuất phân bổ và giữ hàng theo kế hoạch.

## Tiêu chí nghiệm thu cần chốt

1. Đơn hợp lệ được lưu cùng đầy đủ dòng sản phẩm và có thể mở lại.
2. Sản phẩm không tồn tại hoặc số lượng không hợp lệ được báo lỗi.
3. File CSV đúng mẫu tạo được dữ liệu tương đương nhập thủ công.
4. File sai cấu trúc hoặc dòng sai dữ liệu có kết quả lỗi rõ ràng.
5. Kết quả kiểm tra tồn dùng dữ liệu của Nhóm B và cho biết kho nào đáp ứng đủ hoặc thiếu bao nhiêu theo quy tắc được duyệt.

## Điểm cần quyết định

1. Các trường bắt buộc của đơn và trạng thái ban đầu.
2. Có cho phép lưu đơn khi tồn kho chưa đủ không.
3. Kiểm tra tồn thực hiện khi tạo đơn, theo yêu cầu của người dùng hay cả hai.
4. Mẫu CSV, mã hóa, định dạng ngày và cách xác định sản phẩm.
5. Khi file có cả dòng đúng và sai: từ chối toàn bộ hay nhập phần hợp lệ.
6. Trùng đơn được nhận biết và xử lý thế nào.
7. Sprint 1 chỉ kiểm tra một kho đáp ứng toàn bộ hay cần tổng hợp nhiều kho; không tự mở rộng sang logic phân bổ của Sprint 2.

## Phối hợp

1. TV4 đề xuất nghiệp vụ, API và biểu mẫu cho nhóm C.
2. TV1 review quy tắc, API, migration và điểm tích hợp.
3. TV2 review giao diện và thông báo lỗi.
4. TV3 cung cấp API/định danh sản phẩm, kho và tồn kho.
5. TV5 chuẩn bị dữ liệu đúng, sai và trường hợp biên để kiểm thử.
