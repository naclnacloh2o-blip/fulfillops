# Đối chiếu phần B sau khi tích hợp #19

Vị trí theo dòng bản nền trong docs/sprint-3. Bác bỏ nếu lệch bất kỳ giá trị nào hoặc thao tác bị từ chối làm đổi dữ liệu nghiệp vụ.

|Mã và tài liệu|Vai trò, dữ liệu và phép thử|Kỳ vọng|
|---|---|---|
|B1 DOC-04:32–130, DOC-05:37,97–98,147|Rà 60 TC hai chiều. Điều phối sửa liên hệ trên vận đơn nháp cùng phiên bản và chặn ghi ORDER_UPDATED. Đổi kho đơn 10 sang kho thiếu, ngừng hoặc sau bàn giao.|Không lệch UC/AC/NFR. Một lần thắng tranh phiên bản, lỗi audit 500 hoàn tác. Ba lỗi 409 giữ tồn/giữ/DEDUCT 100/10/0 hai lần rồi 90/0/1. Đã nhận nguyên dòng TC-037 của Kiên từ #17 qua main 480e38f.|
|B2 UC-01 AC-01.4 DOC-02:75–92 TC-004 DOC-04:32|Điều phối login thiếu/đủ Origin chưa có CSRF, tạo đơn và logout thiếu từng header, logout đủ rồi dùng cookie cũ|400/200, bốn lần 403, 204/401|
|B3 UC-12 AC-12.2 DOC-02:388–393 TC-028 DOC-04:70|Điều phối nhập hai đơn, lỗi ghi đơn hai, SKU sai dòng 3 rồi file đúng|500 không lộ DB, 422 đúng dòng, cả hai không lưu đơn/item/audit. 201 hai nháp|
|B4 NFR-06 DOC-03:27|Điều phối sửa hai lần, xác nhận và bàn giao hai đơn. Đọc theo ID|Cả 6 sự kiện phải có người, giờ và lý do đúng theo từng đơn hoặc vận đơn.|
|B5 UC-13 AC-13.1–2 DOC-02:409–427 TC-029 DOC-04:71|Điều phối xem đơn 5 giao 3 hoàn 1 mất 1, nhiều SKU, hủy bù. Lọc cùng trạng thái theo kết quả, hạn, lô và trang. Thử tài khoản kho|Thiếu 2, đủ chỉ số theo SKU, không cộng lặp, tổng đúng, chỉ đọc, kho không thấy dữ liệu ngoài quyền|

## Bằng chứng và giới hạn

- B1. Trước sửa, TC-023/049/054 có AC-07.4 nhưng thiếu UC-07 cho kiểm kê, bàn giao và nhận hoàn trên đối tượng ngừng hoạt động. Đã thêm UC-07. TC-035 thiếu NFR-04/05 trong DOC-05, đã nối cả hai chiều. TC-013 chỉ nhắc quy trình sau khi ngừng đối tác, TC-048 chỉ dẫn rà soát tiếp nên giữ nguyên cột chính. Script doi-chieu.py từ QA 2b88221 cho 60/60 mã mỗi bảng, từ 4 lệch về 0, không lệch chiều ngược UC/NFR. Kiểm riêng 88 cặp TC–AC trong bảng ngược đều thuộc nhóm UC chứa TC ở bảng thuận, đủ 78 AC. Đây là kiểm tra liên kết. Chưa nghiệm thu hành vi của cả 60 ca.
- TC-012 tồn 0 và TC-036/037 giao diện là Sprint 1. Sprint 3 xem sprint3-catalog-extra cho đối tác, sprint3-orders cho chọn kho, không chia đơn, xác nhận nguyên tử, tranh tồn và đổi kho. Các unit test giữ hàng, cộng dồn SKU và lý do đổi kho chỉ kiểm từng điều kiện. Trong sprint3-handover-legacy, ca tranh phiên bản đã có cho 200/409. Bổ sung chặn INSERT audit của đúng đơn nháp và ba lỗi đổi kho INSUFFICIENT_AVAILABLE_STOCK, WAREHOUSE_INACTIVE, ORDER_ALREADY_HANDED_OVER. So dấu vết nội dung chín bảng trước/sau gồm cả hai kho, lô và nhiệm vụ. Không sửa logic tồn.
- B2. DOC-02 dòng 85 cũ gộp đăng nhập vào nhóm cần CSRF. SPEC-001 dòng 56–59 và sprint3-session chứng minh Origin trước, CSRF sau khi cấp phiên. HTTP đúng như bảng. Giữ test phiên hết hạn. Đối chiếu riêng của thành viên ở #18.
- B3. Trước đây UC-12 gộp lỗi lưu vào lỗi theo dòng. SPEC-003 dòng 102–105 và test TC-028 trên PostgreSQL xác nhận ba kết quả trong bảng. Trigger chỉ chặn mã đơn thứ hai. 500 có X-Request-Id và details rỗng. Khi giả lập 500 chứa thông tin nội bộ, frontend cũ hiển thị nguyên message. Bản thử hiện hướng dẫn thử lại kèm mã nếu có.
- B4 trước sửa tại `54d2151`. Hai đơn mới, mỗi đơn sửa một lần, xác nhận và bàn giao một lần. Kiểm theo đúng ID đơn/vận đơn. Cả sáu có người và giờ nhưng 0/6 có reason. orders.service ghi thay đổi và xác nhận, carrier-shipment.service ghi kiểm đếm và chứng từ, order-write mặc định reason null. Test chỉ đo tình trạng này. Không ghi lại lịch sử.
- B5. API cũ chỉ trả đặt/giao, bộ lọc trả 400 unknown_query_param. Test reconciliation.integration dựng dữ liệu lô trong PostgreSQL, gọi HTTP thật cho kết quả, hoàn, đóng thiếu, đối soát và tiến độ. Đã kiểm 5/3/1/1, lô bù hủy, hai SKU, 403 của kho, kiểm chỉ đọc, hai ngày liền kề, đơn không hạn, cùng lô CONFIRMED có DELIVERED và IN_TRANSIT, hai trang. UI dùng JSDOM và fetch giả lập trong order-workflow-ui, gồm xóa lọc khi phản hồi cũ đến muộn. Chưa đo tải lớn cho bộ lọc kết quả, phải duyệt ứng viên theo nhóm 250.

## Quy tắc áp dụng và cách tái hiện

- B3 giữ thông báo thử lại và mã tra cứu nếu có khi lỗi lưu CSV không xác định dòng.
- B4 yêu cầu người sửa nhập lý do khi sửa đơn nháp hoặc liên hệ. Sau khi giữ đủ hàng, hệ thống ghi kho đã giữ hàng. Sau khi kiểm đếm khớp, hệ thống ghi số dòng khớp phân bổ. Chứng từ lưu riêng. Không điền lại lịch sử cũ.
- B5 lọc từ 00 giờ Việt Nam đến trước 00 giờ hôm sau, loại đơn chưa hẹn chỉ khi lọc ngày.

Từ bản clone nhánh `main` (không cần lấy commit từ nhánh ngoài), làm theo đúng khối lệnh tự chứa tại [Mục 4 báo cáo nghiệm thu tích hợp](ket-qua-kiem-thu-tich-hop.md#4-hướng-dẫn-tái-lập-kết-quả-kiểm-thử-trên-máy-local-không-cần-docker) để chạy trực tiếp `test:admin:integration` và `npm run test:release` (**214/214** bài đạt). *(Lưu ý tham khảo nội bộ: nếu clone đủ tất cả nhánh phụ gồm `origin/qa/doi-chieu-sprint-3` và đã đưa `initdb`/`pg_ctl` của PostgreSQL 16 vào `PATH`, có thể trích thêm script phụ trợ `70a1cbfd69a921174f39f44149d17d85d3a0ed6e:docs/kiem-chung/phan-b/tai-hien/run.sh`, nhưng bước này không bắt buộc để tái hiện trên `main`).*

Script tạo DB riêng, chạy migration, seed, API và Vite, kiểm tra admin trước release rồi dừng dịch vụ. Đọc `out/release.log` trong thư mục thử được in ra. Tìm `B14 NFR-06` trong `backend/test/sprint3-handover-legacy.integration.test.cjs`. Ca này đối chiếu nội dung lý do theo ID cho hai đơn (một và hai dòng hàng), kiểm tra ba nhóm mỗi nhóm 2/2. Thử thiếu lý do, chỉ dấu cách hoặc 501 ký tự phải trả 422 và không đổi dữ liệu. Trên bản cũ thiếu lý do vẫn trả 200. Không suy rộng kết quả B4 cho toàn bộ NFR-06.

## Lần kiểm tra trước trên nền 57a5b56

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

## Kiểm tra lại PR #19 ngày 21/12/2026

Nhánh gốc `c41352f0570a16e32d027117ae214463591d52d6` ghép main `480e38fb5a2b5af7bc9e54e0545c2bd9475363c4` thành `a05f1524970fe3ea616787f77b5ac95c0f330ff0`. Cột trước dùng bản ghép sạch. Cột sau dùng cùng HEAD với thay đổi ở OrdersPage, orders.validation và hai tệp test trong lần sửa này. Bộ đối chứng lấy nguyên từ QA `70a1cbfd69a921174f39f44149d17d85d3a0ed6e`, không ghép QA.

Windows, Git Bash, Node 24.21.0. Chạy `npm ci`, `npm run setup`, `npm run build`. Dùng hàm Bash tạm ánh xạ python3 sang Python 3, liên kết thư mục sang junction và các lệnh PostgreSQL sang container postgres:16 riêng từng lượt. DB cổng 55637, API 3547, Vite 5547 chỉ mở ở loopback. Sau sửa chạy lại `npm run check`, `npm run lint`, `npm run build` đều đạt, rồi chạy lại hai lệnh dưới. Đếm theo đạt/lỗi/bỏ qua.

| Lệnh từ gốc worktree | Trước | Sau |
|---|---|---|
| `bash ../kit/chay-ui.sh` | 0/1/0. Sau PATCH, bộ chọn vẫn DELIVERED nhưng truy vấn mất lọc và hiện lại DH-QD01. | 1/0/0. Truy vấn giữ DELIVERED, dòng sai biến mất. Test hồi quy kiểm thêm dòng DH-DONE. Tạo, sửa, xác nhận và hủy cùng làm mới qua bộ lọc hiện hành. |
| `bash ../kit/chay-api.sh` | 0/1/0. Lịch sử nhận fulfillment_status và expected_delivery_at, trả 200 cùng dữ liệu. | 1/0/0. Cả hai trả 400 INVALID_QUERY. Test tích hợp kiểm thêm page=1 và page_size=1. Danh sách vẫn lọc theo ngày và kết quả. |

`bash ../tai-hien/run.sh suite` sau sửa đạt **202/202**, 0 lỗi, 0 bỏ qua. Gồm 6 admin, 80 backend unit, 4 frontend API, 59 frontend TS/React và 53 tích hợp Sprint 3.

Tại `54d2151`, B4 mới thống kê được 0/6 lý do. Quy tắc và cách kiểm sau sửa ở đầu tài liệu.
