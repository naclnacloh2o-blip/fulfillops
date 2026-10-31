# Tasks

## 1. Khóa thông số kỹ thuật trước implementation

- [ ] 1.1 Kiểm thử scrypt baseline `N=32768, r=8, p=3, maxmem=64 MiB` trên Windows và dưới tải đồng thời; lần đo đơn lẻ Mac arm64/Node 26 đã cho 329/334/331 ms, chưa đại diện mọi máy.
- [ ] 1.2 Cấu hình cookie local/HTTPS, Origin allowlist theo môi trường và signed CSRF theo contract; threat review và viết test thiếu/null/sai Origin cùng CSRF âm.
- [ ] 1.3 Đối chiếu API/error contract và ma trận quyền; kiểm thử auth trên trình duyệt thực tế trước khi coi tích hợp đạt.

## 2. Dữ liệu và backend

- [x] 2.1 Phối hợp TV1 trong một migration nghiệp vụ đầu dùng chung cho các change; kiểm tra phần `User`/`Session` trên database test sạch, UUID/unique/index/FK và không lưu raw token. Không tự tạo migration đầu riêng.
- [x] 2.2 Thêm seed ba tài khoản demo giả, chạy lặp không nhân bản và không commit mật khẩu thật/secret.
- [ ] 2.3 Module auth/accounts đã có và kiểm thử local login, expiry, nhiều phiên, logout; cần kiểm tra tiếp cookie HTTPS và trường hợp inactive trên môi trường tích hợp.
- [ ] 2.4 Guard/policy role, Origin fail-closed và CSRF đã có, test local thiếu/sai Origin/CSRF và role; cần kiểm tra thêm các tình huống trình duyệt/môi trường tích hợp.

## 3. Frontend và tích hợp

- [ ] 3.1 Feature đăng nhập, `/me`, hết phiên, logout và thông báo lỗi đã có code; cần kiểm thử toàn bộ tương tác thực tế trong trình duyệt trước khi đánh dấu xong.
- [ ] 3.2 Áp dụng quyền cho navigation/nút; test frontend không lộ trường cấm nhưng backend vẫn chặn trực tiếp.
- [ ] 3.3 Chạy typecheck/build/test và smoke test ba tài khoản qua frontend → API → PostgreSQL trên Mac/Windows; xác minh cookie theo môi trường.

## Workflow follow-up

- Archive change chỉ sau khi PR merge và kiểm thử tích hợp đạt; OpenSpec hợp lệ không đồng nghĩa implementation hoàn thành.
