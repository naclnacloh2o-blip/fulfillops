# SPEC-004 · Phân bổ tồn và xử lý tại kho (Sprint 2)

## Nghiệp vụ, Use Case và phạm vi

| Business Problem | Use Case | User Story | Feature / FR |
| --- | --- | --- | --- |
| BP-007 · Đơn đa kho và cạnh tranh tồn khả dụng | UC-013 · Duyệt phương án phân bổ | US-019 · Điều phối viên muốn chia đơn xác nhận theo tồn khả dụng để cam kết đủ hàng | FEAT-007 / FR-019 |
| BP-008 · Kho cần danh sách công việc, người chịu trách nhiệm và thông tin sai lệch | UC-014 · Giao việc, soạn hàng, xử lý sai lệch và xuất | US-020 · Nhân viên kho muốn xử lý phần hàng được giao. US-021 · Điều phối viên muốn truy vết sai lệch và xuất kho | FEAT-008 / FR-020, FR-021 |
| BP-007 · Tồn bị giữ khi yêu cầu hủy | UC-015 · Hủy phân bổ cùng đơn | US-022 · Điều phối viên muốn hoàn lại lượng giữ của đơn chưa xuất để sử dụng cho đơn khác | FEAT-007 / FR-022 |

### UC-013 · Duyệt phương án phân bổ

- Actor chính là điều phối viên, kích hoạt khi cần đưa đơn đã xác nhận vào xử lý.
- Tiền điều kiện gồm quyền coordinator, đơn CONFIRMED và chưa có phân bổ hiệu lực. Người duyệt xem tồn khả dụng theo kho.
- Màn hình điền phương án dự thảo cho từng dòng theo tồn khả dụng. Ưu tiên kho đầu tiên đủ cho cả dòng. Nếu từng kho đều thiếu, lấy lần lượt từ các kho có tồn khả dụng đã biết cho đến khi đủ. Khi phương án còn thiếu, hiển thị số chưa phân bổ và chặn duyệt đến khi tổng mỗi dòng khớp số đặt. Điều phối viên có thể chỉnh phương án trước khi duyệt.
- Luồng chính chọn kho và số lượng cho mỗi dòng đơn. Tổng số trên mọi kho khớp chính xác số lượng từng dòng. Duyệt tạo một Allocation và một WarehouseTask theo từng cặp đơn/kho, ghi các dòng phân bổ, tăng reserved, version và ghi RESERVE, audit trong một giao dịch.
- Luồng thay thế dùng nhiều kho cho một dòng hoặc nhiều dòng cùng kho. Kho vô hiệu, dòng lạ, số lượng sai hoặc trùng cùng dòng/kho bị từ chối. Thiếu tồn, trạng thái thay đổi hoặc duyệt đồng thời bị từ chối toàn bộ.
- Hậu điều kiện là phương án được giữ đủ hoặc mọi số dư và phân bổ giữ nguyên khi lỗi.

### UC-014 · Giao việc, soạn, báo sai lệch và xuất

- Kích hoạt khi đã giữ hàng và hệ thống tạo tác vụ tại kho. Tiền điều kiện là lô HELD, đơn còn hiệu lực và nhân viên thuộc kho phù hợp.

- Điều phối viên gán nhân viên hoạt động đúng kho. Nhân viên kho đọc phân bổ của kho mình và xử lý tác vụ được giao.
- PENDING → ASSIGNED do điều phối viên. ASSIGNED → IN_PROGRESS → READY do người được gán. IN_PROGRESS hoặc READY → BLOCKED kèm lý do sai lệch do người được gán. BLOCKED → ASSIGNED do điều phối viên, kèm lý do giải quyết. READY → ISSUED do người được gán.
- Giao lại người phụ trách ở ASSIGNED hợp lệ. PENDING có thể chờ phân công. Actor sai vai trò/kho/người nhận, sai trạng thái hoặc không đủ điều kiện tồn bị từ chối. Đơn đã hủy không thể xuất.
- Hậu điều kiện sau xuất gồm allocation ISSUED, task ISSUED và cả on-hand lẫn reserved được giảm đúng lượng đã giữ với DEDUCT. Không thể thực hiện xuất lần hai.

### UC-015 · Hủy

- Điều phối viên dùng lệnh hủy đơn hiện có. Hủy đơn chưa xuất khóa đơn và các dòng tồn, giảm lượng giữ, ghi RELEASE, đóng các allocation/task và cập nhật trạng thái đơn trong một giao dịch.
- Nếu một lô đã xuất, trả 409. Xử lý sau xuất thuộc quy trình giao nhận và ngoại lệ Sprint 3–4.
- Sau xác nhận, dòng hàng và các trường ngoài điện thoại/địa chỉ bị khóa. Chỉnh điện thoại/địa chỉ vẫn được phép sau phân bổ hoặc xuất kho cho đến trước vận đơn DRAFT đầu tiên (hoặc Trip nội bộ) chứa lô của đơn; xem `AC-QD01-01` ở SPEC-003.

## Quy tắc và phân rã

- BR-020. Tồn khả dụng = `quantity - reserved_quantity`. Màn hình tồn vẫn hiển thị on-hand và lượng giữ riêng. Điều chỉnh số lượng xuống dưới lượng giữ trả `422 INVALID_QUANTITY` với lý do `below_reserved` trên endpoint tồn của SPEC-002.
- BR-021. Khóa hàng theo thứ tự Order → Warehouse đang xét theo ID → Inventory đã sắp theo khóa nhất quán để đồng bộ giữ, xuất và hủy. Inventory.version tăng khi số dư đổi. Tính hợp lệ và tình trạng kho kiểm tra lại trong giao dịch. Kho ngừng hoạt động sau khi đã duyệt không nhận lượng giữ mới. Công việc đã cam kết vẫn cần xuất, báo sai lệch hoặc hủy qua quy trình hiện hữu.
- BR-022. Tồn giữ, movement và audit ghi cùng giao dịch. Dùng dữ liệu snapshot của OrderItem để hiển thị SKU, tên và đơn vị trên tác vụ.
- BR-023. User.warehouseId hiện hữu là phạm vi của warehouse_staff. Điều phối viên được gán một kho hoạt động cho staff đang hoạt động. Điều phối viên chỉ đổi hoặc bỏ kho gán nếu nhân viên không còn tác vụ ASSIGNED, IN_PROGRESS, READY hoặc BLOCKED tại kho hiện tại. Một lần gán lại cùng kho được chấp nhận. Quy tắc này tránh bỏ tác vụ đang xử lý mà không còn người có quyền thao tác. Tác vụ xuất giữ nguyên lịch sử.
- BR-024. Hợp đồng S1 tạo/xác nhận đơn tiếp tục hỗ trợ. S2 mở thêm phân bổ và dùng tồn ròng để đánh giá availability. Database migration bổ sung bảng và khóa ngoại, giữ dữ liệu cũ.

## API và dữ liệu

| Endpoint | Dữ liệu và quyền |
| --- | --- |
| GET /api/fulfillment?order_id= | Điều phối viên đọc mọi lô, nhân viên chỉ đọc kho mình |
| GET /api/fulfillment/staff?q= | Điều phối viên tìm staff đang hoạt động và xem kho gán |
| PATCH /api/fulfillment/staff/:id | Điều phối viên gán `{warehouse_id}` |
| POST /api/fulfillment/orders/:id/approve | Điều phối viên gửi `{lines:[{order_item_id,warehouse_id,quantity}]}`, tối đa 10.000 dòng |
| PATCH /api/fulfillment/tasks/:id | `{action,assignee_id?,reason?}`, action assign / start / ready / report / resume / issue |

GET danh sách và duyệt trả `{items:[...]}`. Cập nhật tác vụ trả đối tượng lô. Lô có `id,order_id,order_code,warehouse_id,warehouse_code,warehouse_name,status,items,task`. Item có `id,order_item_id,product_code,product_name,quantity,unit`. Task có `id,status,assignee_id,assignee_name,reason`. Staff list trả `{items:[{id,full_name,email,warehouse_id}]}`, PATCH staff trả đối tượng staff. Trả 400 cho request sai cấu trúc, 401 khi thiếu phiên, 403 khi sai quyền, 404 với lệnh nhắm vào tài nguyên ngoài phạm vi hoặc không tồn tại và 409 khi không thỏa điều kiện nghiệp vụ. Request JSON tối đa 2 MiB, riêng CSV giữ giới hạn trong SPEC-003. Bộ lọc danh sách không có kết quả trả 200 với `items: []` để tránh suy ra đơn ngoài phạm vi. Route web `/fulfillment` cung cấp cả khu làm việc điều phối và tác vụ kho.

## Acceptance Criteria và Test Case

| AC | Điều kiện nghiệm thu | TC |
| --- | --- | --- |
| AC-FR019-01 | Duyệt một đơn đa kho giữ đúng hàng, tạo mỗi kho một tác vụ, cập nhật tồn khả dụng và ghi movement/audit | TC-040 |
| AC-FR019-02 | Dòng lạ, thiếu hoặc trùng bị từ chối. Hai đơn tranh cùng tồn chỉ một đơn có thể giữ đủ. Thiếu hàng ở một kho không để lại ghi dở | TC-041, TC-042, TC-048 |
| AC-FR020-01 | Nhân viên chỉ đọc kho mình, chỉ xử lý tác vụ được gán. Điều phối viên gán đúng kho, không thể điều chuyển nhân viên đang giữ tác vụ mở và xử lý sai lệch có lý do | TC-043 |
| AC-FR021-01 | Chỉ READY được xuất. Xuất hai lần chỉ ghi DEDUCT một lần, giảm on-hand và reserved đúng lượng | TC-044 |
| AC-FR022-01 | Hủy trước xuất trả lượng giữ. Hủy sau bất kỳ xuất nào bị từ chối và giữ nguyên trạng thái | TC-045 |
| AC-FR020-02 | UI điền phương án chia kho từ tồn khả dụng, báo số lượng chưa phân bổ và chặn duyệt phương án thiếu. Điều phối viên có thể chỉnh, duyệt, phân công và theo dõi. Nhân viên thao tác đúng quyền | TC-046 |
| AC-FR019-03 | Nâng phiên bản giữ nguyên tồn, snapshot và nguồn gốc S1, không tạo phân bổ hoặc tác vụ giả | TC-047 |
