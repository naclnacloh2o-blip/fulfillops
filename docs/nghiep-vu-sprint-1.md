# Nghiệp vụ thực hiện đơn hàng — Sprint 1

Đây là nguồn nghiệp vụ chính thức của Sprint 1: mô tả hệ thống phải hoạt động như thế nào. Thiết kế dữ liệu và API nằm tại [thiết kế dữ liệu/API](thiet-ke-du-lieu-api.md); acceptance scenarios nằm trong `openspec/changes/`. Tài liệu không chứng minh chức năng, bảng, migration, seed hoặc bảo mật đã được triển khai.

## 1. Bối cảnh và phạm vi

Hệ thống phục vụ một doanh nghiệp phân phối có nhiều kho. Ba vai trò trong Sprint 1:

- **Người điều phối:** quản lý dữ liệu nền, tạo/xác nhận/sửa/hủy đơn, nhập CSV, cập nhật tồn và xem khả năng đáp ứng.
- **Nhân viên kho:** đọc sản phẩm, kho, tồn, thông tin đơn tối thiểu và kết quả khả năng đáp ứng để kiểm chứng; không cập nhật tồn.
- **Tài xế:** đọc danh sách đơn và thông tin hàng tối thiểu trong đơn để kiểm đếm; không xem toàn bộ danh mục/tồn, availability, người nhận, địa chỉ hoặc giá.

Sprint 1 gồm đăng nhập/phân quyền; sản phẩm; kho; tồn theo kho; đơn thủ công; nhập đơn bằng một CSV; kiểm tra khả năng đáp ứng; dữ liệu mẫu, kiểm thử tích hợp và chuẩn bị trình bày.

Ngoài phạm vi: đăng ký/quên mật khẩu; tích hợp hệ thống ngoài; lịch sử nhập/xuất tồn; giữ/trừ/phân bổ hàng; nhiệm vụ kho; phân công tài xế/xe/chuyến; thuế, giảm giá, thanh toán, hóa đơn, phí giao hàng và triển khai production.

## 2. Thuật ngữ và quy tắc dữ liệu

| Thuật ngữ | Ý nghĩa trong Sprint 1 |
|---|---|
| Sản phẩm | Loại hàng có mã, tên, đơn vị tính, giá bán VND, khối lượng kg tùy chọn và trạng thái hoạt động. |
| Kho | Địa điểm lưu hàng có mã, tên, địa chỉ bắt buộc và trạng thái hoạt động. |
| Tồn kho | Số lượng hiện tại của một sản phẩm tại một kho; mỗi cặp sản phẩm–kho có tối đa một bản ghi. |
| Chưa có dữ liệu tồn | Không có bản ghi cho cặp sản phẩm–kho; khác với bản ghi có số lượng `0`. |
| Đơn hàng | Thông tin cấp đơn gồm mã, người nhận, địa chỉ giao bắt buộc và trạng thái; có ít nhất một chi tiết. |
| Chi tiết đơn | Một sản phẩm, số lượng và snapshot mã, tên, đơn vị, giá, khối lượng tại lúc thêm sản phẩm vào đơn. |
| Kiểm tra khả năng đáp ứng | So sánh từng chi tiết đơn với tồn hiện tại ở từng kho; không giữ, trừ tồn hoặc phân bổ. |

Quy tắc đã duyệt:

- Mã sản phẩm, kho, đơn và username được `trim` rồi chuẩn hóa chữ thường; kiểm tra duy nhất sau chuẩn hóa.
- Đơn vị tính cố định: `cái`, `hộp`, `thùng`, `chai`, `túi`, `gói`; chưa có màn hình thêm đơn vị.
- Giá là số tiền bán theo VND. Chi tiết đơn giữ snapshot giá; sửa số lượng dòng hiện hữu không đổi snapshot. Thêm sản phẩm mới lấy snapshot mới; đổi sản phẩm được xử lý như bỏ dòng cũ và thêm dòng mới.
- Khối lượng dùng kg, có thể để trống. Nếu nhập phải lớn hơn `0`, tối đa `100.000 kg` và tối đa ba chữ số sau dấu thập phân; không dùng `0` thay cho chưa biết.
- Địa chỉ kho và địa chỉ giao là một trường văn bản bắt buộc, bỏ khoảng trắng ngoài, không rỗng, tối đa 500 ký tự.
- Số lượng tồn là số nguyên không âm; số lượng đặt là số nguyên dương.
- Sprint 1 không cung cấp xóa cứng sản phẩm/kho, kể cả khi chưa sử dụng; người điều phối có thể ngừng hoạt động. Sản phẩm inactive không được thêm vào đơn mới hoặc dùng để tăng số lượng đã đặt. Đơn đã `CONFIRMED` trước khi sản phẩm chuyển inactive vẫn giữ nguyên snapshot và tiếp tục được chuẩn bị/giao; không làm mất thông tin lịch sử. Kho inactive không tham gia kết quả đáp ứng mới.

## 3. Ma trận quyền Sprint 1

`R` = đọc, `C` = tạo, `U` = cập nhật, `X` = không được phép.

| Chức năng | Điều phối | Nhân viên kho | Tài xế |
|---|---:|---:|---:|
| Đăng nhập/đăng xuất | R | R | R |
| Xem sản phẩm và kho | R | R | X |
| Tạo/sửa/ngừng hoạt động sản phẩm/kho | C/U | X | X |
| Xem tồn theo kho | R | R | X |
| Khai báo/cập nhật tồn | C/U | X | X |
| Xem số đơn, danh sách và chi tiết tối thiểu | R | R | R |
| Xem ID kỹ thuật, mã đơn, trạng thái, số loại sản phẩm, mã/tên sản phẩm, số lượng và đơn vị từng dòng | R | R | R |
| Xem người nhận, địa chỉ giao và giá | R | X | X |
| Tạo/sửa/xác nhận/hủy đơn | C/U | X | X |
| Nhập CSV | C | X | X |
| Xem kết quả khả năng đáp ứng | R | R | X |

Danh sách đơn chung trong Sprint 1 không phải danh sách đơn/chuyến đã phân công. Backend quyết định quyền; ẩn nút trên frontend không thay thế kiểm tra quyền API.

## 4. Đăng nhập và phiên

- Có tài khoản demo hư cấu cho ba vai trò; không có đăng ký công khai.
- Phiên có thời hạn cố định 8 giờ từ lúc đăng nhập, không tự gia hạn. Mỗi lần đăng nhập tạo một phiên riêng.
- Đăng xuất vô hiệu phiên ở backend rồi xóa cookie; đăng xuất một trình duyệt không tự đóng phiên ở trình duyệt khác.
- Username không tồn tại, sai mật khẩu hoặc tài khoản inactive dùng một thông báo đăng nhập chung.
- Session cookie dùng `HttpOnly`, `SameSite=Lax`, `Secure` ở môi trường HTTPS; mật khẩu dùng scrypt có salt; request ghi dùng Origin allowlist và CSRF có chữ ký gắn session. Login đầu tiên chưa yêu cầu CSRF gắn session.
- Scrypt dùng cấu hình cơ sở và các thiết lập cookie/allowlist/CSRF mô tả trong [thiết kế](thiet-ke-du-lieu-api.md); tiếp tục kiểm thử theo môi trường trước khi coi auth tích hợp đạt. Không ghi mật khẩu, token, cookie, hash hoặc secret vào log, Git hay prompt AI.

## 5. Vòng đời đơn

```text
DRAFT --xác nhận--> CONFIRMED
  |                     |
  +------hủy------------+----> CANCELLED
```

- Đơn mới, kể cả đơn nhập CSV, ở `DRAFT`.
- Đơn thiếu hàng vẫn có thể được người điều phối xác nhận; xác nhận không giữ hoặc trừ tồn.
- Ở bản tích hợp QD-01, đơn `CONFIRMED` chỉ được sửa điện thoại/địa chỉ trước vận đơn đầu tiên (hoặc Trip nội bộ) và vẫn giữ `CONFIRMED`; dòng hàng đã khóa nên availability không đổi bởi lần sửa này.
- Đơn `CANCELLED` chỉ được xem; không sửa, phục hồi hoặc xóa cứng.
- Đơn `CANCELLED` vẫn được kiểm tra availability từ snapshot của đơn và tồn hiện tại để tham khảo. Thao tác này không khôi phục đơn, không giữ/trừ tồn và không làm thay đổi trạng thái.
- **Quy tắc Product `inactive` đã chốt SSOT (`BR-004`):** Cấm dùng Product `inactive` khi tạo đơn mới (thủ công/CSV), cấm thêm dòng Product `inactive` mới khi `PATCH` đơn đã tồn tại và cấm tăng số lượng dòng đang tham chiếu Product `inactive`. Cho phép giữ nguyên, giảm số lượng hoặc bỏ dòng Product `inactive` đã có sẵn từ trước và vẫn cho xác nhận đơn `DRAFT` chứa dòng đó nếu hợp lệ. Xem nguồn quy tắc đầy đủ tại [business-rules.md](business/business-rules.md) và ma trận truy vết tại [ma trận truy vết](specs/traceability-matrix.md).

## 6. Kiểm tra khả năng đáp ứng

Với từng kho hoạt động và từng dòng đơn:

- `ENOUGH`: có bản ghi tồn và số lượng đủ.
- `SHORTAGE`: có bản ghi tồn nhưng số lượng thấp hơn nhu cầu; trả số thiếu.
- `UNKNOWN`: chưa có bản ghi tồn; không tự coi là `0`.

Kết luận kho là `ENOUGH` khi mọi dòng đủ; `SHORTAGE` khi có ít nhất một dòng thiếu, kể cả khi dòng khác chưa có dữ liệu; `UNKNOWN` khi không có dòng thiếu nhưng còn dòng chưa có dữ liệu. Chi tiết luôn nêu cả dòng thiếu và dòng chưa có dữ liệu. Kết quả tính lại từ tồn hiện tại và không phải cam kết giữ hàng.

Quy tắc này áp dụng cả khi đơn đã `CANCELLED`: kết quả chỉ để tham khảo từ snapshot/tồn hiện tại, không thay đổi đơn hoặc tồn.

## 7. Nhập đơn bằng một file CSV

Header gồm đúng năm tên cột, được đổi thứ tự nhưng không được thiếu, trùng hoặc có cột thừa:

```csv
order_code,recipient_name,delivery_address,product_code,quantity
```

- Mỗi dòng là một sản phẩm của một đơn. Các dòng có cùng `order_code` sau chuẩn hóa tạo một đơn.
- Các dòng cùng đơn phải có `recipient_name` và `delivery_address` giống nhau sau khi bỏ khoảng trắng ngoài; nếu khác, báo các dòng liên quan và không tự chọn.
- Cặp `order_code`–`product_code` chỉ xuất hiện một lần; không tự cộng dòng trùng. Một sản phẩm ở các đơn khác nhau là hợp lệ.
- `order_code` đã tồn tại trong database là lỗi; CSV không cập nhật đơn cũ.
- Sản phẩm phải tồn tại, active; `quantity` là số nguyên dương. CSV không nhận giá/khối lượng; backend tạo snapshot từ sản phẩm.
- File dùng UTF-8, chấp nhận BOM, tối đa 5 MiB và 5.000 bản ghi dữ liệu CSV; trường quoted có xuống dòng vẫn chỉ là một bản ghi.
- Kiểm tra toàn bộ file trước khi ghi. Có lỗi thì không tạo đơn nào; hiển thị tối đa 100 lỗi đầu, gồm dòng, cột và lý do, và báo nếu còn lỗi khác.
- File hợp lệ tạo toàn bộ đơn/chi tiết `DRAFT` trong một transaction; response thành công nêu số đơn và số dòng hàng. Không lưu CSV gốc.
- Chưa có màn hình xem trước riêng. Giao diện nói rõ file hợp lệ tạo đơn nháp và cần người điều phối kiểm tra/xác nhận.

Chi tiết kỹ thuật nằm tại [contract CSV trong tài liệu thiết kế](thiet-ke-du-lieu-api.md#8-contract-một-file-csv). Mẫu hiện hành nằm tại [`docs/mau/order_import.csv`](mau/order_import.csv).

## 8. Kịch bản trình bày Sprint 1

1. Đăng nhập điều phối.
2. Xem hoặc tạo sản phẩm và kho.
3. Xem/cập nhật tồn; minh họa `0` khác chưa có dữ liệu.
4. Tạo đơn thủ công nhiều sản phẩm và lưu nháp.
5. Kiểm tra khả năng đáp ứng theo kho.
6. Nhập một CSV hợp lệ và xem đơn nháp.
7. Nhập CSV có lỗi, xem dòng/cột/lý do và chứng minh không lưu một phần.
8. Xác nhận/sửa/hủy đơn; đăng nhập kho và tài xế để kiểm tra giới hạn quyền.

Đây là trình bày Sprint 1, không phải triển khai production.

## 9. Quy tắc dùng AI và quản lý thay đổi

- AI phải đọc OpenSpec, thiết kế và code hiện có; không tự tạo app, server, package, database hoặc nguồn dữ liệu riêng.
- Không tự đổi schema, migration, API contract, quyền hoặc phạm vi. Khi phát hiện thiếu hoặc mâu thuẫn, ghi rõ trong Pull Request/issue, trao đổi với TV1 và cập nhật tài liệu chính thức cùng OpenSpec liên quan.
- Người tạo PR chịu trách nhiệm hiểu và kiểm tra code AI hỗ trợ; PR liên kết WBS/OpenSpec, ghi cách kiểm tra và phần còn thiếu.
- Không dùng dữ liệu cá nhân thật trong seed, CSV mẫu, test hoặc prompt.

## 10. Điều kiện sẵn sàng triển khai

- Nghiệp vụ, ERD, API, phân quyền, kiểm thử và ba OpenSpec change phải không còn mâu thuẫn ảnh hưởng phần được triển khai.
- TV1 phụ trách migration đầu; TV3 và TV4 góp ý. Migration chỉ được tạo từ thiết kế đã được review.
- Thông số xác thực/bảo mật phải được benchmark và kiểm thử trước khi triển khai phần auth tương ứng.
- Các endpoint chỉ được giao code khi request/response và lỗi liên quan đã đủ cụ thể để frontend, backend và kiểm thử dùng cùng một contract.
