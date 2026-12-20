# Đơn hàng

[Nhận việc](README.md) · [Prompt](PROMPT.md) · [Dữ liệu đối chứng](minh-chung/doi-chieu.json)

<a name="a1"></a>

## Mã đơn · Mã người dùng nhập bị gợi ý đến muộn ghi đè

*Phần A · Mã đối chiếu `A1`*

[UC-11, bước 1](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L354-L366) cho phép nhập mã riêng hoặc dùng gợi ý. [OrdersPage.tsx](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/src/features/orders/OrdersPage.tsx#L244-L263) ghi lại ô mã khi phản hồi về.

1. Đăng nhập điều phối trên DB thử có sản phẩm active. Mở Đơn hàng, giữ yêu cầu `GET /api/orders/suggest-code` bằng [cách làm chậm phản hồi](TAI-HIEN.md).
2. Mở tạo đơn thủ công, gõ `qa-user-entered`. Ghi giá trị ô trước khi thả yêu cầu.
3. Cho yêu cầu chạy tiếp. Ô đã đổi thành `dh-20261220-002` ở lượt thử. Số gợi ý sẽ thay đổi theo ngày và dữ liệu.

**Đạt khi** mã đã gõ giữ nguyên cả trong ô, request tạo đơn và đơn lưu. Form chưa sửa vẫn được gợi ý. Thử đóng rồi mở form trước khi phản hồi cũ về và thử gợi ý lỗi. Giữ hành vi chủ động bấm “Gợi ý mã”.

Có thể thêm ca vào `frontend/test/order-workflow-ui.test.tsx`. Từ thư mục `frontend`, chạy `node --import tsx --test test/order-workflow-ui.test.tsx`. Đối chiếu thêm đơn lưu thật vì test giao diện dùng API giả lập.

<a name="a2"></a>

## Chi tiết tiến độ chưa đủ từng dòng

*Phần B · Mã đối chiếu `A2`*

[UC-13 và AC-13.1](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L404-L422) · [TC-029](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L71) · [Giao diện](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/src/features/orders/OrdersPage.tsx#L1109-L1116) · [API tiến độ](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/transport/transport.service.ts#L816-L912).

Tạo đơn 5, xác nhận, soạn, bàn giao, giao 3, nhận hoàn 1 tốt, khai mất 1 có chứng cứ rồi đóng thiếu. So **Đơn hàng → Chi tiết → Tiến độ xử lý** với **Đối soát giao hàng**. Tiến độ chỉ hiện kết quả chung và “Đã giao 3/5”. API tiến độ chỉ trả số đặt và số giao theo dòng. Đối soát đã có thêm số thiếu, hoàn và mất.

**Đạt khi** xem được số đặt, phân bổ, đang soạn/chờ, đã bàn giao, đã giao, thiếu, đang xử lý bù, hoàn và tình trạng đối soát theo từng dòng. Kiểm thêm nhiều sản phẩm và lô bù đã hủy để tránh cộng lặp. Dùng lại số liệu đối soát hiện có, giữ quyền nhân viên kho.

<a name="a3"></a>

## Thiếu lọc theo kết quả thực hiện và hạn giao

*Phần B · Mã đối chiếu `A3`*

[UC-13, bước 1](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L405-L407) nêu cả hai điều kiện. AC-13.1 và TC-029 chỉ nêu một phần bộ lọc. [Form](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/src/features/orders/OrdersPage.tsx#L752-L821) và [danh sách tham số được nhận](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/orders/orders.validation.ts#L80-L99) hiện chỉ hỗ trợ trạng thái đơn, từ khóa, mã lô và phân trang.

Tạo hai đơn cùng `CONFIRMED` nhưng khác kết quả giao và hạn giao. Thử lọc từng điều kiện, kết hợp với lô CSV, chuyển trang và bỏ lọc. Hai tên truy vấn thử `fulfillment_status` và `expected_delivery_at` trả 400. Đây là tên thử nghiệm, tài liệu chưa bắt buộc cách đặt tên.

**Đạt khi** lọc được đúng tập mã đơn từ UI đến API, giữ bộ lọc qua phân trang và tôn trọng phạm vi kho. Ghi rõ quy ước hạn giao, múi giờ và đơn không có hạn. Phần chưa có căn cứ cần nhóm chốt. Bổ sung ca tương ứng trong đề xuất cập nhật TC-029.
