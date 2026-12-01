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

- **WHEN** điều phối xác nhận thực nhận đủ từng dòng và đối tác còn nhận việc và có reservation đúng ngày
- **THEN** trạng thái HANDED_OVER, custody chuyển và chứng cứ ghi cùng giao dịch, tồn giữ nguyên (AC-FR053-01)

#### Scenario: Count mismatch or competing status change

- **WHEN** đối chiếu thiếu/thừa hoặc đối tác từ chối, hoặc version/accepting_new_shipments đã đổi trước commit
- **THEN** sai lệch hợp lệ lưu lần từ chối và vẫn DRAFT; dữ liệu stale trả lỗi và custody không chuyển (AC-FR053-02)

### Requirement: Local simulator records a replay-safe final result per line

Provider nội bộ SHALL sinh sự kiện theo kịch bản có version. Start phải commit IN_TRANSIT trước lệnh execute ghi batch cuối bất biến. FR-054.

#### Scenario: Run the two-warehouse scenario offline

- **WHEN** browser, API và DB liên lạc nội bộ, Internet bị ngắt, và chạy fixture X10/Y4
- **THEN** ghi source DEMO_SERVICE và người kích hoạt riêng, A giao X6/Y2, B giao X0, tiến độ đơn X6/Y2 và tồn giữ nguyên (AC-FR054-02, AC-FR054-03)

#### Scenario: Replay or mutate a final result

- **WHEN** replay batch bằng đúng key/payload hoặc gửi batch cạnh tranh, thiếu dòng hay vượt lượng
- **THEN** replay nhận kết quả cũ, ghi mới sai điều kiện bị từ chối và chỉ một batch hợp lệ tồn tại (AC-FR054-01)

### Requirement: Returns and retries preserve inventory and traceability

Warehouse và Fulfillment SHALL xác nhận vật lý theo hai loại, đối chiếu lần giao, chỉ dùng lượng đủ điều kiện chưa cấp và ghi giao dịch nguyên tử. Control SHALL áp dụng quyết định qua owner command. FR-055.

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

### Requirement: Carrier daily capacity is reserved on plan confirmation

Transport SHALL kiểm năng lực theo Carrier và ngày nghiệp vụ. Admin SHALL cấu hình giới hạn và các cờ. Chỉ plan confirm giữ slot, handover đúng ngày tiêu thụ. FR-057.

#### Scenario: Catalog capacity is explicitly configured

- **WHEN** Admin lưu đối tác với hoặc chưa có giới hạn ngày
- **THEN** Tra được cấu hình và audit. Carrier chưa cấu hình bị loại với lý do rõ (AC-FR057-01)

#### Scenario: Choose and confirm a feasible carrier

- **WHEN** điều phối tra cứu ngày, xem tập eligible hoặc không có đối tác, rồi confirm DRAFT hợp lệ
- **THEN** list có lý do loại và summary. Confirm giữ một slot, không đổi custody/tồn (AC-FR057-02)

#### Scenario: Two coordinators compete for the final lot slot

- **WHEN** hai plan đồng thời tranh slot cuối, sau đó một plan thử handover ở ngày khác và đúng ngày
- **THEN** chỉ một plan giữ slot. Sai ngày không chuyển custody. Handover đúng ngày đổi slot sang CONSUMED (AC-FR057-03)

#### Scenario: Capacity changes do not erase confirmed work

- **WHEN** Admin hạ dưới lượng cam kết hoặc điều phối đổi kế hoạch, hủy hoặc xử lý đối tác tạm ngưng
- **THEN** hạ sai bị từ chối, replan/cancel cập nhật slot cùng giao dịch, lịch sử và lô đã nhận được bảo toàn (AC-FR057-04)

### Requirement: Handover and order delivery deadlines remain independent

Transport SHALL dùng hạn bàn giao theo shipment. Orders SHALL sở hữu hạn giao đủ. Alert và filter đọc cờ quá hạn từ nguồn, không tự đổi trạng thái. FR-058.

#### Scenario: Plan date and handover deadline respect business time

- **WHEN** điều phối khai hạn khác ngày, quá khứ hoặc gia hạn hợp lệ
- **THEN** ngày sai bị từ chối, đổi hạn hợp lệ có phiên bản và audit (AC-FR058-01)

#### Scenario: Handover deadline boundary separates urgency from state

- **WHEN** đánh giá ngay trước, bằng và sau deadline của DRAFT
- **THEN** chỉ sau deadline có cờ và Alert. Slot và custody giữ nguyên (AC-FR058-02)

#### Scenario: Delivery deadline remains auditable after allocation

- **WHEN** điều phối đổi hạn bằng command chuyên biệt sau khi đã phân bổ
- **THEN** chỉ Orders ghi hạn giao và audit. Lô và trạng thái nhận đơn giữ nguyên (AC-FR058-03)

#### Scenario: Partial or failed delivery does not end overdue follow-up

- **WHEN** đơn quá hạn có nhiều lô với outcome khác nhau, rồi được giao đủ, gia hạn hợp lệ hoặc đóng thiếu
- **THEN** Alert dùng tiến độ chung và chỉ resolve theo điều kiện. Không biến overdue thành FAILED (AC-FR058-04)

### Requirement: Fulfillment quantities preserve physical lineage and drill-down

Orders SHALL dùng một projector để đọc số đặt, chia lô, xuất, nhận, giao, thiếu, lỗi và hoàn theo dòng. Các tổng vận hành qua nhiều vòng phải tách khỏi số khách thực nhận. FR-059.

#### Scenario: Two warehouse results are visible at every level

- **WHEN** fixture X10/Y4 trả giao một phần và thất bại ở hai kho
- **THEN** mở được đơn, dòng, lô, vận đơn và attempt; số giao/thiếu đúng theo từng dòng (AC-FR059-01)

#### Scenario: Recovery does not double count successful delivery

- **WHEN** các lô con đã xuất và giao đủ phần thực trả
- **THEN** delivered chỉ tăng theo kết quả mới; lượng xuất gross có thể tăng mà nhu cầu không đổi (AC-FR059-02)

#### Scenario: Failed history and unresolved units are separate

- **WHEN** một phần failed đã thực trả hoặc có quyết định mất/hỏng
- **THEN** giữ lịch sử gross, giảm số phần vật lý cần xử lý theo nguồn chứng cứ (AC-FR059-03)

#### Scenario: Legacy projections preserve unknown facts

- **WHEN** đọc đơn có dữ liệu cũ hoặc gặp invariant số lượng sai
- **THEN** truy nguồn đã có, biểu thị phần thiếu dữ liệu và không ghi sai giao đủ (AC-FR059-04)

### Requirement: Physical return disposition governs stock and outstanding quantities

Simulator SHALL có thể phát dự kiến hoàn. Vận hành kho SHALL xác nhận lượng thực nhận, Inventory SHALL chỉ tăng tồn cho lượng đủ điều kiện. FR-060.

#### Scenario: Simulated return expectation does not post stock

- **WHEN** điều phối kích hoạt dự kiến hoàn sau result không đủ
- **THEN** timeline có nguồn, người kích hoạt, thời điểm và lượng dự kiến; phiếu và tồn không đổi (AC-FR060-01)

#### Scenario: Warehouse accepts only eligible quantity into on-hand

- **WHEN** kho thực nhận cả lượng đủ và không đủ điều kiện
- **THEN** hai lượng được lưu, chỉ phần đủ điều kiện có movement RETURN (AC-FR060-02)

#### Scenario: Partial physical return and duplicate receipt preserve amounts

- **WHEN** kho chỉ thực nhận một phần hoặc lệnh lặp/cạnh tranh
- **THEN** phần chưa về vẫn còn cần đối soát. Không receipt vượt phạm vi hoặc tăng tồn lặp (AC-FR060-03)

#### Scenario: Verified loss resolves custody without increasing stock

- **WHEN** điều phối trình chứng cứ xác nhận mất hoặc hỏng không thể thu hồi
- **THEN** chỉ quantity chưa giải quyết hợp lệ có disposition, delivered và tồn giữ nguyên (AC-FR060-04)

### Requirement: Recovery attempts are bounded and unfulfillable orders can close short

Fulfillment SHALL giới hạn lượt tái xuất theo lineage. Orders SHALL có outcome CLOSED_SHORT được ghi có chứng cứ, độc lập với giao thành công. FR-061.

#### Scenario: Retry policy is frozen for issued roots

- **WHEN** Admin đổi chính sách sau khi root đã issue và điều phối duyệt giao lại
- **THEN** root giữ policy, chỉ issue lô con tiêu thụ lượt (AC-FR061-01)

#### Scenario: Replacement waybill cannot reset retry allowance

- **WHEN** đổi/hủy mã nháp hoặc duyệt lô con cạnh tranh từ cùng phiếu
- **THEN** depth và provenance giữ cap, lô vượt cap hoặc dùng trùng lượng bị chặn (AC-FR061-02)

#### Scenario: Unresolved work blocks short closure

- **WHEN** điều phối cố đóng khi còn task, lô chờ tại điểm xuất hoặc chưa đối soát vị trí
- **THEN** trả blocker cụ thể, không ghi nhận đóng thiếu, tồn và kết quả giữ nguyên (AC-FR061-03)

#### Scenario: Audited close-short leaves actual delivery unchanged

- **WHEN** chỉ còn thiếu đã xác minh và điều phối kết thúc bằng lý do và version hợp lệ
- **THEN** lưu CLOSED_SHORT, số còn thiếu, audit. Order.status, tồn và delivered không đổi (AC-FR061-04)
