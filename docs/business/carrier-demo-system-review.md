# Rà soát nghiệp vụ toàn hệ thống cho CR-001

> Tài liệu này giữ bằng chứng rà soát runtime của CR-001 trước khi thu gọn. Các phương án triển khai v0.2 trong phần dưới dùng để truy lịch sử. Phạm vi hiện hành tại [CR-001 v0.3](../specs/carrier-demo-final-review.md).

- **Document ID:** `BIZ-REVIEW-CR001`
- **Baseline:** `721380eb66d00cf91a5d8cbe2f1df5d47af4cd03`
- **Trạng thái:** Final Specification Review, chưa triển khai
- **Phạm vi:** Auth, Catalog, Inventory, Orders, Fulfillment, Warehouse Operations, Transport và Control

Tài liệu này trả lời câu hỏi chức năng nào đã đủ rõ, chức năng nào còn thiếu để triển khai CR-001 và chức năng nào chỉ nên ghi nhận ngoài phạm vi. Nó không thay thế `SPEC-001..007`. Chi tiết thiết kế mới nằm tại [SPEC-007](../specs/SPEC-007-carrier-demo.md), [năng lực và thời hạn](../specs/carrier-demo-capacity-deadlines.md), [số lượng và xử lý sau giao](../specs/carrier-demo-quantities-recovery.md), cùng [ranh giới module](../specs/carrier-demo-boundaries.md).

Bằng chứng `runtime` dưới đây là ảnh chụp tại baseline. Tài liệu đặc tả là nguồn cho hành vi đích, còn source hiện hành chỉ chứng minh hành vi đang có hoặc khoảng trống cần xử lý. Đường dẫn dòng được ghi để người review kiểm tra lại trên đúng SHA, không được hiểu là bằng chứng đã triển khai CR-001.

## 1. Cách phân loại

| Trạng thái | Ý nghĩa |
| --- | --- |
| `Already Specified` | Có actor, điều kiện, hành vi, dữ liệu và AC đủ làm baseline hoặc dependency của CR-001. |
| `Missing` | Baseline có chức năng hoặc dữ liệu nhưng hợp đồng còn thiếu để triển khai/kiểm thử nhất quán. |
| `Proposed` | Bổ sung cần thiết cho yêu cầu đã duyệt, đang ở trạng thái Specified/Planned. |
| `Out of Scope` | Có giá trị tiềm năng nhưng không cần để nghiệm thu mô hình đối tác giả lập hiện tại. |

`Missing` không đồng nghĩa phải mở rộng ngay. Bổ sung chỉ được đưa vào khi bảo vệ quyền, số lượng, thời gian, custody, tính nhất quán hoặc khả năng nghiệm thu của luồng đã duyệt.

## 2. Kết luận theo module

| Module | Mục đích thực tế và actor | Trigger, tiền/hậu điều kiện chính | Kết luận và bằng chứng |
| --- | --- | --- | --- |
| Auth | Tạo phiên nội bộ, bảo vệ request ghi và giới hạn chức năng theo role. Mọi actor người dùng phụ thuộc Auth. | Login yêu cầu tài khoản active; request ghi qua Origin/CSRF; mỗi endpoint khai báo role. Lock/đổi role mới phải thu hồi phiên. | `Already Specified` cho login/session/guard tại [SPEC-001](../specs/SPEC-001-authentication-rbac.md). `Proposed` cho Admin, last-admin, session revocation và handoff tại `FR-050`. Runtime đọc User mỗi request ở `auth.service.ts`; guard deny-by-default ở `auth.guards.ts`. |
| Catalog | Cung cấp Product/Warehouse chuẩn cho đơn, tồn, phân bổ và kho. Coordinator ghi; Warehouse Staff đọc. | Mã chuẩn hóa/duy nhất; inactive chặn ghi mới nhưng giữ lịch sử. | `Already Specified` theo `SPEC-002`, `BR-002..004`. `Missing` optimistic version/audit nhất quán cho mutation catalog nếu đưa vào scope triển khai CR-001. Không cần đổi để đáp ứng carrier. |
| Inventory | Giữ on-hand, reserved và ledger. Coordinator điều chỉnh; nghiệp vụ kho ghi qua command sở hữu; Warehouse Staff đọc theo quyền. | Reserve/release/issue/return phải atomically cập nhật số dư, movement và audit. Result/handover không thay tồn. | `Already Specified` theo `SPEC-002/004/006`. `Proposed` tách owner command để Control không ghi trực tiếp. `Out of Scope` gồm quản lý vị trí kệ, lô hạn dùng và định giá tồn. |
| Orders | Chụp nhu cầu và snapshot thương mại; giữ `Order.status` cho tiếp nhận/hủy. Coordinator ghi; Warehouse Staff đọc projection. | DRAFT tạo/sửa/xác nhận; CONFIRMED làm đầu vào phân bổ; hủy trước issue theo hook. Tiến độ giao là projection riêng. | `Already Specified` theo `SPEC-003`. `Missing` quyền DRIVER trong runtime đang mở list/detail toàn cục tại `orders.controller.ts:224-249`, trong khi CR-001 yêu cầu dữ liệu chuyển tiếp theo Trip. `Proposed` deadline audit `FR-058` và projection số lượng `FR-059`. |
| Fulfillment | Chia OrderItem thành AllocationItem theo kho, giữ tồn và tạo task. Coordinator phê duyệt/gán; Warehouse Staff xử lý task được giao. | Order CONFIRMED, tổng phân bổ bằng nhu cầu, tồn ròng đủ. Issue trừ on-hand/reserved đúng một lần và tạo đầu vào vận chuyển. | `Already Specified` theo `SPEC-004`, `BR-020..024`. `Missing` list chỉ lọc `order_id`, chưa có pagination/status/warehouse contract cho màn điều hành lớn. `Proposed` recovery lineage và retry cap tại `FR-060..061`. |
| Warehouse Operations | Chứng minh hàng được soạn/xuất và hàng trả vật lý đủ điều kiện nhập tồn. | Task state/scope đúng; issue chỉ từ READY. Return yêu cầu đúng kho, đúng nguồn và quantity outstanding. | `Already Specified` cho task và receipt cơ bản. `Proposed` disposition đủ/không đủ nhập tồn và custody reconciliation tại `FR-060`. Kho chịu trách nhiệm lượng thực nhận; Coordinator chịu trách nhiệm xử lý phần chưa giải quyết. |
| Transport legacy | Giữ Trip/Driver/Vehicle và hoàn tất công việc lịch sử. Coordinator lập/sửa trước departure; assigned Driver thực hiện. | Sau cutover chặn tạo/start/reassign; DRAFT/READY hủy sau physical check; IN_TRANSIT drain trong phạm vi được gán. | `Already Specified` cho baseline tại `SPEC-005`; `Proposed` giới hạn chuyển tiếp tại `FR-056`. API Order chung cho DRIVER là `Missing/Blocking` phải đóng trong Bước 2. |
| Carrier Transport | Lưu đối tác, vận đơn, kế hoạch bàn giao, custody, event và kết quả giả lập. Admin quản danh mục; Coordinator vận hành; simulator phát output nội bộ. | Allocation ISSUED; đối tác active/accepting và còn capacity; reservation kế hoạch hợp lệ; handover nguyên lô; result theo từng line. | `Proposed` tại `FR-051..059`. Capacity `FR-057`, deadline `FR-058` và progress `FR-059` là phần bắt buộc của Final Review. Tối ưu tuyến/giá/xe hãng là `Out of Scope`. |
| Control | Phát hiện ngoại lệ, tạo đề xuất giải thích được, ghi quyết định và KPI. Coordinator xử lý; scheduler đánh giá rule. | Generate chỉ đọc snapshot. Approve phải revalidate rồi gọi owner command. Alert state không thay entity nguồn. | `Already Specified` về intent tại `SPEC-006`; `Missing` ở runtime vì `RecommendationsService` và `ReturnsService` ghi trực tiếp dữ liệu module khác. `Proposed` boundary ở tài liệu companion và contract tests. |

## 3. Rà soát chức năng quan trọng

| Chức năng | Vì sao cần | Actor / điều kiện | Luồng thay thế, từ chối và người chịu trách nhiệm | Trạng thái |
| --- | --- | --- | --- | --- |
| Đăng nhập và phiên | Truy actor thật cho mọi command/audit. | User active, credential hợp lệ, Origin hợp lệ. | Sai credential/expired/revoked trả lỗi Auth. Admin quản account, owner nghiệp vụ xử lý việc đang dở. | `Already Specified`; revoke-all là `Proposed`. |
| Quản trị account | Cấp đúng vai trò và kết thúc quyền cũ khi nhân sự thay đổi. | Admin, expected version; không làm mất Admin cuối. | Warehouse task phải handoff trước khi đổi khỏi role; Driver IN_TRANSIT đi exception route. Admin chịu trách nhiệm quyền, Coordinator tiếp quản việc. | `Proposed`, `FR-050`. |
| Product/Warehouse | Một nguồn mã và trạng thái dùng xuyên module. | Coordinator ghi, Staff đọc; code/name/address hợp lệ. | Inactive giữ lịch sử; dependency mới không được tự tạo catalog riêng. | `Already Specified`. |
| Đọc/điều chỉnh tồn | Ra quyết định allocation và đối soát vật lý. | Staff/Coordinator đọc; chỉ Coordinator hoặc owner command được ghi. | Unknown khác zero. Stale/below-reserved bị từ chối; Inventory owner chịu số dư/ledger. | `Already Specified`; owner refactor `Proposed`. |
| Tạo/CSV/xác nhận đơn | Chuyển yêu cầu khách thành snapshot có thể phân bổ. | Coordinator; Product active; file/payload hợp lệ. | CSV toàn bộ hoặc rollback. Code/SKU trùng, inactive hoặc state conflict bị từ chối. Orders chịu dữ liệu nhu cầu. | `Already Specified`. |
| Phân bổ và giữ | Ngăn hứa cùng hàng cho hai đơn. | Coordinator; Order CONFIRMED; full coverage và available đủ. | Nhiều kho hợp lệ. Thiếu hàng/stale/race rollback. Fulfillment + Inventory chịu trách nhiệm. | `Already Specified`. |
| Task và issue | Kiểm đếm trước khi hàng rời tồn. | Assigned Staff đúng kho; READY mới issue. | BLOCKED ghi lý do; Coordinator assign/resume/handoff. Kho chịu sai lệch vật lý, Coordinator xử lý kế hoạch. | `Already Specified`. |
| Chọn đối tác và plan | Tránh tạo vận đơn khi không có đơn vị hợp lệ hoặc vượt năng lực. | Coordinator; Carrier active/accepting, capacity theo ngày còn đủ. | Không có đối tác phù hợp trả lý do; Coordinator đổi ngày/đối tác hoặc xử lý ngoại lệ. | `Proposed`, `FR-057`. |
| Handover | Xác định chính xác thời điểm custody chuyển. | Coordinator; DRAFT, reservation còn hiệu lực, nhận đủ nguyên lô đúng Carrier/ngày đã giữ. Có thể ghi sự kiện trễ đã xảy ra mà vẫn giữ dấu quá hạn. | Sai lệch ghi rejection; không đổi custody/tồn. Coordinator và kho đối chiếu, Carrier chỉ là entity demo. | `Proposed`, `FR-053/057/058`. |
| Result và progress | Cho biết đã giao, thiếu, fail và nguồn giữ hàng ở mọi cấp. | Simulator output typed; Coordinator đọc. | Replay idempotent; output sai rollback; partial/failed không tự tăng tồn. | `Proposed`, `FR-054/059`. |
| Return và recovery | Chỉ đưa hàng vật lý đủ điều kiện về tồn và giới hạn retry. | Staff đúng kho xác nhận, Coordinator duyệt recovery. | Không đủ điều kiện nhập tồn ghi disposition riêng; hết retry hoặc không thể giao đủ chuyển close-short. | `Proposed`, `FR-060/061`. |
| Alert/recommendation/KPI | Buộc có người xử lý ngoại lệ và giải thích quyết định. | Scheduler/Coordinator; snapshot/version hợp lệ. | No feasible option không side effect. Approve stale rollback entity nguồn. Control chịu workflow, owner chịu invariant. | `Already Specified` về contract, owner dispatch `Proposed`. |

## 4. Danh sách, tìm kiếm và thống kê

| Bề mặt baseline / đề xuất | Từ khóa và kiểu so khớp | Filter / kết hợp | Sort / phân trang / rỗng | Quyền và đánh giá |
| --- | --- | --- | --- | --- |
| Admin User `GET /api/admin/users` | `q` substring, case-insensitive trên username/full_name | `role`, `active`, `warehouse_id` dùng AND | `created_at_desc` mặc định, `username_asc`, `updated_at_desc`; page 1, size 20, max 100; rỗng `items=[]` | Admin. `Proposed`, `FR-050`; password/session/token không xuất hiện trong response. |
| Product `GET /api/products` | `q` substring, case-insensitive trên code/name | `active` AND `q` | `product_code asc,id asc`; page 1, size 20, max 100; rỗng `items=[]` | Coordinator/Staff. `Already Specified` và implemented. |
| Warehouse `GET /api/warehouses` | `q` substring case-insensitive trên code/name/address | `active` AND `q` | `warehouse_code asc,id asc`; cùng pagination | Coordinator/Staff. `Already Specified` và implemented. |
| Inventory theo kho | `product_code` exact sau trim/lowercase | Một mã sản phẩm; thiếu record trả UNKNOWN | `product_code asc,id asc`; page/size như trên | Coordinator/Staff. `Already Specified`; không có free-text search. |
| Inventory movement | Không có keyword | Cố định warehouse + product từ path | `created_at desc,id desc`; page/size | Coordinator. `Already Specified`. |
| Order list | `q` substring case-insensitive. Coordinator tìm order_code/recipient_name; role khác chỉ order_code | `status`, `import_batch_id` (Coordinator-only) và `q` dùng AND | `created_at desc,id asc`; page 1, size 20, max 100 | Runtime còn DRIVER toàn cục. `Missing/Blocking`; CR-001 bỏ quyền đó. |
| Order audit | Không keyword | Entity Order + Allocation liên quan + import batch | `created_at desc,id asc`; pagination | Coordinator. `Already Specified`. |
| Fulfillment staff | `q` substring case-insensitive trên username/full_name | Active Warehouse Staff | `full_name,username,id asc`; không pagination | Coordinator. `Missing` pagination khi dữ liệu lớn; `Non-blocking` cho demo. |
| Fulfillment list | Không keyword | `order_id` tùy chọn; Staff bị service giới hạn kho | Sort theo projection hiện hành; không pagination | Coordinator/Staff. `Missing` contract filter/status/page; không mở rộng bắt buộc nếu màn carrier dùng API riêng. |
| Legacy Trip `GET /api/transport/trips` | Không có keyword | `status`, `warehouse_id`, `scheduled_from`, `scheduled_to` dùng AND. DRIVER còn được service giới hạn theo assigned user | `scheduled_start_at asc,id asc`, không pagination | Coordinator/Driver. `Already Specified` legacy; sau cutover chỉ history/drain và không mở rộng tìm kiếm. |
| Carrier / Shipment / Progress | Carrier tìm code/name. Shipment tìm tracking/order/carrier và filter state/date/overdue. | Filter dùng AND; scope Coordinator/Admin theo API contract | Sort xác định, phân trang theo từng hợp đồng, rỗng 200 | `Proposed`, `FR-051..059`; phải ghi lý do loại do active/accepting/capacity. |
| Alert `GET /api/control/alerts` | Không keyword | Runtime nhận `status`, `severity`, `rule_code`, `entity_type`, `entity_id` dùng AND | `last_detected_at desc,id asc`; page 1, size 20, max 100 | Coordinator. Baseline là `Already Specified`; `source_mode` và rule carrier là `Proposed`. |
| Recommendation | Không keyword | Baseline runtime có target_id/page/page_size; Spec đề xuất thêm type/status | `generated_at desc,id asc`; pagination | Coordinator. Contract mới phải thống nhất validator/client. `Missing` trong runtime, `Proposed` ở CR-001. |
| Dashboard `GET /api/control/dashboard` | Không keyword | Runtime chỉ nhận cửa sổ UTC `[from,to)`. Metric records lấy `code` từ path | Metric định nghĩa, numerator/denominator/drill-down; không pagination và denominator 0 trả null | Coordinator. Baseline là `Already Specified`; `source_mode` và số lượng/custody carrier là `Proposed`. |

API mới từ chối filter không liệt kê. API giữ tương thích dùng validator hiện hành và test hành vi cụ thể. Mọi list trả scope đã lọc tại server. UI ẩn control chỉ hỗ trợ người dùng và không thay thế kiểm tra quyền API/service.

### 4.1. Bằng chứng runtime trọng yếu

- Quyền Order hiện hành cho DRIVER nằm tại `backend/src/modules/orders/orders.controller.ts:224-249`. Service nhận role nhưng không nhận actor/trip, nên không thể scope theo Trip được gán.
- Product và Warehouse dùng substring không phân biệt hoa thường, sort theo code rồi ID và pagination tại `products.service.ts:28-40`, `warehouses.service.ts:21-34`.
- Fulfillment staff và allocation list chưa phân trang tại `fulfillment.service.ts:38-58,125-147`.
- Control trực tiếp ghi `WarehouseTask`, `Allocation`, `Inventory` và `InventoryMovement` tại `recommendations.service.ts:985-1011,1140-1218`. Return route trực tiếp tạo `ReturnReceipt` và ghi tồn/ledger tại `returns.service.ts:229-276`.
- Riêng Trip, baseline tài liệu đã ghi nhận overlap, nhưng runtime hiện hành gọi owner service tại `recommendations.service.ts:241-260`. Ghi `Trip`/`TripAllocation` nằm trong `transport.service.ts:1037-1106`. Bước 2 phải giữ ranh giới tốt này cho legacy active path và chặn writer deprecated theo cutover, không chuyển mutation ngược vào Control.

## 5. Điểm thiếu, mức độ và cách xử lý

| Mức | Vấn đề | Cách xử lý trong Spec |
| --- | --- | --- |
| `Blocking` | Chưa có capacity theo Carrier/ngày, reservation đồng thời và quy tắc khi hạ limit. | `FR-057`, `BR-056`, `TC-133..136`. |
| `Blocking` | Deadline bàn giao chưa có nguồn, actor, thay đổi và overdue contract; deadline giao mới chỉ ở Order. | `FR-058`, `BR-057`, `TC-137..140`. |
| `Blocking` | Progress chưa phân biệt gross lịch sử, current unresolved failed, custody, good/bad return và short closure. | `FR-059..061`, `BR-058..060`, `TC-141..152`. |
| `Blocking` | DRIVER đọc Order toàn cục, trái scope chuyển tiếp. | Bỏ role khỏi Order list/detail sau cutover; Trip projection tối thiểu và hồi quy `FR-056`. |
| `Blocking` | Baseline analysis ghi nhận Control chạm Transport/Fulfillment/Inventory. Runtime xác nhận direct table write với Allocation/Task/Inventory/Return, còn Trip đã dispatch qua Transport owner. | Chuẩn hóa owner-command cho mọi active path, giữ Trip dispatch hiện hành và thêm contract tests trong [ranh giới](../specs/carrier-demo-boundaries.md). |
| `Non-blocking` | Fulfillment list/staff thiếu pagination/filter phong phú. | Ghi rõ hạn chế. Chỉ mở rộng khi dữ liệu demo hoặc UI Bước 2 cần, với AC riêng. |
| `Non-blocking` | Catalog mutation chưa có optimistic version/audit đồng đều như nghiệp vụ giao. | Giữ regression hiện hành. Tạo change riêng nếu nhóm chọn production-hardening. |
| `Out of Scope` | Portal Carrier, tài khoản nhân viên hãng, GPS, tuyến, vehicle hãng, giá/cước/COD, hợp đồng/bồi thường, phân loại chất lượng chuyên sâu. | Không thêm entity/API trong Bước 2. Giữ lý do/ghi chú và close-short có audit ở mức cần thiết. |

## 6. Trách nhiệm khi sai sót hoặc thất thoát

| Mốc | Bên chịu trách nhiệm trong hệ thống | Bằng chứng cần giữ |
| --- | --- | --- |
| Trước issue | Kho và Fulfillment | Allocation/Task, reservation, discrepancy reason, actor/version. |
| Sau issue, trước handover | Doanh nghiệp tại điểm xuất, Coordinator chịu kế hoạch | Shipment DRAFT, capacity reservation, handover deadline, rejection/evidence. |
| Sau handover, trước giao/return | Carrier được chọn; Coordinator theo dõi | Handover event, carrier, lines, timestamp, source và overdue alert. |
| Sau kết quả partial/failed | Carrier giữ phần chưa trả; Coordinator sở hữu ngoại lệ | Attempt/result, unresolved quantity, custody, Alert/decision. |
| Khi kho nhận trả | Warehouse Staff chịu số thực nhận/disposition; Inventory chịu ledger | Receipt, quantity good/bad, movement cho phần đủ điều kiện, actor/time. |
| Khi hết retry hoặc mất/hỏng xác định | Coordinator quyết định kết thúc thiếu theo quyền | Close-short reason, per-item shortage, bằng chứng không còn active custody/work; không sửa delivered/tồn. |

## 7. Kết luận review

Các module nền có lý do nghiệp vụ và baseline đủ để tái sử dụng. Final Review không mở lại mô hình đơn, tồn hay kho. Những bổ sung bắt buộc tập trung vào capacity, deadline, quantity/custody, physical return disposition, retry limit, close-short và ranh giới owner-command. Bước 2 phải giữ các ca hồi quy của `SPEC-001..006` và chỉ đánh dấu `Passed` khi có kết quả trên SHA triển khai.
