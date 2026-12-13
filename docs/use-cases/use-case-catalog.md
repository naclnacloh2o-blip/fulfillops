# Danh mục và đặc tả Use Case Sprint 1 — Điều phối thực hiện đơn hàng

- **Document ID:** `UC-CAT-001`
- **Version:** `3.0`
- **Status:** Baseline Sprint 1
- **Decision source:** `BIZ-DEC-001`

## 1. Danh mục

| UC ID | Tên | Actor chính | Business Problem | Feature | Spec |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `UC-001` | Đăng nhập và khởi tạo phiên | Ba vai trò nội bộ | `BP-005`, `BP-006` | `FEAT-001` | `SPEC-001` |
| `UC-002` | Xem phiên hiện tại và đăng xuất | Ba vai trò nội bộ | `BP-005` | `FEAT-001` | `SPEC-001` |
| `UC-003` | Xem và tìm kiếm sản phẩm, kho | `COORDINATOR`, `WAREHOUSE_STAFF` | `BP-002`, `BP-005` | `FEAT-002` | `SPEC-002` |
| `UC-004` | Tạo, cập nhật và ngừng hoạt động catalog | `COORDINATOR` | `BP-002`, `BP-006` | `FEAT-002` | `SPEC-002` |
| `UC-005` | Xem, điều chỉnh và đối soát tồn kho | `COORDINATOR`, `WAREHOUSE_STAFF` | `BP-001`, `BP-006` | `FEAT-003` | `SPEC-002` |
| `UC-006` | Tạo đơn thủ công | `COORDINATOR` | `BP-002`, `BP-006` | `FEAT-004` | `SPEC-003` |
| `UC-007` | Nhập đơn nguyên tử từ CSV | `COORDINATOR` | `BP-003`, `BP-002` | `FEAT-005` | `SPEC-003` |
| `UC-008` | Xem, tìm và truy vết đơn theo vai trò | Ba vai trò nội bộ | `BP-005`, `BP-006` | `FEAT-004`, `FEAT-005` | `SPEC-003` |
| `UC-009` | Cập nhật đơn | `COORDINATOR` | `BP-002`, `BP-006` | `FEAT-004` | `SPEC-003` |
| `UC-010` | Xác nhận đơn | `COORDINATOR` | `BP-006` | `FEAT-004` | `SPEC-003` |
| `UC-011` | Hủy đơn | `COORDINATOR` | `BP-006` | `FEAT-004` | `SPEC-003` |
| `UC-012` | Kiểm tra khả năng đáp ứng theo kho | `COORDINATOR`, `WAREHOUSE_STAFF` | `BP-004`, `BP-001` | `FEAT-006` | `SPEC-003` |

Ba vai trò nội bộ là `COORDINATOR`, `WAREHOUSE_STAFF`, `DRIVER`. Mọi request ghi đã xác thực còn phải qua Origin và CSRF theo `BR-001`.

## 2. Đặc tả đầy đủ

### `UC-001` — Đăng nhập và khởi tạo phiên

- **Actor:** Người dùng nội bộ thuộc một trong ba vai trò.
- **Goal:** Xác thực và nhận phiên server-side cố định 8 giờ.
- **Trigger:** `POST /api/auth/login` với JSON username/password.
- **Preconditions:** Tài khoản đã được cấp; request từ Origin trong allowlist.
- **Main Flow:** Chuẩn hóa username; xác minh mật khẩu; trong một transaction tạo session chỉ lưu hash token, lưu IP direct peer và User-Agent đã giới hạn, cập nhật `last_login_at`; đặt session cookie HttpOnly và CSRF cookie; trả user và thời điểm hết hạn.
- **Alternative Flow:** Một tài khoản đăng nhập ở nhiều trình duyệt thì tạo các phiên độc lập.
- **Exception Flow:** Sai Origin `400`; body sai `415/422`; user không tồn tại, sai mật khẩu hoặc inactive cùng trả `401 INVALID_CREDENTIALS`; transaction lỗi thì không để lại session hoặc cập nhật `last_login_at` một phần.
- **Postconditions:** Có một phiên độc lập hết hạn sau 8 giờ; raw token, mật khẩu và secret không xuất hiện trong DB/log/response.
- **Related:** `BR-001`, `BR-002`, `BR-008`, `DEC-009`, `FEAT-001-US-01`.

### `UC-002` — Xem phiên hiện tại và đăng xuất

- **Actor:** Người dùng nội bộ đã đăng nhập.
- **Goal:** Khôi phục workspace đúng vai trò và chủ động kết thúc phiên hiện tại.
- **Trigger:** `GET /api/auth/me` hoặc `POST /api/auth/logout`.
- **Preconditions:** Session cookie còn hạn, chưa revoked; logout có Origin/CSRF hợp lệ.
- **Main Flow:** `/me` xác thực hash token và trả ID/username/role/thời điểm hết hạn; `/logout` đánh dấu đúng session là revoked và xóa hai cookie.
- **Alternative Flow:** Nếu CSRF cookie thiếu hoặc hết hiệu lực nhưng session hợp lệ, `/me` cấp lại cookie gắn với session.
- **Exception Flow:** Session thiếu/hết hạn/revoked/user inactive trả `401`; logout sai Origin/CSRF trả `403` và không revoke.
- **Postconditions:** `/me` không làm gia hạn hoặc cập nhật `last_used_at`; logout chỉ vô hiệu phiên hiện tại, phiên khác giữ nguyên.
- **Related:** `BR-001`, `BR-008`, `FEAT-001-US-02`.

### `UC-003` — Xem và tìm kiếm sản phẩm, kho

- **Actor:** `COORDINATOR`, `WAREHOUSE_STAFF`.
- **Goal:** Tra cứu catalog chuẩn dùng chung cho đơn và tồn.
- **Trigger:** GET Product/Warehouse hoặc mở trang catalog.
- **Preconditions:** Session hợp lệ; actor có quyền đọc catalog.
- **Main Flow:** Validate filter/phân trang; truy vấn cả active/inactive theo mặc định; sắp xếp ổn định; trả dữ liệu và pagination; UI hiển thị loading, empty, error và trạng thái active.
- **Alternative Flow:** Lọc `active`, tìm theo mã/tên, chuyển trang hoặc mở chi tiết.
- **Exception Flow:** UUID/query sai trả `400`; không thấy chi tiết trả `404`; `DRIVER` trả `403`.
- **Postconditions:** Không thay đổi dữ liệu.
- **Related:** `BR-002`, `BR-003`, `BR-008`, `FEAT-002-US-03`.

### `UC-004` — Tạo, cập nhật và ngừng hoạt động catalog

- **Actor:** `COORDINATOR`.
- **Goal:** Duy trì sản phẩm/kho hợp lệ mà không phá lịch sử.
- **Trigger:** `POST` hoặc `PATCH` Product/Warehouse từ giao diện quản lý.
- **Preconditions:** Session Coordinator; body JSON hợp lệ.
- **Main Flow:** Chuẩn hóa mã; validate tên, đơn vị, giá, khối lượng hoặc địa chỉ; ghi dữ liệu; cho phép PATCH `active=false`; trả record mới.
- **Alternative Flow:** Sửa thông tin nhưng giữ mã; kích hoạt lại đối tượng nếu dữ liệu hợp lệ.
- **Exception Flow:** Mã trùng `409`; field/giá/unit/weight/address sai `422`; role khác `403`; không thấy ID `404`.
- **Postconditions:** Không có endpoint xóa cứng; dữ liệu lịch sử vẫn tham chiếu được; đối tượng inactive không dùng cho thao tác mới.
- **Related:** `BR-002`..`BR-004`, `BR-008`, `FEAT-002-US-01`, `FEAT-002-US-02`.

### `UC-005` — Xem, điều chỉnh và đối soát tồn kho

- **Actor:** `COORDINATOR` đọc/ghi/đối soát; `WAREHOUSE_STAFF` chỉ đọc.
- **Goal:** Phân biệt `KNOWN(0)` với `UNKNOWN`, cập nhật không mất dữ liệu và xem sổ cái.
- **Trigger:** GET Inventory, PUT một cặp kho–sản phẩm, hoặc GET `/movements`.
- **Preconditions:** Warehouse và Product tồn tại; thao tác ghi chỉ cho Coordinator.
- **Main Flow:** Đọc trả quantity/version hoặc `UNKNOWN`; khi ghi, khóa Warehouse/Product, kiểm tra active; cặp mới nhận `expected_version` bỏ trống hoặc `0`, cặp có sẵn bắt buộc khớp version; cập nhật quantity, tăng version, lưu actor/reason và ghi movement trong cùng transaction; Coordinator xem movement có phân trang.
- **Alternative Flow:** Ghi quantity `0` là tồn đã biết; đọc danh sách không lọc trả các record hiện có.
- **Exception Flow:** Quantity/version/reason sai `422`; thiếu expected version ở record có sẵn hoặc lệch version `409 CONCURRENT_UPDATE`; inactive `422`; Warehouse Staff ghi hoặc đọc ledger `403`; ghi movement lỗi thì rollback tồn.
- **Postconditions:** Quantity/version mới và movement cuối cùng nhất quán; mọi lần ghi có actor; không tạo reservation.
- **Related:** `BR-004`, `BR-005`, `BR-008`, `BR-012`, `BR-013`, `DEC-003`, `DEC-006`, `FEAT-003-US-01`..`03`.

### `UC-006` — Tạo đơn thủ công

- **Actor:** `COORDINATOR`.
- **Goal:** Ghi nhận nhu cầu giao hàng hợp lệ ở `DRAFT` cùng snapshot lịch sử.
- **Trigger:** `POST /api/orders`; có thể gọi suggest-code trước.
- **Preconditions:** Có ít nhất một Product active; session/Origin/CSRF hợp lệ.
- **Main Flow:** Validate đầu đơn và `1..1000` item; khóa Product theo ID; tái kiểm tra tồn tại/active; chụp 5 trường snapshot; tính và lưu `item_type_count`, `order_total_vnd`; đặt `source=MANUAL`, actor, version; ghi `ORDER_CREATED`; commit và trả coordinator projection.
- **Alternative Flow:** Người dùng nhập mã riêng hợp lệ hoặc dùng mã được gợi ý.
- **Exception Flow:** Product không thấy `404`, inactive/trùng item `422`, order code trùng `409`; audit/DB lỗi rollback toàn bộ.
- **Postconditions:** Một đơn `DRAFT` có items, derived fields và AuditLog khớp nhau.
- **Related:** `BR-002`..`BR-004`, `BR-006`, `BR-009`, `BR-012`..`BR-014`, `FEAT-004-US-01`.

### `UC-007` — Nhập đơn nguyên tử từ CSV

- **Actor:** `COORDINATOR`.
- **Goal:** Nhập hàng loạt đơn nháp và tìm lại chính xác theo một batch.
- **Trigger:** `POST /api/order-imports/csv` với đúng một file.
- **Preconditions:** Session/Origin/CSRF hợp lệ; file <= 5 MiB.
- **Main Flow:** Parse UTF-8/BOM và 5 cột; validate tối đa 5.000 record logic; gom theo order code; kiểm tra đầu đơn/item/catalog/mã đã tồn tại; sinh batch UUID; trong một transaction khóa catalog, tạo mọi đơn/items cùng batch, derived fields và một AuditLog batch; trả số đơn/dòng/batch; UI điều hướng tới danh sách lọc batch.
- **Alternative Flow:** Header được phép đổi thứ tự; field quoted được phép xuống dòng.
- **Exception Flow:** Media/encoding/kích thước `400/413/415`; validation hoặc mã trùng trả tối đa 100 detail có tổng/cờ cắt; dòng sai độ rộng trả `400` kèm row; lỗi DB bất ngờ `500`; mọi lỗi ghi 0 đơn/item/audit batch.
- **Postconditions:** Hoặc toàn bộ file tạo thành đơn `DRAFT` với cùng `import_batch_id`, hoặc DB không đổi.
- **Related:** `BR-002`, `BR-004`, `BR-006`, `BR-009`, `BR-011`..`BR-014`, `DEC-004`, `DEC-005`, `FEAT-005-US-01`.

### `UC-008` — Xem, tìm và truy vết đơn theo vai trò

- **Actor:** Cả ba vai trò; chỉ Coordinator đọc audit và lọc batch.
- **Goal:** Tìm đúng đơn, xem dữ liệu cần cho nhiệm vụ và đối soát lịch sử được phép.
- **Trigger:** GET list/detail, `GET /api/orders/:id/audit`, hoặc mở UI đơn.
- **Preconditions:** Session hợp lệ.
- **Main Flow:** Validate page/status/q; Coordinator có thêm `import_batch_id`; list đọc derived summary; detail đọc snapshot; projection theo role; Coordinator detail nhận version/source/batch/actors/cancel reason; audit trả sự kiện theo thời gian có phân trang.
- **Alternative Flow:** Tìm theo mã/người nhận, lọc trạng thái, lọc batch sau import, mở detail hoặc lịch sử.
- **Exception Flow:** Query/UUID sai `400`; không thấy `404`; role hạn chế đọc batch/audit `403`; projection không được chứa trường nhạy cảm.
- **Postconditions:** Không thay đổi đơn, tồn hoặc audit.
- **Related:** `BR-008`, `BR-009`, `BR-012`, `BR-014`, `DEC-005`, `DEC-006`, `DEC-010`, `DEC-011`, `FEAT-004-US-03`, `FEAT-004-US-04`.

### `UC-009` — Cập nhật đơn

- **Actor:** `COORDINATOR`.
- **Goal:** Sửa nội dung đơn nháp và cập nhật liên hệ giao sau xác nhận trước vận đơn đầu tiên (hoặc Trip nội bộ), không làm mất snapshot hoặc ghi đè thay đổi mới.
- **Trigger:** `PATCH /api/orders/:id`.
- **Preconditions:** Đơn `DRAFT` hoặc `CONFIRMED`; UI đã đọc version hiện tại. Đơn xác nhận chưa từng có vận đơn/Trip nếu sửa liên hệ.
- **Main Flow:** Validate body và expected version; khóa Order; kiểm tra version/state. Với DRAFT, diff item theo Product, giữ ID/snapshot của dòng cũ, chụp snapshot cho dòng mới, áp dụng rule inactive, tính/lưu derived fields. Với CONFIRMED, chỉ nhận phone/address và kiểm tra lịch sử vận đơn/Trip. Ghi actor/version và AuditLog before/after; commit.
- **Alternative Flow:** API cho phép bỏ `expected_version` để tương thích client cũ; UI Sprint 1 luôn gửi version. Giảm/giữ/bỏ dòng inactive được phép.
- **Exception Flow:** Cancelled hoặc version lệch `409`; trường ngoài phone/address sau xác nhận hoặc đã có vận đơn/Trip trả `409 ORDER_FULFILLMENT_LOCKED`; thêm/tăng Product inactive trong DRAFT trả `422`; product không thấy `404`; audit lỗi rollback.
- **Postconditions:** Trạng thái giữ nguyên; version tăng; list/detail/audit phản ánh bản mới; availability lần trước không phải reservation và UI phải tính lại.
- **Related:** `BR-004`, `BR-007`, `BR-009`, `BR-012`..`BR-014`, `DEC-001`, `DEC-011`, `DEC-014`, `FEAT-004-US-02`, `AC-QD01-01`.

### `UC-010` — Xác nhận đơn

- **Actor:** `COORDINATOR`.
- **Goal:** Xác nhận dữ liệu đơn để xử lý tiếp mà không giả lập phân bổ.
- **Trigger:** `POST /api/orders/:id/confirm`.
- **Preconditions:** Đơn tồn tại, `DRAFT`, có item hợp lệ.
- **Main Flow:** Khóa Order; kiểm tra state; đặt `CONFIRMED`, thời gian và actor; tăng version; ghi audit; commit và trả detail.
- **Alternative Flow:** Đơn đang shortage/unknown vẫn xác nhận được vì Sprint 1 chỉ hỗ trợ quyết định, chưa giữ hàng.
- **Exception Flow:** Hai request đồng thời chỉ một request thành công; request còn lại hoặc state khác trả `409`; đơn không đủ điều kiện `422`; audit lỗi rollback.
- **Postconditions:** Đơn `CONFIRMED`, tồn kho không đổi, có actor/timestamp/AuditLog.
- **Related:** `BR-007`, `BR-010`, `BR-012`, `BR-013`, `FEAT-004-US-02`.

### `UC-011` — Hủy đơn

- **Actor:** `COORDINATOR`.
- **Goal:** Kết thúc xử lý đơn và lưu được người/lý do hủy.
- **Trigger:** `POST /api/orders/:id/cancel` với JSON `{ reason? }`.
- **Preconditions:** Đơn `DRAFT` hoặc `CONFIRMED`.
- **Main Flow:** Validate reason <= 500; khóa Order; đặt `CANCELLED`, thời gian, actor, reason; tăng version; ghi AuditLog; commit; UI hiển thị thông tin hủy.
- **Alternative Flow:** Reason có thể bỏ trống khi chưa có chính sách bắt buộc; audit vẫn ghi actor và trạng thái.
- **Exception Flow:** Đơn đã cancelled trả `409`; body sai `422`; hai request đồng thời chỉ một thành công; audit lỗi rollback.
- **Postconditions:** Đơn chỉ đọc; không hoàn/trừ tồn; vẫn được availability tham khảo.
- **Related:** `BR-007`, `BR-012`, `BR-013`, `DEC-001`, `FEAT-004-US-02`.

### `UC-012` — Kiểm tra khả năng đáp ứng theo kho

- **Actor:** `COORDINATOR`, `WAREHOUSE_STAFF`.
- **Goal:** Biết từng kho active đủ, thiếu hay chưa có dữ liệu cho toàn bộ đơn.
- **Trigger:** `GET /api/orders/:id/availability`.
- **Preconditions:** Đơn tồn tại ở bất kỳ trạng thái nào.
- **Main Flow:** Đọc snapshot item; lấy kho active và Inventory; dùng `quantity` Sprint 1; tính từng dòng `ENOUGH/SHORTAGE/UNKNOWN`; kết luận kho ưu tiên `SHORTAGE`, rồi `UNKNOWN`; trả thời điểm tính và `reservation_created=false`.
- **Alternative Flow:** Với đơn cancelled, trả kết quả tham khảo hiện tại mà không khôi phục đơn.
- **Exception Flow:** Không thấy đơn `404`; Driver `403`; dữ liệu tồn thay đổi giữa hai lần gọi thì lần sau phản ánh dữ liệu mới.
- **Postconditions:** Không ghi bảng nào; `reserved_quantity` không tham gia công thức Sprint 1.
- **Related:** `BR-005`, `BR-008`, `BR-010`, `DEC-002`, `FEAT-006-US-01`.
