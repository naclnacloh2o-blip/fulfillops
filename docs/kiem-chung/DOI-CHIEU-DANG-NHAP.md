# Đối chiếu Đăng nhập (`AC-01.4` và `TC-004`)

- **Nhánh đối chiếu:** `qa/doi-chieu-sprint-3` (theo `docs/kiem-chung/CAN-THONG-NHAT.md#dang-nhap`)
- **Commit kiểm chứng:** `a788df6` (mốc ghép Phần A) / `57a5b56` (`main` sau PR #11)
- **Nguyên tắc:** Giữ nguyên cơ chế xác thực hiện tại, chỉ thống nhất câu chữ trước khi cập nhật tài liệu `DOC-02` và `DOC-04`.

## 1. Bảng điều kiện đăng nhập, đăng xuất và ghi dữ liệu

| Nhóm thao tác | Điều kiện kiểm thử | Endpoint | HTTP thực tế | Kết quả & Căn cứ |
| :--- | :--- | :--- | :--- | :--- |
| **Đăng nhập (chưa có phiên)** | Hợp lệ, có `Origin`, chưa có `CSRF` | `POST /auth/login` | `200` | Cấp phiên và mã CSRF gắn với phiên (`CAN-THONG-NHAT.md#dang-nhap`, `client.ts#L27-L40`). |
| **Đăng nhập (`TC-002`)** | `username` không tồn tại / sai mật khẩu / `active = false` | `POST /auth/login` | `401` | Mã lỗi `INVALID_CREDENTIALS`, thông báo đồng nhất, không tạo `sessions` (`sprint3-task-lifecycle.integration.test.cjs:274`). |
| **Đăng xuất (`TC-004`)** | Đã có phiên, thiếu `Origin` hoặc thiếu `CSRF` | `POST /auth/logout` | `403` | Bị chặn tại tầng bảo vệ truy cập (`CAN-THONG-NHAT.md#dang-nhap`). |
| **Đăng xuất (`TC-004`)** | Đã có phiên, đủ `Origin` và `CSRF` hợp lệ | `POST /auth/logout` | `204` | Thu hồi phiên thành công (`CAN-THONG-NHAT.md#dang-nhap`). |
| **Ghi dữ liệu (`TC-004`)** | Thiếu hoặc sai `Origin` | `POST /api/warehouses` (hoặc tạo đơn) | `400` / `403` | Bị chặn, không thực thi nghiệp vụ, không đổi DB (`sprint3-task-lifecycle.integration.test.cjs`). |
| **Ghi dữ liệu (`TC-004`)** | Thiếu hoặc sai `x-csrf-token` | `POST /api/warehouses` (hoặc tạo đơn) | `400` / `403` | Bị chặn, không thực thi nghiệp vụ, không đổi DB (`sprint3-task-lifecycle.integration.test.cjs`). |
| **Ghi dữ liệu (`TC-004`)** | Phiên hết hạn (`expires_at < now()`) | `POST /api/warehouses` | `401` | Từ chối do phiên hết hạn (`sprint3-task-lifecycle.integration.test.cjs`). |
| **Ghi dữ liệu (`TC-004`)** | Phiên đã thu hồi (`revoked_at = now()`) | `POST /api/warehouses` | `401` | Từ chối do phiên đã thu hồi (`sprint3-task-lifecycle.integration.test.cjs`). |

## 2. Câu sửa đề xuất (chờ chốt trước khi cập nhật tài liệu)

- **Đề xuất cho `AC-01.4` (`docs/sprint-3/02-functional-specification.md`):**
  > “Đăng nhập lần đầu yêu cầu Origin hợp lệ. Sau khi xác thực thành công, hệ thống cấp phiên và mã CSRF gắn với phiên. Đăng xuất và các lệnh ghi có phiên phải kiểm tra phiên, Origin và mã CSRF hợp lệ.”
- **Đề xuất làm rõ cho `TC-004` (`docs/sprint-3/04-test-cases.md`):**
  > Tách rõ điều kiện tiền đề bắt đầu khi **đã có phiên**. Đăng nhập lần đầu có `Origin` (chưa có `CSRF`) trả `200`; sau khi có phiên, lệnh ghi dữ liệu và đăng xuất thiếu/sai `Origin` hoặc `CSRF` bị từ chối (`403`, hoặc `400`/`403` theo test tích hợp); đăng xuất hợp lệ trả `204`; dùng phiên hết hạn hoặc đã thu hồi trả `401`.
- **Ghi chú nhãn test:** `TC-004` ở Sprint 1 (`docs/testing/test-cases-sprint-1.md:16`) kiểm thử phân quyền đọc catalog (`401`/`403`), khác phạm vi với `TC-004` ở Sprint 3 (`AC-01.4`). Giữ nguyên mã và ghi chú rõ phạm vi Sprint 3.

## 3. Bằng chứng chạy thực tế
- Log chạy bài test tích hợp `TC-002, TC-004`: [dang-nhap-log.txt](minh-chung/dang-nhap-log.txt)
