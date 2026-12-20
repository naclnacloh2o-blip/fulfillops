# Mã đơn

**Phần A đã ghép.** [Xem kết quả và nhận việc phần B](../README.md) · [Kết quả trước khi sửa](../KET-QUA.md) · [Dữ liệu đối chứng](../minh-chung/doi-chieu.json)

## Gợi ý đến muộn ghi đè mã người dùng đã gõ

[UC-11, bước 1](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L354-L366) cho phép nhập mã riêng hoặc dùng gợi ý. [OrdersPage.tsx](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/src/features/orders/OrdersPage.tsx#L244-L263) ghi lại ô mã khi phản hồi về.

1. Đăng nhập điều phối trên DB thử có sản phẩm active. Mở Đơn hàng, giữ yêu cầu `GET /api/orders/suggest-code` bằng [cách làm chậm phản hồi](../TAI-HIEN.md#ma-don).
2. Mở tạo đơn thủ công, gõ `qa-user-entered`. Ghi giá trị ô trước khi thả yêu cầu.
3. Cho yêu cầu chạy tiếp. Ô đã đổi thành `dh-20261220-002` ở lượt thử. Số gợi ý sẽ thay đổi theo ngày và dữ liệu.

**Đạt khi** mã đã gõ giữ nguyên cả trong ô, request tạo đơn và đơn lưu. Form chưa sửa vẫn được gợi ý. Thử đóng rồi mở form trước khi phản hồi cũ về và thử gợi ý lỗi. Giữ hành vi chủ động bấm “Gợi ý mã”.

Có thể thêm ca vào `frontend/test/order-workflow-ui.test.tsx`. Từ thư mục `frontend`, chạy `node --import tsx --test test/order-workflow-ui.test.tsx`. Đối chiếu thêm đơn lưu thật vì test giao diện dùng API giả lập.
