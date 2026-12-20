# F · Thông báo và phiên đăng nhập

[Nhận việc](README.md) · [Prompt](PROMPT.md) · [Cách giữ phản hồi](TAI-HIEN.md)

## F6 · Đang lọc “Đã xử lý” nhưng lại hiện cảnh báo đang mở

Phát hiện khi kiểm riêng [PR #9](https://github.com/naclnacloh2o-blip/fulfillops/pull/9). [UC-026-A](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/specs/SPEC-006-exceptions-control.md#L328-L347) quy định lọc theo trạng thái. Ca này nằm ngoài 60 TC gốc. [NotificationsPage.tsx](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/src/features/control/NotificationsPage.tsx#L34-L64) cập nhật danh sách khi từng phản hồi về.

1. Dùng tài khoản điều phối, có cảnh báo OPEN. Có thể báo thiếu ở một nhiệm vụ kho rồi chờ chu kỳ quét. Xác nhận trước số OPEN và RESOLVED khác nhau.
2. Giữ phản hồi OPEN, chuyển sang **Đã xử lý** và để RESOLVED hoàn tất. Lượt thử trả 0 dòng. [Xem ảnh trước](minh-chung/loc-truoc.png).
3. Thả phản hồi OPEN cũ. Bộ lọc vẫn là “Đã xử lý” nhưng giao diện hiện 3 cảnh báo OPEN. [Xem ảnh sau](minh-chung/loc-sau.png).

**Đạt khi** khi người dùng đổi trạng thái hoặc trang, chỉ kết quả đúng lựa chọn hiện tại mới thay đổi danh sách, tổng và lỗi hiển thị. Thử cả tự làm mới. Không cần thay API hoặc thêm luồng xử lý cảnh báo.

## F7 · Test quyền của inbox chưa được CI gọi

[TC-101-A](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/testing/test-cases-sprint-4.md#L223-L227) có [test tích hợp](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/test/alert-inbox.integration.test.cjs#L1-L49). Bài này chạy riêng đạt. [Bộ chọn Sprint 3](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/package.json#L20) và [workflow](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/.github/workflows/ci.yml#L59-L63) chưa gọi file này. Bài UI đã nằm trong bộ frontend.

**Đề xuất** đưa đúng bài API vào CI hoặc thêm bước riêng có tên rõ. Sau khi chuẩn bị DB thử và API như CI, có thể chạy riêng bằng `node --test backend/test/alert-inbox.integration.test.cjs` từ gốc repo. Kiểm quyền điều phối, kho, admin, người không có phiên và ba route cũ trả 404. Không bật lại toàn bộ ControlModule. Màn hình chỉ đọc, bộ hẹn giờ phía server vẫn tạo cảnh báo.

## F1 · Làm rõ yêu cầu trước và sau khi có phiên

[UC-01 và AC-01.4](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L75-L92) vừa mô tả cấp token sau đăng nhập, vừa nhắc yêu cầu đăng nhập thiếu CSRF phải bị từ chối. [Client](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/src/shared/api/client.ts#L27-L40) tách login khỏi các lệnh ghi có phiên. Đăng nhập hợp lệ có Origin thành công. Sau đăng nhập, thiếu CSRF hoặc Origin bị chặn 403.

**Cần nhóm chốt** bảng điều kiện cho login trước phiên, logout và lệnh ghi sau phiên. Đưa ra câu chữ nhất quán cho DOC-02 và TC-004, giữ nguyên bảo vệ đang có. Chưa có căn cứ gọi đây là lỗ hổng hay giao thay cơ chế xác thực.
