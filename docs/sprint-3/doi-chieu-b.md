# Đối chiếu phần B trên main 57a5b56

Vị trí theo dòng bản nền trong docs/sprint-3. Bác bỏ nếu lệch bất kỳ giá trị nào hoặc thao tác bị từ chối làm đổi dữ liệu nghiệp vụ.

|Mã và tài liệu|Vai trò, dữ liệu và phép thử|Kỳ vọng|
|---|---|---|
|B1 DOC-04:32–130, DOC-05:37,97–98,147|Rà 60 TC hai chiều. Điều phối sửa liên hệ trên vận đơn nháp cùng phiên bản và chặn ghi ORDER_UPDATED. Đổi kho đơn 10 sang kho thiếu, ngừng hoặc sau bàn giao.|Không lệch UC/AC/NFR. Một lần thắng tranh phiên bản, lỗi audit 500 hoàn tác. Ba lỗi 409 giữ tồn/giữ/DEDUCT 100/10/0 hai lần rồi 90/0/1. Dòng TC-037 phụ thuộc #17 của Kiên.|
|B2 UC-01 AC-01.4 DOC-02:75–92 TC-004 DOC-04:32|Điều phối login thiếu/đủ Origin chưa có CSRF, tạo đơn và logout thiếu từng header, logout đủ rồi dùng cookie cũ|400/200, bốn lần 403, 204/401|
|B3 UC-12 AC-12.2 DOC-02:388–393 TC-028 DOC-04:70|Điều phối nhập hai đơn, lỗi ghi đơn hai, SKU sai dòng 3 rồi file đúng|500 không lộ DB, 422 đúng dòng, cả hai không lưu đơn/item/audit. 201 hai nháp|
|B4 NFR-06 DOC-03:27|Điều phối sửa hai lần, xác nhận và bàn giao hai đơn. Đọc theo ID|Sáu dòng có người, giờ và lý do thật. Không dùng chứng từ thay lý do|
|B5 UC-13 AC-13.1–2 DOC-02:409–427 TC-029 DOC-04:71|Điều phối xem đơn 5 giao 3 hoàn 1 mất 1, nhiều SKU, hủy bù. Lọc cùng trạng thái theo kết quả, hạn, lô và trang. Thử tài khoản kho|Thiếu 2, đủ chỉ số theo SKU, không cộng lặp, tổng đúng, chỉ đọc, kho không thấy dữ liệu ngoài quyền|

## Bằng chứng và giới hạn

- B1. Trước sửa, TC-023/049/054 có AC-07.4 nhưng thiếu UC-07 cho kiểm kê, bàn giao và nhận hoàn trên đối tượng ngừng hoạt động. Đã thêm UC-07. TC-035 thiếu NFR-04/05 trong DOC-05, đã nối cả hai chiều. TC-013 chỉ nhắc quy trình sau khi ngừng đối tác, TC-048 chỉ dẫn rà soát tiếp nên giữ nguyên cột chính. Script doi-chieu.py từ QA 2b88221 cho 60/60 mã mỗi bảng, từ 4 lệch về 0, không lệch chiều ngược UC/NFR. Kiểm riêng 88 cặp TC–AC trong bảng ngược đều thuộc nhóm UC chứa TC ở bảng thuận, đủ 78 AC. Đây là kiểm tra liên kết. Chưa nghiệm thu hành vi của cả 60 ca.
- TC-012 tồn 0 và TC-036/037 giao diện là Sprint 1. Sprint 3 xem sprint3-catalog-extra cho đối tác, sprint3-orders cho chọn kho, không chia đơn, xác nhận nguyên tử, tranh tồn và đổi kho. Các unit test giữ hàng, cộng dồn SKU và lý do đổi kho chỉ kiểm từng điều kiện. Trong sprint3-handover-legacy, ca tranh phiên bản đã có cho 200/409. Bổ sung chặn INSERT audit của đúng đơn nháp và ba lỗi đổi kho INSUFFICIENT_AVAILABLE_STOCK, WAREHOUSE_INACTIVE, ORDER_ALREADY_HANDED_OVER. So dấu vết nội dung chín bảng trước/sau gồm cả hai kho, lô và nhiệm vụ. Không sửa logic tồn.
- B2. DOC-02 dòng 85 cũ gộp đăng nhập vào nhóm cần CSRF. SPEC-001 dòng 56–59 và sprint3-session chứng minh Origin trước, CSRF sau khi cấp phiên. HTTP đúng như bảng. Giữ test phiên hết hạn. Đối chiếu riêng của thành viên ở #18.
- B3. Trước đây UC-12 gộp lỗi lưu vào lỗi theo dòng. SPEC-003 dòng 102–105 và test TC-028 trên PostgreSQL xác nhận ba kết quả trong bảng. Trigger chỉ chặn mã đơn thứ hai. 500 có X-Request-Id và details rỗng. Khi giả lập 500 chứa thông tin nội bộ, frontend cũ hiển thị nguyên message. Bản thử hiện hướng dẫn thử lại kèm mã nếu có.
- B4 **chưa đạt**. Hai đơn mới, mỗi đơn sửa một lần, xác nhận và bàn giao một lần. Kiểm theo đúng ID đơn/vận đơn. Cả sáu có người và giờ nhưng 0/6 có reason. orders.service ghi thay đổi và xác nhận, carrier-shipment.service ghi kiểm đếm và chứng từ, order-write mặc định reason null. Test chỉ đo tình trạng này. Không ghi lại lịch sử.
- B5. API cũ chỉ trả đặt/giao, bộ lọc trả 400 unknown_query_param. Test reconciliation.integration dựng dữ liệu lô trong PostgreSQL, gọi HTTP thật cho kết quả, hoàn, đóng thiếu, đối soát và tiến độ. Đã kiểm 5/3/1/1, lô bù hủy, hai SKU, 403 của kho, kiểm chỉ đọc, hai ngày liền kề, đơn không hạn, cùng lô CONFIRMED có DELIVERED và IN_TRANSIT, hai trang. UI dùng JSDOM và fetch giả lập trong order-workflow-ui, gồm xóa lọc khi phản hồi cũ đến muộn. Chưa đo tải lớn cho bộ lọc kết quả, phải duyệt ứng viên theo nhóm 250.

## Đề xuất chờ Khôi quyết định

1. Khi lưu CSV lỗi không xác định dòng, dùng thông báo thử lại với mã tra cứu nếu có như bản thử?
2. Có yêu cầu nhập lý do khi sửa liên hệ, xác nhận và bàn giao hay chỉ khi sửa? Đề xuất người sửa nhập lý do, hai thao tác còn lại giữ ngữ cảnh hệ thống và xin chốt tiêu chí NFR-06. Chứng từ không thay thế lý do.
3. Chốt lọc một ngày giờ Việt Nam như SPEC-005 bản thử? Ví dụ 23:59:59 ngày 13 và 00:00 ngày 14 thuộc hai ngày khác nhau. Chỉ loại đơn chưa hẹn khi có lọc ngày.

## Chạy lại

Dùng PostgreSQL 16 trống tên bắt đầu bằng fulfillops_test và cấu hình theo .github/workflows/ci.yml. Chạy npm ci, npm run setup, npm run check, npm run lint, npm run build. Deploy migration và seed workspace backend. Khởi động API và Vite, kiểm cả hai đường /api/health/database, chạy npm run test:admin:integration --workspace=@fulfillops/backend rồi npm run test:release. Tìm B14 trong log và kiểm riêng các dòng lý do. Windows dùng Docker PostgreSQL và PowerShell thay cho initdb trong run.sh. Node 24.21.0. Trích log cục bộ dưới đây.
~~~text
ℹ tests 6
ℹ pass 6
ℹ fail 0
ℹ skipped 0
ℹ tests 80
ℹ pass 80
ℹ fail 0
ℹ skipped 0
ℹ tests 4
ℹ pass 4
ℹ fail 0
ℹ skipped 0
✔ TC-029: chọn kết quả, ngày và xóa lọc khi phản hồi trước về muộn (35.6261ms)
✔ B14 TC-028: hướng dẫn thử lại theo mã tra cứu, không phản chiếu lỗi lưu (1.4525ms)
ℹ tests 58
ℹ pass 58
ℹ fail 0
ℹ skipped 0
✔ B14 TC-029: 5 đặt, 3 giao, 1 hoàn, 1 mất (1309.696ms)
✔ B14 TC-029: lọc trước phân trang theo lô, kết quả và ngày Việt Nam (3627.9618ms)
✔ B14 TC-035: lỗi audit hoàn tác sửa đơn và vận đơn nháp (1122.1971ms)
✔ B14 TC-037: 409 giữ nguyên cả hai kho, phân bổ, nhiệm vụ và sổ (1704.5799ms)
✔ B14 TC-028: lỗi ghi đơn hai, SKU dòng ba và hai nháp hợp lệ (713.1383ms)
✔ B14 NFR-06: kiểm người, giờ và thống kê lý do trên sáu ID sự kiện mới (1654.3652ms)
ℹ ORDER_UPDATED có lý do: 0/2
ℹ ORDER_CONFIRMED có lý do: 0/2
ℹ CARRIER_SHIPMENT_HANDED_OVER có lý do: 0/2
✔ B14 TC-029: hai SKU từ kho đến bàn giao, xem tiến độ không ghi dữ liệu (1672.2949ms)
✔ B14 TC-004: Origin trước cấp phiên và hai header sau cấp phiên (525.4914ms)
ℹ tests 52
ℹ pass 52
ℹ fail 0
ℹ skipped 0
~~~
