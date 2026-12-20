# FulfillOps · Nhận việc phần B

**Phần A đã ghép đủ 4/4 vào [main tại a788df6](https://github.com/naclnacloh2o-blip/fulfillops/commit/a788df6b0b62165816a952363ab12e7c2a77076e).** Nhắn tên việc vào nhóm, ví dụ “Mình nhận đối chiếu tài liệu”. Mỗi người chọn một việc để tránh sửa trùng.

[Prompt và cách lấy đúng nhánh](PROMPT.md) · [Cách tái hiện từng vấn đề](CAN-THONG-NHAT.md) · [Kết quả kiểm trên bản vừa ghép](minh-chung/sau-pr16.json)

## B · Ba việc có thể bắt đầu song song

| Việc | Làm trước | Gửi lại gì |
|---|---|---|
| **[Tài liệu và test](CAN-THONG-NHAT.md#so-du-sau-ban-giao)** | Tách TC-037 trước và sau bàn giao. Đối chiếu [nhãn test](CAN-THONG-NHAT.md#nhan-test) và [6 dòng truy vết](CAN-THONG-NHAT.md#truy-vet). | Bảng câu cũ, căn cứ, câu đề xuất. Giữ mã TC. Chờ chốt rồi một người cập nhật DOC-04 và DOC-05. |
| **[Lịch sử kho](CAN-THONG-NHAT.md#loc-ton-kho)** | Phối hợp với Giao trên [PR #11](https://github.com/naclnacloh2o-blip/fulfillops/pull/11). Giữ bộ lọc đã hoạt động. Sửa trường hợp đổi lọc lỗi vẫn hiện dữ liệu cũ, bổ sung [tồn giữ và nguồn](CAN-THONG-NHAT.md#ton-dang-giu). | Ảnh và test khi chuyển từ giữ sang nhả gặp lỗi. Đối chiếu hai lần giữ 10 và 5, màn hình phải hiện `0 → 10 → 15` và đúng nguồn. |
| **[Đăng nhập](CAN-THONG-NHAT.md#dang-nhap)** | Đối chiếu AC-01.4 và TC-004 theo thời điểm cấp phiên. | Bảng điều kiện đăng nhập, đăng xuất và ghi dữ liệu, kèm HTTP thực tế và câu sửa đề xuất. Giữ cơ chế xác thực hiện tại. |

## B · Ba việc cần chốt trước khi sửa

| Việc | Cần thống nhất | Cách nghiệm thu sau khi chốt |
|---|---|---|
| **[Lỗi lưu CSV](CAN-THONG-NHAT.md#loi-luu-csv)** | Cách báo lỗi lưu khi không xác định được dòng. File mẫu ở A đã sửa xong. | Gây lỗi ghi đơn thứ hai trên DB thử. Không lưu dở lô, báo được cách xử lý và giữ kín thông tin hệ thống. |
| **[Nhật ký](CAN-THONG-NHAT.md#pham-vi-nhat-ky)** | Với từng thao tác, xác định nguồn lý do do người nhập hoặc do hệ thống ghi. | Làm lại [ba thao tác](CAN-THONG-NHAT.md#ly-do), kiểm 6 bản ghi mới. Giữ nguyên dữ liệu lịch sử. |
| **[Đơn hàng](CAN-THONG-NHAT.md#tien-do)** | Chốt số liệu từng sản phẩm và cách [lọc kết quả, hạn giao](CAN-THONG-NHAT.md#loc-don), kể cả đơn chưa có hạn. | Làm tiến độ trước, bộ lọc sau vì cùng dùng `OrdersPage.tsx`. Thử nhiều sản phẩm, lô bù đã hủy, phân trang và quyền theo kho. |

Mỗi việc cần dòng tài liệu quy định, dữ liệu đầu vào, thao tác, kết quả mong đợi, kết quả thực tế và ảnh hoặc log. Nếu đề xuất sửa code, cho thấy cùng một test phát hiện lỗi trước sửa và đạt sau sửa. Có chỗ chưa rõ thì gửi Khôi đúng câu đang vướng kèm ví dụ để chốt.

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
