# CR-001 · Tiến độ, hàng hoàn và giao lại

**SPEC-007 v0.3 · Specified.** [API chính](SPEC-007-api-contract.md) · [RTM](carrier-demo-traceability.md) · [TC-141–152](../testing/carrier-demo-quantities-recovery-cases.md).

## 1. Quy tắc nghiệp vụ

### BR-058 · Tiến độ lấy từ dữ liệu phát sinh

Orders dùng một phép tính cho danh sách và chi tiết. Mỗi dòng đơn trả số đặt, phân bổ gốc đang hiệu lực, xuất gốc, chờ bàn giao, đối tác đang giao, đã giao, còn thiếu và lỗi giao chưa đối soát. Chi tiết trả lô, vận đơn, trạng thái, kết quả theo dòng và phiếu trả liên quan. Đọc lịch sử Trip theo dữ liệu thực có, giữ trường chưa biết là null và không suy người báo, đối tác hay mã giả lập.

| Số lượng theo OrderItem | Nguồn/cách tính |
| --- | --- |
| Đặt, phân bổ, xuất gốc | Số đặt ở OrderItem. Tổng AllocationItem gốc chưa hủy cho phân bổ. Xuất gốc chỉ tính lô gốc ISSUED. Lô con được xem ở chi tiết lô để đối chiếu tái xuất. |
| Chờ bàn giao, đang giao | Lượng lô ISSUED còn tại điểm xuất và lô ở HANDED_OVER chưa có kết quả, theo từng nhóm. DRAFT không đổi bên giữ. Lịch sử chỉ tính mốc đã có chứng cứ. |
| Đã giao, còn thiếu | Cộng mỗi DeliveryResultLine đã lưu đúng một lần theo OrderItem, gồm lô con. Thiếu = đặt − đã giao. Chỉ giao đủ khi mọi dòng đủ. Dữ liệu vượt số đặt/số lô phải báo cần đối soát. |
| Lỗi lịch sử, lỗi chưa đối soát | Lịch sử hiển thị mỗi kết quả PARTIAL/FAILED, có thể lặp cùng lượng qua các vòng. Với lô demo đã ghi kết quả, lỗi chưa đối soát = đã bàn giao − đã giao − lượng thực trả hai loại − lượng không thể thu hồi đã ghi khi đóng thiếu. Cộng các số còn lại theo dòng. |
| Hoàn | Tổng lượng thực nhận chia thành đủ và không đủ điều kiện. Hiển thị theo từng lô/phiếu và dòng. Dự kiến hoàn là thông tin độc lập. |

Các số trên có ý nghĩa khác nhau. Không cộng số đã trả hoặc số đã tái xuất vào số giao thành công. Danh sách và chi tiết dùng cùng snapshot trong từng request, sort như hợp đồng Orders. Danh sách đơn theo [API](SPEC-007-api-contract.md) và [hai thời hạn](carrier-demo-capacity-deadlines.md), mặc định giữ phân trang/sort của Orders. Chi tiết tra lịch sử ngay theo ID lô, vận đơn, attempt và phiếu, tại response hiện có. Không gộp số lượng khác SKU thành tổng giao của đơn.

### BR-059 · Hàng thực về kho

Sau kết quả PARTIAL/FAILED, Coordinator có thể kích hoạt Simulator ghi một tín hiệu `RETURN_EXPECTED` cho phần chưa giao còn ngoài kho. Event lưu nguồn `DEMO_SERVICE`, người kích hoạt, thời điểm và số dự kiến theo dòng. Tín hiệu không phải điều kiện bắt buộc để kho xác nhận một lần thực nhận, không thay bên giữ hàng hoặc tạo phiếu.

Nhân viên active đúng kho gốc xác nhận từng dòng đã nhận. Nhập hai số nguyên không âm `eligible_quantity` và `not_eligible_quantity`, tổng mỗi dòng nhập lớn hơn 0 và không vượt phần chưa về của lô. Ghi lý do cho phần không đủ điều kiện. Phần chưa về tiếp tục chờ xử lý. Trong cùng transaction, nghiệp vụ kho ghi phiếu/audit và gọi Inventory tạo RETURN chỉ cho lượng đủ điều kiện, reserved và delivered giữ nguyên. Replay cùng khóa và payload trả phiếu trước đó. Hai phiếu tranh cùng số còn phải khóa và kiểm lại từ dữ liệu mới nhất. Hàng không đủ điều kiện lưu trong phiếu để đối soát. Quy trình kho cách ly, sửa chữa và thanh lý thuộc phạm vi hoãn.

### BR-060 · Giao lại và đóng thiếu

- Mỗi giao lại là Allocation con ghi **ID lô gốc** và `retry_no`. Con của lần tiếp theo cũng trỏ thẳng về gốc, không liên kết qua trung gian. Fulfillment đọc một cấu hình `MAX_DELIVERY_RETRIES` chung, mặc định 2, số nguyên 0–10. Đổi cấu hình lúc triển khai/khởi động lại, áp dụng cho duyệt mới và lần xuất chưa commit. Không thay lịch sử hay chặn ghi kết quả/nhận trả từ lô đã xuất. Nếu hạ dưới lượt đã dùng, dừng duyệt mới. Lô con HELD vượt cấu hình mới phải được hủy qua nghiệp vụ kho để giải phóng giữ hoặc tiếp tục khi cấu hình được điều chỉnh hợp lệ.
- Mỗi gốc có tối đa một lô con đang HELD, chờ bàn giao, đang giao hoặc có phần thất bại chưa đối soát vật lý. Gốc phải là lô demo đã ghi kết quả, mọi phần ngoài kho của lần trước đã đối soát trước khi duyệt lần tiếp. Giao lại từ dữ liệu legacy chưa hoàn tất thuộc đối soát trước chuyển. `retry_no = 1 + số lô con đã ISSUED`. Khóa Order và lô gốc nhất quán khi duyệt, hủy hoặc xuất. Lượt chỉ tiêu thụ khi xuất commit. Hủy lô HELD giải phóng giữ và cho phép dùng lại số chưa tiêu thụ. Hủy hoặc đổi mã vận đơn sau xuất không đổi lượt.
- Theo từng dòng đơn của lô gốc, lượng dùng được = tổng thực trả **đủ điều kiện** của gốc và các con trừ tổng lượng đã cấp cho các con chưa hủy (HELD hoặc ISSUED). Lượng giao lại không vượt số dư này, số thiếu hiện tại của dòng đơn trừ lượng đang xử lý cho cùng dòng ở các lô khác, và tồn khả dụng của kho. Lô con luôn thuộc cùng đơn/kho, có movement giữ/xuất như lô thường. Không sử dụng số lượng từ lô/dòng khác hoặc ghi một bảng chia phiếu riêng.
- Khi hết lượt hoặc có lý do xác thực không thể giao đủ, Coordinator ghi `CLOSED_SHORT` qua Orders. Chỉ áp dụng cho đơn đã xác nhận còn thiếu, sau khi mọi lô đã rõ kết quả và không còn task giữ/soạn, lô tại điểm xuất hay đang giao. Với lượng terminal vẫn còn ngoài kho, chỉ đóng nếu chứng cứ xác nhận không thể thu hồi, khai đúng lượng còn ngoài theo từng lô/dòng. Lưu outcome trên Order, audit ghi số thiếu mỗi dòng, lượng không thể thu hồi nếu có, lý do, tham chiếu chứng cứ, người ghi và thời điểm. Khóa Order, đối chiếu lại toàn bộ lượng trong một transaction. Không tạo phiếu giả, điều chỉnh tồn, sửa kết quả hay ghi DELIVERED. Sau đóng, chỉ đọc lịch sử, không mở lại các thao tác fulfillment của đơn. Không có bảng mất/hỏng hay quy trình phê duyệt riêng.

Nếu kho thiếu lượng đã giữ trước xuất, áp dụng xử lý sai lệch hiện có. Nếu lượng đang chờ bàn giao không thể gửi, áp dụng BR-062 trước khi xét đóng thiếu. Hệ thống không tự giải phóng hàng hoặc suy một lô đã đưa đi khỏi lịch sử cũ.

### BR-062 · Thu hồi trước bàn giao

- Coordinator dùng lệnh yêu cầu thu hồi cho lô ISSUED có đơn chưa kết thúc, chưa có handover hoặc dispatch legacy. Nếu đang có DRAFT, yêu cầu hủy nháp và trả chỗ trong cùng transaction. Sau khi yêu cầu, lô cũ chỉ đọc và chờ kho gốc đối soát. Đổi Carrier hoặc hạn trên lô tiếp tục giao vẫn theo BR-056/057.
- Trên mỗi dòng, kho gốc có thể xác nhận nhiều phiếu gồm lượng thực nhận đủ điều kiện, lượng thực nhận không đủ điều kiện và lượng thiếu hoặc mất đã xác minh. Tổng ba lượng của mỗi phiếu phải dương. Tổng qua các phiếu không vượt số xuất. Nếu có hàng hỏng hoặc thiếu/mất, yêu cầu lý do và tham chiếu chứng cứ theo dòng. Hệ thống đánh dấu đối soát xong khi tổng ba loại bằng lượng xuất ở mọi dòng.
- Kho ghi phiếu cùng movement RETURN chỉ cho lượng đủ điều kiện trong một transaction. Chứng cứ thiếu/mất lưu tại phiếu và không tạo movement. Thao tác giữ nguyên xuất kho, kết quả Carrier, delivered và lượt tái xuất đã dùng. Tiến độ tách lượng đang thu hồi khỏi lượng chờ bàn giao và lượng Carrier giao lỗi. Đóng thiếu bị chặn khi còn dòng thu hồi chưa đối soát.
- Khi lô gốc đối soát xong, phép tính phân bổ/đã xuất hiệu lực loại lượng lô thu hồi và giữ chi tiết lịch sử. Coordinator có thể dùng lệnh phân bổ hiện hành cho đúng phần dòng đơn không còn được lô gốc hiệu lực bao phủ. Phân bổ mới áp dụng kiểm tồn và giữ hàng hiện hành, có thế hệ phân bổ mới. Thu hồi lô con không giải phóng lượt đã dùng. Lượng thực nhập đủ điều kiện của lô con được tính vào số dư của gốc để xét lượt tiếp theo theo BR-060.

## 2. Use Case, Story, FR và AC

| UC · US · FR | Khởi phát và quyền | Luồng, ngoại lệ và kết quả | Quy tắc |
| --- | --- | --- | --- |
| UC-040 / US-045 / FEAT-021 / FR-059 · Coordinator muốn tra số giao và phần thiếu | Đơn có dữ liệu tiến độ, phiên Coordinator | Đọc danh sách hoặc chi tiết. Dữ liệu thiếu hiển thị chưa biết, dữ liệu sai giới hạn yêu cầu đối soát. Không ghi Order.status. | BR-058 |
| UC-041 / US-046 / FEAT-021 / FR-060 · Kho cần ghi thực nhận và nhập đúng tồn | Kết quả giao thiếu/thất bại có phần còn ngoài; Staff đúng kho | Có thể xem tín hiệu mô phỏng. Ghi số vật lý hai loại; sinh RETURN đúng lượng đủ điều kiện. Sai quyền, trùng dòng hoặc quá lượng rollback. | BR-059 |
| UC-042 / US-047 / FEAT-021 / FR-061 · Điều phối viên cần giao lại hữu hạn hoặc kết thúc phần thiếu | Phần trước đã đối soát, receipt đủ điều kiện để giao lại hoặc lý do kết thúc | Duyệt lô con nếu còn lượt, giữ/soạn/xuất rồi tạo mã. Khi không thể giao đủ, đối soát và ghi CLOSED_SHORT theo điều kiện. Sai điều kiện trả blocker. | BR-060 |

| AC | Kết quả cần chứng minh | TC |
| --- | --- | --- |
| `AC-FR059-01` | Đơn hai kho có số đặt/phân bổ/xuất, chờ, đã giao, thiếu và lỗi theo dòng/lô. A giao X6/Y2 và B chưa giao X4 thì thiếu X4/Y2. | `TC-141` |
| `AC-FR059-02` | Lô con giao đủ phần đã trả, cộng đúng X10/Y4 cuối, không cộng lặp qua mã/vòng. | `TC-142` |
| `AC-FR059-03` | Lịch sử lỗi giữ kết quả; số lỗi chờ xử lý giảm theo thực nhận và phần không thể thu hồi đã xác nhận. | `TC-143` |
| `AC-FR059-04` | Đọc lịch sử đúng scope, giữ unknown, chặn kết quả vượt giới hạn hoặc trả lỗi đối soát. | `TC-144` |
| `AC-FR060-01` | Simulator báo dự kiến hoàn một lần theo terminal result, có actor/nguồn; không tạo phiếu, tồn hay movement. | `TC-145` |
| `AC-FR060-02` | Kho thực nhận 3 đủ + 1 không đủ, chỉ ghi RETURN +3. | `TC-146` |
| `AC-FR060-03` | Nhận trả một phần, replay và race giữ đúng tổng, lượng chưa về vẫn chờ xử lý. | `TC-147` |
| `AC-FR060-04` | Chứng cứ phần thực nhận không nhập được nằm ở phiếu. Lượng không thể thu hồi chỉ ghi khi đóng thiếu hợp lệ; không có ghi tăng tồn. | `TC-148` |
| `AC-FR061-01` | Cấu hình mặc định 2, hủy lô trước xuất không tính lượt; lần xuất hợp lệ tiêu thụ đúng một lượt. | `TC-149` |
| `AC-FR061-02` | Các lô con trỏ thẳng về gốc, đổi mã không đổi lượt, lệnh cạnh tranh không vượt số dư và cap. | `TC-150` |
| `AC-FR061-03` | Chặn đóng thiếu khi còn task, lô chờ bàn giao/đang giao hay phần chưa có chứng cứ. | `TC-151` |
| `AC-FR061-04` | Đóng thiếu ghi số thiếu, lý do, chứng cứ/audit; giữ Order.status, tồn, kết quả và phân biệt với DELIVERED. | `TC-152` |

## 3. Hợp đồng API bổ sung

Mọi lệnh dùng quyền, format lỗi, version và idempotency theo [SPEC-007 API](SPEC-007-api-contract.md). Giá trị thiếu hoặc sai quan hệ bị từ chối; service đọc lại dưới khóa thay vì tin số từ UI.

| Route | Hợp đồng |
| --- | --- |
| `GET /api/orders`, `GET /api/orders/:id` | Coordinator thấy progress nhất quán. Danh sách thêm `fulfillment_outcome, delivery_overdue, has_unresolved_failure` và số dòng còn thiếu. Chi tiết thêm `items[].delivery_progress`, lô, vận đơn, attempt và phiếu liên quan. RBAC/projection Staff theo Orders hiện hành. |
| `POST /api/carrier-demo/shipments/:id/simulator/return-expected` | Coordinator, Idempotency-Key, `{expected_version}`. Sau terminal PARTIAL/FAILED, 201 event có các dòng dự kiến từ số còn ngoài kho. Replay trả cùng event. Full hoặc đã có signal khác key trả 409. |
| `GET /api/control/returns/eligible` | Staff đúng kho, giữ route/lookup hiện có. Mỗi mục gồm lô, shipment/attempt, lượng còn ngoài theo dòng, cả hai loại thực nhận trước đó. Legacy sau chuyển chỉ đọc lịch sử ở UI có quyền, không dùng endpoint ghi này. |
| `POST /api/control/returns` | Staff đúng kho, Idempotency-Key, `{delivery_attempt_id,lines:[{allocation_item_id,eligible_quantity,not_eligible_quantity,condition_reason?}]}`. 201 phiếu có nguồn/số lượng, actor/time. Sai scope 403; vượt outstanding hoặc key conflict 409. |
| `POST /api/control/carrier-retries` | Coordinator, Idempotency-Key, `{root_allocation_id,lines:[{order_item_id,quantity}],reason}`. 201 lô HELD có root/retry_no. Không đủ phiếu, tồn, lượt hoặc lần trước chưa xong trả 409; nguyên tử với giữ hàng/task/audit. |
| `POST /api/control/orders/:id/close-short` | Coordinator, Idempotency-Key, `{expected_version,reason,evidence,unrecoverable?:[{allocation_item_id,quantity,evidence}]}`. 200 detail CLOSED_SHORT; server tự tính số thiếu và audit. Precondition/quantity/version đổi trả 409; cùng key/payload trả kết quả đã ghi. |

Dữ liệu fallback trước khi chuyển đọc trực tiếp theo hợp đồng lịch sử. Nhóm triển khai không tạo thêm route trace, policy, loss hoặc KPI riêng cho đồ án.
