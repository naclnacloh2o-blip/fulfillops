# Spec Delta

## Purpose

Xác định cách ba vai trò Sprint 1 đăng nhập, kết thúc phiên và chỉ truy cập đúng dữ liệu hoặc thao tác được phép.

## ADDED Requirements

### Requirement: Đăng nhập bằng tài khoản demo
Hệ thống SHALL cho phép tài khoản demo đã seed đăng nhập; username MUST được trim và chuẩn hóa chữ thường. Hệ thống MUST không cung cấp đăng ký công khai.

#### Scenario: Đăng nhập hợp lệ
- **WHEN** người dùng gửi JSON với username và mật khẩu đúng cho tài khoản active từ nguồn frontend được phép
- **THEN** hệ thống tạo một phiên riêng, trả định danh/username/role và đặt cookie phiên

#### Scenario: Đăng nhập không hợp lệ
- **WHEN** username không tồn tại, mật khẩu sai hoặc tài khoản inactive
- **THEN** hệ thống trả cùng một lỗi `401` và thông báo chung

#### Scenario: Login ban đầu chưa có CSRF gắn phiên
- **WHEN** người dùng chưa có session gửi login JSON từ nguồn được phép
- **THEN** hệ thống không yêu cầu session-bound CSRF token nhưng vẫn yêu cầu `Origin` khớp chính xác allowlist và kiểm tra định dạng request

#### Scenario: Login thiếu hoặc sai Origin
- **WHEN** login có `Origin` thiếu, `null` hoặc không khớp chính xác allowlist
- **THEN** hệ thống từ chối trước khi tạo session và không fallback sang `Referer`

### Requirement: Session tám giờ cố định và nhiều phiên
Mỗi login hợp lệ SHALL tạo một session riêng hết hạn cố định sau tám giờ và MUST không tự gia hạn theo hoạt động.

#### Scenario: Hai trình duyệt đăng nhập
- **WHEN** cùng tài khoản đăng nhập hợp lệ trên hai trình duyệt
- **THEN** hệ thống tạo hai phiên độc lập

#### Scenario: Phiên hết hạn
- **WHEN** một session đã quá tám giờ từ lúc tạo
- **THEN** API bảo vệ trả `401` và yêu cầu đăng nhập lại

### Requirement: Logout thu hồi phiên hiện tại
Logout SHALL thu hồi session ở server và xóa cookie của phiên hiện tại.

#### Scenario: Đăng xuất một trong hai phiên
- **WHEN** người dùng logout hợp lệ trên trình duyệt A
- **THEN** session A không dùng lại được và session B vẫn hoạt động nếu còn hạn

### Requirement: Bảo vệ cookie và request ghi
Cookie phiên MUST là `HttpOnly`, `SameSite=Lax`, `Path=/` và MUST dùng `Secure` trên HTTPS. Mọi request ghi đã xác thực MUST có `Origin` khớp chính xác allowlist và CSRF token có chữ ký gắn với session hiện tại.

#### Scenario: Request ghi thiếu CSRF
- **WHEN** session hợp lệ gửi POST/PATCH/PUT/DELETE bảo vệ nhưng thiếu hoặc sai CSRF token
- **THEN** hệ thống trả `403` và không thay đổi dữ liệu

#### Scenario: Request ghi thiếu hoặc sai Origin
- **WHEN** request ghi đã xác thực có `Origin` thiếu, `null` hoặc không khớp chính xác allowlist
- **THEN** hệ thống trả `403`, không fallback sang `Referer` và không thay đổi dữ liệu

### Requirement: Mật khẩu và token không lưu dạng sử dụng trực tiếp
Mật khẩu MUST được xử lý bằng scrypt với salt riêng và thông số theo contract; database MUST chỉ lưu hash của session token, không lưu raw token. Cấu hình cơ sở đã được đo đơn lẻ trên một máy Mac; còn phải kiểm thử trên môi trường đích.

#### Scenario: Kiểm tra dữ liệu lưu
- **WHEN** tài khoản và session đã được tạo
- **THEN** database chỉ chứa hash session; log và response body không chứa mật khẩu rõ, raw session token, cookie hoặc CSRF signing secret; backend gửi token trong header `Set-Cookie` cần thiết và trình duyệt gửi lại trong header `Cookie` ở các request phù hợp

### Requirement: Phân biệt chưa xác thực và thiếu quyền
Backend MUST kiểm tra quyền cho mọi API bảo vệ, trả `401` khi chưa xác thực và `403` khi đã xác thực nhưng thiếu quyền.

#### Scenario: Sai vai trò
- **WHEN** người dùng đã xác thực gọi thao tác không thuộc quyền
- **THEN** hệ thống trả `403` và giữ nguyên dữ liệu

### Requirement: Quyền người điều phối
Người điều phối SHALL được ghi sản phẩm, kho, tồn và đơn, nhập CSV và xem availability theo validation nghiệp vụ.

#### Scenario: Người điều phối dùng thao tác hợp lệ
- **WHEN** người điều phối đã xác thực gọi thao tác Sprint 1 được phép
- **THEN** hệ thống chuyển yêu cầu tới kiểm tra nghiệp vụ của thao tác

### Requirement: Quyền nhân viên kho
Nhân viên kho SHALL được đọc catalog, tồn, danh sách/chi tiết đơn tối thiểu và availability nhưng MUST không ghi dữ liệu Sprint 1.

#### Scenario: Nhân viên kho kiểm chứng
- **WHEN** nhân viên kho đọc catalog, tồn, đơn hoặc availability
- **THEN** hệ thống trả dữ liệu được phép mà không thay đổi dữ liệu

#### Scenario: Nhân viên kho cập nhật tồn
- **WHEN** nhân viên kho gửi yêu cầu thay đổi tồn
- **THEN** hệ thống trả `403` và giữ nguyên tồn

### Requirement: Quyền tài xế tối thiểu
Tài xế SHALL chỉ được đọc tổng số đơn, id kỹ thuật, mã/trạng thái, số loại sản phẩm của đơn và từng sản phẩm với số lượng/đơn vị. Tài xế MUST không đọc catalog/tồn độc lập, availability, người nhận, địa chỉ hoặc giá và MUST không ghi đơn.

#### Scenario: Tài xế đọc chi tiết đơn
- **WHEN** tài xế mở một đơn trong Sprint 1
- **THEN** hệ thống trả mã/trạng thái cùng sản phẩm, số lượng, đơn vị và không trả trường bị cấm

#### Scenario: Tài xế gọi tồn hoặc availability
- **WHEN** tài xế gọi API tồn hoặc availability
- **THEN** hệ thống trả `403`

#### Scenario: Không cộng đơn vị khác nhau
- **WHEN** đơn có các sản phẩm dùng đơn vị khác nhau
- **THEN** hệ thống hiển thị riêng từng dòng và không cộng thành tổng kiện/thùng

### Requirement: Thông tin phiên tối thiểu
API thông tin bản thân SHALL chỉ trả ID, username, role và thời điểm hết phiên cần cho giao diện.

#### Scenario: Đọc thông tin phiên
- **WHEN** người dùng có session hợp lệ gọi API thông tin bản thân
- **THEN** response body không chứa password hash, token, cookie hoặc secret

### Requirement: Dấu thời gian và metadata phiên

Theo `DEC-009` và `DEC-013`, hệ thống MUST tạo phiên và cập nhật `last_login_at` trong một transaction. Backend SHALL lưu direct peer IP và User-Agent giới hạn nếu có. Kết nối PostgreSQL MUST dùng UTC. API chỉ trả thông tin phiên đã công bố.

#### Scenario: Database ở múi giờ Việt Nam

- **WHEN** đăng nhập và sau đó khôi phục phiên
- **THEN** thời điểm hết hạn ở hai response cùng instant với DB và đúng 8 giờ kể từ lúc tạo phiên
