# User Story — Điều phối thực hiện đơn hàng

Danh mục gồm **8 User Story chính**, dùng mã PBI tại [mục 1.8 của yêu cầu nghiệp vụ](../sprint-3/01-business-requirements.md). Mỗi mục nêu mục tiêu của người dùng và các điều kiện để kiểm tra kết quả. Mã UC dẫn tới luồng xử lý và tiêu chí nghiệm thu trong [đặc tả chức năng](../sprint-3/02-functional-specification.md).

## PBI-01 — Định danh và quyền truy cập

Là quản trị viên, tôi muốn quản lý tài khoản, phân quyền và thu hồi phiên để thay đổi quyền truy cập có hiệu lực ngay.

- `UC-01`, `UC-02` · Người dùng đăng nhập bằng tài khoản hợp lệ và chỉ được thực hiện thao tác thuộc quyền của mình.
- `UC-03` · Quản trị viên có thể thu hồi phiên. Người dùng không thể tiếp tục truy cập bằng phiên đã bị thu hồi.

## PBI-02 — Danh mục đối tác

Là quản trị viên, tôi muốn cập nhật trạng thái đối tác vận chuyển để điều phối viên chọn được đối tác còn hoạt động và vẫn xử lý được những lô đã giao trước đó.

- `UC-04` · Khi đối tác ngừng hoạt động, hệ thống chặn lựa chọn đối tác đó cho lô mới. Các vận đơn cũ vẫn giữ thông tin đối tác để tra cứu và đối soát.

## PBI-03 — Danh mục và tồn kho

Là điều phối viên, tôi muốn quản lý sản phẩm, kho và số dư từng mặt hàng để biết còn bao nhiêu hàng có thể cam kết với khách và giải thích được từng biến động.

- `UC-05`, `UC-06`, `UC-07` · Điều phối viên và nhân viên kho tra cứu sản phẩm, kho theo quyền. Điều phối viên quản lý hai danh mục này.
- `UC-08`, `UC-09` · Khi tra cứu, người dùng phân biệt được tồn thực tế, lượng đã giữ và lượng khả dụng. Điều phối viên có thể khởi tạo hoặc điều chỉnh tồn.
- `UC-10` · Điều phối viên lọc lịch sử của từng cặp kho và sản phẩm theo loại biến động và khoảng ngày theo giờ Việt Nam để đối chiếu số dư.

## PBI-04 — Tiếp nhận đơn

Là điều phối viên, tôi muốn tạo đơn nháp thủ công hoặc nhập nhiều đơn từ CSV để kiểm tra dữ liệu trước khi cam kết giao hàng.

- `UC-11`, `UC-12` · Hệ thống kiểm tra mã đơn nhập tay. Nếu nhập CSV thất bại, hệ thống không lưu một phần lô và phân biệt lỗi dữ liệu từng dòng với lỗi lưu cả lô.
- `UC-13` · Điều phối viên có thể lọc đơn theo tiến độ và hạn giao theo ngày Việt Nam. Nhân viên kho chỉ xem thông tin thuộc phạm vi được phép.

## PBI-05 — Xác nhận và giữ đủ hàng

Là điều phối viên, tôi muốn xác nhận đơn cùng lúc giữ đủ hàng tại một kho để tránh cam kết vượt lượng hàng khả dụng.

- `UC-14`, `UC-15` · Điều phối viên ghi lý do khi sửa đơn và chọn một kho đang hoạt động có đủ toàn bộ số lượng của từng mặt hàng cho lần phân bổ đầu tiên.
- `UC-16` · Hệ thống xác nhận đơn, giữ tồn, tạo lô phân bổ và nhiệm vụ kho trong cùng một giao dịch. Nếu một bước thất bại, hệ thống hoàn tác toàn bộ. Tồn thực tế giữ nguyên.

## PBI-06 — Thực thi tại kho

Là nhân viên kho, tôi muốn nhận đúng nhiệm vụ tại kho mình phụ trách và đánh dấu hàng đã sẵn sàng để điều phối viên biết lô nào có thể bàn giao.

- `UC-17`, `UC-18` · Điều phối viên quản lý nhân sự theo kho và phân công nhiệm vụ cho người thuộc đúng kho.
- `UC-19` · Nhân viên kho được phân công soạn hàng và chuyển nhiệm vụ sang `READY`. Bước này chưa làm giảm tồn thực tế.

## PBI-07 — Vận đơn và bàn giao

Là điều phối viên, tôi muốn lập vận đơn cho từng lô và ghi nhận thời điểm đối tác nhận đủ hàng để xác định khi nào hàng rời kho.

- `UC-20` · Điều phối viên chọn đối tác hợp lệ và lập vận đơn cho lô đủ điều kiện. Việc lập vận đơn chưa làm giảm tồn thực tế.
- `UC-21` · Khi đối tác nhận đủ nguyên lô, hệ thống ghi nhận bàn giao, trừ tồn thực tế và giảm lượng đã giữ tương ứng đúng một lần.

## PBI-08 — Kết quả giao và đối soát

Là điều phối viên, tôi muốn đối chiếu số khách đã nhận với số kho thực nhận lại để xử lý phần thiếu mà không giao vượt số đặt hoặc cộng nhầm hàng vào tồn.

- `UC-22` · Điều phối viên dùng trình giả lập nội bộ để ghi kết quả giao đủ, giao một phần hoặc giao thất bại.
- `UC-23` · Nhân viên kho gốc xác nhận số thực nhận từng đợt và phân loại hàng hoàn. Chỉ hàng còn sử dụng được mới làm tăng tồn.
- `UC-24` · Điều phối viên đối chiếu từng mặt hàng và chỉ lập lô giao bổ sung cho phần thiếu còn được phép giao.
- `UC-25` · Nếu khách dừng nhận, điều phối viên chỉ được đóng đơn giao thiếu (`CLOSED_SHORT`) khi không còn việc đang xử lý và mọi phần chưa giao đã về kho hoặc có chứng cứ mất hàng. Hàng mất không được cộng vào tồn.

## Bổ sung V2

[Đặc tả thay đổi V2](../sprint-3/07-delta-spec-v2.md) ghi nhận hai nhu cầu bổ sung ngoài bảng 8 PBI tại mục 1.8.

- **Cảnh báo vận hành** (`DELTA-ADD-01`, `US-029-A`, `UC-026-A`). Là điều phối viên, tôi muốn lọc cảnh báo theo trạng thái và xem danh sách tự làm mới để phát hiện ngoại lệ mà không thay đổi dữ liệu nguồn.
- **Giao diện sáng và tối** (`DELTA-ADD-02`). Là người dùng nội bộ, tôi muốn chọn chế độ hiển thị và tiếp tục sử dụng ứng dụng ngay cả khi trình duyệt không lưu được lựa chọn.

## Truy vết kiểm thử

Tra mã UC trong [ma trận truy vết](../sprint-3/05-traceability-matrix.md) để tìm tiêu chí nghiệm thu và [ca kiểm thử](../sprint-3/04-test-cases.md) tương ứng. Các mã Story trong [ma trận lịch sử](traceability-matrix.md) phục vụ đối chiếu đặc tả cũ và không được tính vào 8 PBI trên.
