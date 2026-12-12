# Sprint 3 — Tài liệu để duyệt

**Mục tiêu dự án.** Hỗ trợ doanh nghiệp nhiều kho tiếp nhận đơn, kiểm tra và phân bổ tồn kho, theo dõi đơn đến khi giao hàng.

Sprint 3 hoàn thiện luồng từ xác nhận đơn và giữ hàng tại một kho đến bàn giao đối tác, ghi kết quả giao giả lập và xử lý giao thiếu, hàng hoàn. Mốc đối chiếu mã nguồn là `main` tại `63879ba`. Các mã yêu cầu và kiểm thử trong thư mục này dùng cho Sprint 3.

## Đọc và duyệt theo thứ tự

1. [Yêu cầu nghiệp vụ · DOC-01](01-business-requirements.md). Duyệt phạm vi, ba vai trò, BO, BP, BR và các mốc thay đổi tồn kho.
2. [Đặc tả chức năng · DOC-02](02-functional-specification.md). TV1 đọc UC-01–03 trước, sau đó xem UC-14/16 và UC-19–25 cùng các thành viên liên quan.
3. [Thiết kế mục tiêu · DOC-06](06-system-design.md). Đối chiếu với mã hiện có, nhất là hai giao dịch giữ hàng khi xác nhận và trừ tồn khi bàn giao.
4. [Yêu cầu phi chức năng · DOC-03](03-non-functional-requirements.md). Duyệt quyền máy chủ, cập nhật đồng thời, audit và nâng cấp dữ liệu.
5. [Ca kiểm thử · DOC-04](04-test-cases.md). Chốt đầu vào, kết quả mong đợi và điều kiện nghiệm thu. Từng lượt chạy cần gắn với commit và môi trường.
6. [Ma trận truy vết · DOC-05](05-traceability-matrix.md). Kiểm tra từng quy tắc đã có use case, tiêu chí và ca kiểm thử tương ứng.

[Bảng phân công 8 thành viên và đối chiếu commit](phan-cong-va-doi-chieu-commit.md) ghi phần đã có, phần cần giao và các phụ thuộc giữa nhóm.

[Nền tích hợp TV1](nen-tich-hop-tv1.md) ghi hợp đồng quản trị tài khoản, migration và các việc cần qua nghiệm thu tiếp theo.

## Điểm cần TV1 quyết định

| Use Case | Tình huống cần chốt | Phương án đề xuất |
| --- | --- | --- |
| UC-14 | Mốc khóa sửa số điện thoại và địa chỉ trên đơn đã xác nhận. | Khóa từ lúc tạo thành công vận đơn đầu tiên. |
| UC-15 | Tiêu chí xác định kho gần nhất khi mã hiện tại chỉ có địa chỉ dạng văn bản. | Dùng tọa độ của bộ dữ liệu demo để xếp kho đủ hàng. Khi thiếu dữ liệu khoảng cách, vẫn cho điều phối viên chọn trong các kho đủ hàng và ghi rõ rằng chưa xếp được theo khoảng cách. |
| UC-16 | Khách dừng nhận sau khi đã giữ tồn cho lô bổ sung chưa bàn giao. | Hủy riêng lô bổ sung, đồng bộ hủy nhiệm vụ và vận đơn nháp, rồi giải phóng tồn giữ. |
| UC-24 | Kho lấy hàng bổ sung và quan hệ với việc nhận hàng hoàn. | Cho chọn kho đang hoạt động có đủ tồn khả dụng, kể cả khi chưa nhận hàng hoàn. Kiểm tra trần giao riêng theo từng mặt hàng. |
| UC-25 | Bằng chứng cho phần hàng ngoài kho không thể thu hồi. | Ghi số lượng theo từng lô và mặt hàng, kèm lý do và mã hoặc liên kết minh chứng. |

## Đối chiếu hồ sơ nộp

| Nhóm hồ sơ | Tài liệu và việc cần hoàn thiện |
| --- | --- |
| Product Vision, backlog, User Story | Dùng DOC-01, DOC-02 và bảng phân công để đối chiếu mỗi đầu việc với chủ sở hữu và trạng thái. |
| Màn hình, UML, ERD | Dùng sơ đồ trong DOC-06, bổ sung wireframe hoặc ảnh giao diện và cập nhật sơ đồ theo bản tích hợp. |
| Kiểm thử và truy vết | Dùng DOC-03–05, lưu dữ liệu thử, báo cáo từng lượt chạy, lỗi còn mở và minh chứng theo commit. |
| Bản chạy và bàn giao | Kiểm tra hướng dẫn build, triển khai, migration và seed. Chốt dữ liệu, tài khoản và kịch bản demo. |
| Đóng góp, slide, video | Gắn commit hoặc PR theo thành viên. Chốt slide, video và bằng chứng demo theo luồng thực tế. |

Checklist trong thư mục `Yêu cầu` là mẫu đối chiếu đầu mục. Số lượng, kết quả và minh chứng của Nhóm 14 được ghi theo bộ hồ sơ và các lượt chạy của dự án.
