## ADDED Requirements

### Requirement: Fixed roles and account lifecycle

FulfillOps SHALL đáp ứng FR-050 theo BR-048 trong SPEC-007 v0.3.

#### Scenario: Bootstrap và Admin cuối

- **WHEN** Thử DB sạch và DB có tài khoản lịch sử, bootstrap local hai lần; hai Admin tranh khóa/hạ role lẫn nhau. Admin list/search/filter/page, tạo/sửa role và thử gọi trực tiếp bằng hai role khác. Tên trùng, role sai, hard delete và hai PATCH cùng version.
- **THEN** Chỉ bootstrap một lần, còn ít nhất một Admin active. Hash/audit không lộ secret. Không cấp DRIVER vận hành. Projection theo quyền, dữ liệu bí mật ẩn, filter/sort ổn định, role sai 403, quyền gán kho vẫn thuộc Coordinator. Lỗi không để side effect, một ghi hợp lệ thắng, audit giữ nguồn. (AC-FR050-01)

#### Scenario: Khóa, mở khóa và thu hồi phiên

- **WHEN** Khóa khi còn phiên; mở khóa; đổi role và thử dùng cookie cũ, cả race cập nhật. Khóa staff đang xử lý task; Coordinator gán người cùng/sai kho và thử đổi role trước/sau khi gán.
- **THEN** Phiên cũ vô hiệu; mở khóa đăng nhập mới. Cập nhật role, revoke và audit nguyên tử. Người cũ không thao tác. Người đủ quyền nhận task ở ASSIGNED, giữ reservation và lịch sử. (AC-FR050-02)

### Requirement: Carrier directory with active status

FulfillOps SHALL đáp ứng FR-051 theo BR-049 trong SPEC-007 v0.3.

#### Scenario: Danh mục đối tác

- **WHEN** Admin tìm code/name, lọc active, kiểm phân trang, thử API từ role khác. Tạo mã trùng/cạnh tranh, sửa cùng version hoặc nhập limit sai.
- **THEN** Thống nhất query/projection và quyền Admin. Chỉ phiên bản đúng được ghi. Giới hạn sai bị chặn, không mất lịch sử hay ghi audit dở. (AC-FR051-01)

#### Scenario: Ngừng hoạt động không phá lịch sử

- **WHEN** Admin tắt Carrier khi có DRAFT và HANDED_OVER, sau đó thử create/đổi/bàn giao/kết quả.
- **THEN** Chặn việc mới/bàn giao chưa commit; kết quả và hoàn hàng của lô đã nhận vẫn hoạt động. (AC-FR051-02)

### Requirement: Issued lot waybill and daily slot

FulfillOps SHALL đáp ứng FR-052 theo BR-050/056 trong SPEC-007 v0.3.

#### Scenario: Tạo cho lô đã xuất

- **WHEN** Tạo cho ISSUED và thử lô HELD, đã dispatch legacy hoặc đã đóng thiếu. Hai request trên một lô với khóa giống/khác, cùng/khác payload. Coordinator tra list/detail theo từ khóa, Carrier/kho/đơn/trạng thái/hạn, thử phân trang/rỗng và quyền sai.
- **THEN** Chỉ đủ điều kiện có mã DEMO + một chỗ. Tồn giữ nguyên. Một shipment hợp lệ, đúng một chỗ, một event/audit tạo. Replay cùng dữ liệu trả cùng ID. Sort/filter/projection đúng, không trường nhạy cảm. Trip chỉ đọc ở màn lịch sử. (AC-FR052-01)

#### Scenario: Đổi hoặc hủy nháp

- **WHEN** Đổi Carrier/ngày DRAFT, thử đích đầy/sai version, rồi hủy; thử đổi/hủy sau nhận.
- **THEN** Đổi chỗ nguyên tử, đích lỗi giữ chỗ ban đầu, hủy nháp giải phóng, sau bàn giao bị chặn. Không đổi tồn. (AC-FR052-02)

### Requirement: Whole lot handover

FulfillOps SHALL đáp ứng FR-053 theo BR-051 trong SPEC-007 v0.3.

#### Scenario: Nhận đủ nguyên lô

- **WHEN** Coordinator bàn giao đủ ở đúng ngày, kiểm thời điểm/chứng cứ, retry dùng version cũ.
- **THEN** Chuyển HANDED_OVER, hàng thuộc Carrier, chỗ đã dùng vẫn tính. Tồn và dòng lô giữ nguyên. (AC-FR053-01)

#### Scenario: Ghi nhận sai lệch

- **WHEN** Thử lượng thiếu/thừa/dòng lạ và ghi lý do từ chối kèm số kiểm đếm. Tắt Carrier cùng lúc với handover và phát lỗi audit giữa transaction.
- **THEN** Không bàn giao một phần. DRAFT, chỗ và tồn giữ nguyên, audit có lý do. Thứ tự commit quyết định kết quả. Không có bàn giao thiếu chứng cứ hoặc custody đã đổi khi rollback. (AC-FR053-02)

### Requirement: Offline carrier result per order line

FulfillOps SHALL đáp ứng FR-054 theo BR-052/058 trong SPEC-007 v0.3.

#### Scenario: Kịch bản local xác định

- **WHEN** Áp dụng FULL/PARTIAL/FAILED/DEMO_SPLIT_A với fixture phù hợp, thử fixture không khớp và PARTIAL khi mọi dòng chỉ có lượng 1. Thử result từ DRAFT/CANCELLED, song song từ HANDED_OVER, cùng key đúng/sai payload. Thử output nội bộ thiếu/trùng dòng, vượt số, FULL/FAILED sai lượng, PARTIAL/FAILED thiếu lý do và lỗi audit.
- **THEN** Service sinh số và lý do cố định, không có I/O ra hãng thật. Fixture sai giữ HANDED_OVER. Chỉ một terminal result. Replay đúng trả cũ, key sai hoặc state sai không ghi dở. Không có bước start. Attempt, lines, trạng thái và audit nguyên tử. Batch hợp lệ đủ từng dòng, batch sai rollback. (AC-FR054-01)

#### Scenario: Đơn hai kho và tồn

- **WHEN** Đọc tiến độ/tồn qua issue, tạo mã, bàn giao, kết quả A/B, thực nhận và lần giao lại.
- **THEN** Sau lần đầu X6/Y2, thiếu X4/Y2. Sau giao lại X10/Y4 mới đủ. Issue trừ một lần/lô, chỉ thực nhận đủ điều kiện làm tăng tồn. (AC-FR054-02)

#### Scenario: Demo offline và nguồn dữ liệu

- **WHEN** Dùng DB/tài khoản demo, chặn egress, chạy từ Orders đến giao thiếu/thất bại, hoàn và giao lại qua Chromium.
- **THEN** Nhãn giả lập, actor và DEMO_SERVICE rõ. Không gọi ngoài, tiến độ đúng, tín hiệu dự kiến đứng riêng khỏi tồn. (AC-FR054-03)

### Requirement: Return and exception handling through owners

FulfillOps SHALL đáp ứng FR-055 theo BR-053/055 trong SPEC-007 v0.3.

#### Scenario: Nhận trả và quyền ghi tồn

- **WHEN** Staff đúng/sai kho, Coordinator thử ghi; Staff đúng kho gửi phiếu hai lượng. Một phần chưa về, hai request cạnh tranh; retry đúng, khác payload và lỗi giữa ghi phiếu/movement.
- **THEN** Chỉ đúng kho ghi được, phiếu gắn attempt, eligible tạo movement RETURN, phần còn lại không nhập. Vượt outstanding không commit. Chỉ một lần movement, lỗi rollback toàn phần. (AC-FR055-01)

#### Scenario: Giao lại từ lượng thực trả

- **WHEN** Duyệt lô con sau khi đã đối soát lô trước. Thử dùng phiếu thiếu, sai kho, lượng vượt và lô vượt cap. Hai lệnh duyệt cùng gốc, rồi hủy lô HELD thắng và duyệt lại.
- **THEN** Lô trỏ gốc, HELD có giữ và task. Chỉ issue mới tính lượt, cần vận đơn mới; không dùng lại số lượng. Một lô con đang xử lý; hủy nhả giữ và dùng lại số chưa tiêu thụ. Các dữ liệu commit cùng owner command. (AC-FR055-02)

#### Scenario: Cảnh báo đọc và owner command

- **WHEN** Coordinator xem thiếu hàng, hai loại quá hạn và phần lỗi chưa xử lý. Gọi nhận trả (đúng vai trò), giao lại/đóng thiếu. Thử lỗi owner.
- **THEN** Cờ tính từ nguồn, không ghi trạng thái giả. Control chỉ gọi owner, rollback source/audit khi lỗi. Không thêm bảng đề xuất/scheduler mới. (AC-FR055-03)

### Requirement: Read-only legacy migration preflight

FulfillOps SHALL đáp ứng FR-056 theo BR-054 trong SPEC-007 v0.3.

#### Scenario: Nâng cấp giữ dữ liệu

- **WHEN** So sánh DB baseline với DB nâng cấp sau đối soát, gồm Trip, attempt, receipt, kỳ hạn null, audit và số tồn.
- **THEN** Giữ ID/quan hệ/lượng/số dư, lịch sử Coordinator đọc đúng, trường thiếu vẫn chưa biết. (AC-FR056-01)

#### Scenario: Preflight chuyến chưa đi

- **WHEN** DB có Trip DRAFT/READY. Thử bật bản mới, đối chiếu điểm xuất và hủy bằng bản cũ, kiểm lại. DB có IN_TRANSIT hoặc Trip terminal còn hàng ngoài kho. Hoàn tất/đối soát bằng bản hiện hành trước khi chuyển.
- **THEN** Preflight chặn khi còn chuyến mở. Hủy đúng thẩm quyền, giữ tồn/log, lô chưa dispatch mới được xét luồng Carrier sau chuyển. Không mở hai writer. Sau khi có chứng cứ và kiểm đủ dữ liệu mới đạt điều kiện. Nếu chưa xử lý được, giữ trạng thái chờ. (AC-FR056-02)

#### Scenario: DB sạch và quyền sau chuyển

- **WHEN** Migrate sạch, seed demo, thử đăng nhập/cấp DRIVER và gọi trực tiếp writer Trip/Vehicle/Driver. Chạy baseline regression trên revision phù hợp; chạy regression nền và Chromium offline ở DB sạch và DB nâng cấp đủ điều kiện.
- **THEN** Ba role hoạt động, đường legacy ghi bị chặn, không cần marker runtime, seed chạy lặp được. Catalog/Orders/CSV/availability/hold/issue/return còn đúng. Luồng Carrier đạt, hồ sơ lịch sử chỉ đọc, không PASS nếu thiếu kết quả. (AC-FR056-03)

### Requirement: Atomic daily carrier capacity

FulfillOps SHALL đáp ứng FR-057 theo BR-056 trong SPEC-007 v0.3.

#### Scenario: Cấu hình giới hạn rõ ràng

- **WHEN** Admin tạo Carrier chưa có limit rồi nhập giá trị hợp lệ/sai, role khác thử đổi.
- **THEN** Null là chưa cấu hình và bị loại. Demo có 2, fixture race có 1, không có mặc định doanh nghiệp. Version và audit đúng. (AC-FR057-01)

#### Scenario: Tìm Carrier và tạo nháp giữ chỗ

- **WHEN** Tra ngày qua hai offset cùng instant, list Carrier active/inactive/đầy; create lô đủ điều kiện.
- **THEN** Snapshot có count và lý do, không có lựa chọn trả lý do toàn tập. Create DRAFT giữ đúng một chỗ, không cần xác nhận riêng, tồn không đổi. (AC-FR057-02)

#### Scenario: Tranh chỗ cuối

- **WHEN** Hai kết nối PostgreSQL tạo DRAFT cho hai lô ISSUED khác nhau trên cùng Carrier/ngày còn 1 chỗ.
- **THEN** Một commit; yêu cầu còn lại 409. Count, shipment/audit và tồn kiểm sau khi hai lệnh kết thúc. (AC-FR057-03)

#### Scenario: Chuyển chỗ, hủy và giảm giới hạn

- **WHEN** Đổi nháp sang Carrier/ngày đầy rồi ngày còn chỗ, hạ limit dưới số đã cam kết, hủy nháp và bàn giao đúng ngày.
- **THEN** Chuyển chỗ rollback khi đích lỗi. Hủy nhả chỗ; bàn giao giữ count. Inactive chặn việc chưa nhận, giảm cap dưới cam kết bị từ chối. (AC-FR057-04)

### Requirement: Separate handover and delivery deadlines

FulfillOps SHALL đáp ứng FR-058 theo BR-057 trong SPEC-007 v0.3.

#### Scenario: Kiểm hạn và audit

- **WHEN** Tạo/đổi hạn sai định dạng, trước thời điểm ghi, hoặc sau hạn giao đã đặt. Đổi hợp lệ có version và lý do.
- **THEN** Giá trị sai bị chặn; audit lưu người/hạn cũ/mới/lý do; đổi sang ngày khác kiểm chỗ mới. (AC-FR058-01)

#### Scenario: Biên quá hạn bàn giao

- **WHEN** Đọc trước, bằng và sau deadline trong cùng ngày. Thử bàn giao trễ cùng ngày và khi đã qua ngày.
- **THEN** Quá hạn chỉ sau mốc. Không scheduler/ghi state, slot không tự nhả. Cùng ngày ghi thực tế nếu hợp lệ; qua ngày phải đổi hạn. (AC-FR058-02)

#### Scenario: Chỉnh hạn giao đủ

- **WHEN** Coordinator đổi hạn sau phân bổ, thử hai PATCH cùng version, hạn mâu thuẫn và Order đã hết xử lý.
- **THEN** Orders là nguồn duy nhất. Thay đổi hợp lệ có audit; cạnh tranh hoặc sai điều kiện giữ dữ liệu. Legacy/CSV thiếu hạn hiển thị UNSET. (AC-FR058-03)

#### Scenario: Quá hạn khi giao thiếu

- **WHEN** Fixture hai kho có lô partial/failed; đọc filter trước/sau hạn và sau gia hạn, giao đủ hoặc đóng thiếu.
- **THEN** Chỉ đơn còn thiếu đang xử lý mới quá hạn. Không sửa kết quả hoặc Order.status và không cộng lặp qua lô con. (AC-FR058-04)

### Requirement: Order progress from source records

FulfillOps SHALL đáp ứng FR-059 theo BR-058 trong SPEC-007 v0.3.

#### Scenario: Tiến độ hai kho

- **WHEN** Đọc Order trước/sau phân bổ, xuất, bàn giao và kết quả A/B.
- **THEN** Theo dòng có đặt, phân bổ/xuất gốc, chờ, đang giao, đã giao, còn thiếu. Sau kết quả X6/Y2; thiếu X4/Y2. (AC-FR059-01)

#### Scenario: Không cộng lặp khi giao lại

- **WHEN** Thực nhận đủ phần thiếu, duyệt/xuất lô con và giao đủ.
- **THEN** Chỉ dòng kết quả mới tăng delivered. Hàng gốc xuất X10/Y4. Có số tái xuất ở chi tiết lô; khách cuối cùng nhận X10/Y4. (AC-FR059-02)

#### Scenario: Lỗi lịch sử và phần cần xử lý

- **WHEN** Đọc sau kết quả, nhận một phần, lô con thất bại lại và kết thúc thiếu có chứng cứ.
- **THEN** Lịch sử giữ từng attempt. Phần lỗi hiện tại giảm khi lượng được đối soát, lô con thất bại phát sinh phần mới, không trừ hai lần. (AC-FR059-03)

#### Scenario: Đọc lịch sử và dữ liệu sai

- **WHEN** Đọc đơn có kết quả Trip cũ thiếu field và dữ liệu fixture vượt lượng. Kiểm quyền trực tiếp.
- **THEN** Không suy actor/mã giả. Không cộng trùng, dữ liệu sai báo đối soát. Listing/scope không lộ dữ liệu. (AC-FR059-04)

### Requirement: Physical return versus simulated signal

FulfillOps SHALL đáp ứng FR-060 theo BR-059 trong SPEC-007 v0.3.

#### Scenario: Dự kiến hoàn không phải thực nhận

- **WHEN** Coordinator kích hoạt đúng/sai state, replay cùng khóa hoặc khóa khác.
- **THEN** Một tín hiệu từ terminal thiếu/thất bại, ghi nguồn/người kích hoạt. Không đổi custody/phiếu/tồn. (AC-FR060-01)

#### Scenario: Thực nhận hai loại

- **WHEN** Staff đúng kho nhận eligible=3, not_eligible=1 có lý do. Cố bỏ lý do và thử sai kho.
- **THEN** Phiếu và audit xác nhận 4 thực nhận, RETURN chỉ +3, reserved và delivered không đổi. (AC-FR060-02)

#### Scenario: Nhận trả một phần và race

- **WHEN** Lô còn 4, nhận 3, sau đó hai request tranh phần 1 và retry.
- **THEN** Phần 1 vẫn chờ tới khi đối soát. Tổng phiếu không vượt; cùng key trả cũ. Không tăng tồn lặp. (AC-FR060-03)

#### Scenario: Chứng cứ hàng không nhập hoặc không thu hồi

- **WHEN** Nhận phần hỏng bằng phiếu và thử đóng với lượng không thể thu hồi có/thiếu chứng cứ.
- **THEN** Chỉ phần đủ điều kiện tăng tồn. Phần còn ngoài chỉ được tất toán trong CLOSED_SHORT hợp lệ. Không phiếu giả. (AC-FR060-04)

### Requirement: Bounded recovery and short closure

FulfillOps SHALL đáp ứng FR-061 theo BR-060 trong SPEC-007 v0.3.

#### Scenario: Cấu hình giới hạn và mốc đếm

- **WHEN** Mặc định 2, thử cấu hình ngoài 0–10. Tạo, hủy một lô HELD rồi duyệt/xuất lại.
- **THEN** Hủy trước xuất không tính. Lần xuất hợp lệ ghi số 1. Lượng đã issue/đã giao không đổi khi chỉnh cấu hình. (AC-FR061-01)

#### Scenario: Giới hạn theo gốc và cạnh tranh

- **WHEN** Cùng gốc có các phiếu và lô con cũ; duyệt đồng thời, thử vượt số dư/cap, hủy/đổi mã của lô đã xuất.
- **THEN** Không có hai lô con mở từ một gốc. Đếm distinct con đã xuất giữ nguyên khi đổi mã. Lô mới không vượt lượng trả đủ và số còn thiếu. (AC-FR061-02)

#### Scenario: Từ chối đóng khi dữ liệu chưa khép

- **WHEN** Còn task/lô ở điểm xuất/đang giao hoặc phần ngoài kho thiếu chứng cứ; thử version cũ và role sai.
- **THEN** Không ghi outcome, tồn, audit đóng hoặc delivered. Response chỉ tình trạng cần xử lý. (AC-FR061-03)

#### Scenario: Đóng thiếu và ghi bằng chứng

- **WHEN** Sau đối soát, gửi lý do/evidence và lượng không thu hồi theo từng lô; thử ghi sai quantity, replay và thao tác sau đóng.
- **THEN** Orders ghi CLOSED_SHORT và audit số thiếu theo dòng, giữ nguyên Order.status, delivered và tồn; không tính giao đủ. Lỗi không ghi dở. (AC-FR061-04)
