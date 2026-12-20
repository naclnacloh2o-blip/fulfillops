# Các mục đã kiểm hoặc chưa đủ căn cứ giao sửa

> [Bảng nhận việc](README.md) chia theo thứ tự A → B → C. Các mã trong minh chứng dùng để tra cứu dữ liệu của lần kiểm trước.

[Nhận việc](README.md) · [Bằng chứng](KET-QUA.md)

Bảng cũ trộn ca hồi quy, thiếu bằng chứng và lỗi. Các mục dưới đây chỉ giao kiểm thêm khi có khoảng trống cụ thể hoặc ai đó tái hiện sai lệch trên phiên bản đang dùng. “Đã kiểm” chỉ áp dụng cho tình huống ghi trong bảng.

| Mã cũ | Điều đã biết và giới hạn |
|---|---|
| A4, A5 | Đã kiểm trùng sản phẩm, số lượng không hợp lệ, sửa liên hệ sau khi đối tác từ chối và khóa sau bàn giao. Chưa kiểm trọn mọi biên tiền và tổ hợp sửa nháp. Nhật ký thiếu lý do thuộc C1. |
| B3–B5 | Đã có test tra cứu, ngừng hoạt động, phân biệt 0 với chưa biết, kiểm kê và cạnh tranh phiên bản. Chưa kết luận hết mọi tổ hợp lọc hoặc tái kích hoạt. Các nhãn cũ chuyển G1. |
| C2, C3 | Test tài khoản, đối tác và giới hạn admin cuối đã chạy. Gộp câu hỏi về lý do và lịch sử vào C4. |
| D3 | 5 MiB được nhận, vượt một byte trả 413. 5.001 dòng trả 422. 105 lỗi trả 100 chi tiết và báo tổng 105. D2 chỉ còn câu hỏi về thông báo khi lỗi lưu trữ. |
| D4 | Health trả 200 khi sẵn sàng và 503 khi trỏ tới DB không tồn tại. Không suy rộng thành đã thử mọi tình huống mất kết nối khi đang chạy. |
| E2 | Gây lỗi ghi RETURN_RECEIPT_CONFIRMED trên DB thử, API trả 500, 16 bảng quan sát không thay đổi. Thử lại hợp lệ 1 tốt + 1 hỏng, tồn từ 10 lên 11. |
| E3, E4 | Có kiểm hủy bù, giao bù thành công, đóng thiếu kèm chứng cứ và chặn khai mất sai. Chưa kết luận mọi nhánh đều đã thao tác qua UI. |
| E5, E6 | Test nâng cấp và lô đã trừ không bị trừ lại đạt. GET trips trả 200 với danh sách trống. Chỉ đọc dữ liệu cũ chưa chứng minh có chức năng lập chuyến mới. Không tự xóa API tương thích. |
| F2–F5 | Phiên mẫu có hạn 28.800 giây. Nhân viên chưa gán kho bị chặn đọc tồn, nhận danh sách nhiệm vụ và phiếu hoàn rỗng. Mẫu JSON dành cho kho không có trường giá hoặc audit đã rà. BLOCKED → READY trả 409. Việc nhân viên xác nhận đã đếm đủ chưa phải bằng chứng hệ thống tự kiểm đếm thực tế. |
| G2 | Kho còn 10 và cả 10 đang giữ cho chính đơn. Phân bổ lại cùng kho trả 200, lượng giữ vẫn 10. Gây lỗi ghi ORDER_REALLOCATED làm API trả 500, dữ liệu đối chiếu không đổi. |
| G4 | Đã tạo nháp khi còn IN_PROGRESS. Bốn lượt tạo hai nháp đồng thời đều trả một 201, một 409. Cần phân biệt test độc lập này với test lập nháp sau READY. |
| G5 | Bốn lượt bàn giao tranh với đổi kho đều trả một 200 và một 409. Đổi kho thắng cả bốn lượt. Kho cũ 10/0, kho mới 10/10, không có DEDUCT. Chưa quan sát nhánh bàn giao thắng trong phép đua này. |

Những mục từng ghi PARTIAL cần được đối chiếu theo từng điều kiện trước khi nâng trạng thái. Không suy từ một ca thành PASS cho toàn bộ yêu cầu, cũng không giao sửa code chỉ vì còn thiếu bằng chứng.
