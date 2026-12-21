# FulfillOps · Nhận việc phần B

> **Cập nhật sau khi ghép [#17](https://github.com/naclnacloh2o-blip/fulfillops/pull/17)** · [Duy Anh sửa tiếp #19](phan-b/review-18-19/DUY-ANH.md) · [Tuấn Anh sửa tiếp #18](phan-b/review-18-19/TUAN-ANH.md) · [Hai test tái hiện](phan-b/review-18-19/README.md#kiem-tra)
>
> Hai bạn dùng prompt riêng phía trên để cập nhật PR hiện có. Các kết quả bên dưới ghi nhận thời điểm kiểm tra trước khi ghép #17.

[**Đọc prompt**](phan-b/PROMPT.md) · [**Xem từng vấn đề**](phan-b/TON-DONG.md) · [**Chạy lại trên máy khác**](phan-b/TAI-HIEN.md) · [Kết quả UI, API và DB](phan-b/minh-chung/observations.json)

Đã kiểm ngày 21/12/2026 trên [main 57a5b56](https://github.com/naclnacloh2o-blip/fulfillops/commit/57a5b56291dca7daa57417d0fa9faff60d32e77c). Phần A đã xong 4/4. [Lịch sử kho #11](https://github.com/naclnacloh2o-blip/fulfillops/pull/11) đã ghép. Còn 5 nhóm việc bên dưới.

Nhắn tên việc vào nhóm để tránh sửa trùng. Nếu nhận một việc, ghi rõ mã B1–B5 trong yêu cầu gửi AI. Lấy code từ `origin/main` mới nhất và mở PR riêng vào `main`. Chỉ đọc tài liệu và lấy script từ nhánh QA này. Không gộp nhánh QA vào nhánh sửa.

## B · Có thể bắt đầu ngay

| Việc | Phạm vi | Khi gửi PR |
|---|---|---|
| [B1 · Tài liệu và test](phan-b/TON-DONG.md#b1) | Rà nhãn theo đúng Sprint, 4 dòng lệch ở cột truy vết và 2 dòng nhắc ngoài cột. Kiên đã tách TC-037 trong [#17](https://github.com/naclnacloh2o-blip/fulfillops/pull/17). Kiểm tra trạng thái PR trước khi sửa. | Ghi căn cứ cho từng dòng, kiểm hai chiều và bổ sung bằng chứng hoàn tác TC-035. Tránh sửa trùng TC-037. |
| [B2 · Đăng nhập](phan-b/TON-DONG.md#b2) | Đồng bộ UC-01, AC-01.4 và TC-004 với thời điểm cấp phiên. | Đối chiếu HTTP khi đăng nhập, ghi đơn, đăng xuất và dùng lại phiên đã thu hồi. |

## B · Cần thống nhất quy tắc trước khi đổi hành vi

| Việc | Cần chốt | Cách nghiệm thu |
|---|---|---|
| [B3 · Lỗi lưu CSV](phan-b/TON-DONG.md#b3) | Thông báo khi không thể xác định dòng lỗi. | Tái hiện lỗi lưu đơn thứ hai, SKU sai dòng 3 và file hợp lệ. Không lưu dở lô. |
| [B4 · Nhật ký](phan-b/TON-DONG.md#b4) | Nguồn lý do khi sửa đơn, xác nhận và bàn giao. | Kiểm sáu bản ghi mới, giữ lịch sử cũ. |
| [B5 · Đơn hàng](phan-b/TON-DONG.md#b5) | Số lượng từng sản phẩm, cách lọc kết quả và hạn giao, kể cả đơn chưa có hạn. | Làm tiến độ trước rồi bộ lọc. Thử nhiều sản phẩm, lô bù đã hủy, phân trang và quyền kho. |

Mỗi việc cần dòng tài liệu quy định, dữ liệu đầu vào, thao tác, kết quả mong đợi, thực tế và ảnh hoặc log. Với lỗi code, cùng test phải phát hiện lỗi trước sửa và đạt sau sửa. Gửi Khôi điểm chưa rõ kèm ví dụ cụ thể.

## A · Đã hoàn thành

| Việc | Bằng chứng trên bản ghép |
|---|---|
| [CSV mẫu #16](https://github.com/naclnacloh2o-blip/fulfillops/pull/16) | File cũ trả 422. File mới trả 201, tạo 2 đơn nháp, 3 dòng, giữ 0. Mã lạ vẫn bị 422 và mã trùng bị 409. |
| [Mã đơn #15](https://github.com/naclnacloh2o-blip/fulfillops/pull/15) | Trì hoãn gợi ý, gõ mã trước. Mã ở form, yêu cầu tạo đơn và DB trùng nhau. Mở lại form không dính mã cũ. |
| [Hàng hoàn #13](https://github.com/naclnacloh2o-blip/fulfillops/pull/13) | Tồn `90 → 92 → 93`. Test TC-054 mới phát hiện `94 ≠ 93` trên bản sao cố ý cộng hàng hỏng. |
| [Thông báo #14](https://github.com/naclnacloh2o-blip/fulfillops/pull/14) | Bộ lọc không bị phản hồi cũ ghi đè, không giữ danh sách cũ khi lỗi, không kẹt tải quá 30 giây. Bài quyền API đạt trong CI. |

[GitHub Actions #53](https://github.com/naclnacloh2o-blip/fulfillops/actions/runs/50638555711/job/156253237102) và lần chạy cục bộ đều đạt 185/185 bài, 0 bỏ qua. Đây là số bài tự động. Từng ca trong 60 TC nghiệp vụ vẫn cần đối chiếu với yêu cầu và bằng chứng. [Cách tái hiện hai lỗi cũ](TAI-HIEN.md) · [Kết quả cũ sau #9](KET-QUA.md)

## C · Sau khi ghép các bản sửa phần B

Chọn cùng một commit để [kiểm thử, demo ngoại tuyến](NGHIEM-THU.md#kiem-thu) và [đồng bộ hồ sơ](NGHIEM-THU.md#ho-so). Người khác phải có thể tìm từ yêu cầu đến test, chạy lại và xem bằng chứng đúng phiên bản.
