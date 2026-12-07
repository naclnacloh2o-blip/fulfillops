## Why

CR-001 hỗ trợ giao phần hàng đã xuất cho đối tác, truy mã và số giao thực tế trong đồ án. [Bối cảnh](../../../docs/business/carrier-demo.md).

## What Changes

- Giữ ba role vận hành. Thêm quản trị tài khoản và danh mục Carrier.
- Vận đơn DRAFT giữ chỗ theo ngày ngay khi tạo. Điều phối bàn giao nguyên lô và ghi kết quả bằng simulator nội bộ.
- Giữ hai thời hạn và tính quá hạn khi đọc. Giữ chứng cứ nhận trả, giao lại hữu hạn và CLOSED_SHORT.
- Chuyển đổi sau đối soát, giữ dữ liệu cũ chỉ đọc. [Đối chiếu yêu cầu và hồi quy](../../../docs/specs/carrier-demo-traceability.md#4-crosswalk-và-hồi-quy).

## Capabilities

### New Capabilities

- `carrier-demo`: quyền, bàn giao, kết quả, hàng hoàn và giao lại theo phạm vi v0.3.

### Modified Capabilities

Các hợp đồng nền tiếp tục truy theo [SPEC và RTM](../../../docs/specs/carrier-demo-traceability.md).

## Impact

Auth/Admin, Orders, Fulfillment/Warehouse, Inventory, Transport, Control và UI. Đề xuất/xếp hạng, scheduler mới, KPI nâng cao và hãng thật hoãn. Triển khai chờ duyệt phạm vi và SHA.
