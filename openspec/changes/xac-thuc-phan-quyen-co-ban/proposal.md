# Proposal

## Why

Sprint 1 cần một cơ chế xác định người dùng và vai trò thống nhất trước khi các module nghiệp vụ mở API. Frontend có thể ẩn thao tác để dễ dùng, nhưng backend phải là nơi quyết định quyền.

## What Changes

- Đăng nhập/đăng xuất bằng tài khoản demo đã seed; không có đăng ký công khai.
- Ba vai trò: người điều phối, nhân viên kho và tài xế.
- Session server-side tám giờ cố định từ lúc đăng nhập; mỗi lần đăng nhập tạo một phiên riêng, logout thu hồi đúng phiên hiện tại.
- Username được trim và chuyển chữ thường; lỗi đăng nhập dùng thông báo chung.
- Nhân viên kho được đọc catalog, tồn, danh sách/chi tiết đơn tối thiểu và availability; không được ghi dữ liệu Sprint 1.
- Tài xế chỉ đọc danh sách/chi tiết đơn tối thiểu gồm mã, trạng thái, sản phẩm, số lượng và đơn vị; không đọc catalog/tồn độc lập, availability, người nhận, địa chỉ hoặc giá.
- Người điều phối thực hiện các thao tác ghi Sprint 1, nhập CSV và xem availability.
- Login và mọi request ghi đã xác thực phải có `Origin` khớp chính xác allowlist; `Origin` thiếu, `null` hoặc sai đều bị từ chối. Request ghi sau login còn phải có CSRF token có chữ ký gắn với session. Login ban đầu chưa có session nên không yêu cầu session-bound CSRF.
- Ngoài phạm vi: đăng ký, quên/đổi mật khẩu, quản trị tài khoản, quản lý mọi phiên, phân công giao hàng và production deployment.

## Capabilities

### New Capabilities

- `xac-thuc-phan-quyen`: Đăng nhập, đăng xuất, phiên tám giờ và quyền ba vai trò trên API Sprint 1.

### Modified Capabilities

Không có.

## Impact

Phần xác thực và phân quyền cơ bản đã được triển khai trong working tree: model `User`/`Session`, module auth, frontend, seed và kiểm thử. Các kết quả và giới hạn kiểm thử được ghi trong README và tasks; Windows, Docker Desktop và cookie HTTPS chưa được kiểm thử thực tế.
