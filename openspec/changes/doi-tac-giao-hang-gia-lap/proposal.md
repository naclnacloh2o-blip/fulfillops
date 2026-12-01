## Why

CR-001 hỗ trợ doanh nghiệp thuê ngoài việc giao hàng và giữ bằng chứng về bên giữ từng lô đã xuất. Phương án đồ án dùng kịch bản nội bộ có thể chạy offline. [Business Objectives và Business Rules](../../../docs/business/carrier-demo.md).

## What Changes

Bước 1.1 kế thừa giao ước tại 721380e, bổ sung FR-057–061.

- Thêm quản trị tài khoản nội bộ và danh mục đơn vị vận chuyển, có audit và thu hồi phiên.
- Thêm vận đơn cho lô ISSUED, ghi bàn giao toàn lô, kết quả giả lập từng dòng và truy tiến độ qua hai kho.
- Thêm năng lực số lô/ngày, lựa chọn theo ngày, hạn bàn giao/giao đủ và trạng thái quá hạn dẫn xuất.
- Đối soát theo dòng, kỳ vọng hoàn/tồn thực nhận, giới hạn giao lại và kết thúc giao thiếu.
- Nối ngoại lệ, hàng thực trả và giao lại với nguồn kết quả. Giữ dữ liệu và đường xử lý chuyến nội bộ chuyển tiếp.
- Cổng hãng, API thật, GPS, tuyến, xe của hãng, phí/COD, hợp đồng và bồi thường thuộc phạm vi mở rộng.

## Capabilities

### New Capabilities

- `carrier-demo`: Admin, chọn đối tác, vận đơn, bàn giao, kết quả giả lập, xử lý ngoại lệ và cutover.

### Modified Capabilities

Các capability lịch sử đang nằm trong các change riêng. CR-001 có requirements mới và crosswalk tới auth, orders, transport, warehouse-fulfillment và operations-control trong [RTM](../../../docs/specs/carrier-demo-traceability.md). Giữ artifact của bản nghiệm thu để truy revision.

## Impact

Chạm Auth/Admin, Orders, Fulfillment, Inventory, Transport, Control, frontend, migration và test tích hợp. [SPEC-007 và API](../../../docs/specs/README.md#đề-xuất-sau-nghiệm-thu--đối-tác-giao-hàng-giả-lập). Phiên bản này đang chờ duyệt tài liệu ở Bước 1.
