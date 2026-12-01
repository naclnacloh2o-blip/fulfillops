## ADDED Requirements

### Requirement: Internal account administration respects authorization and session revocation

FulfillOps SHALL cấp hai quyền quản trị riêng cho ADMIN, bootstrap Admin local, kiểm quyền và thu hồi phiên khi khóa hoặc đổi vai trò. FR-050.

#### Scenario: Bootstrap on a disposable local database

- **WHEN** người vận hành chạy bootstrap với thông tin demo hợp lệ trên DB chưa có Admin
- **THEN** một tài khoản quản trị đăng nhập được; lần chạy lại giữ tài khoản và không lộ mật khẩu trong audit (AC-FR050-01)

#### Scenario: Browse and change an internal account

- **WHEN** Admin gọi API tìm tài khoản bằng bộ lọc hoặc tạo/cập nhật vai trò hợp lệ
- **THEN** danh sách theo contract, phản hồi loại trường bí mật và thay đổi quản trị có audit (AC-FR050-01)

#### Scenario: Lock a user with an existing session and keep one administrator

- **WHEN** lock/đổi vai trò commit hoặc hai admin cạnh tranh khóa người quản trị cuối
- **THEN** phiên trước bị thu hồi cùng giao dịch và vẫn còn tối thiểu một Admin hoạt động (AC-FR050-02)

### Requirement: Carrier catalog controls eligibility for new work

FulfillOps SHALL lưu danh mục đối tác, quản lý accepting_new_shipments và giữ quan hệ lịch sử. FR-051.

#### Scenario: Catalog entry is searchable and auditable

- **WHEN** Admin tạo hoặc đổi tên đối tác và tìm với bộ lọc hợp lệ
- **THEN** trả dữ liệu đúng phạm vi/trang, giữ mã và có audit; các role khác dùng quyền đọc vận hành được cấp (AC-FR051-01)

#### Scenario: Carrier stops receiving new work

- **WHEN** đối tác đã giữ một lô và Admin tắt accepting_new_shipments
- **THEN** chặn tạo, đổi tới và bàn giao mới, còn lô đã bàn giao tiếp tục xử lý và truy lịch sử (AC-FR051-02)

### Requirement: Issued allocation is represented by at most one valid waybill

Transport SHALL kiểm nguồn lô ISSUED, claim, version và idempotency. FR-052.

#### Scenario: Concurrent creation of a waybill for one issued allocation

- **WHEN** hai request tạo cạnh tranh cho cùng lô, hoặc replay cùng khóa
- **THEN** chỉ một vận đơn chưa hủy tồn tại; replay đúng payload trả hồ sơ cũ (AC-FR052-01)

#### Scenario: Search or update waybill before handover

- **WHEN** điều phối tra danh sách có filter, đổi đối tác hoặc hủy nháp bằng version hợp lệ
- **THEN** trả kết quả đúng quyền và hợp đồng; audit giữ lịch sử, liên kết đúng lô và không phát sinh InventoryMovement (AC-FR052-02)

### Requirement: Confirmed whole-lot handover transfers custody

Transport SHALL lưu số dòng thực nhận, thời điểm, actor, nguồn và đối tác. Tạo mã vẫn ở điểm xuất. FR-053.

#### Scenario: Carrier accepts the complete lot

- **WHEN** điều phối xác nhận thực nhận đủ từng dòng và đối tác còn nhận việc
- **THEN** trạng thái HANDED_OVER, custody chuyển và chứng cứ ghi cùng giao dịch, tồn giữ nguyên (AC-FR053-01)

#### Scenario: Count mismatch or competing status change

- **WHEN** đối chiếu thiếu/thừa hoặc đối tác từ chối, hoặc version/accepting_new_shipments đã đổi trước commit
- **THEN** sai lệch hợp lệ lưu lần từ chối và vẫn DRAFT; dữ liệu stale trả lỗi và custody không chuyển (AC-FR053-02)

### Requirement: Local simulator records a replay-safe final result per line

Provider nội bộ SHALL sinh sự kiện xác định theo kịch bản có version và Transport ghi batch cuối bất biến. FR-054.

#### Scenario: Run the two-warehouse scenario offline

- **WHEN** browser, API và DB liên lạc nội bộ, Internet bị ngắt, và chạy fixture X10/Y4
- **THEN** ghi source DEMO_SERVICE và người kích hoạt riêng, A giao X6/Y2, B giao X0, tiến độ đơn X6/Y2 và tồn giữ nguyên (AC-FR054-02, AC-FR054-03)

#### Scenario: Replay or mutate a final result

- **WHEN** replay batch bằng đúng key/payload hoặc gửi batch cạnh tranh, thiếu dòng hay vượt lượng
- **THEN** replay nhận kết quả cũ, ghi mới sai điều kiện bị từ chối và chỉ một batch hợp lệ tồn tại (AC-FR054-01)

### Requirement: Returns and retries preserve inventory and traceability

Warehouse và Fulfillment SHALL xác nhận vật lý, đối chiếu lần giao, dùng lượng phiếu chưa cấp và ghi giao dịch nguyên tử. Control SHALL áp dụng quyết định qua owner command. FR-055.

#### Scenario: Warehouse confirms a partial physical return and coordinator approves retry

- **WHEN** B thực nhận X3 rồi X1 và điều phối duyệt dựa trên hai phiếu
- **THEN** tồn chỉ tăng theo thực nhận; một lô con giữ lượng hợp lệ, ghi lineage đến hai phiếu rồi xuất và lấy mã khác (AC-FR055-01, AC-FR055-02)

#### Scenario: Carrier recommendation becomes stale

- **WHEN** điều phối duyệt phương án và owner phát hiện đối tác hoặc version đã đổi
- **THEN** từ chối apply, không mutation vận đơn hoặc tồn; KPI có drill-down và nguồn riêng (AC-FR055-03)

### Requirement: Cutover preserves legacy operations with a bounded path to finish

FulfillOps SHALL giữ hồ sơ cũ, khóa luồng tạo chuyến cũ tại cutover và giới hạn quyền tài xế theo chuyến được gán. FR-056.

#### Scenario: Upgrade a database with active and historical trips

- **WHEN** migration mới được áp dụng rồi vận hành chốt marker
- **THEN** giữ ID/tồn/role/audit cũ; trước khởi hành chỉ hủy sau đối soát; chuyến IN_TRANSIT hoàn tất có chứng cứ và giữ projection lịch sử (AC-FR056-01, AC-FR056-02, AC-FR056-03)

#### Scenario: Exercise both database origins and protect retired routes

- **WHEN** chạy từ DB sạch hoặc DB đã có dữ liệu và gọi thẳng API tạo Trip hoặc DRIVER đọc đơn sau cutover
- **THEN** hệ thống chạy được kịch bản nội bộ, từ chối đường tạo cũ và DRIVER chỉ dùng phạm vi chuyến legacy được phép (AC-FR056-03)
