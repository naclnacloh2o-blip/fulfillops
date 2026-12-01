# Danh mục Test Case · Đối tác giao hàng giả lập

**CR-001 v0.3 · Planned.** Giữ ID/ánh xạ tại d1d7d72. [RTM và Gate](../specs/carrier-demo-traceability.md) · [Fixture hai kho](../business/carrier-demo.md#fixture-dùng-chung).

Ca kiểm quyền gọi trực tiếp API. Ca cạnh tranh dùng ít nhất hai kết nối PostgreSQL. Kiểm chứng liệu các bản ghi nguồn, số dư, movement và audit đổi/giữ nguyên theo hậu điều kiện. Không thay các báo cáo và test của ba Sprint.

### `TC-103` — Bootstrap và Admin cuối

- **AC:** `AC-FR050-01`.
- **Thao tác:** Thử DB sạch và DB có tài khoản lịch sử, bootstrap local hai lần; hai Admin tranh khóa/hạ role lẫn nhau.
- **Kỳ vọng:** Chỉ bootstrap một lần, còn ít nhất một Admin active. Hash/audit không lộ secret. Không cấp DRIVER vận hành.

### `TC-104` — Tra và quản tài khoản

- **AC:** `AC-FR050-01`.
- **Thao tác:** Admin list/search/filter/page, tạo/sửa role và thử gọi trực tiếp bằng hai role khác.
- **Kỳ vọng:** Projection theo quyền, dữ liệu bí mật ẩn, filter/sort ổn định, role sai 403, quyền gán kho vẫn thuộc Coordinator.

### `TC-105` — Validation và cạnh tranh tài khoản

- **AC:** `AC-FR050-01`.
- **Thao tác:** Tên trùng, role sai, hard delete và hai PATCH cùng version.
- **Kỳ vọng:** Lỗi không để side effect, một ghi hợp lệ thắng, audit giữ nguồn.

### `TC-106` — Khóa, mở khóa và thu hồi phiên

- **AC:** `AC-FR050-02`.
- **Thao tác:** Khóa khi còn phiên; mở khóa; đổi role và thử dùng cookie cũ, cả race cập nhật.
- **Kỳ vọng:** Phiên cũ vô hiệu; mở khóa đăng nhập mới. Cập nhật role, revoke và audit nguyên tử.

### `TC-107` — Tiếp quản công việc trong kho

- **AC:** `AC-FR050-02`.
- **Thao tác:** Khóa staff đang xử lý task; Coordinator gán người cùng/sai kho và thử đổi role trước/sau khi gán.
- **Kỳ vọng:** Người cũ không thao tác. Người đủ quyền nhận task ở ASSIGNED, giữ reservation và lịch sử.

### `TC-108` — Danh mục đối tác

- **AC:** `AC-FR051-01`.
- **Thao tác:** Admin tìm code/name, lọc active, kiểm phân trang, thử API từ role khác.
- **Kỳ vọng:** Thống nhất query/projection và quyền Admin.

### `TC-109` — Ràng buộc Carrier

- **AC:** `AC-FR051-01`.
- **Thao tác:** Tạo mã trùng/cạnh tranh, sửa cùng version hoặc nhập limit sai.
- **Kỳ vọng:** Chỉ phiên bản đúng được ghi. Giới hạn sai bị chặn, không mất lịch sử hay ghi audit dở.

### `TC-110` — Ngừng hoạt động không phá lịch sử

- **AC:** `AC-FR051-02`.
- **Thao tác:** Admin tắt Carrier khi có DRAFT và HANDED_OVER, sau đó thử create/đổi/bàn giao/kết quả.
- **Kỳ vọng:** Chặn việc mới/bàn giao chưa commit; kết quả và hoàn hàng của lô đã nhận vẫn hoạt động.

### `TC-111` — Tạo cho lô đã xuất

- **AC:** `AC-FR052-01`.
- **Thao tác:** Tạo cho ISSUED và thử lô HELD, đã dispatch legacy hoặc đã đóng thiếu.
- **Kỳ vọng:** Chỉ đủ điều kiện có mã DEMO + một chỗ. Tồn giữ nguyên.

### `TC-112` — Tạo cạnh tranh và idempotency

- **AC:** `AC-FR052-01`.
- **Thao tác:** Hai request trên một lô với khóa giống/khác, cùng/khác payload.
- **Kỳ vọng:** Một shipment hợp lệ, đúng một chỗ, một event/audit tạo. Replay cùng dữ liệu trả cùng ID.

### `TC-113` — Tra mã và lịch sử

- **AC:** `AC-FR052-01`.
- **Thao tác:** Coordinator tra list/detail theo từ khóa, Carrier/kho/đơn/trạng thái/hạn, thử phân trang/rỗng và quyền sai.
- **Kỳ vọng:** Sort/filter/projection đúng, không trường nhạy cảm. Trip chỉ đọc ở màn lịch sử.

### `TC-114` — Đổi hoặc hủy nháp

- **AC:** `AC-FR052-02`.
- **Thao tác:** Đổi Carrier/ngày DRAFT, thử đích đầy/sai version, rồi hủy; thử đổi/hủy sau nhận.
- **Kỳ vọng:** Đổi chỗ nguyên tử, đích lỗi giữ chỗ ban đầu, hủy nháp giải phóng, sau bàn giao bị chặn. Không đổi tồn.

### `TC-115` — Nhận đủ nguyên lô

- **AC:** `AC-FR053-01`.
- **Thao tác:** Coordinator bàn giao đủ ở đúng ngày, kiểm thời điểm/chứng cứ, retry dùng version cũ.
- **Kỳ vọng:** Chuyển HANDED_OVER, hàng thuộc Carrier, chỗ đã dùng vẫn tính. Tồn và dòng lô giữ nguyên.

### `TC-116` — Ghi nhận sai lệch

- **AC:** `AC-FR053-02`.
- **Thao tác:** Thử lượng thiếu/thừa/dòng lạ và ghi lý do từ chối kèm số kiểm đếm.
- **Kỳ vọng:** Không bàn giao một phần. DRAFT, chỗ và tồn giữ nguyên, audit có lý do.

### `TC-117` — Bàn giao cạnh tranh

- **AC:** `AC-FR053-02`.
- **Thao tác:** Tắt Carrier cùng lúc với handover và phát lỗi audit giữa transaction.
- **Kỳ vọng:** Thứ tự commit quyết định kết quả. Không có bàn giao thiếu chứng cứ hoặc custody đã đổi khi rollback.

### `TC-118` — Kịch bản local xác định

- **AC:** `AC-FR054-01`.
- **Thao tác:** Áp dụng FULL/PARTIAL/FAILED/DEMO_SPLIT_A với fixture phù hợp, thử fixture không khớp và PARTIAL khi mọi dòng chỉ có lượng 1.
- **Kỳ vọng:** Service sinh số và lý do cố định, không có I/O ra hãng thật. Fixture sai giữ HANDED_OVER.

### `TC-119` — Replay và chuyển trạng thái kết quả

- **AC:** `AC-FR054-01`.
- **Thao tác:** Thử result từ DRAFT/CANCELLED, song song từ HANDED_OVER, cùng key đúng/sai payload.
- **Kỳ vọng:** Chỉ một terminal result. Replay đúng trả cũ, key sai hoặc state sai không ghi dở. Không có bước start.

### `TC-120` — Kết quả toàn bộ dòng

- **AC:** `AC-FR054-01`.
- **Thao tác:** Thử output nội bộ thiếu/trùng dòng, vượt số, FULL/FAILED sai lượng, PARTIAL/FAILED thiếu lý do và lỗi audit.
- **Kỳ vọng:** Attempt, lines, trạng thái và audit nguyên tử. Batch hợp lệ đủ từng dòng, batch sai rollback.

### `TC-121` — Đơn hai kho và tồn

- **AC:** `AC-FR054-02`.
- **Thao tác:** Đọc tiến độ/tồn qua issue, tạo mã, bàn giao, kết quả A/B, thực nhận và lần giao lại.
- **Kỳ vọng:** Sau lần đầu X6/Y2, thiếu X4/Y2. Sau giao lại X10/Y4 mới đủ. Issue trừ một lần/lô, chỉ thực nhận đủ điều kiện làm tăng tồn.

### `TC-122` — Demo offline và nguồn dữ liệu

- **AC:** `AC-FR054-03`.
- **Thao tác:** Dùng DB/tài khoản demo, chặn egress, chạy từ Orders đến giao thiếu/thất bại, hoàn và giao lại qua Chromium.
- **Kỳ vọng:** Nhãn giả lập, actor và DEMO_SERVICE rõ. Không gọi ngoài, tiến độ đúng, tín hiệu dự kiến đứng riêng khỏi tồn.

### `TC-123` — Nhận trả và quyền ghi tồn

- **AC:** `AC-FR055-01`.
- **Thao tác:** Staff đúng/sai kho, Coordinator thử ghi; Staff đúng kho gửi phiếu hai lượng.
- **Kỳ vọng:** Chỉ đúng kho ghi được, phiếu gắn attempt, eligible tạo movement RETURN, phần còn lại không nhập.

### `TC-124` — Nhận trả idempotency và race

- **AC:** `AC-FR055-01`.
- **Thao tác:** Một phần chưa về, hai request cạnh tranh; retry đúng, khác payload và lỗi giữa ghi phiếu/movement.
- **Kỳ vọng:** Vượt outstanding không commit. Chỉ một lần movement, lỗi rollback toàn phần.

### `TC-125` — Giao lại từ lượng thực trả

- **AC:** `AC-FR055-02`.
- **Thao tác:** Duyệt lô con sau khi đã đối soát lô trước. Thử dùng phiếu thiếu, sai kho, lượng vượt và lô vượt cap.
- **Kỳ vọng:** Lô trỏ gốc, HELD có giữ và task. Chỉ issue mới tính lượt, cần vận đơn mới; không dùng lại số lượng.

### `TC-126` — Cạnh tranh duyệt giao lại

- **AC:** `AC-FR055-02`.
- **Thao tác:** Hai lệnh duyệt cùng gốc, rồi hủy lô HELD thắng và duyệt lại.
- **Kỳ vọng:** Một lô con đang xử lý; hủy nhả giữ và dùng lại số chưa tiêu thụ. Các dữ liệu commit cùng owner command.

### `TC-127` — Cảnh báo đọc và owner command

- **AC:** `AC-FR055-03`.
- **Thao tác:** Coordinator xem thiếu hàng, hai loại quá hạn và phần lỗi chưa xử lý. Gọi nhận trả (đúng vai trò), giao lại/đóng thiếu. Thử lỗi owner.
- **Kỳ vọng:** Cờ tính từ nguồn, không ghi trạng thái giả. Control chỉ gọi owner, rollback source/audit khi lỗi. Không thêm bảng đề xuất/scheduler mới.

### `TC-128` — Nâng cấp giữ dữ liệu

- **AC:** `AC-FR056-01`.
- **Thao tác:** So sánh DB baseline với DB nâng cấp sau đối soát, gồm Trip, attempt, receipt, kỳ hạn null, audit và số tồn.
- **Kỳ vọng:** Giữ ID/quan hệ/lượng/số dư, lịch sử Coordinator đọc đúng, trường thiếu vẫn chưa biết.

### `TC-129` — Preflight chuyến chưa đi

- **AC:** `AC-FR056-02`.
- **Thao tác:** DB có Trip DRAFT/READY. Thử bật bản mới, đối chiếu điểm xuất và hủy bằng bản cũ, kiểm lại.
- **Kỳ vọng:** Preflight chặn khi còn chuyến mở. Hủy đúng thẩm quyền, giữ tồn/log, lô chưa dispatch mới được xét luồng Carrier sau chuyển.

### `TC-130` — Preflight chuyến đang đi và phần ngoài kho

- **AC:** `AC-FR056-02`.
- **Thao tác:** DB có IN_TRANSIT hoặc Trip terminal còn hàng ngoài kho. Hoàn tất/đối soát bằng bản hiện hành trước khi chuyển.
- **Kỳ vọng:** Không mở hai writer. Sau khi có chứng cứ và kiểm đủ dữ liệu mới đạt điều kiện. Nếu chưa xử lý được, giữ trạng thái chờ.

### `TC-131` — DB sạch và quyền sau chuyển

- **AC:** `AC-FR056-03`.
- **Thao tác:** Migrate sạch, seed demo, thử đăng nhập/cấp DRIVER và gọi trực tiếp writer Trip/Vehicle/Driver.
- **Kỳ vọng:** Ba role hoạt động, đường legacy ghi bị chặn, không cần marker runtime, seed chạy lặp được.

### `TC-132` — Hồi quy và demo sau chuyển

- **AC:** `AC-FR056-03`.
- **Thao tác:** Chạy baseline regression trên revision phù hợp; chạy regression nền và Chromium offline ở DB sạch và DB nâng cấp đủ điều kiện.
- **Kỳ vọng:** Catalog/Orders/CSV/availability/hold/issue/return còn đúng. Luồng Carrier đạt, hồ sơ lịch sử chỉ đọc, không PASS nếu thiếu kết quả.

## Bằng chứng bắt buộc khi thực thi

- Gate D: DB sạch/nâng cấp, preflight chuyến mở, seed và dữ liệu trước/sau.
- Gate E: quyền, cạnh tranh, hậu kiểm tồn, regression các luồng nền và demo offline. Xem thêm [TC-133–140](carrier-demo-capacity-deadlines-cases.md) và [TC-141–152](carrier-demo-quantities-recovery-cases.md).
- Gate F: ghi lệnh, môi trường, SHA, kết quả và liên kết test/PR; demo và phản biện từ một luồng. Chưa chạy thì giữ Planned.
