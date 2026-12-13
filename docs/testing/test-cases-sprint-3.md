# Test Case Sprint 3

> Hồ sơ ca thử cho phương án chuyến xe nội bộ. Xem [kế hoạch ba sprint](../phan-cong.md) để tra phạm vi Sprint 3 hiện hành.

Các ca dẫn xuất từ [SPEC-005](../specs/SPEC-005-transport.md) và [hợp đồng tích hợp](../specs/SPEC-005-api-contract.md).

| TC | AC | Fixture và thao tác | Kỳ vọng |
| --- | --- | --- | --- |
| TC-058 | AC-FR037-04 | Tạo/sửa đơn với thời điểm có offset, điện thoại và null. Tiếp tục phân bổ/giao, xem cùng ba vai trò và nhập CSV cũ. | Date chuẩn UTC và null được lưu. Coordinator và driver gán thấy đúng dữ liệu trong phạm vi, driver lạ không nhìn thấy. CSV v1 vẫn nhận năm cột. |
| TC-059 | AC-FR037-05 | Chromium với dữ liệu đã xuất, coordinator thêm xe và lập chuyến, driver đăng nhập và báo giao rồi hoàn tất. | UI gọi NestJS và hiện đúng chuyến, kết quả và trạng thái đọc lại từ PostgreSQL. |
| TC-060 | AC-FR030-01 | Tạo, xem, đổi xe, thử mã/biển số trùng, tải bằng 0. | Một xe thỏa schema, version tăng, audit ghi actor. Trùng/invalid không tạo bản ghi. |
| TC-061 | AC-FR030-01 | Staff/driver gọi mutation xe, coordinator gửi stale version rồi ngừng xe rảnh. | Mọi lệnh trái quyền/stale bị chặn, xe inactive giữ lịch sử. |
| TC-062 | AC-FR031-01, AC-FR031-02 | Chọn ID staff thay driver. Sửa license/active theo version của driver đang rảnh và thử tắt khi đã giữ chuyến. | Chỉ driver hợp lệ, lịch bận đúng, hồ sơ được sửa nguyên tử, chuyến đang hoạt động chặn tắt, login giữ nguyên. |
| TC-063 | AC-FR032-01 | Lập chuyến chứa hai lô ISSUED cùng kho, theo dõi tồn và lịch trước/sau. | Một Trip và hai membership, time UTC, không đổi tồn và movement. |
| TC-064 | AC-FR033-01 | Khối lượng thực tế đúng bằng tải xe sau chuyển kg sang gram. Hạ tải xe xuống thấp hơn hoặc tạo chuyến quá tải một gram. | Biên bằng được nhận, quá tải bị từ chối và không ghi dở. |
| TC-065 | AC-FR033-01 | Lô snapshot thiếu khối lượng nhưng catalog hiện tại đã có. | Báo đúng dòng thiếu, không lấy catalog mới thay thế snapshot. |
| TC-066 | AC-FR034-01 | Hai lịch trùng trong driver hoặc vehicle, sau đó dùng thời điểm tiếp giáp. | Trùng lịch trả conflict, biên tiếp giáp được nhận. |
| TC-067 | AC-FR034-01 | Gửi hai yêu cầu tranh cùng slot và cùng tài nguyên, hai request đồng thời. | Chính xác một chuyến tồn tại, không còn ghi dở từ request thua. |
| TC-068 | AC-FR035-01 | Ghép lô trùng membership, lô khác kho hoặc HELD cùng một lô hợp lệ. | Toàn bộ lệnh bị từ chối, không gắn cả lô hợp lệ. |
| TC-069 | AC-FR036-01 | Sửa DRAFT có version cũ và mới, gỡ và thêm lại lô, rồi ready. Sửa sau READY. | Khóa optimistic đúng, sửa mới revalidate, lượt membership cũ vẫn giữ dấu gỡ. READY không sửa thành công. |
| TC-070 | AC-FR036-02 | Hủy chuyến chưa khởi hành có lý do, đưa lô sang chuyến mới và đọc audit trước/sau gồm ID lô. Thử hủy sau start. | Membership cũ có mốc gỡ/audit. Không đổi tồn. Chuyến chạy không thể hủy. |
| TC-071 | AC-FR037-01 | Login driver gán, driver khác và warehouse staff. | Driver gán chỉ xem chuyến của mình và thông tin cần giao, không thấy giá và tài khoản khác không thấy chuyến. |
| TC-072 | AC-FR037-02, AC-FR037-03 | Start chuyến trước READY, start bằng đúng/sai driver và start chuyến kế tiếp khi cùng tài nguyên đang chạy. | Chỉ start đúng điều kiện. Một xe/tài xế không có hai chuyến đang chạy. Không đổi tồn. |
| TC-073 | AC-FR038-01 | Ghi 0 PARTIAL, hoặc FAILED có quantity, line ngoài lô, thiếu lý do. Sau đó ghi partial, failed và full với số lượng hợp lệ. | Từng kết quả được xác thực, tổng và remaining đúng, không ghi gì nếu một line sai. |
| TC-074 | AC-FR038-02 | Ghi lại cùng key/payload và đổi payload dùng key cũ. | Kết quả cùng attempt ID, không tăng delivered, khác payload trả 409. |
| TC-075 | AC-FR038-02 | Hai lần FULL cạnh tranh và lần lượt kích lỗi ghi kết quả hoặc audit trong database thử. | Chỉ một full ghi thành công. Attempt, result và version bị rollback khi result hoặc audit lỗi. |
| TC-076 | AC-FR038-03 | Complete trước khi báo mọi item, sau đó báo với phần thiếu và hoàn tất. | Chặn trước kết quả. Phần thiếu hiển thị và không tăng tồn. |
| TC-077 | AC-FR039-01 | Theo dõi đơn trước phân bổ, đang kho, đã xuất, đang giao, lỗi, đã hủy. | Projection theo BR-039, Order.status còn theo SPEC-003. |
| TC-078 | AC-FR039-02 | Báo part cho một trong nhiều lô. | Tiến độ partial, per-item totals khớp, đơn chưa DELIVERED. |
| TC-079 | AC-FR039-02 | Giao đủ mọi lô của đơn ở hai kho. | Tổng từng đơn vị phải khớp ngay cả khi có nhiều SKU; projection DELIVERED. |
| TC-103 | AC-QD01-01; hồi quy TC-035/040/058 | Xác nhận đơn, thử sửa dòng/mã/tên/hẹn giao; giữ hàng, sửa điện thoại/địa chỉ với version; tạo CarrierShipment DRAFT, thử sửa lại và thử sau hủy vận đơn. Chạy PATCH liên hệ đồng thời với tạo vận đơn. | Chỉ liên hệ trước vận đơn được đổi, version và audit tăng đúng một lần. Mọi trường khóa giữ snapshot/tổng. Sau vận đơn đầu tiên luôn trả 409 kể cả vận đơn bị hủy. Khi tranh chấp, PATCH hoặc đứng trước vận đơn và được cập nhật, hoặc đứng sau và bị chặn; không có trạng thái ghi dở. |
