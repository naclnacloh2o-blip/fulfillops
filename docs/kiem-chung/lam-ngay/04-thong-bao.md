# Thông báo

**Phần A đã ghép.** [Xem kết quả và nhận việc phần B](../README.md) · [Kết quả trước khi sửa](../KET-QUA.md) · [Dữ liệu đối chứng](../minh-chung/doi-chieu.json)

## Bộ lọc “Đã xử lý” hiển thị cảnh báo đang mở

Phát hiện khi kiểm riêng [PR #9](https://github.com/naclnacloh2o-blip/fulfillops/pull/9). [UC-026-A](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/specs/SPEC-006-exceptions-control.md#L328-L347) quy định lọc theo trạng thái. Ca này nằm ngoài 60 TC gốc. [NotificationsPage.tsx](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/src/features/control/NotificationsPage.tsx#L34-L64) cập nhật danh sách khi từng phản hồi về.

1. Dùng tài khoản điều phối, có cảnh báo OPEN. Có thể báo thiếu ở một nhiệm vụ kho rồi chờ chu kỳ quét. Xác nhận trước số OPEN và RESOLVED khác nhau.
2. Giữ phản hồi OPEN, chuyển sang **Đã xử lý** và để RESOLVED hoàn tất. Lượt thử trả 0 dòng. [Xem ảnh trước](../minh-chung/loc-truoc.png).
3. Thả phản hồi OPEN cũ. Bộ lọc vẫn là “Đã xử lý” nhưng giao diện hiện 3 cảnh báo OPEN. [Xem ảnh sau](../minh-chung/loc-sau.png).

**Đạt khi** chỉ phản hồi khớp với trạng thái và trang hiện tại mới cập nhật danh sách, tổng và lỗi hiển thị. Thử cả tự làm mới. Không cần thay API hoặc thêm luồng xử lý cảnh báo.

Có thể thêm ca vào `frontend/test/notifications-ui.test.tsx`. Từ thư mục `frontend`, chạy `node --import tsx --test test/notifications-ui.test.tsx` rồi [thử lại trên trình duyệt](../TAI-HIEN.md#thong-bao).

<a name="quyen-api"></a>

## Đưa bài kiểm tra quyền xem cảnh báo vào CI

[TC-101-A](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/testing/test-cases-sprint-4.md#L223-L227) có [test tích hợp](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/test/alert-inbox.integration.test.cjs#L1-L49). Bài này chạy riêng đạt. [Bộ chọn Sprint 3](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/package.json#L20) và [workflow](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/.github/workflows/ci.yml#L59-L63) chưa gọi file này. Bài UI đã nằm trong bộ frontend.

**Đề xuất** đưa đúng bài API vào CI hoặc thêm bước riêng có tên rõ. Sau khi chuẩn bị DB thử và API như CI, có thể chạy riêng bằng `node --test backend/test/alert-inbox.integration.test.cjs` từ gốc repo. Bài có sẵn kiểm quyền điều phối, quyền kho và ba đường dẫn cũ trả 404. Nếu kiểm thêm quản trị viên hoặc người chưa đăng nhập, ghi kết quả riêng. Không bật lại toàn bộ ControlModule. Màn hình chỉ đọc, bộ hẹn giờ phía server vẫn tạo cảnh báo.
