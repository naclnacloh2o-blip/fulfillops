# Kiểm thử và trình bày Sprint 1

> Tài liệu phân công/kịch bản theo thời điểm lập kế hoạch. Đối chiếu hành vi hiện hành với [baseline v3](README.md), quyết định [BR/DEC](business/decision-log-sprint-1.md) và [danh mục kiểm thử](testing/test-cases-sprint-1.md).
Phụ trách chính: TV5; TV1 điều phối tích hợp, TV2–TV4 phối hợp xử lý và kiểm tra lại. Đây là kịch bản cần thực hiện khi feature tồn tại, không phải báo cáo kết quả đã chạy. Đọc [nghiệp vụ](nghiep-vu-sprint-1.md), [thiết kế/API](thiet-ke-du-lieu-api.md), [phân công](phan-cong.md) và acceptance scenarios trong ba OpenSpec.

## Kịch bản kiểm thử


Ghi commit, hệ điều hành, dữ liệu và kết quả cho mỗi lần chạy. Không dùng thông tin thật. Thông số bảo mật được kiểm thử/benchmark trước khi khóa implementation.

| Mã | Kịch bản | Kết quả mong đợi |
| --- | --- | --- |
| T01 | Đăng nhập đúng/sai, phiên 8 giờ, đăng xuất | Lỗi đăng nhập dùng thông báo chung; session cố định 8 giờ; logout revoke đúng phiên; phiên khác vẫn còn; API chặn chưa đăng nhập/sai quyền. |
| T02 | Nhân viên kho và tài xế đăng nhập | Kho xem đơn tối thiểu, tồn và availability; tài xế chỉ xem hàng trong đơn, không xem catalog/tồn/availability/người nhận/địa chỉ/giá; không ghi dữ liệu. |
| T03 | Sản phẩm/kho active và inactive | Xem/tạo/sửa theo quyền; mã chuẩn hóa và duy nhất; không có thao tác xóa cứng kể cả dữ liệu chưa dùng; không thêm sản phẩm inactive vào đơn mới. |
| T04 | Tồn 0, tồn âm, thiếu bản ghi, trùng cặp | 0 là dữ liệu đã biết; số âm/trùng cặp bị từ chối; thiếu bản ghi là chưa có dữ liệu, không mặc định bằng 0. |
| T05 | Đơn có nhiều dòng, mã trùng, sản phẩm trùng, số lượng sai | Một đơn liên kết nhiều dòng; báo lỗi mã trùng, sản phẩm lặp trong cùng đơn và số lượng không hợp lệ; không tự gộp. |
| T06 | Đơn nháp → xác nhận → sửa hoặc hủy | Sửa `CONFIRMED` vẫn giữ trạng thái; `CANCELLED` chỉ đọc và có thể kiểm tra availability tham khảo, không sửa/phục hồi/xóa, không trừ/giữ hàng. |
| T07 | Snapshot và dữ liệu sản phẩm | Giữ mã/tên/đơn vị/giá/khối lượng; inactive không thêm vào đơn mới hoặc tăng quantity; đơn đã CONFIRMED vẫn giữ thông tin để tiếp tục xử lý. DRAFT hợp lệ vẫn có thể xác nhận nếu chứa dòng inactive đã có. Khi sửa, được giữ, giảm hoặc bỏ dòng này theo BR-004. |
| T08 | CSV một file hợp lệ | Năm cột đúng/đủ, thứ tự linh hoạt; nhóm dòng cùng mã thành đơn nháp; transaction tạo đúng số đơn/dòng; không có preview riêng. |
| T09 | CSV sai | Thử cột thừa/thiếu/trùng, thông tin cùng đơn lệch, trùng cặp order-product, mã đơn DB trùng, product sai, quantity sai, UTF-8/BOM, vượt 5 MiB/5.000 bản ghi CSV logic; không lưu gì; trả tối đa 100 lỗi đầu theo dòng/cột/lý do. |
| T10 | Kho đủ, thiếu và chưa có bản ghi | Thiếu đã biết ưu tiên kết luận `SHORTAGE`, vẫn nêu dòng `UNKNOWN`; nếu không có thiếu nhưng có missing thì `UNKNOWN`; availability chỉ coordinator/warehouse xem. |
| T11 | Tồn thay đổi sau kiểm tra | Kiểm tra lại cho kết quả mới; kết quả không phải giữ hàng và có thể thay đổi. |
| T12 | Khôi phục môi trường mới | Từ mã và migration được merge, tạo database/seed giả, chạy frontend → API → database; Docker Windows vẫn cần kiểm tra thực tế. |
| T13 | Số tiền lớn | Giá và tổng tiền được tính bằng số nguyên chính xác và trả chuỗi thập phân; không làm tròn hoặc lỗi serialize khi tổng vượt BIGINT. |
| T14 | Tồn của một cặp chưa khai báo | Lọc sản phẩm tồn tại tại kho chưa khai báo trả `inventory_status=UNKNOWN`, không tự tạo quantity 0; product hoặc warehouse inactive không được ghi tồn. |
| T15 | Origin, CSRF và phiên | Login thiếu/sai Origin bị chặn; request ghi thiếu/sai token hoặc token thuộc phiên khác bị chặn; logout chỉ thu hồi phiên hiện tại. |

**Nghiệm thu v3:** `npm run test:sprint1` chạy unit, HTTP, PostgreSQL và React. Chrome chạy riêng theo hướng dẫn ở [README](../README.md). Xem [báo cáo](testing/acceptance-report-sprint-1.md) để biết lệnh và kết quả thực.

## Kịch bản trình bày — 8 bước

1. Đăng nhập tài khoản điều phối hợp lệ.
2. Xem hoặc tạo sản phẩm và kho theo quyền.
3. Xem/cập nhật số lượng tồn theo quyền; minh họa 0 khác chưa có dữ liệu.
4. Tạo đơn thủ công có nhiều sản phẩm và lưu nháp.
5. Kiểm tra khả năng đáp ứng theo từng kho; giải thích kết quả không giữ hàng.
6. Nhập một CSV hợp lệ, xem số đơn/dòng và các đơn nháp.
7. Nhập một CSV có lỗi, xem dòng/cột/lý do và xác nhận không lưu một phần.
8. Mở lại đơn; minh họa xác nhận/sửa/hủy, và dùng tài khoản nhân viên kho/tài xế để kiểm tra quyền đọc theo ma trận.

TV1 chốt phiên bản Git, người thao tác, dữ liệu và lỗi chặn demo; TV5 ghi kết quả và xác nhận chạy lại. Đây là bản trình bày Sprint 1, không phải triển khai production.
