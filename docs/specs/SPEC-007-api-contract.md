# SPEC-007 · Hợp đồng API đối tác giao hàng giả lập

- **Version:** `0.3` · Phạm vi thu gọn
- **Status:** v0.3 đã triển khai. Kết quả từng AC và giới hạn kiểm thử ghi trong RTM.
- **Nghiệp vụ SSOT:** [SPEC-007](SPEC-007-carrier-demo.md)
- **Hợp đồng phụ thuộc:** [SPEC-001](SPEC-001-authentication-rbac.md), [SPEC-004](SPEC-004-warehouse-fulfillment.md), [SPEC-005](SPEC-005-transport.md), [SPEC-006](SPEC-006-exceptions-control.md)

Hợp đồng này dành cho Bước 2. [Năng lực, thời hạn và bộ lọc](carrier-demo-capacity-deadlines.md) và [tiến độ, hàng hoàn, giao lại và kết thúc giao thiếu](carrier-demo-quantities-recovery.md) bổ sung payload, công thức và mã lỗi ở các đường được dẫn trong từng mục. Mọi route, type và mã lỗi mới chưa tồn tại ở baseline. Bản sau chuyển đổi chỉ đọc lịch sử Trip bằng quyền Coordinator.

## 1. Quy ước chung

- Prefix API là `/api`.
- Timestamps là ISO-8601 có timezone ở input và UTC ở response.
- ID là UUID. Quantity là integer an toàn không âm. Version là integer dương.
- Command nhận JSON, yêu cầu session cookie, Origin và CSRF theo `SPEC-001`.
- Create command có thể retry nhận header `Idempotency-Key`, từ 8 đến 100 ký tự ASCII. Canonical payload gồm body đã chuẩn hóa và target ID. Cùng scope, key và payload trả response cũ. Key cũ với payload khác trả `409 IDEMPOTENCY_CONFLICT`.
- Update và state command của một bản ghi nhận `expected_version`. Receipt/giao lại kiểm lại số lượng dưới khóa nghiệp vụ. Version cũ trả `409 CONCURRENT_UPDATE` và response không tự retry.
- List response là `{items,page,page_size,total}`. `page >= 1`, `1 <= page_size <= 100`, mặc định page 1 và page_size 20. Kết quả rỗng trả `200` với `items=[]` và `total=0`.
- Search trim khoảng trắng và match substring không phân biệt hoa thường. Nhiều filter kết hợp bằng AND.
- Default sort của list mới là `created_at desc, id asc`. Chỉ các trường sort được liệt kê mới hợp lệ.
- Error không lộ SQL, stack, password hash, token, session metadata, số điện thoại hoặc địa chỉ ngoài projection được cấp.
- Response CarrierShipment mới có `demo=true`. Frontend hiển thị nhãn “Vận chuyển giả lập” tại list, detail, command và progress.

### 1.1 Quyền

| Route group | ADMIN | COORDINATOR | WAREHOUSE_STAFF | DRIVER lịch sử |
| --- | --- | --- | --- | --- |
| `/api/admin/users`, `/api/admin/carriers` | Đọc và ghi | `403` | `403` | `403` |
| `/api/carrier-demo/*` | `403` mặc định | Đọc và ghi | `403` | `403` |
| `/api/control/returns` và `/api/control/returns/eligible` | `403` | `403` | Đọc eligible và ghi đúng kho | `403` |
| Giao lại và đóng thiếu theo BR-060 | `403` mặc định | Ghi | `403` | `403` |
| Lịch sử Trip | `403` | Chỉ đọc | `403` | Không có phiên vận hành |

Admin role không bao hàm quyền vận hành Coordinator hoặc Warehouse Staff. Nếu một người cần hai trách nhiệm, bản đầu yêu cầu hai tài khoản demo riêng để audit không mơ hồ.

## 2. Auth response và Admin User

### 2.1 Role và session

```ts
type UserRole = "ADMIN" | "COORDINATOR" | "WAREHOUSE_STAFF";

interface AuthResponse {
  user: {
    id: string;
    username: string;
    role: UserRole;
  };
  session_expires_at: string;
}
```

`GET /api/auth/me` và login giữ shape hiện hành. Sau chuyển đổi, DRIVER không đăng nhập và phiên DRIVER cũ không dùng được. User inactive, session revoked hoặc role đã đổi phải đăng nhập lại. Guard đọc User active hiện hành trên mỗi request, không tin role cache từ frontend. Thiếu phiên tiếp tục trả `401 AUTHENTICATION_REQUIRED`, sai role trả `403 FORBIDDEN`, không tạo tên lỗi Auth mới.

### 2.2 User resource

```ts
interface AdminUser {
  id: string;
  username: string;
  full_name: string | null;
  role: UserRole | "DRIVER"; // giá trị DRIVER chỉ đọc từ tài khoản lịch sử
  warehouse_id: string | null;
  warehouse_code: string | null;
  active: boolean;
  last_login_at: string | null;
  active_nonterminal_task_count: number;
  version: number;
  created_at: string;
  updated_at: string;
}
```

Password hash, session ID, token hash, IP và User-Agent không được trả.

| Endpoint | Request | Response và quy tắc |
| --- | --- | --- |
| `GET /api/admin/users` | Query `q,role,active,warehouse_id,page,page_size,sort`. `sort` nhận `created_at_desc`, `username_asc`, `updated_at_desc`. `q` match username hoặc full_name. | `200 Paginated<AdminUser>`. Filter role, active và warehouse dùng AND. |
| `POST /api/admin/users` | `{username,full_name?,password,role}` | `201 AdminUser`. Username trim/lowercase, 3..50 ký tự. Password 12..128 ký tự cho account do Admin tạo. Warehouse Staff mới có `warehouse_id=null` và chờ Coordinator gán qua Fulfillment. Cấp role DRIVER bị `409 LEGACY_DRIVER_GRANT_DISABLED`. Username unique không phân biệt hoa thường. Có audit, không trả password. |
| `GET /api/admin/users/:id` | Không có body | `200 AdminUser`, gồm số task chưa kết thúc để Admin biết precondition đổi role. |
| `PATCH /api/admin/users/:id` | `{expected_version,full_name?,active?,role?,new_password?}` | `200 AdminUser`. Field vắng giữ nguyên. `full_name` cho phép null. Không đổi username hoặc warehouse scope. Password change revoke mọi session. Active hoặc role change cũng revoke mọi session. |

`PATCH` khóa target User. Nếu target là Admin cuối cùng active, `active=false` hoặc đổi role trả `409 LAST_ACTIVE_ADMIN_REQUIRED`. Nếu đổi ra khỏi Warehouse Staff khi còn task `ASSIGNED`, `IN_PROGRESS`, `READY` hoặc `BLOCKED`, trả `409 ACTIVE_TASK_HANDOFF_REQUIRED` kèm task IDs tối đa 100 phần tử và total. Admin có thể khóa ngay User đang có task. Lock không xóa `assigned_user_id` để giữ lịch sử.

PATCH không cấp role DRIVER. Full name/tình trạng tài khoản lịch sử vẫn truy được, nhưng không được mở khóa DRIVER để đăng nhập. Admin không thể xóa lịch sử của tài khoản.

Sau khi Coordinator bàn giao hết task, role change khỏi Warehouse Staff xóa `warehouse_id`, revoke session và ghi audit trong cùng transaction. Role change vào Warehouse Staff để warehouse null cho đến khi Coordinator gán bằng quyền Fulfillment hiện hành. Warehouse Staff chưa được gán kho có thể đọc projection vốn không cần warehouse scope, nhưng nhận `403 WAREHOUSE_SCOPE_REQUIRED` cho mọi operational write. Hai update cùng version chỉ một request commit.

### 2.3 Bootstrap Admin demo

Bootstrap không phải public HTTP endpoint hoặc startup tự động. One-shot local operator command chỉ chạy khi truy vấn User và audit/bootstrap marker chứng minh database chưa từng có Admin. Nó đọc `DEMO_ADMIN_USERNAME` và `DEMO_ADMIN_PASSWORD`, hash password và tạo một Admin. Database nâng cấp có Coordinator, Warehouse Staff hoặc Driver vẫn bootstrap được, nhưng command không tự đổi role User cũ. Chạy lại sau lần thành công không thay đổi account. Log không in password. Giá trị ví dụ không dùng lại credential cá nhân hoặc production.

## 3. Task handoff khi tài khoản bị khóa

Hợp đồng bổ sung cho Fulfillment, do Coordinator gọi:

```ts
interface WarehouseTaskHandoff {
  task_id: string;
  previous_assignee_id: string;
  assignee_id: string;
  status: "ASSIGNED";
  reservation_preserved: true;
  previous_status: "ASSIGNED" | "IN_PROGRESS" | "READY" | "BLOCKED";
  reason: string;
  version: number;
}
```

`POST /api/fulfillment/tasks/:id/reassign` nhận:

```json
{
  "expected_version": 4,
  "assignee_id": "uuid",
  "reason": "Tài khoản nhân viên cũ đã bị khóa"
}
```

Chỉ Coordinator. Assignee mới phải active, role Warehouse Staff và có `warehouse_id` bằng warehouse của task. Task phải ở `ASSIGNED`, `IN_PROGRESS`, `READY` hoặc `BLOCKED`. Command đặt task về `ASSIGNED`, cập nhật `assigned_at`, giữ Allocation và reservation, tăng version, ghi actor, previous/new assignee, previous status và reason. Reason trim, 1..500 ký tự. Stale version trả `409 CONCURRENT_UPDATE`. Task ISSUED/CANCELLED trả `409 TASK_TERMINAL`.

## 4. Carrier và vận đơn

BR-056/057 là nguồn cho [năng lực, hạn, payload danh mục và lookup](carrier-demo-capacity-deadlines.md). Carrier đọc trả `id,code,name,active,daily_lot_limit,version,created_at,updated_at`. Code bất biến, 2–30 ký tự `[A-Z0-9_-]` sau trim/uppercase. Name 1–200 ký tự. Admin tìm code/name, lọc `active,capacity_configured`, sort `code_asc,name_asc,updated_at_desc` và phân trang. Mặc định code rồi ID. Lookup nghiệp vụ chỉ Coordinator, trả số chỗ và lý do loại theo ngày suy từ hạn bàn giao. Count toàn tập để xác định nếu không có lựa chọn, độc lập trang đang xem.

| Endpoint | Input và hậu điều kiện |
| --- | --- |
| `GET /api/carrier-demo/eligible-allocations` | Coordinator, query `q,warehouse_id,page,page_size`. Tìm order code, warehouse code hoặc mã/tên hàng. Sort `issued_at asc,id asc`. Chỉ lô ISSUED chưa có vận đơn chưa hủy, chưa dispatch legacy, chưa có yêu cầu thu hồi và chưa kết thúc thiếu. Response có allocation/order/warehouse IDs, mã, issued_at và dòng hàng. |
| `POST /api/carrier-demo/shipments` | Idempotency-Key, `{allocation_id,carrier_id,handover_due_at,delivery_note?}`. 201 DRAFT, tạo mã DEMO duy nhất và giữ một chỗ. BR-056 khóa Carrier và kiểm lại count, hàng ISSUED, claim và deadline. |
| `GET /api/carrier-demo/shipments` | `q,status,carrier_id,warehouse_id,order_id,handover_due_from,handover_due_to,handover_overdue,page,page_size,sort`. Search tracking/order/carrier code hoặc name. Sort `created_at_desc,tracking_code_asc,handover_due_at_asc,handover_due_at_desc`, kèm ID. Filter AND, thời gian `[from,to)` có đủ hai đầu và tối đa 366 ngày. |
| `GET /api/carrier-demo/shipments/:id` | 200 chi tiết hoặc 404. |
| `PATCH /api/carrier-demo/shipments/:id` | `{expected_version,carrier_id?,handover_due_at?,delivery_note?,reason?}`. DRAFT. Đổi Carrier/ngày chuyển chỗ trong cùng giao dịch. Đổi hạn/Carrier cần lý do. |
| `POST /api/carrier-demo/shipments/:id/cancel` | `{expected_version,reason}`. DRAFT → CANCELLED, giải phóng chỗ. Trả 200 và giữ audit. |

List/detail trả ID, `tracking_code,allocation_id,order_id,order_code,warehouse_id,carrier_id,carrier_code,carrier_name,status,version,created_at,handover_due_at,handover_overdue,evaluation_instant,order_expected_delivery_at,handed_over_at,demo:true`. Detail thêm `lines` theo AllocationItem, kết quả nếu có và audit nghiệp vụ của vận đơn đã lọc trường nhạy cảm. Không có phí hoặc session metadata. Chỉ deadline vận đơn ghi ở Transport, deadline Order chỉ đọc. [Lọc và gia hạn](carrier-demo-capacity-deadlines.md#10-filter-tối-thiểu).

### Bàn giao

`POST /api/carrier-demo/shipments/:id/handover` nhận `{expected_version,lines:[{allocation_item_id,actual_quantity}],evidence}`. Coordinator phải xác nhận đủ tất cả dòng (không dòng lạ hoặc trùng), ngày nghiệp vụ hiện tại khớp hạn bàn giao và Carrier còn active. Server ghi thời điểm cùng người xác nhận, đối tác và lượng nhận. Mô phỏng nhận dùng chứng cứ ghi rõ giả lập. Trả 200 HANDED_OVER. Trễ cùng ngày có thể cập nhật thực tế, ngày đã qua phải đổi hạn trước khi bàn giao. Handover và thay trạng thái Carrier/capacity được serialize. Mọi thay đổi giữ tồn nguyên vẹn.

`POST /api/carrier-demo/shipments/:id/handover-rejections` nhận `{expected_version,reason,lines:[{allocation_item_id,actual_quantity}]}`, chỉ DRAFT. Cho phép chỉ gửi dòng sai lệch, không dòng lạ/trùng. Với từ chối nhận toàn lô có thể không có dòng. Trả 200 DRAFT và audit lý do/bằng chứng. Nếu Carrier ngừng hoạt động trong khi đang thao tác, lệnh thành công bị từ chối và không tự tạo audit giả rằng người dùng đã kiểm hàng.

## 5. Simulator và kết quả

`POST /api/carrier-demo/shipments/:id/simulator/result` nhận Idempotency-Key và `{expected_version,scenario}` từ Coordinator. Chỉ từ HANDED_OVER. Các mã cố định gồm FULL (đủ mọi dòng), FAILED (không giao mọi dòng, có lý do), PARTIAL (chọn hợp lệ một dòng có lượng từ 2 để giao thiếu, các dòng khác giao đủ), DEMO_SPLIT_A (fixture A X6/Y4 nhận X6/Y2). Với PARTIAL, chọn dòng đầu theo mã sản phẩm snapshot rồi ID trong tập có lượng từ 2, giao phần nguyên của một nửa lượng dòng đó. Không có dòng phù hợp thì trả 409 và giữ nguyên. Thiếu fixture phù hợp trả 409. Caller chọn kịch bản, service sinh số và lý do. Chứng cứ được ghi cùng kết quả, dùng nguồn DEMO_SERVICE, Coordinator kích hoạt, timestamp server và dây liên kết Order/Allocation/CarrierShipment.

Kiểm đúng một dòng kết quả cho mỗi AllocationItem, số nguyên trong lượng đã nhận, FULL đủ, PARTIAL lớn hơn 0 và nhỏ hơn lượng đã nhận, FAILED bằng 0. PARTIAL/FAILED bắt buộc có lý do. Không vượt số đặt khi cộng các lô. Trả `201 {shipment,attempt}` gồm các line/outcome/quantity/source/actor. Kết quả bất biến. Chỉ một attempt cho shipment. Lỗi bất kỳ đâu rollback attempt/lines/trạng thái/audit, giữ HANDED_OVER. Một request đã commit có thể retry an toàn. Không có command start hoặc queue.

`POST /api/carrier-demo/shipments/:id/simulator/return-expected` ghi tín hiệu riêng. Kho vẫn phải xác nhận vật lý theo [hợp đồng hoàn](carrier-demo-quantities-recovery.md#3-hợp-đồng-api-bổ-sung).

## 6. Đơn, kho và ngoại lệ

- Giữ HTTP list/detail Orders hiện hành, thêm progress theo dòng cho Coordinator và filter `created_from,created_to` cùng state/time khi cần tra đơn. Hai đầu là timestamps có offset, `[from,to)`, tối đa 366 ngày. Giữ q/sort/pagination baseline; dùng tùy chọn hạn ở BR-057. Route `PATCH /api/orders/:id/delivery-deadline` ghi hạn, version và audit. Lượng/shipments/custody/receipt đọc theo công thức duy nhất tại [FR-059](carrier-demo-quantities-recovery.md).
- Dùng danh sách đơn và vận đơn để hiển thị cờ thiếu hàng, quá hạn và phần lỗi chưa xử lý, tính từ nguồn dữ liệu tại lúc đọc. Thiếu hàng trước phân bổ dùng quy tắc thiếu trên tổng tồn khả dụng của các kho active cho từng dòng như `ORDER_ALLOCATION_SHORTAGE` ở SPEC-006. Thiếu dữ liệu tồn hiển thị chưa biết khi chưa đủ căn cứ. Thiếu giao lấy số chưa giao của từng dòng. Computed flags không đòi tạo bản ghi cảnh báo. Giữ cảnh báo nền đang có, scope cho luồng hiện hành; không thêm scheduler, KPI hoặc recommendation Carrier.
- Giữ route nhận trả; giao lại và đóng thiếu gọi Fulfillment/Orders qua Control. Tham chiếu [payload, quyền, kết quả và lỗi](carrier-demo-quantities-recovery.md#3-hợp-đồng-api-bổ-sung). Control không ghi trực tiếp Order, Inventory, Allocation hoặc Shipment.
- `GET /api/transport/trips` và `GET /api/transport/trips/:id` chỉ đọc bởi Coordinator sau chuyển đổi, giữ projection/filter lịch sử. API ghi Trip/Vehicle/Driver và đề xuất điều phối Trip bị chặn. Trước chuyển đổi, đối soát bằng bản cũ đang chạy; không tạo endpoint ngoại lệ mới. [Preflight](carrier-demo-design.md#nâng-cấp-và-chuyển-tiếp).

### Thu hồi trước bàn giao

| Route | Yêu cầu và kết quả |
| --- | --- |
| `POST /api/carrier-demo/allocations/:id/recall` | Coordinator, Idempotency-Key, `{reason}`. 200 với `allocation_id,recall_requested_at,cancelled_shipment_id`. Xác nhận chưa bàn giao và chưa dispatch legacy, khóa Order/lô rồi hủy nháp nếu có. Cùng key/payload trả kết quả cũ. Hàng đã bàn giao, đang thu hồi hoặc đơn kết thúc trả 409. Tồn giữ nguyên. |
| `GET /api/control/returns/eligible` | Nhân viên kho gốc thấy lô chờ thu hồi với `pre_handover_recall:true`, lượng còn phải đối soát và lượng thiếu/mất đã ghi theo dòng. Hợp đồng kết quả Carrier và legacy giữ nguyên. |
| `POST /api/control/returns` | Với thu hồi, gửi `{recall_allocation_id,lines:[{allocation_item_id,eligible_quantity,not_eligible_quantity,missing_quantity,condition_reason?,evidence?}]}`. Có hàng không đủ điều kiện hoặc thiếu/mất thì cần lý do và chứng cứ. Staff kho gốc, Idempotency-Key. 201 phiếu với `pre_handover_recall:true` và từng loại số lượng. Sai quyền 403, vượt lượng hoặc lô không chờ thu hồi 409. |
| `GET /api/orders/:id` | Coordinator thấy `allocations[].recall_requested_at,recall_completed_at`, từng dòng còn thu hồi và `items[].delivery_progress.recall_pending_quantity`. `replacement_quantity` cho biết phần có thể phân bổ lại sau khi lô gốc đối soát đủ. Phiếu và lượt đã tiêu thụ vẫn tra được theo lịch sử. |
| `POST /api/fulfillment/orders/:id/approve` | Dùng payload phân bổ hiện hành. Khi có lô gốc đã đối soát thu hồi, cho phép bổ sung đúng phần dòng thiếu bao phủ từ lô gốc hiệu lực. Kiểm tồn và đặt giữ như lô gốc. |
| `POST /api/control/orders/:id/close-short` | Giữ hợp đồng hiện hành. Từ chối khi còn phần thu hồi chưa đối soát, kể cả caller cung cấp chứng cứ bên ngoài phiếu. |

## 7. Lỗi và tính nguyên tử

Giữ format `{code,message,details}`. Lỗi input/format 400 hoặc 422 theo validator của route, thiếu phiên 401, thiếu quyền/sai kho 403, ID không tìm thấy 404. Lỗi điều kiện dùng 409 với mã rõ như `CONCURRENT_UPDATE`, `IDEMPOTENCY_CONFLICT`, `SHIPMENT_ALREADY_EXISTS`, `ALLOCATION_NOT_ISSUED`, `ALLOCATION_DISPATCHED_BY_LEGACY_TRIP`, `SHIPMENT_STATE_CONFLICT`, `DELIVERY_TOTAL_INCONSISTENT`, `RETURN_EXCEEDS_OUTSTANDING`, `REISSUE_LIMIT_EXCEEDED`, `CLOSE_SHORT_BLOCKED` và `FULFILLMENT_ALREADY_CLOSED`. Mã năng lực thuộc BR-056. Chi tiết lỗi chỉ chứa lý do và ID/tình trạng cần đối soát. Release, thay đổi trạng thái, kết quả, tồn và audit ở cùng giao dịch nghiệp vụ tương ứng. Tra kết quả từng ca tại [RTM](carrier-demo-traceability.md).
