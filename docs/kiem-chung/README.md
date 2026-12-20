# FulfillOps · Các vấn đề còn tồn đọng

## A. Chọn một trong bốn việc có thể làm xong ngay

Nhắn tên việc vào nhóm, ví dụ **“Mình nhận Mã đơn”**. Bốn việc có thể làm song song. Bấm vào tên việc để xem cách tái hiện hoặc mở [prompt và tên nhánh gợi ý](PROMPT.md).

| Việc | Sửa gì | Thử thế nào để biết đã xong |
|---|---|---|
| **1. [CSV mẫu](lam-ngay/01-csv-mau.md)** · Dữ liệu | Đổi hai mã sản phẩm trong `order_import.csv` cho khớp danh mục có sẵn. | Sau khi khởi tạo dữ liệu mẫu, nhập file từ README. Từ lỗi 422 chuyển thành 2 đơn nháp, 3 dòng, chưa giữ hàng. Thử lại với mã lạ vẫn phải bị từ chối. |
| **2. [Mã đơn](lam-ngay/02-ma-don.md)** · Giao diện | Sửa lỗi gợi ý đến muộn ghi đè mã vừa gõ trong màn hình tạo đơn. | Gõ mã trước khi gợi ý trả về. Mã trên màn hình, trong yêu cầu gửi đi và trong đơn đã lưu phải trùng nhau. Nếu chưa gõ gì thì vẫn nhận được gợi ý. |
| **3. [Hàng hoàn](lam-ngay/03-hang-hoan.md)** · Kiểm thử API | Bổ sung ca TC-054 có cả hàng tốt và hàng hỏng trên cùng một dòng. Giữ nguyên cách tính tồn đang đúng. | Tồn từ 90 lên 92 rồi 93. Test mới phải đạt trên bản gốc và báo sai khi bản thử cộng cả hàng hỏng thành 94. |
| **4. [Thông báo](lam-ngay/04-thong-bao.md)** · Giao diện và CI | Sửa lỗi chọn “Đã xử lý” nhưng vẫn hiện cảnh báo “Đang mở”. Đưa [test quyền API đã có](lam-ngay/04-thong-bao.md#quyen-api) vào CI. | Cho phản hồi cũ về sau. Danh sách và tổng số vẫn khớp bộ lọc mới. Trong log CI phải tìm thấy bài kiểm tra quyền xem thông báo. |

**Thông báo có thể chia đôi** nếu hai bạn cùng nhận. Một bạn sửa bộ lọc và viết test giao diện, một bạn đưa bài API vào CI. Ai xong sớm có thể kiểm chéo việc của bạn khác.

**Khi báo kết quả**, gửi tên việc, dòng tài liệu quy định, cách thử lại, kết quả trước và sau kèm ảnh hoặc log. Nếu dùng AI, chỉ ra tình huống làm test thất bại khi hành vi sai. Mỗi bạn cập nhật hướng dẫn liên quan đến phần mình sửa. Không cần tạo commit chỉ để báo đã kiểm.

**Tối nay**, chỗ nào chưa rõ thì gửi Khôi phần tài liệu và kết quả thực tế đang vướng. Khôi tổng hợp phần còn lại để chia tiếp. Xong A mới chuyển sang B, sau khi ghép các bản sửa mới làm C.

[Cách tái hiện hai lỗi giao diện](TAI-HIEN.md) · [Kết quả và bằng chứng](KET-QUA.md)

<details>
<summary><strong>B. Sau phần A · Những việc cần đối chiếu hoặc phối hợp trước khi sửa</strong></summary>

| Nhóm việc | Làm trước | Sau khi thống nhất |
|---|---|---|
| Tài liệu và test | Tách kỳ vọng [TC-037 trước và sau bàn giao](CAN-THONG-NHAT.md#so-du-sau-ban-giao). Đối chiếu [nhãn test](CAN-THONG-NHAT.md#nhan-test) với điều kiện thực sự được kiểm và [6 chỗ khác nhau giữa DOC-04 và DOC-05](CAN-THONG-NHAT.md#truy-vet). | Gửi một bảng gồm câu hiện tại, căn cứ và đề xuất sửa. Giữ nguyên mã TC. Phân biệt liên kết bổ sung có chủ đích với liên kết sai. |
| Lịch sử tồn kho | [Kiểm bộ lọc](CAN-THONG-NHAT.md#loc-ton-kho) ngay trên [PR #11 của Giao](https://github.com/naclnacloh2o-blip/fulfillops/pull/11). Thử loại biến động, ngày, phân trang và xóa bộ lọc. | Phối hợp với tác giả để [hiện cả số đang giữ và nghiệp vụ nguồn](CAN-THONG-NHAT.md#ton-dang-giu). Kiểm hai lần giữ 10 và 5 cho ra 0 → 10 → 15. Tránh viết lại bộ lọc đã có. |
| Đơn hàng | Sau khi ghép bản sửa Mã đơn, chốt các số cần hiển thị và cách hiểu hạn giao, kể cả đơn chưa có hạn. | Bổ sung [tiến độ từng dòng](CAN-THONG-NHAT.md#tien-do) và [bộ lọc kết quả, hạn giao](CAN-THONG-NHAT.md#loc-don). Chia lượt sửa vì cùng dùng `OrdersPage.tsx`. Kiểm lô bù đã hủy và phân trang. |
| Nhật ký | [Đối chiếu NFR-06](CAN-THONG-NHAT.md#pham-vi-nhat-ky) với dữ liệu đang lưu. Chốt thao tác nào cần lý do người nhập, thao tác nào đã có ngữ cảnh hệ thống. | [Kiểm lại ba thao tác có sáu bản ghi thiếu lý do](CAN-THONG-NHAT.md#ly-do) sau sửa. Không điền lý do giả hoặc sửa dữ liệu lịch sử. |
| Lỗi lưu CSV | [Đối chiếu AC-12.2](CAN-THONG-NHAT.md#loi-luu-csv). Đã xác nhận cả lô được hoàn tác. Cần chốt cách báo lỗi lưu trữ khi chưa xác định được dòng lỗi. | Kiểm thông báo dễ hiểu, không lộ thông tin hệ thống và không lưu dở lô khi đơn thứ hai lỗi. |
| Đăng nhập | [Đối chiếu DOC-02 và TC-004](CAN-THONG-NHAT.md#dang-nhap) về yêu cầu trước và sau khi có phiên. | Gửi câu sửa cho từng trường hợp. Giữ cơ chế xác thực hiện tại trong lúc chờ duyệt. |

</details>

<details>
<summary><strong>C. Sau khi ghép các bản sửa · Chạy lại và chốt hồ sơ</strong></summary>

1. **[Kiểm thử bản đã ghép](NGHIEM-THU.md#kiem-thu)** — Khôi chốt cùng một mã commit cho cả nhóm. Chạy lại các ca đã sửa, bộ kiểm thử chung và demo ngoại tuyến. Ghi môi trường, lệnh, kết quả, ca bỏ qua và phần chưa thử được.
2. **[Đồng bộ hồ sơ](NGHIEM-THU.md#ho-so)** — Từ kết quả trên, cập nhật đặc tả, ma trận truy vết, README, checklist và báo cáo. Với từng yêu cầu, một bạn khác phải tìm được ca kiểm thử, tự chạy lại và xem bằng chứng trên đúng phiên bản. Tách số bài tự động khỏi số ca nghiệp vụ đạt.

</details>

---

Nhánh `qa/doi-chieu-sprint-3` dùng để đọc và nhận việc. Tạo nhánh sửa từ `main` mới nhất. [Mốc kiểm sau PR #9](https://github.com/naclnacloh2o-blip/fulfillops/commit/d8889feab624292869a56acdcfad4ab735f9bc15) · [Các ca đã đối chứng](DOI-CHIEU.md) · [Đặc tả Sprint 3](../sprint-3/README.md)
