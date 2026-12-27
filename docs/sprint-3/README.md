# Sprint 3 — SRS và hồ sơ bàn giao Nhóm 14

**Mục tiêu dự án.** Hỗ trợ doanh nghiệp nhiều kho tiếp nhận đơn, kiểm tra và phân bổ tồn kho, theo dõi đơn đến khi giao hàng.

Sprint 3 đặt mục tiêu xác nhận và giữ đủ hàng tại một kho, bàn giao cho đối tác, ghi kết quả giao giả lập, thực nhận hàng hoàn và đối soát giao thiếu. Nhóm bàn giao đúng ba sprint. Bộ mã `UC-01–25`, `AC-xx.y` và `TC-xx` ở thư mục này thuộc SRS Sprint 3. Khi tra lịch sử, dùng bộ ID tại mốc tương ứng, ví dụ `S2:UC-034` là bàn giao theo quy tắc Sprint 2, còn `S3:UC-21` là bàn giao đủ tại mốc trừ tồn mới.

**Lịch sử mốc tích hợp.** Tag `sprint-2` trỏ tới `535777a4f025a11504fa964493c78bdc0682bc45` (chuẩn hóa bàn giao tại `63879ba`). Sprint 3 khởi đầu từ nền `762c6cc` (`b45c61e`, `907ffe7`) và hoàn tất tích hợp toàn bộ luồng nghiệp vụ cùng PR #6 (`667aa0b`) và PR #7 (`938e474`). Xem chi tiết tại [sổ đối chiếu phân công & commit](phan-cong-va-doi-chieu-commit.md) và [báo cáo nghiệm thu tích hợp](ket-qua-kiem-thu-tich-hop.md).

## Đọc và duyệt theo thứ tự

1. [Yêu cầu nghiệp vụ · DOC-01](01-business-requirements.md). Duyệt phạm vi, ba vai trò, BO, BP, BR và các mốc thay đổi tồn kho.
2. [Đặc tả chức năng · DOC-02](02-functional-specification.md). TV1 đọc UC-01–03 trước, sau đó xem UC-14/16 và UC-19–25 cùng các thành viên liên quan.
3. [Thiết kế và đối chiếu mã nguồn · DOC-06](06-system-design.md). Có mô hình quyền, mốc tồn, sơ đồ và đối chiếu giao dịch xác nhận, bàn giao với phiên bản nguồn.
4. [Yêu cầu phi chức năng · DOC-03](03-non-functional-requirements.md). Duyệt quyền máy chủ, cập nhật đồng thời, audit và nâng cấp dữ liệu.
5. [Ca kiểm thử · DOC-04](04-test-cases.md). Chốt đầu vào, kết quả mong đợi và điều kiện nghiệm thu. Từng lượt chạy cần gắn với commit và môi trường.
6. [Ma trận truy vết · DOC-05](05-traceability-matrix.md). Tra từ BP/BO, BR và PBI/User Story đến UC, AC/NFR, mã nguồn, ca thử và bằng chứng.
7. [Đặc tả thay đổi bản cải tiến V2 · DOC-07](07-delta-spec-v2.md). Tổng hợp đầy đủ các thay đổi `ADDED` / `MODIFIED` / `REMOVED` của bản cải tiến V2 (`main`) so với bản nộp gốc V1 (`sprint-3` tại `9b00c5f`), kèm tiêu chí Given – When – Then và ghi rõ phần đặc tả bổ sung sau triển khai.

[Phân công và phụ thuộc của tám thành viên](phan-cong-va-doi-chieu-commit.md) · [Nền tảng tích hợp Sprint 3](nen-tich-hop-tv1.md) · [Kiểm thử giao diện tối](kiem-thu-giao-dien-toi.md) · [Đối chiếu phần B](doi-chieu-b.md)

## Quy tắc xử lý đơn hàng

Cập nhật ngày 13/12/2026. QD-01 đến QD-05 đã được chốt cho đặc tả hiện hành. Kết quả triển khai và kiểm thử phải được ghi theo đúng phiên bản tại [báo cáo kiểm thử](ket-qua-kiem-thu-tich-hop.md).

| Mã | Tình huống | Cách xử lý và tiêu chí nghiệm thu |
| --- | --- | --- |
| QD-01 · UC-14 | Khách đổi số điện thoại hoặc địa chỉ | Sau xác nhận, điều phối viên chỉ được sửa số điện thoại và địa chỉ đến trước lần bàn giao thành công đầu tiên. Vận đơn nháp hoặc lần đối tác từ chối nhận chưa khóa quyền sửa. Sản phẩm, số lượng và đơn giá luôn bị khóa. |
| QD-02 · UC-15 | Nhiều kho đủ hàng | Điều phối viên tự chọn một kho đang hoạt động đủ toàn bộ đơn. Không tính khoảng cách. Nếu không có kho đủ hàng, đơn vẫn là bản nháp. |
| QD-03 · UC-16 | Khách không nhận bù nữa | Điều phối viên nhập lý do và hủy riêng lô giao bù chưa bàn giao. Hủy cả nhiệm vụ và vận đơn nháp của lô, giải phóng đúng số hàng đã giữ một lần. Số đã giao và tồn thực tế giữ nguyên. |
| QD-04 · UC-24 | Khách muốn nhận bù | Giữ quy tắc dùng kho gốc cho Sprint 3. Chờ kho nhận đủ phần hàng chưa giao của lần trước rồi mới giữ hàng giao bù. Không giao vượt lượng còn thiếu sau khi trừ phần đang xử lý. |
| QD-05 · UC-25 | Hàng mất, khách đồng ý dừng nhận | Khi không còn việc đang xử lý, điều phối viên ghi rõ từng lô, mặt hàng, số lượng mất, lý do và mã hoặc đường dẫn chứng cứ. Chỉ đóng giao thiếu khi số mất khớp đúng phần chưa thu hồi. Lưu lịch sử, không nhập hàng mất vào kho. |

**Ví dụ để trình bày.** Khách đặt 10 áo và nhận 7. Nếu 3 áo về kho, nhân viên có thể chuẩn bị giao bù. Khách đổi ý trước bàn giao thì hủy riêng lần bù. Nếu kho chỉ nhận lại 2 áo và hãng vận chuyển xác nhận mất 1, cần ghi nhận 1 áo mất kèm chứng cứ trước khi đóng giao thiếu. Khách vẫn chỉ nhận 7 áo.

**Giới hạn của Sprint 3.** Nếu hàng đã mất và khách vẫn muốn nhận bù, quy trình hiện tại chưa hỗ trợ giao bù phần mất. Chỉ được đóng giao thiếu khi khách đồng ý dừng nhận.

## Đối chiếu hồ sơ nộp

- [Mục tiêu dự án và phạm vi ba sprint](../../README.md).
- [Hướng dẫn chuẩn bị dữ liệu, tài khoản và kịch bản demo](../../README.md#luồng-demo-sprint-3).
