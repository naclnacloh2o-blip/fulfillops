# Thiết kế dữ liệu và API — Sprint 1

Đây là nguồn thiết kế chung cho database, API, CSV, xác thực, migration và seed của Sprint 1. Nghiệp vụ nền nằm tại [nghiệp vụ Sprint 1](nghiep-vu-sprint-1.md); acceptance scenarios nằm trong `openspec/changes/`. Repository đã có bảy model, migration nền, seed tài khoản demo và ba API auth. Các API catalog, tồn, đơn, CSV và availability vẫn chưa được triển khai.

Các giới hạn còn lại tại mục 12 phân biệt điểm nghiệp vụ chưa chốt với những phương án kỹ thuật chưa được kiểm chứng trong môi trường thực tế.

## 1. Mục đích và ranh giới

Tài liệu khóa bốn phần để giao code: ERD/từ điển dữ liệu, API frontend–backend, nhập đơn bằng **một file CSV**, và migration/seed. Các quyết định nghiệp vụ được TV1 duyệt là nền chung; mục 12 tách riêng quyết định nghiệp vụ còn mở và các phần kỹ thuật đã thiết kế nhưng chưa có bằng chứng chạy.

Mọi thành viên dùng một React frontend, một NestJS backend, một Prisma schema và một lịch sử migration. Database local có thể là các instance khác nhau nhưng phải sinh từ cùng migration. Không tự đổi schema, API hoặc CSV contract trong lúc code; thay đổi phải được TV1 duyệt và cập nhật OpenSpec.

## 2. Ranh giới module và luồng dữ liệu

```text
Product + Warehouse
        |
        v
Inventory (tồn hiện tại của từng sản phẩm tại từng kho)
        |
        v
Order ----< OrderItem >---- Product
  |
  +--> kiểm tra từng kho có đáp ứng toàn bộ OrderItem hay không
       (chỉ đọc; không giữ, trừ hoặc phân bổ hàng)
```

- Auth xác định user/role và quản lý session server-side.
- Catalog quản lý sản phẩm; warehouse/inventory quản lý kho và tồn hiện tại.
- Order quản lý đơn, dòng sản phẩm, snapshot và trạng thái.
- CSV import chuyển một file ngoài thành lệnh tạo nhiều đơn nháp; phải dùng cùng validation/domain service với API tạo đơn, không ghi thẳng xuống database.

## 3. ERD đã duyệt

Sprint 1 có đúng bảy bảng logic. Tất cả khóa chính dùng UUID.

```mermaid
erDiagram
    USER ||--o{ SESSION : owns
    USER ||--o{ ORDER : creates
    WAREHOUSE ||--o{ INVENTORY : contains
    PRODUCT ||--o{ INVENTORY : stocked_as
    ORDER ||--|{ ORDER_ITEM : has
    PRODUCT ||--o{ ORDER_ITEM : snapshotted_in

    USER {
      uuid id PK
      string username UK
      string password_hash
      enum role
      boolean active
      timestamptz created_at
      timestamptz updated_at
    }
    SESSION {
      uuid id PK
      uuid user_id FK
      string token_hash UK
      timestamptz expires_at
      timestamptz revoked_at nullable
      timestamptz created_at
    }
    PRODUCT {
      uuid id PK
      string product_code UK
      string name
      enum unit
      bigint current_unit_price_vnd
      decimal_9_3 unit_weight_kg nullable
      boolean active
      timestamptz created_at
      timestamptz updated_at
    }
    WAREHOUSE {
      uuid id PK
      string warehouse_code UK
      string name
      string address
      boolean active
      timestamptz created_at
      timestamptz updated_at
    }
    INVENTORY {
      uuid id PK
      uuid warehouse_id FK
      uuid product_id FK
      int quantity
      timestamptz updated_at
    }
    ORDER {
      uuid id PK
      string order_code UK
      string recipient_name
      string delivery_address
      enum status
      uuid created_by FK
      timestamptz confirmed_at nullable
      timestamptz cancelled_at nullable
      timestamptz created_at
      timestamptz updated_at
    }
    ORDER_ITEM {
      uuid id PK
      uuid order_id FK
      uuid product_id FK
      int quantity
      string product_code_snapshot
      string product_name_snapshot
      enum unit_snapshot
      bigint unit_price_vnd_snapshot
      decimal_9_3 unit_weight_kg_snapshot nullable
    }
```

### 3.1. Ràng buộc chung

- `username` dài 3–50 ký tự sau `trim + lowercase`.
- `product_code`, `warehouse_code` và `order_code` dài 1–50 ký tự sau `trim + lowercase`, chỉ nhận ASCII theo regex `^[a-z0-9_-]+$` và duy nhất sau chuẩn hóa.
- Tên sản phẩm, tên kho và tên người nhận dài 1–200 ký tự sau `trim`.
- `Session.token_hash` duy nhất; không lưu raw session token.
- `Inventory(warehouse_id, product_id)` và `OrderItem(order_id, product_id)` duy nhất.
- Timestamp lưu UTC; API trả ISO-8601 có timezone; frontend hiển thị `Asia/Ho_Chi_Minh`.
- Địa chỉ kho và địa chỉ giao bắt buộc, `trim`, không rỗng, tối đa 500 ký tự.
- `Inventory.quantity` nhận số nguyên từ 0 đến `2147483647`; `OrderItem.quantity` nhận số nguyên từ 1 đến `2147483647`, tương ứng miền `INT` có dấu của PostgreSQL.
- Giá VND nhận số nguyên từ 0 đến `9223372036854775807`, tương ứng miền `BIGINT` có dấu. JSON biểu diễn mọi giá và tổng tiền bằng **chuỗi thập phân**, không dùng JSON number.

### 3.2. `User` và `Session`

| Trường | Quy tắc |
|---|---|
| `User.username` | 3–50 ký tự sau `trim + lowercase`, duy nhất |
| `User.password_hash` | scrypt với salt riêng; format lưu đủ version/tham số/salt/hash |
| `User.role` | `COORDINATOR`, `WAREHOUSE_STAFF`, `DRIVER` |
| `User.active` | Inactive không đăng nhập và session hiện hữu không được tiếp tục dùng |
| `Session.token_hash` | Hash token phiên ngẫu nhiên; raw token chỉ nằm trong cookie |
| `Session.expires_at` | Tám giờ cố định từ lúc login, không tự gia hạn |
| `Session.revoked_at` | Đặt khi logout; session revoked bị từ chối ngay |

Mỗi login tạo một session riêng. Logout ở trình duyệt A chỉ revoke session A; session B vẫn hoạt động. Sprint 1 chưa có màn hình quản lý mọi session.

### 3.3. `Product`

| Trường | Quy tắc |
|---|---|
| `product_code` | Bắt buộc, 1–50 ký tự theo `^[a-z0-9_-]+$` sau `trim + lowercase`, duy nhất |
| `name` | Bắt buộc, 1–200 ký tự sau `trim` |
| `unit` | `cai`, `hop`, `thung`, `chai`, `tui`, `goi`; UI hiển thị cái, hộp, thùng, chai, túi, gói |
| `current_unit_price_vnd` | Giá bán hiện tại theo đơn vị; số nguyên VND trong `[0, 9223372036854775807]` |
| `unit_weight_kg` | Tùy chọn; nếu có phải `> 0`, `<= 100000.000`, tối đa ba số lẻ; `DECIMAL(9,3)` đủ 6 số nguyên + 3 số lẻ |
| `active` | Inactive không dùng cho thao tác mới; dữ liệu cũ vẫn đọc được |

Không dùng `0` thay khối lượng chưa biết; trường hợp chưa biết là `null`. Không quy đổi thùng/chai hoặc các đơn vị khác trong Sprint 1.

### 3.4. `Warehouse` và `Inventory`

| Trường | Quy tắc |
|---|---|
| `Warehouse.warehouse_code` | Bắt buộc, 1–50 ký tự theo `^[a-z0-9_-]+$` sau `trim + lowercase`, duy nhất |
| `Warehouse.name` | Bắt buộc, 1–200 ký tự sau `trim` |
| `Warehouse.address` | Bắt buộc, tối đa 500 ký tự |
| `Warehouse.active` | Kho inactive không tham gia thao tác mới/availability mới |
| `Inventory.quantity` | Số nguyên trong `[0, 2147483647]` |

Thiếu record `Inventory` nghĩa là chưa có dữ liệu, khác record có `quantity = 0`.

### 3.5. `Order` và `OrderItem`

| Trường | Quy tắc |
|---|---|
| `Order.order_code` | Bắt buộc, 1–50 ký tự theo `^[a-z0-9_-]+$` sau `trim + lowercase`, duy nhất |
| `recipient_name` | Bắt buộc, 1–200 ký tự sau `trim` |
| `delivery_address` | Bắt buộc, tối đa 500 ký tự |
| `status` | `DRAFT`, `CONFIRMED`, `CANCELLED` |
| `OrderItem.quantity` | Số nguyên trong `[1, 2147483647]` |
| Snapshot | Mã, tên, đơn vị, giá và khối lượng tại lúc thêm dòng |

Không lưu số loại sản phẩm hoặc tổng tiền thành cột; API tính từ `OrderItem`. Snapshot giữ nguyên khi sửa quantity/catalog đổi; thêm sản phẩm nhận snapshot mới; đổi sản phẩm là bỏ dòng cũ rồi thêm dòng mới. Sprint 1 không làm thuế, giảm giá, thanh toán hoặc hóa đơn.

### 3.6. Vòng đời đơn

```text
                 confirm
        DRAFT -------------> CONFIRMED
          |                      |
          | cancel               | cancel
          v                      v
       CANCELLED <---------------+
```

- CSV luôn tạo `DRAFT`.
- Sửa `CONFIRMED` hợp lệ vẫn giữ `CONFIRMED`; availability cũ không còn hiệu lực.
- `CANCELLED` là terminal: chỉ xem, không sửa, xác nhận lại, phục hồi hoặc xóa cứng.
- Availability của `CANCELLED` vẫn được tính từ snapshot dòng đơn và Inventory hiện tại để tham khảo; không khôi phục đơn, không reserve/decrement tồn và không đổi trạng thái.
- Product inactive không được dùng khi tạo đơn mới hoặc dùng để tăng quantity của dòng hiện hữu. Đơn đã `CONFIRMED` trước khi Product chuyển inactive vẫn giữ snapshot và tiếp tục được chuẩn bị/giao. Việc thêm Product inactive vào đơn đã tồn tại, giảm quantity và các thao tác với `DRAFT` chứa Product vừa inactive còn chờ TV1 xác nhận tại mục 12.
- Sprint 1 không xóa cứng Product/Warehouse; dùng `active = false`, kể cả bản ghi chưa phát sinh liên kết.

### 3.7. Availability

Với mỗi kho active và dòng đơn: `ENOUGH` nếu record tồn đủ; `SHORTAGE` nếu record tồn thấp hơn yêu cầu; `UNKNOWN` nếu thiếu record. Tổng kho là `SHORTAGE` nếu có ít nhất một dòng thiếu, kể cả khi dòng khác unknown; là `UNKNOWN` nếu không thiếu nhưng còn unknown; còn lại là `ENOUGH`. Chi tiết vẫn liệt kê mọi dòng unknown. Mỗi lần gọi đều tính từ tồn hiện tại; không lưu lịch sử, giữ hoặc trừ hàng.

## 4. Ma trận quyền Sprint 1

| Hành động | Coordinator | Warehouse staff | Driver |
|---|---:|---:|---:|
| Đăng nhập/đăng xuất | Có | Có | Có |
| Xem catalog sản phẩm/kho | Có | Có | Không |
| Tạo/sửa/inactive sản phẩm/kho | Có | Không | Không |
| Xem tồn | Có | Có | Không |
| Cập nhật tồn | Có | Không | Không |
| Xem danh sách/chi tiết đơn tối thiểu | Có | Có | Có |
| Xem người nhận/địa chỉ/giá | Có | Không | Không |
| Tạo/sửa/xác nhận/hủy đơn | Có | Không | Không |
| Nhập CSV | Có | Không | Không |
| Xem availability | Có | Có, chỉ đọc | Không |

Projection tối thiểu cho Warehouse/Driver gồm `id`, `order_code`, `status`, `item_type_count` và items có `product_code_snapshot`, `product_name_snapshot`, `quantity`, `unit_snapshot`. `item_type_count` được tính từ số `OrderItem`, không lưu thành cột. Không trả người nhận, địa chỉ, giá hoặc tổng tiền. Driver chỉ thấy hàng qua đơn, không tra catalog/tồn độc lập. Backend quyết định quyền; ẩn nút frontend không thay kiểm tra API.

## 5. Nguyên tắc API chung

- Base path `/api`; JSON `snake_case`; ID UUID.
- Backend là nguồn validation chính.
- Timestamp ISO-8601 có timezone.
- `Content-Type` của body JSON phải là `application/json`; body sai kiểu trả `415 UNSUPPORTED_MEDIA_TYPE`.
- Giá VND lưu `bigint` và luôn serialize thành chuỗi chữ số thập phân, ví dụ `"125000"`. Không nhận dấu, phần thập phân, ký hiệu tiền hoặc dấu phân cách hàng nghìn. Khối lượng cũng dùng chuỗi thập phân để giữ đúng scale, ví dụ `"12.500"`; có thể là `null`.
- Tổng tiền là dữ liệu suy ra, không lưu thành cột. Backend nhân/cộng bằng số nguyên tùy ý (`BigInt`), không qua JavaScript `number`, rồi trả chuỗi thập phân. Với giới hạn đã quy định, tổng có thể lớn hơn `BIGINT`; việc tính không được tràn hoặc làm tròn.
- List dùng `page` (mặc định 1, tối thiểu 1) và `page_size` (mặc định 20, từ 1 đến 100). Giá trị không phải số nguyên hoặc ngoài miền trả `400 INVALID_PAGINATION`.
- List trả cùng envelope:

```json
{
  "items": [],
  "pagination": {
    "page": 1,
    "page_size": 20,
    "total_items": 0,
    "total_pages": 0
  }
}
```

- `PATCH`: field không xuất hiện giữ nguyên; field xuất hiện với `null` chỉ hợp lệ nếu bảng schema ghi nullable. Body rỗng hoặc chỉ có field lạ trả `422 VALIDATION_FAILED`. `items`, nếu xuất hiện, thay **toàn bộ** danh sách dòng đơn.
- Query `q` được `trim`, tối đa 200 ký tự; chuỗi rỗng được coi như không truyền. `active` chỉ nhận `true` hoặc `false`.
- Product/Warehouse list không truyền `active` trả cả active và inactive, sắp theo mã đã chuẩn hóa tăng dần rồi `id` tăng dần. Inventory list sắp theo mã sản phẩm rồi `id` tăng dần. Order list sắp theo `created_at` giảm dần rồi `id` tăng dần; không truyền `status` trả mọi trạng thái. Phân trang áp dụng sau lọc/sắp xếp.
- UUID sai cú pháp trả `400 INVALID_ID`; UUID hợp lệ nhưng không có tài nguyên trả `404`.
- Response lỗi:

```json
{
  "code": "ORDER_CODE_DUPLICATE",
  "message": "Mã đơn đã tồn tại",
  "details": [{ "field": "order_code", "reason": "duplicate" }]
}
```

`details` là mảng, có thể rỗng. Lỗi field dùng `field` và `reason`; lỗi CSV có thêm `row`. Không trả stack trace, raw database error hoặc secret.

Status chính: `400` JSON/query/cú pháp sai; `401` chưa/hết/revoked session; `403` thiếu quyền hoặc Origin/CSRF sai; `404` không tồn tại; `409` unique/state/concurrency conflict; `413` file quá dung lượng; `415` content type/encoding không hỗ trợ; `422` vi phạm validation/nghiệp vụ. Mọi endpoint nghiệp vụ có thể trả `401`; endpoint bị role chặn trả `403`.

Các mã lỗi dùng chung:

| Status | `code` | Khi dùng |
|---:|---|---|
| 400 | `INVALID_JSON`, `INVALID_ID`, `INVALID_QUERY`, `INVALID_PAGINATION` | Request không parse được hoặc sai cú pháp |
| 401 | `AUTHENTICATION_REQUIRED` | Không có session hợp lệ hoặc user inactive |
| 403 | `FORBIDDEN`, `ORIGIN_FORBIDDEN`, `CSRF_INVALID` | Sai role hoặc bảo vệ request ghi đã xác thực thất bại. Riêng login sai Origin trả `400 ORIGIN_FORBIDDEN` |
| 404 | `PRODUCT_NOT_FOUND`, `WAREHOUSE_NOT_FOUND`, `ORDER_NOT_FOUND` | Tài nguyên không tồn tại |
| 409 | `*_CODE_DUPLICATE`, `ORDER_STATE_CONFLICT` | Unique/state conflict |
| 415 | `UNSUPPORTED_MEDIA_TYPE` | Sai kiểu body hoặc encoding |
| 422 | `VALIDATION_FAILED` | Field/rule không hợp lệ |

## 6. Xác thực và session

### 6.1. Luồng

1. Login nhận JSON `username`, `password`.
2. Backend chuẩn hóa username, kiểm tra user active và scrypt hash.
3. Username không tồn tại, password sai hoặc inactive cùng trả `401` chung.
4. Thành công tạo token ngẫu nhiên 32 byte bằng CSPRNG, mã hóa base64url không padding. Cookie nhận token; database chỉ lưu SHA-256 của token cùng session tám giờ.
5. Mỗi request đọc lại session, user active và role; không tin role frontend gửi.
6. Logout revoke server-side rồi xóa cookie.

Baseline Sprint 1 dùng scrypt `N=32768`, `r=8`, `p=3`, `maxmem=64 MiB`, salt ngẫu nhiên riêng tối thiểu 16 byte và khóa dẫn xuất 32 byte; dùng API async. Đo đơn luồng hiện có trên macOS arm64, Node 26 cho ba mẫu `329/334/331 ms`; đây là bằng chứng hiệu năng của một máy, không phải chứng nhận an toàn. Windows và tải đồng thời chưa được kiểm thử; chỉ thay baseline sau khi có số đo và cập nhật contract. Hash lưu version/tham số/salt/hash; so sánh constant-time. Không log password, hash, raw token, cookie hoặc secret.

Với username không tồn tại, backend vẫn thực hiện một phép xác minh scrypt giả cùng tham số trước khi trả lỗi chung để giảm khác biệt thời gian; user inactive cũng không được bỏ qua kiểm tra tương đương. Điều này không chứng minh loại bỏ mọi kênh suy đoán; cần kiểm thử, cân nhắc giới hạn thử đăng nhập và tải đồng thời khi triển khai.

### 6.2. Cookie, Origin và CSRF

Tên cookie và thuộc tính:

| Môi trường | Session cookie | CSRF cookie |
|---|---|---|
| Local HTTP | `fulfillops_session` | `fulfillops_csrf` |
| HTTPS | `__Host-fulfillops_session` | `__Host-fulfillops_csrf` |

Session cookie: `HttpOnly`, `SameSite=Lax`, `Path=/`, không `Domain`, `Max-Age=28800`; HTTPS thêm `Secure`. CSRF cookie có cùng host/path/lifetime, **không** `HttpOnly` để React đọc, và HTTPS thêm `Secure`. Backend chọn cặp tên theo môi trường; API client chọn tên CSRF theo protocol của trang: `__Host-fulfillops_csrf` khi HTTPS, `fulfillops_csrf` khi HTTP local. Local dev cho phép đúng Origin `http://localhost:5173`; trình duyệt gọi đường dẫn tương đối `/api`, còn Vite proxy chuyển tiếp đến backend theo `VITE_API_TARGET`, nên request vẫn same-origin từ góc nhìn trình duyệt. Danh sách Origin integration/deploy phải được cấu hình khi topology được chốt.

- Login đầu tiên chưa có session nên không cần session-bound CSRF; bắt buộc JSON và Origin khớp allowlist môi trường.
- Request ghi đã login, gồm logout, phải qua Origin allowlist và signed double-submit CSRF token gắn session hiện tại. Frontend chép nguyên giá trị CSRF cookie vào header `X-CSRF-Token`.
- CSRF token có dạng `random_base64url.signature_base64url`; random gồm 32 byte CSPRNG. Chữ ký HMAC-SHA-256 dùng secret ngoài Git và message UTF-8 `len(session_id):session_id:len(random):random`, trong đó length tính bằng byte và random là base64url không padding. Secret cấu hình qua `AUTH_CSRF_SECRET`, ít nhất 32 byte ngẫu nhiên được mã hóa base64url; không ghi giá trị thật vào repo. Backend từ chối nếu thiếu header/cookie, hai token không khớp, sai cấu trúc hoặc chữ ký sai; so sánh constant-time và ràng buộc với đúng session hiện tại. Khi đổi secret, CSRF token cũ bị từ chối; frontend tải lại trang để gọi `/me`, backend cấp CSRF cookie mới cho session còn hiệu lực. CSRF cookie không chứa session secret; session cookie luôn HttpOnly.
- Origin thiếu/`null`/không khớp bị từ chối với request được bảo vệ. Cấu hình local/integration phải test trước merge.
- SameSite/CORS không thay authentication, authorization hoặc CSRF.

### 6.3. Auth endpoints — đã triển khai

#### `POST /api/auth/login` — Public

Request JSON (cả hai field bắt buộc; password là chuỗi 1–256 ký tự và không trim):

```json
{ "username": "coordinator01", "password": "mat-khau-demo" }
```

`200 OK` đặt cả session cookie và CSRF cookie, đồng thời trả:

```json
{
  "user": {
    "id": "11111111-1111-4111-8111-111111111111",
    "username": "coordinator01",
    "role": "COORDINATOR"
  },
  "session_expires_at": "2026-11-01T08:00:00.000Z"
}
```

Lỗi: `400 INVALID_JSON`/`ORIGIN_FORBIDDEN` (login Origin sai dùng 400 để không coi là request đã xác thực), `401 INVALID_CREDENTIALS` cho username không có/password sai/user inactive, `415 UNSUPPORTED_MEDIA_TYPE`, `422 VALIDATION_FAILED`. Không tiết lộ trường hợp credential nào sai.

#### `GET /api/auth/me` — mọi role đã đăng nhập

Không có body. `200 OK` trả đúng cùng shape `user` và `session_expires_at` như login. `401 AUTHENTICATION_REQUIRED` nếu session thiếu, hết hạn, revoked hoặc user inactive.

#### `POST /api/auth/logout` — mọi role đã đăng nhập

Không có body; cần Origin và CSRF. `204 No Content`, revoke session và xóa cả hai cookie bằng `Max-Age=0`. Lỗi `401 AUTHENTICATION_REQUIRED`, `403 ORIGIN_FORBIDDEN` hoặc `CSRF_INVALID`. Logout lặp lại sau khi session đã bị revoke trả `401`, không giả `204`.

## 7. API nghiệp vụ — đã thiết kế, chưa triển khai

Tất cả endpoint dưới đây cần session. Endpoint ghi cần thêm Origin và CSRF. Response thành công không bọc trong `data`; list dùng envelope mục 5. Ví dụ là contract JSON, không phải bằng chứng code đã tồn tại.

### 7.1. Product — TV3

Product response:

```json
{
  "id": "7b56d3de-7cba-4c02-849b-9603f16759fc",
  "product_code": "nuoc001",
  "name": "Nước suối 500 ml",
  "unit": "chai",
  "current_unit_price_vnd": "6000",
  "unit_weight_kg": "0.520",
  "active": true,
  "created_at": "2026-10-31T03:00:00.000Z",
  "updated_at": "2026-10-31T03:00:00.000Z"
}
```

`unit_weight_kg` là `string | null`; field khác không nullable.

- `GET /api/products` — Coordinator/Warehouse staff. Query `page?`, `page_size?`, `active?`, `q?`; `q` tìm code/name không phân biệt hoa thường. `200` trả list envelope với Product đầy đủ. Lỗi `400`, `401`, `403`.
- `GET /api/products/:id` — Coordinator/Warehouse staff. `200` trả Product đầy đủ. Lỗi `400 INVALID_ID`, `401`, `403`, `404 PRODUCT_NOT_FOUND`.
- `POST /api/products` — Coordinator. Request:

```json
{
  "product_code": "nuoc001",
  "name": "Nước suối 500 ml",
  "unit": "chai",
  "current_unit_price_vnd": "6000",
  "unit_weight_kg": "0.520"
}
```

`unit_weight_kg` có thể bỏ hoặc `null`; `active` mặc định `true` và không nhận khi tạo. `201` trả Product. Lỗi `409 PRODUCT_CODE_DUPLICATE`, `422 VALIDATION_FAILED`; cộng lỗi dùng chung.

- `PATCH /api/products/:id` — Coordinator. Cho phép tập con không rỗng của `product_code`, `name`, `unit`, `current_unit_price_vnd`, `unit_weight_kg`, `active`, ví dụ:

```json
{ "current_unit_price_vnd": "6500", "unit_weight_kg": null }
```

`200` trả Product. Catalog đổi không sửa snapshot OrderItem đã có. Lỗi `404 PRODUCT_NOT_FOUND`, `409 PRODUCT_CODE_DUPLICATE`, `422 VALIDATION_FAILED`; cộng lỗi dùng chung.

Sprint 1 không có `DELETE`; mọi trường hợp ngừng dùng Product đều cập nhật `active = false` qua `PATCH`.

### 7.2. Warehouse và Inventory — TV3

Warehouse response:

```json
{
  "id": "22222222-2222-4222-8222-222222222222",
  "warehouse_code": "kho-hn",
  "name": "Kho Hà Nội",
  "address": "12 Minh Khai, Hà Nội",
  "active": true,
  "created_at": "2026-10-31T03:00:00.000Z",
  "updated_at": "2026-10-31T03:00:00.000Z"
}
```

- `GET /api/warehouses` — Coordinator/Warehouse staff. Query `page?`, `page_size?`, `active?`, `q?`; `q` tìm code/name/address. `200` trả list envelope. Lỗi `400`, `401`, `403`.
- `GET /api/warehouses/:id` — Coordinator/Warehouse staff. `200` trả Warehouse. Lỗi `400 INVALID_ID`, `401`, `403`, `404 WAREHOUSE_NOT_FOUND`.
- `POST /api/warehouses` — Coordinator. Request:

```json
{ "warehouse_code": "kho-hn", "name": "Kho Hà Nội", "address": "12 Minh Khai, Hà Nội" }
```

`active` mặc định `true`. `201` trả Warehouse. Lỗi `409 WAREHOUSE_CODE_DUPLICATE`, `422 VALIDATION_FAILED`; cộng lỗi dùng chung.

- `PATCH /api/warehouses/:id` — Coordinator. Nhận tập con không rỗng của `warehouse_code`, `name`, `address`, `active`:

```json
{ "address": "20 Minh Khai, Hà Nội", "active": true }
```

`200` trả Warehouse. Lỗi `404 WAREHOUSE_NOT_FOUND`, `409 WAREHOUSE_CODE_DUPLICATE`, `422 VALIDATION_FAILED`; cộng lỗi dùng chung. Sprint 1 không có `DELETE`; mọi trường hợp ngừng dùng Warehouse đều cập nhật `active = false`.

- `GET /api/warehouses/:id/inventory` — Coordinator/Warehouse staff. Query `page?`, `page_size?`, `product_code?` (exact sau chuẩn hóa). `200`:

```json
{
  "items": [{
    "id": "33333333-3333-4333-8333-333333333333",
    "warehouse_id": "22222222-2222-4222-8222-222222222222",
    "product_id": "7b56d3de-7cba-4c02-849b-9603f16759fc",
    "product_code": "nuoc001",
    "product_name": "Nước suối 500 ml",
    "unit": "chai",
    "quantity": 120,
    "updated_at": "2026-10-31T03:30:00.000Z"
  }],
  "pagination": { "page": 1, "page_size": 20, "total_items": 1, "total_pages": 1 }
}
```

Chỉ trả Inventory tồn tại; missing không sinh quantity 0. Khi lọc `product_code`, nếu product tồn tại nhưng kho chưa có Inventory thì trả `items: []`, pagination tổng 0 và thêm `inventory_status: "UNKNOWN"`; nếu có bản ghi thì `inventory_status: "KNOWN"`. Khi không lọc product, không thêm `inventory_status`. Product code không tồn tại trả `404 PRODUCT_NOT_FOUND`; kho không tồn tại trả `404 WAREHOUSE_NOT_FOUND`; cộng lỗi dùng chung.

- `PUT /api/warehouses/:warehouse_id/inventory/:product_id` — Coordinator. Request `{ "quantity": 120 }`, quantity là JSON integer. Upsert và `200` trả inventory item như trên. Lỗi `400 INVALID_ID`, `404 WAREHOUSE_NOT_FOUND`/`PRODUCT_NOT_FOUND`, `422 VALIDATION_FAILED`/`PRODUCT_INACTIVE`/`WAREHOUSE_INACTIVE`; cộng lỗi dùng chung. Không ghi tồn khi product hoặc warehouse inactive. Sprint 1 dùng last-write-wins, chưa có version field.

### 7.3. Order

```json
{
  "order_code": "dh-2026-001",
  "recipient_name": "Khach A",
  "delivery_address": "Dia chi minh hoa",
  "items": [{ "product_id": "7b56d3de-7cba-4c02-849b-9603f16759fc", "quantity": 10 }]
}
```

| Method | Path | Quyền | Response chính | Lỗi |
|---|---|---|---|---|
| `GET` | `/api/orders/suggest-code` | Coordinator | Mã gợi ý, chưa giữ chỗ | `200` |
| `GET` | `/api/orders` | Cả ba role | Projection theo role + tổng | `200` |
| `GET` | `/api/orders/:id` | Cả ba role | Projection theo role | `200`, `404` |
| `POST` | `/api/orders` | Coordinator | Đơn `DRAFT` | `201`, `409`, `422` |
| `PATCH` | `/api/orders/:id` | Coordinator | Đơn sau sửa; confirmed giữ state | `200`, `404`, `409`, `422` |
| `POST` | `/api/orders/:id/confirm` | Coordinator | `CONFIRMED` | `200`, `404`, `409`, `422` |
| `POST` | `/api/orders/:id/cancel` | Coordinator | `CANCELLED` | `200`, `404`, `409` |
| `GET` | `/api/orders/:id/availability` | Coordinator, Warehouse | Kết quả theo kho/item | `200`, `404`; Driver `403` |

Mã gợi ý không giữ chỗ; unique constraint lúc lưu bảo vệ cuối. `CANCELLED` trả `409` cho sửa/xác nhận/hủy lại.

Availability dùng `available_quantity: null` cho missing record, khác 0. Response gồm `calculated_at`, status kho và item; nếu kho vừa thiếu vừa unknown, kho `SHORTAGE` và vẫn liệt kê item unknown. `reservation_created` luôn false trong Sprint 1.

#### Contract request/response Order — TV4

Coordinator nhận projection đầy đủ; Warehouse staff/Driver nhận projection tối thiểu:

```json
{
  "id": "44444444-4444-4444-8444-444444444444",
  "order_code": "dh-2026-001",
  "recipient_name": "Khách A",
  "delivery_address": "10 Lê Lợi, Hà Nội",
  "status": "DRAFT",
  "created_by": "11111111-1111-4111-8111-111111111111",
  "confirmed_at": null,
  "cancelled_at": null,
  "created_at": "2026-10-31T04:00:00.000Z",
  "updated_at": "2026-10-31T04:00:00.000Z",
  "item_type_count": 1,
  "order_total_vnd": "60000",
  "items": [{
    "id": "55555555-5555-4555-8555-555555555555",
    "product_id": "7b56d3de-7cba-4c02-849b-9603f16759fc",
    "product_code_snapshot": "nuoc001",
    "product_name_snapshot": "Nước suối 500 ml",
    "unit_snapshot": "chai",
    "quantity": 10,
    "unit_price_vnd_snapshot": "6000",
    "unit_weight_kg_snapshot": "0.520",
    "line_total_vnd": "60000"
  }]
}
```

`confirmed_at`, `cancelled_at`, `unit_weight_kg_snapshot` nullable; `items` không null. Projection tối thiểu không có recipient/address/created_by/timestamp/price/weight/total:

```json
{
  "id": "44444444-4444-4444-8444-444444444444",
  "order_code": "dh-2026-001",
  "status": "DRAFT",
  "item_type_count": 1,
  "items": [{
    "product_code_snapshot": "nuoc001",
    "product_name_snapshot": "Nước suối 500 ml",
    "unit_snapshot": "chai",
    "quantity": 10
  }]
}
```

- `GET /api/orders/suggest-code`: không body/query; `200 { "order_code": "dh-20261031-001" }`. Mã không giữ chỗ. Lỗi `401`, `403`.
- `GET /api/orders`: query `page?`, `page_size?`, `status?`, `q?`. `status` thuộc `DRAFT|CONFIRMED|CANCELLED`. Coordinator tìm code/recipient; role khác chỉ tìm code. `200` trả list envelope. Item list dùng projection theo role nhưng bỏ mảng `items`; vẫn có `item_type_count`, Coordinator có `order_total_vnd`. Lỗi `400`, `401`, `403`.
- `GET /api/orders/:id`: `200` trả projection theo role. Lỗi `400 INVALID_ID`, `401`, `403`, `404 ORDER_NOT_FOUND`.
- `POST /api/orders`: request:

```json
{
  "order_code": "dh-2026-001",
  "recipient_name": "Khách A",
  "delivery_address": "10 Lê Lợi, Hà Nội",
  "items": [{ "product_id": "7b56d3de-7cba-4c02-849b-9603f16759fc", "quantity": 10 }]
}
```

`items` có 1–1000 dòng, product không trùng và phải active. `201` trả Coordinator projection, status DRAFT. Lỗi `404 PRODUCT_NOT_FOUND`, `409 ORDER_CODE_DUPLICATE`, `422 VALIDATION_FAILED`/`PRODUCT_INACTIVE`/`DUPLICATE_ORDER_PRODUCT`; cộng lỗi dùng chung.

- `PATCH /api/orders/:id`: nhận tập con không rỗng của `order_code`, `recipient_name`, `delivery_address`, `items`; không sửa status. `items` nếu có thay toàn bộ list:

```json
{
  "order_code": "dh-2026-001a",
  "delivery_address": "25 Trần Phú, Hà Nội",
  "items": [{ "product_id": "7b56d3de-7cba-4c02-849b-9603f16759fc", "quantity": 20 }]
}
```

Product đã có trước PATCH giữ snapshot, product mới nhận snapshot hiện tại, product bị bỏ bị xóa khỏi đơn. `items: []` sai. Sửa CONFIRMED giữ status/`confirmed_at`; CANCELLED trả `409 ORDER_STATE_CONFLICT`. Không được tăng quantity của dòng đang tham chiếu Product đã inactive. Đơn đã `CONFIRMED` trước lúc Product inactive vẫn giữ snapshot và tiếp tục được chuẩn bị/giao; API không được làm mất dòng lịch sử đó. Việc thêm Product inactive vào đơn đã tồn tại, giảm quantity hoặc sửa/xác nhận đơn `DRAFT` chứa Product vừa inactive vẫn là điểm cần TV1 quyết định tại mục 12; không suy rộng quy tắc tạo đơn mới sang PATCH. `200` trả Coordinator projection; lỗi trùng product và validation theo POST, thêm `404 ORDER_NOT_FOUND`. Mã lỗi cho các trường hợp inactive còn mở sẽ xác định sau khi TV1 chốt; không áp dụng máy móc lỗi của POST cho PATCH.

- `POST /api/orders/:id/confirm`: không body. Chỉ DRAFT chuyển CONFIRMED, đặt `confirmed_at`, trả `200` projection. CONFIRMED/CANCELLED trả `409 ORDER_STATE_CONFLICT`; đơn không hợp lệ trả `422 ORDER_NOT_CONFIRMABLE`.
- `POST /api/orders/:id/cancel`: không body. DRAFT/CONFIRMED chuyển CANCELLED, đặt `cancelled_at`, trả `200` projection; không trừ/hoàn tồn. CANCELLED trả `409 ORDER_STATE_CONFLICT`.
- `GET /api/orders/:id/availability`: không body/query. Với đơn ở mọi trạng thái, kể cả `CANCELLED`, `200`:

```json
{
  "order_id": "44444444-4444-4444-8444-444444444444",
  "order_code": "dh-2026-001",
  "calculated_at": "2026-10-31T04:15:00.000Z",
  "reservation_created": false,
  "warehouses": [{
    "warehouse_id": "22222222-2222-4222-8222-222222222222",
    "warehouse_code": "kho-hn",
    "warehouse_name": "Kho Hà Nội",
    "status": "SHORTAGE",
    "items": [{
      "product_code": "nuoc001",
      "product_name": "Nước suối 500 ml",
      "unit": "chai",
      "required_quantity": 20,
      "available_quantity": 12,
      "shortage_quantity": 8,
      "status": "SHORTAGE"
    }, {
      "product_code": "banh001",
      "product_name": "Bánh quy",
      "unit": "hop",
      "required_quantity": 5,
      "available_quantity": null,
      "shortage_quantity": null,
      "status": "UNKNOWN"
    }]
  }]
}
```

Chỉ kho active; sắp theo warehouse code, item theo product code snapshot. Với `ENOUGH`, `shortage_quantity` là `0`; `SHORTAGE` là số nguyên dương bằng nhu cầu trừ tồn; `UNKNOWN` có `available_quantity` và `shortage_quantity` là `null`. Với order `CANCELLED`, kết quả vẫn tính từ snapshot/tồn hiện tại nhưng chỉ để tham khảo: `reservation_created` luôn `false`, không khôi phục đơn, không đổi trạng thái và không thay đổi tồn. Driver nhận `403`; lỗi `404 ORDER_NOT_FOUND`.

### 7.4. CSV import — TV4

`POST /api/order-imports/csv` — Coordinator. Request `multipart/form-data`, đúng một part tên `file`; không nhận JSON field khác. `201 Created`:

```json
{
  "created_order_count": 2,
  "created_item_count": 3,
  "status": "DRAFT"
}
```

Lỗi: `400 CSV_MULTIPLE_FILES`/`CSV_FILE_REQUIRED`/`CSV_MALFORMED`; `409 ORDER_CODE_DUPLICATE` hoặc unique conflict lúc commit; `413 CSV_FILE_TOO_LARGE`; `415 CSV_ENCODING_UNSUPPORTED`; `422 CSV_VALIDATION_FAILED`; cộng `401`, `403`. Mọi lỗi tạo 0 order và 0 item.

Ánh xạ chi tiết: part lạ/nhiều file → `400 CSV_MULTIPLE_FILES`; thiếu file → `400 CSV_FILE_REQUIRED`; sai cú pháp CSV/độ rộng dòng → `400 CSV_MALFORMED`; vượt 5 MiB → `413 CSV_FILE_TOO_LARGE`; encoding sai → `415 CSV_ENCODING_UNSUPPORTED`; header thiếu/trùng/thừa, file không có data record, quá 5.000 record, thông tin cấp đơn không khớp, cặp đơn–sản phẩm trùng, product thiếu/inactive hoặc quantity sai → `422 CSV_VALIDATION_FAILED` kèm `details` và `reason` tương ứng. Mã đơn đã tồn tại hoặc xung đột unique khi ghi → `409 ORDER_CODE_DUPLICATE`; không trả dữ liệu nhạy cảm trong lỗi. Một request có nhiều loại lỗi validation trả tối đa 100 lỗi đầu; `has_more_errors` cho biết đã cắt.

## 8. Contract một file CSV

### 8.1. Quy ước

- UTF-8; chấp nhận BOM.
- Dấu phẩy; quoting theo chuẩn CSV.
- Tối đa 5 MiB và 5.000 bản ghi dữ liệu CSV, không tính header. Một trường được đặt trong dấu nháy có thể chứa xuống dòng mà vẫn thuộc cùng một bản ghi; giới hạn 5.000 tính theo bản ghi, không phải số dòng vật lý.
- Header chứa đúng/đủ năm tên cột, được đổi thứ tự. Thiếu, trùng tên hoặc thừa cột là lỗi.
- Dòng trống hoàn toàn bỏ qua; dòng có một phần dữ liệu phải validate.
- Trả tối đa 100 lỗi đầu và cờ `has_more_errors`.
- Không log toàn file hoặc lưu file gốc.

```csv
order_code,recipient_name,delivery_address,product_code,quantity
dh001,Khach A,Dia chi A,nuoc001,10
dh001,Khach A,Dia chi A,banh001,5
dh002,Khach B,Dia chi B,nuoc001,3
```

### 8.2. Nhóm dòng

- Mỗi dòng là một product; cùng `order_code` sau chuẩn hóa tạo một order.
- Mỗi đơn có từ 1 đến 1.000 dòng sản phẩm như API tạo đơn; nếu vượt giới hạn, toàn bộ import thất bại.
- `recipient_name` và `delivery_address` các dòng cùng order phải giống hệt sau `trim`; không tự bỏ dấu/đổi hoa thường/chọn dòng đầu.
- Cặp order code + product code duy nhất; trùng thì báo lỗi, không cộng quantity.
- Order code đã có trong database là lỗi; CSV không cập nhật order cũ.
- `order_code` và `product_code` dùng cùng chuẩn hóa, độ dài và regex của API; `recipient_name`/`delivery_address` dùng cùng giới hạn của API.
- Product phải active; quantity là chuỗi chữ số biểu diễn số nguyên trong `[1, 2147483647]`, không nhận số thập phân, dấu hoặc phân cách hàng nghìn.
- CSV không nhận giá/weight; backend chụp snapshot từ Product.

### 8.3. Atomic import

```text
Nhận 1 file
  -> kiểm tra size, encoding, header
  -> parse và từ chối nếu vượt 5.000 bản ghi dữ liệu
  -> chuẩn hóa và validate
  -> có lỗi: trả tối đa 100 lỗi, ghi 0 record
  -> sạch: transaction tạo toàn bộ Order + OrderItem
  -> unique conflict lúc ghi: rollback, trả 409
  -> commit; không giữ file gốc
```

Không có preview riêng Sprint 1. UI nói rõ file hợp lệ tạo đơn nháp cần kiểm tra/xác nhận.

```json
{
  "code": "CSV_VALIDATION_FAILED",
  "message": "Không có đơn nào được nhập vì dữ liệu còn lỗi",
  "details": [{
    "row": 4,
    "field": "product_code",
    "reason": "PRODUCT_NOT_FOUND"
  }],
  "error_count_returned": 1,
  "has_more_errors": false
}
```

`row` là số dòng vật lý bắt đầu bản ghi có lỗi, tính cả header, nên dòng dữ liệu đầu bắt đầu ở dòng 2. Parser phải theo dõi vị trí này cả khi trường đặt trong dấu nháy chứa xuống dòng. Với lỗi ở thông tin chung của cùng đơn, nêu vị trí các dòng liên quan. Không trả lại tên, địa chỉ người nhận hoặc giá trị nhạy cảm trong chi tiết lỗi; không ghi log toàn bộ file.

## 9. Migration và seed

TV1 phụ trách một migration nghiệp vụ đầu dùng chung cho các change; TV3/TV4 góp ý và kiểm tra phần liên quan. Không tạo ba migration đầu song song theo ba OpenSpec. Chỉ sửa Prisma schema sau khi ERD/OpenSpec đồng bộ. Không sửa migration đã merge; thay đổi tạo migration mới. Branch merge sau phải cập nhật main, kiểm tra thứ tự và chạy database sạch. Integration chỉ apply migration đã review/merge.

Database bảo vệ unique, FK và check quantity/price/weight; backend vẫn trả lỗi dễ hiểu. SQL tay trong migration phải được TV1 review.

Seed hư cấu, chạy lại không trùng, dự kiến dùng upsert với mã ổn định:

- một tài khoản demo mỗi role;
- ít nhất ba product, gồm một inactive;
- ít nhất hai warehouse;
- inventory sinh được ENOUGH/SHORTAGE/UNKNOWN;
- order mẫu DRAFT/CONFIRMED/CANCELLED có snapshot.

Credential chỉ dùng development/demo; không dùng dữ liệu hay mật khẩu thật.

## 10. OpenSpec liên quan

1. `openspec/changes/xac-thuc-phan-quyen-co-ban`: role, auth endpoints, session tám giờ, cookie/revoke/scrypt/Origin/CSRF, projection, 401/403.
2. `openspec/changes/quan-ly-san-pham-kho-ton`: Product/Warehouse/Inventory, unit/price/weight/address/inactive, missing khác 0 và quyền tồn.
3. `openspec/changes/don-hang-csv-kiem-tra-dap-ung`: Order/OrderItem/snapshot/state, một CSV atomic và availability.

Khi thay đổi hành vi quan sát được, cập nhật OpenSpec và tài liệu thiết kế trong cùng thay đổi để không tạo hai nguồn mâu thuẫn.

## 11. Kiểm thử

Kịch bản xuyên feature, dữ liệu, môi trường và cách trình bày nằm tại [kiểm thử Sprint 1](kiem-thu-sprint-1.md). Kịch bản chấp nhận của từng behavior nằm trong OpenSpec change liên quan. Mock chỉ hỗ trợ làm song song; tích hợp cần frontend gọi API thật và PostgreSQL dùng migration chung.

## 12. Điểm chưa chốt hoặc chưa có bằng chứng chạy

Contract đã khóa pagination, JSON VND, partial update, projection, giới hạn chuỗi/số, cookie name và DTO các endpoint. Các điểm dưới đây vẫn phải phân biệt:

### 12.1. Cần quyết định nghiệp vụ

- Product trong đơn `DRAFT` sau đó bị inactive: cần TV1 xác nhận có cho giữ hay phải bỏ/thay dòng, có được giảm quantity, sửa thông tin khác và xác nhận đơn hay không.
- Thêm Product inactive vào một đơn đã tồn tại (khác với tạo đơn mới) chưa được chốt. Trong lúc chưa chốt, implementation không được tự chọn hành vi hoặc suy rộng quy tắc của `POST /api/orders` sang PATCH.

Đã chốt: availability của `CANCELLED` vẫn tính để tham khảo; đơn `CONFIRMED` cũ giữ snapshot và tiếp tục xử lý khi Product chuyển inactive; Product inactive không được dùng để tạo đơn mới và không được tăng quantity của dòng tham chiếu Product inactive.

### 12.2. Đã có phương án kỹ thuật nhưng chưa đủ bằng chứng môi trường

- Baseline scrypt đã đo đơn luồng trên macOS arm64/Node 26; chưa đo Windows hoặc concurrent load. Cần test trước khi khóa tham số production-like.
- Cookie/Origin/CSRF đã có unit test và HTTP integration local; HTTPS/Secure cookie, trình duyệt thật và Windows chưa được kiểm thử. Origin integration/deploy cần cấu hình theo topology thực tế.
- Cách quản lý session/CSRF secret ngoài Git cần được cấu hình ở từng môi trường; không được seed/commit secret.
- Prisma/PostgreSQL UUID, `DECIMAL(9,3)`, check constraint, BigInt serializer và transaction CSV phải được xác minh bằng migration/test; tài liệu không thay bằng chứng chạy.
- Migration đầu đã chạy trên PostgreSQL test sạch (PostgreSQL 16/macOS); PostgreSQL trong Docker và Windows chưa được kiểm chứng trong lượt này.

Phần phụ thuộc quyết định nghiệp vụ còn mở không được triển khai bằng suy đoán. Phần kỹ thuật đã có contract có thể code, nhưng chỉ được coi hoàn thành sau kiểm thử tương ứng.

## 13. Ngoài Sprint 1

Giữ/trừ/phân bổ tồn; chuyến giao; Driver cập nhật giao; quy đổi đơn vị/đóng gói; thuế/giảm giá/thanh toán/hóa đơn; audit mọi lần sửa; quản lý mọi session/quên mật khẩu; lưu CSV upload; production deployment.
