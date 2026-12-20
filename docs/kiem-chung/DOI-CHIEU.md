# Các mục đã kiểm hoặc chưa đủ căn cứ giao sửa

[Nhận việc](README.md) · [Bằng chứng](KET-QUA.md)

Đây là kết quả tham khảo. Chỉ mở lại một mục khi có tình huống chưa được thử hoặc có thể tái hiện sai lệch trên phiên bản đang dùng.

| Nghiệp vụ | Điều đã biết và giới hạn |
|---|---|
| Tạo và sửa đơn | Đã kiểm trùng sản phẩm, số lượng không hợp lệ, sửa liên hệ sau khi đối tác từ chối và khóa sau bàn giao. Chưa kiểm trọn mọi biên tiền và tổ hợp sửa nháp. Xem [nhật ký thiếu lý do](CAN-THONG-NHAT.md#ly-do). |
| Danh mục và tồn kho | Đã có test tra cứu, ngừng hoạt động, phân biệt 0 với chưa biết, kiểm kê và cạnh tranh phiên bản. Chưa kết luận hết mọi tổ hợp lọc hoặc tái kích hoạt. Xem [đối chiếu nhãn kiểm thử](CAN-THONG-NHAT.md#nhan-test). |
| Tài khoản và đối tác | Test tài khoản, đối tác và giới hạn admin cuối đã chạy. Xem [phạm vi ghi lý do](CAN-THONG-NHAT.md#pham-vi-nhat-ky). |
| Giới hạn CSV | 5 MiB được nhận, vượt một byte trả 413. 5.001 dòng trả 422. 105 lỗi trả 100 chi tiết và báo tổng 105. Cần thống nhất [thông báo khi lỗi lưu trữ](CAN-THONG-NHAT.md#loi-luu-csv). |
| Kết nối cơ sở dữ liệu | Health trả 200 khi sẵn sàng và 503 khi trỏ tới DB không tồn tại. Không suy rộng thành đã thử mọi tình huống mất kết nối khi đang chạy. |
| Hoàn tác nhận hàng hoàn | Gây lỗi ghi RETURN_RECEIPT_CONFIRMED trên DB thử, API trả 500, 16 bảng quan sát không thay đổi. Thử lại hợp lệ 1 tốt + 1 hỏng, tồn từ 10 lên 11. |
| Giao bù và đóng thiếu | Có kiểm hủy bù, giao bù thành công, đóng thiếu kèm chứng cứ và chặn khai mất sai. Chưa kết luận mọi nhánh đều đã thao tác qua UI. |
| Nâng cấp và dữ liệu chuyến cũ | Test nâng cấp và lô đã trừ không bị trừ lại đạt. GET trips trả 200 với danh sách trống. Chỉ đọc dữ liệu cũ chưa chứng minh có chức năng lập chuyến mới. Không tự xóa API tương thích. |
| Phiên và quyền nhân viên kho | Phiên mẫu có hạn 28.800 giây. Nhân viên chưa gán kho bị chặn đọc tồn, nhận danh sách nhiệm vụ và phiếu hoàn rỗng. Mẫu JSON dành cho kho không có trường giá hoặc audit đã rà. BLOCKED → READY trả 409. Việc nhân viên xác nhận đã đếm đủ chưa phải bằng chứng hệ thống tự kiểm đếm thực tế. |
| Phân bổ lại cùng kho | Kho còn 10 và cả 10 đang giữ cho chính đơn. Phân bổ lại cùng kho trả 200, lượng giữ vẫn 10. Gây lỗi ghi ORDER_REALLOCATED làm API trả 500, dữ liệu đối chiếu không đổi. |
| Tạo vận đơn nháp đồng thời | Đã tạo nháp khi còn IN_PROGRESS. Bốn lượt tạo hai nháp đồng thời đều trả một 201, một 409. Cần phân biệt test độc lập này với test lập nháp sau READY. |
| Bàn giao đồng thời với đổi kho | Bốn lượt bàn giao tranh với đổi kho đều trả một 200 và một 409. Đổi kho thắng cả bốn lượt. Kho cũ 10/0, kho mới 10/10, không có DEDUCT. Chưa quan sát nhánh bàn giao thắng trong phép đua này. |

Những mục từng ghi PARTIAL cần được đối chiếu theo từng điều kiện trước khi nâng trạng thái. Không suy từ một ca thành PASS cho toàn bộ yêu cầu, cũng không giao sửa code chỉ vì còn thiếu bằng chứng.
