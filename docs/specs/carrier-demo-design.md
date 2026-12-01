# CR-001 · Thiết kế tích hợp, Decision Log và nâng cấp

**Trạng thái Specified.** Baseline runtime `61b78a7455f938f8364987db683753fc153aad23`. Revision Spec được kế thừa ở Bước 1.1 là `721380eb66d00cf91a5d8cbe2f1df5d47af4cd03`. Bước 2 chờ phê duyệt SHA của lần review. [Phân tích nghiệp vụ](../business/carrier-demo.md) · [Bản đồ tác động](../business/carrier-demo-impact-audit.md) · [SPEC-007](SPEC-007-carrier-demo.md) · [Hợp đồng API](SPEC-007-api-contract.md).

## Decision Log

Chủ dự án đã xác nhận bốn nhóm nghiệp vụ trong yêu cầu Bước 1.1. Các yêu cầu năng lực/ngày, hai thời hạn, giao lại có giới hạn và hiển thị tiến độ chi tiết cũng do chủ dự án đặt ra. Giá trị cấu hình, transaction và cách kết thúc thiếu dưới đây là phương án cụ thể để duyệt. Chỉ ghi xác nhận của nhóm, giảng viên hay kết quả chạy khi có bằng chứng.

| ID | Quyết định và trạng thái | Lựa chọn và ảnh hưởng | Đối chiếu |
| --- | --- | --- | --- |
| DEC-CD-01 | **Đã duyệt nghiệp vụ.** ADMIN có quyền quản trị tài khoản và danh mục cấp riêng, bootstrap local. Khóa/đổi role thu hồi phiên, giữ một Admin hoạt động; Coordinator gán kho/tiếp quản task. | Bảo vệ phiên và giữ người có thể quản trị. Khóa khẩn cấp vẫn được phép với staff còn việc. Công việc được đưa vào diện tiếp quản bằng quyền nghiệp vụ. | BR-048/049, FR-050/051 |
| DEC-CD-02 | **Đã duyệt nghiệp vụ.** Một vận đơn chưa hủy một lô. Đổi Carrier ở DRAFT, ghi sai lệch có chứng cứ, bàn giao nguyên lô và giữ nguyên tồn. | Bàn giao một phần sẽ đổi khóa claim, ranh giới custody và cách đối soát. | BR-050/051, FR-052/053 |
| DEC-CD-03 | **Đã duyệt mô phỏng local.** Đề xuất hai lệnh start/result độc lập để IN_TRANSIT đọc được giữa hai mốc. Fixture nội bộ có version, log nguồn và người yêu cầu. | Một lệnh nguyên tử như v0.1 lưu được hai event nhưng người điều phối chỉ nhìn được trước và sau. Lệnh riêng cần retry/version rõ ở cả hai bước. | BR-052/055, FR-054/059, TC-118–122 |
| DEC-CD-04 | **Đã duyệt nguyên tắc hoàn và giao lại.** Tín hiệu mô phỏng chỉ báo dự kiến. Kho chốt vật lý theo hai loại; phần được nhập mới cấp cho lô con. | Tách phần thực nhận không đủ điều kiện giúp đối soát custody vẫn giữ tồn bán đúng. Phân hạng chất lượng chi tiết nằm ngoài phạm vi. | BR-053/059, FR-055/060 |
| DEC-CD-05 | **Đã duyệt chuyển tiếp.** Chốt cutover theo DB. Trip chưa đi chỉ hủy sau đối soát, đang đi được drain với bằng chứng theo phạm vi. | Chuyển tất cả sang vận đơn mới sẽ mất provenance. Có thể đợi drain hết trước kích hoạt nhưng sẽ kéo dài thời gian chuyển đổi. | BR-054, FR-056 |
| DEC-CD-06 | **Kế thừa thiết kế, chờ duyệt SHA.** DeliveryAttempt có đúng một parent FK. Control gọi module sở hữu để thực thi cả thao tác cũ còn được hỗ trợ. | Tái sử dụng các owner command giữ được một bất biến và một giao dịch. Phải có hồi quy allocation/receipt legacy; mutation Trip retired vẫn bị chặn sau cutover. | BR-052–055, FR-054–056, TC-127/132 |
| DEC-CD-07 | **Đề xuất.** Hạn mức theo Carrier/ngày Asia/Ho_Chi_Minh, khai báo bắt buộc. Giữ ở xác nhận phương án, dùng ở bàn giao; từ chối giảm thấp hơn số cam kết, không tự giải phóng khi quá hạn. Dữ liệu demo dùng 2 slot/ngày cho ca chính và 1 để thử cạnh tranh. | Giữ từ lúc tạo nháp sẽ chiếm slot khi chưa cam kết. Tự hết hạn có thể giải phóng slot của lô còn chờ xử lý. Ca demo chỉ là giả định fixture. | BR-056, FR-057, TC-133–136 |
| DEC-CD-08 | **Đề xuất.** Coordinator nhập hạn bàn giao theo kế hoạch và quản hạn giao Order bằng lệnh riêng có version/lý do. Quá hạn là cờ dẫn xuất. | Hạn giao giữ một nguồn độc lập với việc đổi vận đơn. Gia hạn có audit và có thể đối soát mốc trước/sau. | BR-057, FR-058, TC-137–140 |
| DEC-CD-09 | **Đề xuất.** Hai lần tái xuất tối đa sau lô gốc theo dòng lineage. Ghi snapshot chính sách, kiểm cap ở duyệt và xuất. Có kết thúc giao thiếu riêng sau đối soát phần còn lại. | Cap một lần giảm chi phí nhưng ít cơ hội xử lý sự cố. Cap lớn hơn tăng việc xử lý và kéo dài kết thúc. Lấy mốc issue để việc hủy plan/đổi mã không làm hao lượt hoặc mở lại lượt đã dùng. | BR-058–060, FR-059–061, TC-141–152 |

Chi tiết ký duyệt các đề xuất nằm ở [bàn giao Bước 1.1](carrier-demo-final-review.md).

## Mô hình dữ liệu và quyền ghi

Các quan hệ tùy chọn dùng ký hiệu hai đầu theo [quy ước ERD Mermaid](https://mermaid.js.org/syntax/entityRelationshipDiagram#relationship-syntax). Ràng buộc đúng một cha của DeliveryAttempt nằm trong bảng bên dưới.

```mermaid
erDiagram
  ORDER ||--|{ ORDER_ITEM : contains
  ORDER ||--o{ ALLOCATION : fulfills
  WAREHOUSE ||--o{ ALLOCATION : prepares
  WAREHOUSE ||--o{ WAREHOUSE_TASK : scopes
  ALLOCATION ||--o| WAREHOUSE_TASK : has
  ALLOCATION ||--|{ ALLOCATION_ITEM : contains
  ORDER_ITEM ||--o{ ALLOCATION_ITEM : allocates
  TRIP ||--o{ TRIP_ALLOCATION : legacy_membership
  ALLOCATION ||--o{ TRIP_ALLOCATION : used_in
  CARRIER ||--o{ CARRIER_SHIPMENT : selected_for
  CARRIER ||--o{ CARRIER_CAPACITY_RESERVATION : budgets
  CARRIER_SHIPMENT ||--o{ CARRIER_CAPACITY_RESERVATION : claims_history
  ALLOCATION ||--o{ CARRIER_SHIPMENT : shipment_history
  CARRIER_SHIPMENT ||--|{ CARRIER_SHIPMENT_EVENT : recorded_in
  TRIP |o--o{ DELIVERY_ATTEMPT : legacy_parent
  CARRIER_SHIPMENT |o--o| DELIVERY_ATTEMPT : demo_parent
  ALLOCATION ||--o{ DELIVERY_ATTEMPT : covers
  DELIVERY_ATTEMPT ||--|{ DELIVERY_RESULT_LINE : reports
  ALLOCATION_ITEM ||--o{ DELIVERY_RESULT_LINE : concerns
  ALLOCATION ||--o{ RETURN_RECEIPT : scopes
  WAREHOUSE ||--o{ RETURN_RECEIPT : receives
  DELIVERY_ATTEMPT |o--o{ RETURN_RECEIPT : evidence
  RETURN_RECEIPT ||--|{ RETURN_RECEIPT_LINE : confirms
  ALLOCATION_ITEM ||--o{ RETURN_RECEIPT_LINE : counts
  RETURN_RECEIPT_LINE ||--o{ RECOVERY_RECEIPT_USAGE : funds
  ALLOCATION_ITEM ||--o{ RECOVERY_RECEIPT_USAGE : recovery_line
  ALLOCATION_ITEM ||--o{ ALLOCATION_ITEM : source_lineage
  ALLOCATION_ITEM ||--o{ DELIVERY_LOSS_RESOLUTION : reconciles
  ORDER ||--o| ORDER_FULFILLMENT_DISPOSITION : concludes
  ORDER_FULFILLMENT_DISPOSITION ||--|{ ORDER_FULFILLMENT_DISPOSITION_LINE : details
  ORDER_ITEM ||--o{ ORDER_FULFILLMENT_DISPOSITION_LINE : accounts_for
  USER ||--o{ SESSION : authenticates
  USER ||--o{ DELIVERY_ATTEMPT : requested_or_reported_by
  USER |o--o{ AUDIT_LOG : acts
```

| Dữ liệu | Lưu, khóa và quan hệ | Chủ ghi / dẫn xuất |
| --- | --- | --- |
| User, Session | Giữ ID. Thêm ADMIN vào enum và version cho cập nhật quản trị. Khóa logic bằng active. Role khi thao tác lưu ở audit mới, không suy role lịch sử từ role hiện tại. | Auth quản phiên. Admin gọi nghiệp vụ danh tính, không ghi lịch sử kinh doanh. Audit bỏ mật khẩu/token, giữ actor, quyền và thay đổi được phép. |
| Carrier | UUID, code duy nhất bất biến, name, active, accepting_new_shipments, giới hạn cấu hình theo ngày, version và audit. Hai cờ tách vòng đời đối tác khỏi việc tạm ngừng nhận mới. Giữ FK restrict. | Admin quản danh mục, Transport đọc và kiểm tra lại trong giao dịch. |
| CarrierShipment | UUID, mã DEMO duy nhất, allocation_id, carrier_id, trạng thái, version, người/thời điểm, khóa idempotency và chứng cứ. Order/kho/line giao đọc qua Allocation/AllocationItem. Chỉ mục unique có điều kiện trên allocation_id khi status khác CANCELLED. | Transport sở hữu. Không lưu lặp số lượng yêu cầu ở vận đơn. Snapshot thực nhận và carrier tại thời điểm bàn giao nằm trong event. |
| Giữ năng lực và hạn | Nguồn giữ theo shipment và Carrier/ngày, phân biệt đã giữ, đã dùng và đã giải phóng. Lưu ngày/hạn bàn giao tại shipment, hạn giao tại Order. Hai trạng thái quá hạn tính tại thời điểm đọc/evaluate. | Transport ghi giữ năng lực/hạn bàn giao; Orders ghi hạn giao, Admin cấu hình đối tác. [BR-056/057](carrier-demo-capacity-deadlines.md). |
| CarrierShipmentEvent | Append-only theo shipment ID + sequence, event type, server time, source, triggered_by, reference/evidence và phiên bản kịch bản nếu có. Tách trung tâm phát sự kiện và người yêu cầu. | Transport áp dụng, provider chỉ sinh dữ liệu. Trạng thái hiện tại trên shipment đổi trong cùng giao dịch với event. |
| DeliveryAttempt, DeliveryResultLine | Giữ PK, allocation, attempt key/hash, sequence, reporter và các result line cũ. Thêm carrier_shipment_id và source; đúng một trong trip_id, carrier_shipment_id. Unique theo trip cho key/sequence cũ; unique shipment cho batch cuối, ràng buộc allocation/line cùng cha. Ghi DEMO_SERVICE, LEGACY_DRIVER hoặc LEGACY_COORDINATOR cho dòng mới. Dữ liệu cũ giữ source null. Projection mode là LEGACY_TRIP từ trip_id; giữ source null khi lịch sử chưa lưu loại actor trực tiếp. | Transport ghi; progress, Control và Orders cùng dùng một nguồn kết quả. ReportedBy chuyển tiếp là người báo; demo là người yêu cầu, source giải thích nguồn kết quả. |
| ReturnReceipt, lines, RecoveryReceiptUsage | Giữ receipt/line cũ, thêm delivery_attempt_id nullable; bắt buộc cho carrier demo, kiểm đúng lô/kho/line. Giữ payload v1 cho legacy: lô ISSUED có membership còn hiệu lực vào Trip COMPLETED và mỗi dòng có kết quả; tính tổng mọi kết quả hợp lệ và phiếu đã xác nhận. Giữ origin_allocation_id. Dòng sử dụng phiếu có khóa theo recovery AllocationItem và receipt line, lượng dương, cùng SKU, đơn và kho, giới hạn theo chứng cứ. Dùng một lô con cho tập phiếu được chọn cùng origin/kho, một dòng có thể dùng nhiều phiếu. | Kho xác nhận receipt và phân loại, Inventory ghi on-hand/movement chỉ cho phần nhập được; Fulfillment giữ số đã dùng. Giữ thông tin nguồn khi hủy trước issue, sum chỉ tính lô con chưa hủy. |
| Giao lại và kết thúc thiếu | Policy snapshot cho lineage mới, có số lượt theo mốc issue. Nguồn chứng cứ định đoạt lượng còn ngoài kho, outcome kết thúc thiếu và dòng thiếu liên kết OrderItem. | Fulfillment xác thực lineage, Transport/Warehouse cung cấp phần nguồn, Orders sở hữu outcome đóng thiếu. [BR-058–060](carrier-demo-quantities-recovery.md). |
| Control, Audit, tiến độ | Carrier alert/recommendation tham chiếu nguồn và version. Audit giữ entity type/ID, actor, thời điểm, reason, before/after đã lọc và liên kết sự kiện. Các trường tiến độ đơn, số dư trả và KPI là projector/query. | Control sở hữu vòng đời ngoại lệ; không lưu bản sao của tồn hoặc result. Orders giữ Order.status. |

### Giao dịch và thứ tự điều phối

- Mọi lệnh phiên cần SessionAuthGuard, permission/role và CSRF/Origin theo Auth. Các lệnh mới và lệnh quản trị đọc lại authority tại lúc ghi, kể cả recheck phiên đã bị thu hồi. Đặt khóa hoặc điều kiện commit nhất quán với lệnh khóa/đổi quyền. Khóa theo thứ tự xác định và có một điểm serialize cho số Admin hoạt động. Bootstrap chỉ local khi chưa có Admin nào, không dựa vào mật khẩu hardcode và không tự nâng tài khoản cũ. Log bootstrap ghi nguồn vận hành local, thời điểm và user mới, giữ actor hệ thống là null nếu không có tài khoản đã xác thực.
- Khóa account có hiệu lực với thao tác đã xác thực sau giao dịch thu hồi. Lệnh cạnh tranh được sắp thứ tự tại điểm kiểm tra quyền trong giao dịch. User bị khóa được giữ làm FK. Nếu là người đang làm task kho, điều phối chuyển người trên cùng task, lưu reason/version và yêu cầu soạn/kiểm lại, không chuyển kho/tồn. Admin kiểm tra task đang mở trước khi đổi role khỏi kho. Chủ dữ liệu kho và Auth dùng cùng điều kiện để chặn assign mới cạnh tranh với việc khóa/chuyển role.
- Chốt giao dịch có vận chuyển theo mode chia sẻ → Order khi cần đối soát số/tình trạng → Allocation và dòng theo ID → Carrier theo ID → dữ liệu giữ theo ngày → Shipment và các dòng/attempt. Chỉ khóa các nguồn giao dịch cần. Đọc trước ID được phép, kiểm lại version và mọi quan hệ sau khi khóa. Mode dùng advisory lock cấp transaction với một khóa cố định do Transport sở hữu. Các writer nghiệp vụ dùng khóa chia sẻ và chỉ đọc marker. Khoá hiện hữu ở luồng giữ/issue/return/retry cần giữ thứ tự Order → Allocation/Task theo ID → Inventory theo (kho, sản phẩm) khi kết hợp với lệnh vận chuyển. Không giữ lock DB khi gọi I/O bên ngoài. Lệnh rollback toàn bộ nếu ghi source/event/audit thất bại.
- Dùng khóa Allocation chung cho claim legacy và carrier. Unique shipment bảo vệ hai create cạnh tranh. Kiểm chéo legacy/carrier trong owner và ở DB dưới cùng khóa Allocation, kể cả cancel/drain đồng thời. Chặn membership chưa gỡ, attempt legacy trên lô, hoặc membership có bằng chứng gắn vào lúc khởi hành. Xét added_at, removed_at và Trip.started_at, gồm trường hợp đúng ranh giới timestamp làm thứ tự mơ hồ. Membership đã được giải phóng trước khởi hành có bằng chứng lô còn tại điểm xuất không ngăn create nếu lô chưa từng rời kho. Nếu không đủ dữ liệu xác định custody, chặn claim và yêu cầu đối soát. Lượng từ lô đã rời kho chỉ đi qua phiếu và lô con.
- Retry chỉ trả kết quả đã được ghi nếu caller còn quyền, đúng phạm vi tài nguyên, key và payload chuẩn hóa khớp. Khác payload hoặc stale có lỗi rõ. Phiếu/line, on-hand, RETURN và audit ghi cùng transaction. Phê duyệt giao lại chốt lineage, giữ tồn và task cùng transaction; recheck giới hạn đã giao/đã trả và lượng phiếu chưa dùng. Control đánh dấu APPROVED trong cùng transaction owner command. Từ chối bàn giao hợp lệ về mặt nghiệp vụ là một sự kiện ghi được dù custody giữ nguyên.
- Mỗi yêu cầu tạo vận đơn có một mã DEMO bất biến sau khi cấp, cho phép tra cứu và replay. Provider chọn kết quả từ fixture nội bộ có phiên bản, cố định với cùng shipment, kịch bản và snapshot. Timestamp là server time, test dùng đồng hồ có kiểm soát. Start commit IN_TRANSIT một lần. Execute thời điểm sau ghi batch và RESULT_RECORDED nguyên tử. Lỗi execute giữ IN_TRANSIT để thử lại; tín hiệu dự kiến hoàn là lệnh riêng, giữ nguyên custody và tồn. Retry theo idempotency của từng lệnh.

## Dependency và ranh giới sở hữu

```mermaid
flowchart LR
  UI[Frontend] --> API[API và Auth guards]
  API --> ADM[Admin]
  API --> O[Orders]
  API --> F[Fulfillment và tác vụ kho]
  API --> T[Transport]
  API --> C[Control]
  ADM --> AU[Auth và danh tính]
  ADM --> CAT[Danh mục đối tác]
  O <-->|Order lifecycle và projection| F
  F -->|reserve, issue, return| I[Inventory]
  T -->|đọc lô ISSUED| F
  T --> CAT
  T <-->|mã và event kịch bản| S[Provider giả lập nội bộ]
  O -->|đọc kết quả chuẩn| T
  C -->|đọc tiến độ| O
  C -->|recommendation command| T
  C -->|kiểm tra và tạo lô giao lại| F
  C -->|chuyển yêu cầu đã xác thực| W[Vận hành kho]
  W -->|RETURN cho lượng đủ điều kiện| I
  T -->|năng lực và hạn bàn giao| P[Kế hoạch bàn giao]
  O -->|hạn giao và outcome| C
```

| Producer → consumer | Nguồn chuẩn / quyền ghi | Hợp đồng dùng chung và bất biến | Xác minh |
| --- | --- | --- | --- |
| Orders ↔ Fulfillment | Orders sở hữu status, version, OrderItem. Fulfillment sở hữu Allocation, Task và lineage. | Chỉ CONFIRMED được phân bổ. Hủy trước issue gọi hook giải phóng giữ, và projector tính tiến độ từ source. | AC-FR054-02, hồi quy SPEC-003/004 |
| Inventory ↔ vận hành kho | Inventory là nguồn on-hand/reserved và ledger; Fulfillment quản task/Allocation. Kho chịu trách nhiệm xác nhận receipt. | Dùng cùng command transaction cho reserve, release, issue, receiveReturn; không tự cập nhật tồn từ result/Control. | AC-FR053-01, AC-FR055-01–02 |
| Warehouse Operations → Transport | Kho cung cấp lô ISSUED, dòng và custody tại điểm xuất; Transport sở hữu claim và chuyển custody. | Lookup lô, tạo/kiểm claim và handover toàn lô. Không tính lại lượng đã xuất từ client. | AC-FR052-01, AC-FR053-01–02 |
| Transport ↔ Control | Transport ghi shipment/attempt; Control ghi alert/đề xuất. | Read snapshot để lập đề xuất; apply recheck carrier, claim, trạng thái, stage và version trong Transport command. Giữ audit nguồn và ý định của người duyệt. | AC-FR055-03 |
| Auth ↔ Admin | Auth quản danh tính/phiên, Admin cung cấp use case và quyền tách riêng. | Khóa/đổi quyền + revokeSessions + audit cùng giao dịch; đồng bộ role/version. Quản trị danh mục độc lập với quyền nghiệp vụ. | AC-FR050-01–02, AC-FR051-01–02 |
| Backend → Frontend | Backend là nguồn transport/Control/Admin permissions, projections và lỗi. | Client dùng cùng types và gate giao diện theo role/status; API kiểm tra lại các yêu cầu trực tiếp và trả mã lỗi chuẩn. | AC-FR052-02, AC-FR056-03 |
| Transport → Orders/Control | Một nguồn DeliveryResultLine và một projector cho tiến độ; dashboard đọc dữ liệu nguồn. | Cộng theo OrderItem qua lineage, phân nguồn legacy/carrier; không sao chép thành trạng thái Order. | AC-FR054-02, AC-FR055-03, AC-FR056-01 |

**Chỗ ghi trực tiếp cần xử lý.** Baseline Control đã gọi TransportService để ghi Trip/TripAllocation khi duyệt TRIP_REASSIGNMENT. Đường thay phân bổ ghi trực tiếp Allocation/Task/Inventory. Đường nhận trả hoặc tạo lô giao lại ghi trực tiếp phiếu/lô/tồn/movement. Nhánh carrier mới đưa đổi đối tác về Transport, xác nhận trả qua nghiệp vụ kho + Inventory và giao lại qua Fulfillment + Inventory, cùng giao dịch phê duyệt. Phương án thay phân bổ trước issue cũ được giữ/hồi quy toàn bộ, gồm cạnh tranh và rollback. Tạo/đổi chuyến cũ bị chặn tại cutover, luồng hoàn tất/hủy dùng owner Transport. Cả đường thay Allocation trước xuất đang hoạt động và đường phiếu trả/giao lại legacy tiếp tục dùng phải gọi command của Fulfillment hoặc Warehouse/Inventory. Giữ status, message và bất biến lịch sử; thay ranh giới sở hữu có contract test. TRIP_REASSIGNMENT chỉ tồn tại trước cutover qua Transport command, sau đó giữ để đọc lịch sử. [Vị trí baseline](../business/carrier-demo-impact-audit.md) · [Ownership, overlap, dependency và interface](carrier-demo-boundaries.md) · [Dependency theo TV](../carrier-demo-wbs.md).

## Nâng cấp và chuyển tiếp

1. **Chuẩn bị.** Ghi SHA và phiên bản schema đang chạy, chụp backup nhất quán. Kiểm kê số dư, số lượng và ID theo bảng nguồn, session/role, tài nguyên, trip/membership, attempt/lines, receipt, audit. Lập danh sách DRAFT/READY/IN_TRANSIT, lô đã xuất chưa nằm trong chuyến hoặc có trạng thái custody mơ hồ. Đối chiếu FK và bất biến cũ trước khi mở ghi. Chạy thử restore trên DB riêng.
2. **Expand bằng migration mới.** Giữ tất cả migration đã phát hành và loại dữ liệu/enum lịch sử. Thêm enum/role, bảng carrier/shipment/event/giữ năng lực/receipt usage và version/index cần thiết. Thêm policy snapshot và hồ sơ kết thúc thiếu cho nghiệp vụ mới. Mốc deadline legacy có sẵn giữ nguyên/null; dữ liệu lịch sử có thiếu phân loại hoặc lineage không tự được bổ sung bằng giá trị suy đoán. Nới trip_id sau khi có cột carrier_shipment_id và constraint đúng một cha. Sửa trigger lineage cũ trong migration mới để rẽ theo nguồn, giữ các kiểm tra gắn với Trip và bổ sung checks lô/vận đơn/receipt. Giữ FK và key cũ. Với DB sạch áp dụng đầy đủ chuỗi migration trước seed. Tách thao tác thay enum thành migration/giao dịch phù hợp khi giá trị mới được dùng vào dữ liệu.
3. **Đọc tương thích.** Hàng lịch sử hiện đúng Trip/Driver/Vehicle và link receipt như có thật. Không sinh mã DEMO hoặc Carrier cho lịch sử. Source cũ giữ null để bảo vệ bản ghi append-only. Chỉ suy source_mode LEGACY_TRIP từ trip_id; không gán loại actor lịch sử. Cột mới nullable thể hiện trường thiếu. Giữ giá trị cũ của role, audit, inventory và version đã ghi. Loader/SQL kiểm dữ liệu ngoài invariant báo lỗi hoặc giữ tương thích có giải thích. Không tự sửa số dư.
4. **Mở chế độ mới.** Triển khai backend và frontend hiểu cả hai dạng trước. Tắt hoặc chặn writer dùng bản cũ trong cửa sổ cutover. Migration tạo đúng một hàng transport_cutover (PK id, CHECK id = 1) ở LEGACY_INTERNAL. Hàng không được xóa. Ứng dụng chỉ đọc marker dưới advisory lock chia sẻ trước khi ghi theo mode. Sau khi kiểm kê và TV1/chủ dự án duyệt, người vận hành local dùng quyền DB riêng, lấy advisory lock độc quyền trên cùng khóa, chuyển một chiều sang CARRIER_DEMO và ghi activated_at, activated_by_operator, baseline_sha 40 ký tự hex và audit vận hành trong một giao dịch. Ràng buộc trạng thái yêu cầu ba trường này null trước cutover và đủ giá trị sau cutover. Chặn cập nhật lùi hoặc ghi lại bằng quyền DB/guard. New carrier create chỉ có hiệu lực từ marker. Writer trip cũ và command cấp role DRIVER kiểm marker trong giao dịch. Sau cutover chặn cấp role này và chặn tạo mới/start, sửa nguồn lực hoặc approve điều phối lại cũ. Retry job đang chạy trước cutover revalidate; deployment cũ không được phục vụ ghi song song. Seed riêng dùng database và thông tin demo riêng, chạy lặp không ghi đè dữ liệu thật.
5. **Kết thúc chuyến còn mở.** Với DRAFT/READY chưa khởi hành, điều phối chỉ hủy sau khi đối chiếu lô còn tại điểm xuất và lưu bằng chứng, version, reason. Giải phóng membership có audit rồi cho phép claim mới nếu đủ điều kiện, tồn giữ nguyên. Custody mơ hồ chờ xử lý có dấu vết. Với IN_TRANSIT, tài xế đang hoạt động được gán ghi kết quả và hoàn tất theo luật cũ. Nếu tài xế mất quyền hoặc không thể tiếp tục, điều phối dùng lệnh chuyển tiếp có chứng cứ, giữ driver gán ban đầu và ghi actor điều phối riêng. Mốc COMPLETED/CANCELLED vẫn tra cứu được. Chuyến có phần giao thiếu đi tiếp theo return/recovery, không nhập lại lô đã rời kho.
6. **Thất bại và khôi phục.** Từ chối cutover nếu kiểm kê sai hoặc constraint chưa pass. Nếu expand/cutover lỗi trước khi ghi dữ liệu mới, dừng writer, xác minh backup và dùng revision tương thích với schema đã expand hoặc restore pre-cutover sau đối chiếu. Nếu đã có vận đơn hoặc role mới, giữ dữ liệu và dùng bản sửa tương thích/roll-forward. Restore pre-cutover chỉ sau khi đã lưu, đối chiếu và có phương án phát lại giao dịch/custody phát sinh được duyệt. Chỉ mở lại khi đối chiếu tồn, link và quyền chính xác.
7. **Nghiệm thu nâng cấp.** Test DB trống và DB cũ với nhiều trạng thái trip, attempt/receipt, đơn có deadline null và audit. So sánh trước/sau theo ID, quantity, quyền, nullable field và source. Test hai claim cạnh tranh, rollback giữa chừng, thứ tự ghi marker, retry và chuyển quyền. [Danh mục ca và Gate D–F](../testing/test-cases-carrier-demo.md).

## Cutover quan sát được

| Điểm | Trước marker trên bản tương thích | Sau marker |
| --- | --- | --- |
| Tạo vận đơn | Chưa mở create. | COORDINATOR tạo trên lô đủ điều kiện. |
| Chuyến legacy | Ghi theo quyền và trạng thái baseline trong cửa sổ chuyển tiếp đã kiểm soát. | Chỉ hủy trước khởi hành có chứng cứ, ghi kết quả/complete IN_TRANSIT có quyền và tra cứu lịch sử. |
| DRIVER đọc đơn | Hợp đồng baseline trước marker. | Quyền GET đơn chung bị thu hồi. Dữ liệu cần thiết đọc qua chuyến legacy được gán, projection có phạm vi. |
| Alert và KPI | Lấy source lịch sử. | Nguồn legacy/carrier phân biệt trong projection, drill-down giữ ID nguồn. Metric có mẫu số 0 trả null. |

Với rủi ro quyền, custody, số lượng hoặc dữ liệu legacy, vướng mắc làm đổi quyết định trước triển khai phải quay lại Decision Log và AC, rồi xin xác nhận từ chủ dự án.
