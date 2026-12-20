# Nhóm 14 · Nhận việc kiểm chứng FulfillOps

**Chọn mã việc, báo trong nhóm rồi làm trên nhánh cá nhân từ `main`.** Ví dụ “Mình nhận A1 và A3”. Ai đã nhận phần nào thì ghi lại để tránh sửa cùng file. Không có chỉ tiêu số việc hay số commit. Nhánh này chỉ để đọc, không dùng làm nhánh gốc cho PR sửa lỗi.

[Prompt dùng chung và mẫu báo kết quả](PROMPT.md) · [Kết quả chạy và bằng chứng](KET-QUA.md) · [Tài liệu Sprint 3](../sprint-3/README.md)

## Những việc đã có bằng chứng

| Mảng | Mã nên nhận | Vấn đề và kết quả cần nộp |
|---|---|---|
| [A · Đơn hàng](A.md) | **A1** · A2 · A3 | Mã tự gợi ý ghi đè chữ vừa gõ. Chi tiết còn thiếu tiến độ từng dòng và danh sách thiếu hai bộ lọc. Gửi ảnh, phản hồi API và test hồi quy. |
| [B · Tồn kho](B.md) | **B1** · B2 | Lịch sử chỉ hiện biến động tồn thực, thiếu lượng giữ và nguồn. B2 phối hợp với [PR #11](https://github.com/naclnacloh2o-blip/fulfillops/pull/11) đã có bộ lọc riêng. |
| [C · Nhật ký](C.md) | **C1** · C4 | Sáu bản ghi xác nhận, sửa và bàn giao có lý do trống. Phân biệt lý do nghiệp vụ với thao tác tự động. |
| [D · CSV và nghiệm thu](D.md) | **D1** · D2 · D5 · D6 | CSV trong README lỗi trên danh mục mẫu. Lỗi lưu giữa lô được hoàn tác nhưng trả thông báo chung. Còn thiếu bằng chứng ngoại tuyến và cần đồng bộ số liệu. |
| [E · Hàng hoàn](E.md) | **E1** | Đưa ca hoàn tốt và hỏng cùng dòng vào bộ test chính thức. Chương trình hiện tính đúng 93, bộ test vẫn bỏ lọt bản cố ý tính sai 94. |
| [F · Thông báo và phiên](F.md) | **F6** · F7 · F1 | Cảnh báo đang mở hiện dưới bộ lọc “Đã xử lý”. Test API của #9 đang nằm ngoài CI. Câu chữ về CSRF khi đăng nhập cần nhóm chốt. |
| [G · Test case và truy vết](G.md) | **G3** · G1 · G6 | Tách số dư trước và sau bàn giao ở TC-037. Sửa nhãn test gây hiểu nhầm và rà 6 chỗ tham chiếu khác nhau. |

**Mốc thử** là [`d8889fe` sau khi merge #9](https://github.com/naclnacloh2o-blip/fulfillops/commit/d8889feab624292869a56acdcfad4ab735f9bc15). Mã việc được giữ từ bảng trước, nên có khoảng trống trong số thứ tự. F6, F7 phát sinh khi kiểm #9, thuộc phần bổ sung riêng. Các việc đã có bằng chứng đạt hoặc chưa thấy vi phạm được tách sang [danh sách đối chứng](DOI-CHIEU.md). Không mở thêm tính năng hay số lượng PR cho đủ đầu việc.

## Cách báo xong

1. Đọc đoạn tài liệu dẫn trong việc đã chọn. Ghi vai trò, dữ liệu và kỳ vọng trước khi xem code. Nếu hai tài liệu mâu thuẫn, báo cả hai và chờ nhóm chốt đúng phần đó.
2. Tái hiện trên DB thử. Ghi lệnh hoặc từng thao tác, kết quả thực tế và bằng chứng trước khi sửa. Nếu phiên bản mới đã đúng, chỉ gửi kết quả đối chứng.
3. Sửa tối thiểu, chạy lại cùng dữ liệu và một ca lân cận. Nhờ một bạn khác làm lại theo hướng dẫn. Ghi rõ ai đã thử, chỗ nào chưa chạy. Che thông tin đăng nhập, cookie, token và dữ liệu cá nhân.
4. Gửi mã việc, SHA, kết quả, link bằng chứng và phần còn vướng vào nhóm. Không cần commit nếu chỉ xác minh. Gom các thay đổi cùng phạm vi vào một PR, không tự merge.

Khi trình bày trước cô, mỗi bạn chọn một ca có thể mở trực tiếp **yêu cầu → bước tái hiện → bằng chứng → kết luận**. Nếu AI viết cả code và test, giải thích thêm vì sao test đó sẽ thất bại khi hành vi sai.
