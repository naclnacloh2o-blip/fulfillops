# SPEC-007 · Đối tác giao hàng giả lập sau nghiệm thu

## 1. Metadata và mức độ xác minh

- **Spec ID:** `SPEC-007`
- **Version:** `0.2` · Bước 1.1
- **Status:** `Specified`. Bốn phương án nghiệp vụ được xác nhận ở Bước 1.1. Các chi tiết đề xuất và SHA triển khai chờ duyệt. Code và test thực thi là `Planned`.
- **Loại thay đổi:** Thay đổi mô hình nghiệp vụ sau nghiệm thu ba Sprint chính thức.
- **Features:** `FEAT-016..FEAT-021`
- **Functional Requirements:** `FR-050..FR-061`
- **Business Rules:** `BR-048..BR-060`
- **Dependencies:** `SPEC-001..SPEC-006`
- **Hợp đồng API:** [SPEC-007 API](SPEC-007-api-contract.md)
- **Baseline lịch sử:** `SPEC-005` và `SPEC-006` tiếp tục mô tả bản xe, tài xế và chuyến nội bộ đã nghiệm thu. Tài liệu này không sửa nghĩa hoặc kết quả nghiệm thu của các ID cũ.

Bộ này kế thừa CR-001 tại `721380eb66d00cf91a5d8cbe2f1df5d47af4cd03`. Hai phần của SPEC-007 v0.2 chứa hợp đồng chi tiết: [năng lực, hạn và chọn đối tác](carrier-demo-capacity-deadlines.md) (`UC-038–039`, `FR-057–058`) và [tiến độ, hàng hoàn, giao lại và kết thúc giao thiếu](carrier-demo-quantities-recovery.md) (`UC-040–042`, `FR-059–061`). Dùng các phần này khi triển khai hành vi được mở rộng trong FR-050–056. [Decision Log](carrier-demo-design.md#decision-log) ghi phạm vi đã duyệt và đề xuất còn mở. Sự tồn tại của Spec hoặc Test Case không phải bằng chứng đã triển khai, đã chạy hay đã đạt.

## 2. Mục tiêu, phạm vi và thuật ngữ

### 2.1 Mục tiêu

FulfillOps tiếp tục sở hữu tiếp nhận đơn, phân bổ đa kho, giữ hàng, soạn và xuất kho. Sau khi một Allocation được xuất, điều phối viên chọn đơn vị vận chuyển thuê ngoài, tạo vận đơn, xác nhận bàn giao và theo dõi kết quả. Doanh nghiệp chịu trách nhiệm chuẩn bị, bàn giao, đối soát và xử lý hàng trả. Đơn vị vận chuyển chịu trách nhiệm vật lý với lô đã nhận.

Bản đồ án dùng provider nội bộ trong module Transport để mô phỏng đối tác. Provider sinh mã `DEMO-...` và chuỗi sự kiện xác định trước. Luồng demo không cần kết nối, tài khoản, token hoặc API của hãng thật.

### 2.2 Stakeholder, Actor, Role và Entity

| Khái niệm | Nghĩa trong thay đổi này |
| --- | --- |
| Stakeholder | Cá nhân hoặc tổ chức chịu ảnh hưởng. Khách hàng, ban quản lý và đơn vị vận chuyển có thể không trực tiếp đăng nhập. |
| Actor | Người hoặc hệ thống trực tiếp gọi FulfillOps. Actor gồm Admin, Coordinator, Warehouse Staff và dịch vụ vận chuyển giả lập. |
| Role | Tập quyền của tài khoản nội bộ. Bản đầu có `ADMIN`, `COORDINATOR`, `WAREHOUSE_STAFF` và role lịch sử `DRIVER`. |
| Carrier | Thực thể danh mục đơn vị vận chuyển. Carrier không phải tài khoản và không có cổng đăng nhập. |
| Demo carrier service | Provider chạy trong modular monolith, tạo mã vận đơn và sự kiện giả lập. |

### 2.3 Trong phạm vi bản đầu

- Admin quản lý tài khoản nội bộ và danh mục Carrier.
- Coordinator lọc đối tác theo trạng thái và năng lực ngày, tạo vận đơn cho Allocation `ISSUED`, xác nhận phương án để giữ năng lực, rồi xác nhận bàn giao nguyên lô. Các lệnh điều khiển mô phỏng chạy riêng.
- Hệ thống ghi kết quả `FULL`, `PARTIAL` hoặc `FAILED` cho từng AllocationItem, tính tiến độ theo từng dòng đơn và giữ lịch sử nguồn sự kiện.
- Warehouse Staff đúng kho xác nhận lượng hàng thực trả. Coordinator phê duyệt giao lại từ lượng đã nhận, qua Allocation mới và vận đơn mới.
- Bản cũ tiếp tục đọc được. Chuyến cũ đang mở có đường kết thúc có kiểm soát.
- Demo chạy với database và tài khoản demo riêng khi đường ra Internet đã bị ngắt.

### 2.4 Ngoài phạm vi

- Tài khoản nhân viên Carrier, portal dành cho đối tác, API hoặc webhook hãng thật.
- GPS, tối ưu tuyến, phương tiện và lịch nhân sự của Carrier.
- Cước phí, thanh toán, COD, hợp đồng, bồi thường, phân xử tranh chấp và quy trình chất lượng chi tiết. Phân biệt hàng đủ/không đủ điều kiện nhập tồn thuộc phạm vi hiện tại.
- Bàn giao một phần Allocation, giao nhiều địa chỉ trong một Allocation và chỉnh sửa kết quả giao đã ghi.
- Tự động đóng đơn giao thiếu hoặc tự bù lượng mất, hỏng hay không thể nhập lại.

## 3. Mô hình dữ liệu và quyền sở hữu

### 3.1 Quan hệ đề xuất

[Mô hình dữ liệu và quyền ghi](carrier-demo-design.md#mô-hình-dữ-liệu-và-quyền-ghi) là sơ đồ chuẩn cho cả nguồn Trip lịch sử, nhiều CarrierShipment đã hủy của một Allocation, đúng một parent của DeliveryAttempt và `RecoveryReceiptUsage`. Phần dưới chỉ nêu trách nhiệm cần cho hành vi SPEC-007.

### 3.2 Thực thể mới và mở rộng

| Dữ liệu | Trách nhiệm và ràng buộc |
| --- | --- |
| `Carrier` | Danh mục do Admin sở hữu. Có `code`, `name`, `active`, `accepting_new_shipments`, giới hạn ngày cấu hình rõ, `version` và timestamps. Không xóa cứng. Quy tắc năng lực tại BR-056. |
| `CarrierShipment` | Vận đơn của đúng một Allocation và đúng một Carrier. Có mã `DEMO-...`, trạng thái, version, actor/time tạo, bàn giao, hủy và bằng chứng bàn giao. Không chứa bản sao số lượng làm nguồn chuẩn. |
| `CarrierShipmentEvent` | Dòng thời gian append-only, sequence tăng trong từng shipment, loại sự kiện, source, actor yêu cầu, payload snapshot và thời điểm. |
| `DeliveryAttempt` | Dùng chung cho bản cũ và mới. Mỗi dòng có đúng một parent FK, `trip_id` lịch sử hoặc `carrier_shipment_id` mới. Raw `source` của row pre-expand giữ null. Write mới dùng `LEGACY_DRIVER`, `LEGACY_COORDINATOR` hoặc `DEMO_SERVICE`. Projection suy `LEGACY_TRIP` từ trip parent mà không rewrite history. |
| `DeliveryResultLine` | Tiếp tục tham chiếu AllocationItem và là nguồn chuẩn cho lượng giao. Một terminal batch của CarrierShipment phải chứa mọi AllocationItem. |
| `ReturnReceipt` | Bổ sung `delivery_attempt_id` nullable để đọc dữ liệu cũ. Trường này bắt buộc với receipt phát sinh từ CarrierShipment mới. |
| Recovery lineage | Mỗi dòng Allocation giao lại phải truy được receipt line đã cung cấp lượng. Tổng lượng đã tiêu thụ từ receipt line không vượt lượng thực nhận. |

Không bù Carrier, Shipment hoặc DeliveryAttempt giả cho dữ liệu lịch sử. Giá trị thiếu của dữ liệu cũ tiếp tục là `null` và được projection hiển thị là nguồn lịch sử.

### 3.3 Nguồn dữ liệu chuẩn

| Câu hỏi | Nguồn chuẩn | Module được ghi |
| --- | --- | --- |
| Lượng đơn và phần hàng theo kho | OrderItem, AllocationItem | Orders và Fulfillment |
| Tồn khả dụng, đã giữ, đã xuất, đã nhận trả | InventoryMovement và Inventory | Inventory và Fulfillment |
| Carrier và khả năng nhận vận đơn mới | Carrier | Admin |
| Vận đơn, bàn giao và custody | CarrierShipment, CarrierShipmentEvent | Transport |
| Lượng giao thành công | DeliveryResultLine | Transport |
| Lượng vật lý đã về kho | ReturnReceiptLine và phân loại nhập tồn | Warehouse Operations xác nhận, Inventory ghi khoản đủ điều kiện |
| Lượng được phép giao lại | Receipt-line consumption và recovery Allocation | Fulfillment |
| Tiến độ đơn | Projector dùng chung từ OrderItem, Allocation, shipment, result, return và quyết định kết thúc | Orders sở hữu projection đọc, tái sử dụng snapshot từ các module sở hữu |

## 4. Vòng đời và bất biến

### 4.1 CarrierShipment

```text
DRAFT ──handover──> HANDED_OVER ──demo event──> IN_TRANSIT ──terminal batch──> RESULT_RECORDED
  └────cancel──────────────────────────────────────────────────────────────> CANCELLED
```

- `DRAFT` cho phép đổi Carrier, lịch bàn giao và hủy theo version. Xác nhận phương án là mốc giữ năng lực trong DRAFT, độc lập với xác nhận bàn giao vật lý.
- `HANDED_OVER` là mốc trách nhiệm vật lý chuyển từ doanh nghiệp sang Carrier. Shipment, Carrier và Allocation trở thành bất biến.
- `IN_TRANSIT` xác nhận Carrier đang thực hiện giao.
- `RESULT_RECORDED` có đúng một terminal result batch bao phủ mọi AllocationItem.
- `CANCELLED` chỉ từ `DRAFT`. Cancellation không hoàn tồn vì hàng đã bị trừ khi issue và vẫn còn tại kho chờ kế hoạch mới.
- Lượt từ chối bàn giao có chứng cứ do điều phối viên ghi, giữ shipment ở `DRAFT`. Enforced capacity/status/version race bị từ chối tại API và không giả lập bằng chứng từ người dùng. Coordinator xử lý rồi thử lại bằng `expected_version` mới.

### 4.2 Allocation và một vận đơn hợp lệ

- Chỉ Allocation `ISSUED` được tạo CarrierShipment.
- Mỗi Allocation có tối đa một CarrierShipment chưa bị hủy trong toàn bộ vòng đời. Shipment bị hủy trước bàn giao cho phép tạo shipment thay thế.
- Allocation đã có shipment `HANDED_OVER`, `IN_TRANSIT` hoặc `RESULT_RECORDED` không được gắn shipment khác. Giao lại dùng Allocation mới có lineage từ receipt line.
- Tạo vận đơn, đổi Carrier, hủy và bàn giao không tạo InventoryMovement.

### 4.3 Custody và tồn

| Mốc | Bên giữ hàng | Ảnh hưởng tồn |
| --- | --- | --- |
| Allocation `ISSUED`, chưa bàn giao | Doanh nghiệp tại kho | Tồn đã trừ ở bước issue. Không ghi thêm. |
| `HANDED_OVER` hoặc `IN_TRANSIT` | Carrier | Không ghi tồn. |
| `FULL`, `PARTIAL`, `FAILED` được ghi | Carrier giữ phần chưa giao cho đến khi có bằng chứng trả | Không ghi tồn. |
| Warehouse Staff xác nhận receipt | Doanh nghiệp tại kho với lượng thực nhận | Chỉ tăng tồn theo lượng thực nhận đủ điều kiện, đúng một lần. |
| Duyệt giao lại | Doanh nghiệp giữ và phân bổ lượng đã nhận | Giữ, soạn và issue theo SPEC-004. |

## 5. Actors và Use Cases

Mỗi Use Case dưới đây mô tả mục tiêu, trigger, điều kiện, luồng chính, thay thế, ngoại lệ, hậu điều kiện, quy tắc và dependency.

### `UC-031` — Quản lý tài khoản nội bộ

- **Mục tiêu:** Duy trì danh tính, role, trạng thái và phạm vi kho của người dùng nội bộ có truy vết.
- **Actor chính:** `ADMIN`.
- **Trigger:** Cần bootstrap Admin demo, cấp tài khoản, đổi role, đổi kho hoặc khóa tài khoản.
- **Preconditions:** Admin có phiên hợp lệ. Bootstrap local chỉ chạy khi lịch sử database cho thấy chưa từng có Admin và nhận secret từ cấu hình cục bộ của môi trường demo.
- **Main flow:** Admin tra cứu tài khoản, tạo account và gán một role, sau đó cập nhật theo version. Account Warehouse Staff mới có thể chờ gán kho và bị chặn mọi operational write. Coordinator dùng quyền Fulfillment hiện hành để gán nhân viên vào kho trước khi giao task. Hệ thống ghi audit before/after và actor.
- **Alternative flow:** Admin khóa tài khoản ngay. Hệ thống giữ assignee lịch sử trên task chưa kết thúc và revoke mọi session còn hiệu lực trong cùng transaction. Coordinator sau đó bàn giao task sang Warehouse Staff active cùng kho bằng expected version và reason. Task trở về `ASSIGNED` để người mới kiểm đếm lại, còn reservation hiện hữu được giữ.
- **Exception flow:** Username trùng, role và warehouse không hợp lệ, stale version, tự khóa hoặc hạ role Admin cuối cùng, bootstrap lần hai hoặc secret không đạt quy tắc bị từ chối không ghi dở. Đổi role ra khỏi `WAREHOUSE_STAFF` bị `409 ACTIVE_TASK_HANDOFF_REQUIRED` khi còn task `ASSIGNED`, `IN_PROGRESS`, `READY` hoặc `BLOCKED`. Admin phải chờ Coordinator bàn giao hết task rồi mới đổi role và xóa warehouse link nguyên tử.
- **Postconditions:** User có trạng thái nhất quán. Phiên cũ bị thu hồi trong giao dịch khóa, đổi vai trò hoặc đặt lại mật khẩu. Người đổi quyền dùng phiên mới sau khi đăng nhập.
- **Business Rules:** `BR-048`.
- **Dependencies:** Auth guard, Session, Warehouse, AuditLog.

### `UC-032` — Quản lý danh mục đơn vị vận chuyển

- **Mục tiêu:** Chỉ cho phép chọn Carrier còn hoạt động và đang nhận vận đơn mới, đồng thời giữ lịch sử Carrier cũ.
- **Actor chính:** `ADMIN`.
- **Trigger:** Thêm Carrier demo hoặc thay đổi khả năng tiếp nhận.
- **Preconditions:** Admin có phiên hợp lệ.
- **Main flow:** Admin tạo Carrier code duy nhất, tra cứu, sửa tên, bật hoặc tắt `active` hoặc `accepting_new_shipments` và chỉnh hạn mức theo BR-056. Mọi command có version và audit.
- **Alternative flow:** Admin đặt `accepting_new_shipments=false`. Carrier bị loại khỏi lựa chọn mới, có lý do và vẫn đọc được trong lịch sử.
- **Exception flow:** Code trùng, payload sai, stale version hoặc cố xóa cứng bị từ chối.
- **Postconditions:** Danh mục có version và lịch sử ổn định.
- **Business Rules:** `BR-049`.
- **Dependencies:** Admin, Transport read contract, AuditLog.

### `UC-033` — Tạo và quản lý vận đơn trước bàn giao

- **Mục tiêu:** Gắn đúng một vận đơn demo với một Allocation đã xuất mà không nhân đôi lô hoặc thay đổi tồn.
- **Actor chính:** `COORDINATOR`.
- **Trigger:** Allocation `ISSUED` sẵn sàng chờ bàn giao, đã xác định ngày và hạn dự định.
- **Preconditions:** Allocation chưa có shipment hợp lệ, không còn active Trip membership, chưa từng được dispatch qua Trip legacy và Carrier đang nhận việc. Membership DRAFT/READY đã release trước departure không tính là dispatch. Người dùng có phiên Coordinator.
- **Main flow:** Coordinator lấy danh sách eligible, chọn Allocation và Carrier, gửi idempotency key. Transport khóa Allocation và Carrier, kiểm tra invariant, tạo mã `DEMO-...`, shipment `DRAFT`, event `CREATED` và audit trong một transaction. Tạo nháp kiểm khả năng nhận tại thời điểm đọc/ghi. Điều phối viên xác nhận phương án trong một lệnh riêng để giữ một slot.
- **Alternative flow:** Trước bàn giao, Coordinator đổi Carrier hoặc metadata theo version. Coordinator có thể hủy với reason để tạo shipment khác.
- **Exception flow:** Allocation sai state, Carrier không nhận việc, duplicate shipment, key cũ khác payload, stale version hoặc hai request đồng thời bị từ chối. Một transaction thất bại không để lại code, event hay audit rời.
- **Postconditions:** Shipment DRAFT truy được về Order, Allocation, Warehouse và Carrier. Inventory không đổi.
- **Business Rules:** `BR-049`, `BR-050`.
- **Dependencies:** Fulfillment eligibility query, Transport, Inventory read-only, AuditLog.

### `UC-034` — Xác nhận bàn giao nguyên lô

- **Mục tiêu:** Ghi bằng chứng và chuyển custody của toàn bộ Allocation sang Carrier.
- **Actor chính:** `COORDINATOR`.
- **Trigger:** Carrier giả lập nhận hàng tại kho.
- **Preconditions:** Shipment `DRAFT` đã giữ slot đúng Carrier/ngày nghiệp vụ, Carrier hoạt động và đang nhận việc, Allocation vẫn `ISSUED`, version hiện hành. Hàng kiểm đếm phải khớp toàn bộ AllocationItem.
- **Main flow:** Coordinator gửi `expected_version`, thời điểm bàn giao, người giao, người nhận giả lập, ghi chú và lượng thực nhận từng line. Transport khóa dữ liệu, kiểm tra toàn lô, chuyển `HANDED_OVER`, ghi event cùng audit.
- **Alternative flow:** Nếu thực nhận lệch hoặc Carrier từ chối, Coordinator gửi rejection reason và actual lines. Hệ thống ghi event `HANDOVER_REJECTED`, tăng version và giữ `DRAFT`.
- **Exception flow:** Carrier vừa ngừng nhận, line thiếu/thừa, shipment sai state, version cũ hoặc lệnh đồng thời bị từ chối. Không có bàn giao một phần.
- **Postconditions:** Bàn giao thành công xác lập Carrier custody. Rejection giữ doanh nghiệp custody. Cả hai không thay đổi Inventory.
- **Business Rules:** `BR-051`.
- **Dependencies:** Transport, Carrier directory, Allocation, AuditLog.

### `UC-035` — Chạy kịch bản giao giả lập và đối soát tiến độ

- **Mục tiêu:** Tạo chuỗi sự kiện và kết quả theo kịch bản tái lập, không phụ thuộc Internet.
- **Actor chính:** `COORDINATOR`, dịch vụ vận chuyển giả lập.
- **Trigger:** Coordinator khởi động mô phỏng sau khi bàn giao, rồi chọn fixture server-side để ghi kết quả.
- **Preconditions:** Bắt đầu từ `HANDED_OVER`. Ghi kết quả từ `IN_TRANSIT` đã commit, chưa có terminal batch và các dòng còn hợp lệ.
- **Main flow:** Coordinator gọi điều khiển bắt đầu, Transport commit event `IN_TRANSIT` để có thể theo dõi đang giao. Một yêu cầu sau đó chọn fixture đã định phiên bản. Provider tạo batch cuối theo line, nguồn `DEMO_SERVICE`, source mode `CARRIER_DEMO` và `reported_by` là Coordinator kích hoạt. Transport commit `RESULT_RECORDED` cùng batch, Orders tính projection.
- **Alternative flow:** Cùng idempotency key và canonical payload trả kết quả cũ. Các shipment khác nhau của cùng Order hoàn thành độc lập.
- **Exception flow:** Scenario không áp dụng được, kết quả vượt remaining, thiếu line, terminal batch thứ hai, payload khác cùng key hoặc state/version cũ bị rollback toàn bộ batch.
- **Postconditions:** Kết quả append-only. `Order.status` không đổi. Full Order chỉ khi mọi OrderItem đã giao đủ qua mọi Allocation.
- **Business Rules:** `BR-052`.
- **Dependencies:** Transport provider nội bộ, DeliveryAttempt, DeliveryResultLine, Order progress projection.

### `UC-036` — Nhận hàng trả, duyệt giao lại và cập nhật Control

- **Mục tiêu:** Chỉ hoàn tồn khi kho nhận vật lý và chỉ giao lại lượng có provenance từ receipt.
- **Actor chính:** `WAREHOUSE_STAFF` xác nhận receipt, `COORDINATOR` duyệt recovery.
- **Trigger:** Carrier đưa phần chưa giao về đúng kho hoặc Control phát hiện ngoại lệ.
- **Preconditions:** Có terminal DeliveryAttempt của CarrierShipment, line chưa giao và chưa được receipt đủ. Warehouse Staff thuộc kho nguồn.
- **Main flow:** Warehouse Staff gửi receipt gắn DeliveryAttempt và lượng thực nhận từng line. Vận hành kho nhận lệnh qua adapter Control và gọi Inventory trong cùng transaction để ghi receipt và chỉ tăng tồn theo phần thực nhận đủ điều kiện. Coordinator duyệt recovery. Fulfillment khóa receipt lines, tiêu thụ lượng chưa dùng, tạo Allocation mới có lineage, rồi tiếp tục hold, task, issue và shipment mới.
- **Alternative flow:** Nhiều receipt có thể cung cấp cho nhiều recovery allocation nếu từng lần tiêu thụ không vượt lượng của từng receipt line.
- **Exception flow:** Receipt sai kho, vượt outstanding, lặp khác payload, recovery dùng receipt stale hoặc vượt số dư bị từ chối. Không retry trên shipment cũ.
- **Postconditions:** Sổ tồn, receipt, consumption và Allocation mới khớp. Alerts, recommendations và KPI đọc cả nguồn Carrier mới lẫn Trip lịch sử.
- **Business Rules:** `BR-053`, `BR-055`.
- **Dependencies:** Control, Inventory, Fulfillment, Transport, AuditLog.

### `UC-037` — Chuyển tiếp chuyến cũ và chạy demo offline

- **Mục tiêu:** Giữ dữ liệu nghiệm thu cũ đọc được, kết thúc công việc đang dở và chặn phát sinh Trip mới sau cutover.
- **Actor chính:** `COORDINATOR`, assigned `DRIVER` của Trip lịch sử.
- **Trigger:** Deploy migration và bật cutover sang CarrierShipment.
- **Preconditions:** Migration đã kiểm kê Trip đang mở và không sửa dữ liệu lịch sử.
- **Main flow:** Restricted local operator ghi một cutover marker duy nhất ở database. Trip `DRAFT/READY` được Coordinator hủy và release membership sau khi kiểm tra custody vật lý. Trip `IN_TRANSIT` tiếp tục theo assigned Driver đến terminal. Nếu tài xế bị khóa, đổi role hoặc không thể thao tác, Coordinator dùng command ngoại lệ có reason và bằng chứng để ghi kết quả nguồn `LEGACY_COORDINATOR`, không impersonate tài xế.
- **Alternative flow:** Dữ liệu cũ thiếu Carrier hoặc shipment được hiển thị là legacy/null. Không backfill giả.
- **Exception flow:** Sau cutover, create Trip mới bị từ chối. Driver gọi danh sách hoặc chi tiết Order chung bị `403`. Driver chỉ còn endpoint Trip được gán để drain lịch sử. Giao diện đặt Trip vào khu Lịch sử/Chuyển tiếp, tách khỏi tạo mới và điều khiển demo. Coordinator thấy lối vào chuyển tiếp khi có quyền; Driver vào màn chuyến được gán, không có menu Carrier.
- **Postconditions:** Không mất ID, liên kết, result, return, audit hoặc số dư. Demo Carrier chạy không có outbound request.
- **Business Rules:** `BR-054`, `BR-055`.
- **Dependencies:** Migration, Auth, legacy Transport, Carrier demo provider, release acceptance regression.

## 6. User Stories, Functional Requirements và Acceptance Criteria

### `FEAT-016` — Admin và danh mục Carrier

#### `US-036` — Quản lý tài khoản nội bộ

> Là Admin, tôi muốn cấp, khóa và đổi quyền tài khoản nội bộ có audit, để quyền truy cập phản ánh đúng trách nhiệm hiện tại.

`FR-050`: Hệ thống phải cung cấp bootstrap Admin demo một lần và API quản lý User có phân trang, tìm kiếm, role, trạng thái, warehouse scope, optimistic lock, audit và revoke session nguyên tử.

| AC | Given | When | Then | TC dự kiến |
| --- | --- | --- | --- | --- |
| `AC-FR050-01` | Database chưa từng có Admin hoặc Admin đang quản lý tài khoản | One-shot local bootstrap, hoặc Admin list/search/filter/create/update User với role hợp lệ | Bootstrap tạo đúng một Admin từ secret cục bộ dù database nâng cấp đã có role cũ, không nâng role User cũ. API trả phân trang/sắp xếp xác định. Warehouse Staff chưa có kho chỉ đọc auth và bị chặn operational write đến khi Coordinator gán. Admin cuối cùng không thể bị khóa/hạ role. | `TC-103..TC-105` |
| `AC-FR050-02` | User có nhiều session còn hạn, task đang làm và version hiện hành | Admin khóa tài khoản hoặc đổi role sau handoff, gồm hai request cạnh tranh | Lock có hiệu lực ngay và giữ assignee lịch sử. Coordinator reassign cùng kho bằng task version/reason, reset `ASSIGNED`, giữ reservation. Role change xóa warehouse link khi hợp lệ. Chỉ một version thắng. User và audit ghi nguyên tử. Mọi session cũ bị revoke. | `TC-106..TC-107` |

#### `US-037` — Quản lý Carrier

> Là Admin, tôi muốn quản lý danh mục và trạng thái nhận việc của Carrier, để Coordinator chỉ bàn giao cho đơn vị hợp lệ mà vẫn tra được lịch sử.

`FR-051`: Hệ thống phải quản lý Carrier theo code duy nhất, `accepting_new_shipments`, version và audit, đồng thời cung cấp tìm kiếm, lọc, sắp xếp và phân trang.

| AC | Given | When | Then | TC dự kiến |
| --- | --- | --- | --- | --- |
| `AC-FR051-01` | Admin có phiên hợp lệ | Tạo/sửa/list Carrier hoặc lọc theo `accepting_new_shipments`, tìm code/name | Kết quả khớp không phân biệt hoa thường, dùng AND giữa filter, sắp xếp ổn định, phân trang đúng total. Code trùng và xóa cứng bị từ chối. Mọi command có audit/version. | `TC-108..TC-109` |
| `AC-FR051-02` | Carrier có shipment lịch sử hoặc đang custody | Admin tắt nhận việc, gồm race với handover | Carrier biến khỏi lựa chọn mới. Handover chưa commit bị revalidate và từ chối mà không tự ghi rejection. Shipment đã bàn giao tiếp tục xử lý và lịch sử vẫn đọc được. Stale version không ghi dở. | `TC-110` |

### `FEAT-017` — Vận đơn và bàn giao

#### `US-038` — Tạo vận đơn từ lô đã xuất

> Là Coordinator, tôi muốn tạo vận đơn demo cho từng Allocation đã xuất, để nhận diện rõ lô, kho, Order và Carrier trước khi chuyển custody.

`FR-052`: Transport phải tạo và quản lý CarrierShipment DRAFT cho đúng một Allocation `ISSUED`, bảo đảm idempotency, version và invariant một shipment hợp lệ.

| AC | Given | When | Then | TC dự kiến |
| --- | --- | --- | --- | --- |
| `AC-FR052-01` | Allocation `ISSUED` chưa có shipment hợp lệ và Carrier đang nhận việc | Coordinator đọc eligible rồi tạo shipment bằng idempotency key, kể cả retry và hai request đồng thời | Một shipment DRAFT duy nhất được tạo với mã `DEMO-...`, event/audit và liên kết đúng. Retry cùng payload trả cùng ID. Key khác payload hoặc loser của race nhận `409`. Allocation chưa issue không eligible. | `TC-111..TC-113` |
| `AC-FR052-02` | Shipment DRAFT có version hiện hành | Coordinator đổi Carrier/metadata hoặc hủy có reason | Update và cancellation ghi event/audit, tăng version và không đổi Inventory. Shipment bị hủy cho phép tạo replacement. Sau handover hoặc version cũ bị từ chối. List/detail vẫn hiển thị history. | `TC-114` |

#### `US-039` — Bàn giao nguyên lô

> Là Coordinator, tôi muốn xác nhận Carrier đã nhận nguyên lô cùng bằng chứng, để biết chính xác thời điểm và bên chịu trách nhiệm với hàng.

`FR-053`: Transport phải kiểm đếm mọi line, revalidate Carrier và Allocation, rồi ghi handover hoặc rejection event nguyên tử theo version.

| AC | Given | When | Then | TC dự kiến |
| --- | --- | --- | --- | --- |
| `AC-FR053-01` | Shipment DRAFT, Carrier nhận việc, actual quantity khớp mọi AllocationItem | Coordinator xác nhận bàn giao với evidence và expected version | Shipment thành HANDED_OVER, custody thuộc Carrier, event/audit chứa actor, thời điểm, partner, scope line và nhãn demo. Inventory và Allocation quantity không đổi. | `TC-115` |
| `AC-FR053-02` | Shipment DRAFT nhưng actual line lệch, Carrier từ chối hoặc vừa tắt accepting | Coordinator ghi rejection hoặc handover đụng race | Shipment vẫn DRAFT, rejection event lưu reason và actual lines, version tăng. Không chuyển custody hoặc thay tồn. Sau xử lý, retry bằng version mới có thể thành công. | `TC-116..TC-117` |

### `FEAT-018` — Kết quả, hàng trả và recovery

#### `US-040` — Chạy kịch bản và xem tiến độ

> Là Coordinator, tôi muốn chạy kết quả giả lập xác định trước và xem tiến độ từng dòng đơn, để demo và kiểm thử được lặp lại khi offline.

`FR-054`: Provider nội bộ phải tạo timeline và đúng một terminal batch toàn lô, có source, requester, idempotency, bảo toàn lượng và projection đa kho.

| AC | Given | When | Then | TC dự kiến |
| --- | --- | --- | --- | --- |
| `AC-FR054-01` | Shipment HANDED_OVER chưa có terminal batch | Coordinator start mô phỏng rồi execute fixture `FULL`, `DEMO_SPLIT_A` hoặc `DEMO_SPLIT_B` đúng version bằng idempotency key | Start commit IN_TRANSIT. Execute từ IN_TRANSIT ghi terminal batch của fixture. Browser không gửi outcome. Lỗi execute giữ trạng thái IN_TRANSIT để tiếp tục bằng lệnh hợp lệ. Retry cùng fixture/version/snapshot trả cùng attempt. Batch thứ hai bị chặn. Typed-provider test làm thiếu line hoặc vượt remaining phải rollback. | `TC-118..TC-120` |
| `AC-FR054-02` | Order X10, Y4 chia A là X6,Y4 và B là X4 | A trả FULL X6/PARTIAL Y2, B trả FAILED X0 | Progress là X6/10, Y2/4 và chưa DELIVERED. Sau các recovery hợp lệ đạt X10,Y4 mới DELIVERED. Legacy và Carrier result không bị cộng trùng. `Order.status` giữ nguyên. | `TC-121` |
| `AC-FR054-03` | Máy demo chặn outbound Internet | Người dùng chạy UI từ tạo shipment đến result | UI luôn ghi “vận chuyển giả lập”. Event có `source=DEMO_SERVICE`, `reported_by` là Coordinator kích hoạt. Không có request, token hoặc credential hãng thật. | `TC-122` |

#### `US-041` — Nhận hàng trả và giao lại có provenance

> Là Warehouse Staff và Coordinator, chúng tôi muốn đối chiếu lượng thực trả rồi giao lại đúng phần đã nhận, để tồn và tiến độ không bị nhân đôi.

`FR-055`: Control, Inventory, Fulfillment và Transport phải phối hợp qua command của module sở hữu để xác nhận return, tiêu thụ receipt line và tạo recovery Allocation mới.

| AC | Given | When | Then | TC dự kiến |
| --- | --- | --- | --- | --- |
| `AC-FR055-01` | Terminal attempt còn lượng chưa giao chưa nhận trả | Warehouse Staff đúng kho tạo receipt gắn attempt bằng idempotency key | Receipt không vượt outstanding, tăng tồn đúng lượng một lần và có audit. Retry cùng payload không tăng lần hai. Sai kho, key khác payload hoặc vượt lượng bị từ chối nguyên tử. | `TC-123..TC-124` |
| `AC-FR055-02` | A receipt Y2, B receipt X3 rồi X1 trong fixture | Coordinator phê duyệt recovery từ receipt lines | Mỗi lượng tiêu thụ truy được receipt line và không vượt số dư. Recovery tạo Allocation mới, đi qua hold/task/issue rồi shipment mới. Stale consumption fail closed. Shipment cũ không được retry. | `TC-125..TC-126` |
| `AC-FR055-03` | Alert hoặc recommendation nhắm tới shipment, return hay recovery | Coordinator phê duyệt hoặc xem KPI | Control khóa và gọi command module sở hữu để revalidate. Control không ghi trực tiếp Allocation, Inventory, Shipment hoặc Delivery. Alert/KPI đọc được cả legacy và Carrier source, có drill-down không cộng trùng. | `TC-127` |

### `FEAT-019` — Chuyển tiếp và demo offline

#### `US-042` — Nâng cấp không mất lịch sử

> Là nhóm vận hành, tôi muốn chuyến cũ kết thúc an toàn và dữ liệu demo mới chạy độc lập, để thay mô hình mà vẫn truy được bằng chứng nghiệm thu.

`FR-056`: Migration và cutover phải giữ dữ liệu cũ, hỗ trợ drain công việc đang mở, chặn Trip mới, thu hẹp quyền Driver và chứng minh chạy offline trên database mới lẫn database nâng cấp.

| AC | Given | When | Then | TC dự kiến |
| --- | --- | --- | --- | --- |
| `AC-FR056-01` | Database cũ có User DRIVER, Vehicle, Trip, membership, attempts, return và audit | Chạy migration rồi đọc lịch sử | ID, FK, quantity, Inventory balance và audit giữ nguyên. Dữ liệu thiếu Carrier/shipment trả null/legacy, không backfill giả. Constraint hai nguồn cho DeliveryAttempt chấp nhận row cũ. | `TC-128` |
| `AC-FR056-02` | Có Trip DRAFT/READY/IN_TRANSIT tại cutover | Coordinator chuyển tiếp | DRAFT/READY chỉ hủy và release sau physical check, không ghi Inventory. IN_TRANSIT được assigned Driver drain. Khi Driver không còn khả dụng, Coordinator dùng evidence/reason để ghi nguồn LEGACY_COORDINATOR. | `TC-129..TC-130` |
| `AC-FR056-03` | Cutover bật và đường ra Internet bị chặn | Thử tạo Trip mới, cấp mới role DRIVER, gọi Order chung bằng Driver và chạy fixture carrier/regression | Trip và quyền DRIVER mới bị chặn. Driver không còn quyền list/detail Order chung nhưng vẫn drain Trip được gán. Demo và hồi quy nền chạy không cần provider thật. | `TC-131..TC-132` |

## 7. Business Rules

### `BR-048` — Admin, hiệu lực quyền và phiên

- `ADMIN` là role nội bộ riêng, không được suy từ Coordinator.
- Bootstrap là one-shot local operator command, chỉ chạy khi database chưa từng có Admin. Nó lấy username/password từ cấu hình cục bộ, không dùng credential thật và không tự nâng User cũ trên database nâng cấp.
- Chỉ Admin có quyền `account:read`, `account:write`, `carrier:read-admin` và `carrier:write`. Coordinator có quyền vận hành shipment, không có quyền quản trị.
- `DRIVER` chỉ được giữ để đọc và drain lịch sử. Sau cutover Admin không tạo account DRIVER mới hoặc đổi account sang DRIVER.
- Khóa tài khoản hoặc đổi role phải cập nhật User, revoke toàn bộ session và ghi audit trong một transaction.
- Serialize bootstrap và thao tác làm thay đổi tập ADMIN hoạt động bằng khóa cấp transaction chung. Kiểm lại ngay trước commit, giữ ít nhất một ADMIN active. Nếu hai Admin đồng thời khóa/hạ vai trò lẫn nhau, ít nhất yêu cầu làm mất Admin cuối phải bị từ chối. Không xóa cứng User.
- Lock User có hiệu lực ngay và không tự xóa assignee trên task. Task `ASSIGNED`, `IN_PROGRESS`, `READY` hoặc `BLOCKED` được Coordinator bàn giao cho active Warehouse Staff cùng kho bằng expected version và reason. Task trở về `ASSIGNED` để recheck. Reservation giữ nguyên.
- Đổi role ra khỏi Warehouse Staff bị chặn khi còn task chưa kết thúc. Sau khi bàn giao hết task, role, warehouse link, session revocation và audit thay đổi nguyên tử.
- Warehouse Staff có thể được Admin tạo ở trạng thái chờ kho. Account này bị chặn mọi operational write đến khi Coordinator gán warehouse qua nghiệp vụ Fulfillment hiện hành. Admin không gán warehouse scope độc lập.

### `BR-049` — Carrier là danh mục, không phải tài khoản

- Carrier code chuẩn hóa trim và unique không phân biệt hoa thường.
- `active=false` hoặc `accepting_new_shipments=false` chặn create, xác nhận phương án, đổi tới Carrier đó và handover mới. BR-056 áp thêm điều kiện slot/ngày.
- Carrier đang custody vẫn được ghi result, return và đọc lịch sử. Không xóa cứng Carrier.
- Tắt accepting không tự đổi shipment hoặc tồn.

### `BR-050` — Eligibility, uniqueness và idempotency vận đơn

- Allocation phải `ISSUED`, cùng dữ liệu Order/Warehouse hợp lệ, chưa có CarrierShipment không CANCELLED và không có active Trip membership.
- Legacy dispatch được chứng minh khi có DeliveryAttempt, hoặc membership đã có hiệu lực lúc `Trip.started_at`. Allocation đã dispatch không được claim lại. Membership DRAFT/READY được release trước departure và không có DeliveryAttempt được phép đi luồng Carrier. Timestamp bằng nhau hoặc bằng chứng thiếu/mơ hồ fail closed để Coordinator đối soát.
- Một Allocation đã bàn giao không bao giờ có shipment thứ hai. Giao lại dùng Allocation mới.
- Unique constraint cho shipment hợp lệ và transaction lock ngăn hai create đồng thời.
- Idempotency scope là `(actor_id, command, idempotency_key)`. Same key và canonical payload trả kết quả cũ. Payload khác trả `409 IDEMPOTENCY_CONFLICT`.
- Mã `DEMO-...` do server sinh. Khoảng trống sequence do rollback được phép, code không tái sử dụng.

### `BR-051` — Bàn giao nguyên lô và custody

- Handover body phải có đúng mọi AllocationItem và actual quantity bằng issued quantity từng line.
- Không có partial handover. Sai lệch hoặc từ chối chỉ ghi rejection event và giữ DRAFT.
- Handover kiểm lại Carrier active/accepting, slot đúng ngày, shipment version và Allocation state trong transaction. Ghi nhận quá hạn theo BR-057, không đổi kết quả giao.
- Handover success ghi actor, event time, handover time, Carrier, warehouse, scope lines, evidence text và demo marker.
- Tạo, đổi, hủy và bàn giao shipment không tác động Inventory.

### `BR-052` — Sự kiện, kết quả và tiến độ

- Shipment event append-only, sequence bắt đầu từ 1 và unique trong shipment.
- Shipment mới có tối đa một terminal DeliveryAttempt. Attempt terminal phải có một DeliveryResultLine cho mọi AllocationItem.
- Fixture server-side có version. Bản đầu chỉ có `FULL`, `DEMO_SPLIT_A` và `DEMO_SPLIT_B`. Browser không truyền outcome hoặc quantity.
- `FULL` giao đúng remaining trước attempt. `PARTIAL` giao từ 1 đến remaining trừ 1 và có reason. `FAILED` giao 0 và có reason.
- Aggregate outcome là `FULL` khi mọi line FULL, `FAILED` khi tổng delivered của batch bằng 0, và `PARTIAL` cho các trường hợp hợp lệ còn lại.
- `cumulative_delivered` là tổng result line hợp lệ theo AllocationItem và không vượt quantity.
- Đơn chỉ delivered khi từng OrderItem đạt ordered quantity. Projection không ghi `Order.status`.
- Source giả lập là `DEMO_SERVICE`. Source mode API là `CARRIER_DEMO`. `reported_by` giữ User nội bộ đã kích hoạt fixture. Đây là các thuộc tính khác nhau.

### `BR-053` — Hàng trả và recovery

- Carrier dùng `returnable_remaining = issued - delivered - confirmed_returned` cho đúng terminal attempt và AllocationItem.
- Receipt Carrier mới bắt buộc tham chiếu terminal DeliveryAttempt. Receipt và command legacy giữ contract v1, cộng mọi result/receipt theo AllocationItem và để attempt null. Không suy terminal attempt cho history.
- Inventory chỉ tăng khi Warehouse Staff đúng kho xác nhận lượng vật lý thực nhận.
- Mỗi recovery line tham chiếu một hoặc nhiều receipt-line consumption. Tổng consumption không vượt receipt quantity và được khóa khi approve.
- Recovery Allocation đi lại đầy đủ quy trình hold, task, issue và CarrierShipment mới. Không mở lại shipment hoặc attempt cũ.

### `BR-054` — Tương thích dữ liệu lịch sử và cutover

- Không đổi ID, ý nghĩa hoặc bằng chứng nghiệm thu của DriverProfile, Vehicle, Trip, TripAllocation và result cũ.
- DeliveryAttempt có đúng một parent FK: Trip lịch sử hoặc CarrierShipment mới. Raw source row cũ giữ null, projection suy `LEGACY_TRIP` từ trip parent. Không update append-only row để backfill source.
- Cutover là marker cấp database chỉ restricted local operator được ghi một lần. Admin UI và API nghiệp vụ không thể tắt marker hoặc mở lại legacy create.
- Sau cutover không tạo, sửa, ready, start hoặc reassign Trip. DRAFT/READY được hủy sau kiểm tra custody. IN_TRANSIT được drain. Allocation từng dispatch legacy không được claim sang CarrierShipment.
- Coordinator legacy exception cần reason, evidence, target Trip, actor và audit. Nó không cấp quyền vận hành Carrier cho Driver.
- Driver không còn quyền Order list/detail chung. Assigned Driver chỉ đọc và kết thúc Trip cũ qua projection tối thiểu.

### `BR-055` — Control, KPI và offline

- Control tạo recommendation và phê duyệt bằng cách gọi service của module sở hữu. Control không ghi trực tiếp bảng Inventory, Allocation, Shipment hoặc Delivery.
- Approval luôn revalidate input versions, custody và số lượng. Stale input làm toàn command thất bại.
- Alert và KPI phân biệt source legacy/carrier, có thể hợp nhất theo định nghĩa metric nhưng không cộng cùng result hai lần.
- Provider demo là adapter nội bộ dưới Transport, không có network client, credential hay fallback tới hãng thật.
- UI, API response và audit của dữ liệu mới phải ghi `demo=true` hoặc nhãn tương đương.

## 8. Kịch bản chuẩn xuyên tài liệu và demo

Đơn có X10 và Y4. Allocation A tại kho A chứa X6,Y4. Allocation B tại kho B chứa X4.

| Bước | Actor và quyền | Trigger và dữ liệu nguồn | Thay đổi và hậu điều kiện | Custody |
| --- | --- | --- | --- | --- |
| Tiếp nhận, đáp ứng, chia hai kho | Coordinator | Order X10,Y4 | A X6,Y4 và B X4 được approve | Doanh nghiệp |
| Giữ, soạn, xuất | Coordinator và Warehouse Staff | Allocation theo SPEC-004 | Tồn bị trừ một lần khi issue | Doanh nghiệp |
| Tạo hai vận đơn và giữ năng lực | Coordinator | A, B ISSUED, ngày và hạn dự kiến, đối tác còn slot | Hai mã DEMO độc lập. Confirm giữ một slot mỗi lô, không đổi tồn | Doanh nghiệp |
| Bàn giao | Coordinator | Full lines khớp | Shipment HANDED_OVER, evidence/audit | Carrier |
| Theo dõi và kết quả lần đầu | Demo service do Coordinator kích hoạt | Lệnh start, rồi A FULL X6/PARTIAL Y2 và B FAILED X0 | Đọc được IN_TRANSIT trước kết quả. Sau batch, progress X6/10,Y2/4 | Carrier giữ phần chưa giao |
| Dự kiến hoàn và nhận trả | Simulator báo dự kiến. Warehouse Staff đúng kho xác nhận vật lý | A về Y2. B về X3 rồi X1, mọi lượng thực nhận của ca chính đủ điều kiện | Chỉ phiếu vật lý làm tăng tồn Y2 và X4. Biến thể một phần hỏng lưu riêng | Doanh nghiệp với phần đã nhận |
| Giao lại | Coordinator | Receipt-line balance | Allocation recovery mới được hold, issue và có shipment mới | Theo state mới |
| Đối soát | Coordinator | Result gốc và recovery | Chỉ khi X10,Y4 đã giao đủ thì progress DELIVERED | Khách nhận hàng đã giao |

## 9. Quyền API và service

| Khả năng | ADMIN | COORDINATOR | WAREHOUSE_STAFF | DRIVER lịch sử | Demo service |
| --- | --- | --- | --- | --- | --- |
| Quản lý User/Carrier và policy | Đọc và ghi cấu hình | Đọc projection vận hành khi quyết định | Không | Không | Không |
| Lập kế hoạch và bàn giao CarrierShipment | Không mặc định | Đọc và ghi | Không | Không | Không |
| Điều khiển Simulator | Không mặc định | Kích hoạt start/result/return-expected trên UI riêng | Không | Không | Sinh event theo fixture nội bộ; không bàn giao/nhập tồn |
| Xác nhận thực nhận trả | Không mặc định | Đọc tiến độ và đối soát | Đọc eligible và ghi đúng kho | Không | Chỉ phát tín hiệu dự kiến hoàn ở một lệnh riêng |
| Phê duyệt recovery và kết thúc giao thiếu | Cấu hình chính sách giao lại | Ghi theo BR-060 | Không | Không | Không |
| Drain Trip lịch sử | Không | Hủy DRAFT/READY hoặc command ngoại lệ có evidence, không impersonate | Không | Chỉ đọc, report và complete Trip IN_TRANSIT được gán | Không |
| Order list/detail chung | Không mặc định | Có | Theo contract hiện hành | Không | Không |

Controller kiểm role/quyền. Service phải kiểm lại scope, state, version, custody và invariant trong transaction. Việc ẩn nút ở frontend không thay thế authorization backend.

## 10. Transaction, concurrency và rollback

- Create shipment khóa Allocation và Carrier, sau đó kiểm unique shipment hợp lệ trước khi ghi shipment, event và audit.
- Handover dùng cùng thứ tự khóa với điều phối ngày và slot trong BR-056. Rejection và success cùng tăng version.
- Start và execute là hai lệnh độc lập. Terminal result khóa nguồn, kiểm OrderItem và AllocationItem, rồi ghi attempt, lines, event và terminal state trong cùng transaction.
- Return khóa DeliveryAttempt, AllocationItem, tổng receipt line và Inventory row. Receipt, movement, balance và audit commit cùng nhau.
- Recovery approval khóa receipt lines theo ID tăng dần, kiểm số dư consumption và gọi Fulfillment command. Stale hoặc thiếu lượng rollback toàn bộ.
- Account role/active update khóa target User và kiểm số Admin active. User update, session revocation và audit commit cùng nhau.
- Task handoff khóa task và hai User. Chỉ Coordinator được đổi assignee sang active Warehouse Staff cùng kho, đặt `ASSIGNED`, tăng version, giữ reservation và audit before/after/reason.
- Mọi `409` hoặc lỗi hệ thống không được để state, event, movement, consumption hay audit nửa vời.

## 11. Ngoại lệ và phạm vi mở rộng

| Ngoại lệ | Hành vi bản đầu | Người xử lý | Giới hạn |
| --- | --- | --- | --- |
| Giao quá hạn | Control đọc hai thời hạn theo BR-057. Đơn giao thiếu và còn mở vẫn được theo dõi sau khi batch giao kết thúc. Không tự đổi state hoặc tồn. | Coordinator | Không có SLA, penalty hoặc notification cho Carrier thật. |
| Mất hoặc hỏng | Ghi terminal PARTIAL/FAILED với reason, mở alert và giữ custody Carrier cho phần chưa có phiếu thực nhận hoặc disposition có chứng cứ. | Coordinator đối soát | Không có bồi thường hoặc write-off tự động. |
| Tranh chấp kết quả | Giữ attempt append-only, tạo alert và audit ghi nhận quyết định ngoài hệ thống. | Coordinator và quản lý | Correction event cần quyết định riêng. |
| Hàng trả không đủ điều kiện nhập tồn | Ghi thực nhận loại không đủ điều kiện nhập tồn và giữ tại nơi xử lý vật lý. Chỉ phần đủ điều kiện sinh movement RETURN. | Warehouse Staff báo, Coordinator xử lý | Chưa có quy trình sửa chữa, phân hạng hoặc ledger tồn hỏng. |
| Carrier trả thiếu | Chỉ receipt lượng thực nhận. Phần còn lại tiếp tục nằm trong custody/outstanding của Carrier. | Warehouse Staff và Coordinator | Không tự đóng outstanding. |
| Không thể giao đủ | Có outcome nghiệp vụ CLOSED_SHORT theo BR-060 sau khi đã đối soát. | Coordinator | Hoạt động này giữ nguyên Order.status, tồn và kết quả giao thực tế. |

Việc chọn Carrier dùng trạng thái hoạt động, cờ nhận việc và năng lực số lô theo ngày. Điều phối viên quyết định từ danh sách và lý do khả dụng. Tải xe, địa bàn, giới hạn kiện và tối ưu tuyến thuộc phạm vi mở rộng.

### Ý tưởng mở rộng

- Partial handover và nhiều đợt bàn giao cho một Allocation.
- Hãng thật, webhook, signature, retry queue, rate limit và reconciliation với provider.
- Tài khoản đối tác, multi-tenant portal, GPS, tối ưu tuyến và năng lực tải xe.
- Cước, COD, settlement, hợp đồng, đền bù và quản trị chất lượng hàng trả chuyên sâu.
- Correction event cho kết quả giao sai và quy trình tranh chấp.

## 12. Traceability và bằng chứng Bước 2 cần thu thập

| UC | Feature / US | FR / AC | TC dự kiến | Trạng thái Bước 1 |
| --- | --- | --- | --- | --- |
| `UC-031` | `FEAT-016`, `US-036` | `FR-050`, `AC-FR050-01..02` | `TC-103..107` | Specified |
| `UC-032` | `FEAT-016`, `US-037` | `FR-051`, `AC-FR051-01..02` | `TC-108..110` | Specified |
| `UC-033` | `FEAT-017`, `US-038` | `FR-052`, `AC-FR052-01..02` | `TC-111..114` | Specified |
| `UC-034` | `FEAT-017`, `US-039` | `FR-053`, `AC-FR053-01..02` | `TC-115..117` | Specified |
| `UC-035` | `FEAT-018`, `US-040` | `FR-054`, `AC-FR054-01..03` | `TC-118..122` | Specified |
| `UC-036` | `FEAT-018`, `US-041` | `FR-055`, `AC-FR055-01..03` | `TC-123..127` | Specified |
| `UC-037` | `FEAT-019`, `US-042` | `FR-056`, `AC-FR056-01..03` | `TC-128..132` | Specified |

Các UC và AC bổ sung nằm tại [năng lực và thời hạn](carrier-demo-capacity-deadlines.md) và [tiến độ, hoàn và giao lại](carrier-demo-quantities-recovery.md). [RTM](carrier-demo-traceability.md) tổng hợp cả hai dải.

Bằng chứng triển khai phải gồm API response, hậu điều kiện PostgreSQL, audit, inventory ledger, idempotent replay, race thật, database trống, database nâng cấp, UI role flow và network capture offline. Chỉ cập nhật `Implemented`, `Tested` hoặc `Passed` khi có commit và kết quả chạy tương ứng.
