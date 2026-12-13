# Test Case Sprint 2

Đặc tả [SPEC-004](../specs/SPEC-004-warehouse-fulfillment.md). Chạy với API và PostgreSQL dùng một lần. Mã kiểm thử API tại [warehouse-fulfillment.integration.test.cjs](../../backend/test/warehouse-fulfillment.integration.test.cjs).

| TC | AC | Chuẩn bị và thao tác | Kết quả cần khẳng định |
| --- | --- | --- | --- |
| TC-040 | AC-FR019-01; AC-QD01-01 | Đơn 8 sản phẩm, kho A có 10 và B có 6. Duyệt 5 + 3 rồi đọc lại tồn, đơn và audit. Sửa địa chỉ trước vận đơn đầu tiên (hoặc Trip nội bộ); thử sửa dòng và hạ tồn A xuống 4. | 2 lô và tác vụ PENDING. Snapshot không đổi. Tồn vật lý giữ 10/6, lượng giữ 5/3, version 2 trước sửa liên hệ, availability A còn 5. Ledger có RESERVE và đúng actor. Địa chỉ được cập nhật có audit; lệnh sửa dòng hoặc hạ tồn dưới lượng giữ bị từ chối. |
| TC-041 | AC-FR019-02 | Đơn 6, kho A có 10 và B có 2. Gửi thiếu, lặp, dòng lạ, kho thiếu. Sau đó làm ghi RESERVE B lỗi trong database kiểm thử khi duyệt 4 + 2. | Các lệnh hợp lệ về cấu trúc nhưng sai điều kiện trả 409, lỗi ghi trả 500. Không có allocation, không có RESERVE, số dư và version hai kho giữ nguyên. |
| TC-042 | AC-FR019-02 | Hai đơn 5 đơn vị cùng duyệt vào kho tồn 6 qua hai request song song. | Một 201 và một 409 thiếu tồn. Cơ sở dữ liệu chỉ có một allocation và giữ 5. |
| TC-043 | AC-FR020-01 | Hai kho và một staff. Đọc/gán ở kho sai, thử với driver và không có phiên. Gán tại kho đúng, thử đổi/bỏ gán kho khi staff còn việc mở, bắt đầu, báo thiếu lý do, báo sai lệch và resume; sau khi xuất xong thì bỏ gán kho. | Vai trò/phạm vi bị chặn theo hợp đồng. Chỉ thấy lô đúng kho; không thể đổi hoặc bỏ gán kho khi còn việc mở. Sau khi tác vụ kết thúc, có thể bỏ gán và audit ghi actor cùng kho trước/sau. Tác vụ đổi đúng trạng thái và reason. |
| TC-044 | AC-FR021-01 | Thử xuất trước READY, sau đó đưa về READY và gửi hai request issue song song. | 409 trước READY, một lần xuất thành công. On-hand giảm 4, lượng giữ về 0, chỉ một DEDUCT. |
| TC-045 | AC-FR022-01 | Hủy đơn đã xuất một trong hai lô. Hủy đơn khác khi chưa xuất. | Đơn đã xuất bị chặn. Đơn thứ hai và tác vụ chuyển CANCELLED, giữ giảm đúng 2, một RELEASE. |
| TC-046 | AC-FR020-02 | Điều phối viên mở điều phối kho, chọn đơn và chia kho, duyệt và gán. Nhân viên đăng nhập và thao tác đúng quyền. | UI gọi API theo hợp đồng, hiển thị lô, tiến độ, lý do và hạn chế theo vai trò. |
| TC-047 | AC-FR019-03 | Dựng baseline S1 với đơn và tồn lịch sử rồi chạy migration cộng thêm S2. | Snapshot, nguồn, số dư và lịch sử ban đầu còn nguyên. Allocation và task mới rỗng. |
| TC-048 | AC-FR019-02 | Hai kết nối giữ khóa cập nhật kho inactive và thử duyệt phân bổ vào kho đó. | Duyệt chờ khóa. Sau khi kho inactive, trả 409, không có allocation và số dư giữ nguyên. |

## Kiểm tra bổ sung cho WBS 2.3

- Đã kiểm trực tiếp hàm gợi ý bằng Node.js với sáu ca gồm chia đủ, chia thiếu, ưu tiên kho đủ, không có kho, tồn chưa khai báo hoặc bằng không, và nhiều mặt hàng. Sáu ca đạt.
- Đã kiểm cú pháp kịch bản Chromium bằng Python. Hai ca UI của TC-046 và kịch bản Chromium cần chạy lại trên môi trường có dependencies và PostgreSQL thử.


