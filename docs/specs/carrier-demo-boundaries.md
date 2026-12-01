# CR-001 · Phân rã, overlap và hợp đồng tích hợp

[WBS TV1–TV8](../carrier-demo-wbs.md) · [API](SPEC-007-api-contract.md) · [RTM](carrier-demo-traceability.md). Phân công thực tế của Sprint cũ giữ nguyên. Bảng dưới mô tả ranh giới triển khai và ca kiểm tra từng biên.

| Nguồn ghi và owner | Bên đọc hoặc gọi | Interface và bất biến | Ca kiểm hợp đồng |
| --- | --- | --- | --- |
| Auth/Admin, User và Session | Guard, frontend, Fulfillment | Role cố định, scope kho, quản trị khóa/đổi role có revoke và bảo vệ Admin cuối. Gán kho/đổi task vẫn là command của Fulfillment. | TC-103–107, TC-131 |
| Catalog và Inventory | Orders, Fulfillment, Warehouse | Availability dùng tồn trừ lượng giữ theo baseline. Inventory ghi movement khi giữ/xuất/nhập trả. Giao vận chỉ đọc số lượng nguồn. | SPEC-002/004, TC-121/123–124/146–147 |
| Orders, OrderItem và hạn giao | Fulfillment, Transport, Control, UI | Đơn đã xác nhận là đầu vào phân bổ. Orders tính đủ/thiếu theo dòng duy nhất, sở hữu deadline và CLOSED_SHORT. Giữ Order.status cho tiếp nhận. | TC-121/139–144/151–152 |
| Fulfillment, Allocation và Task | Transport, Warehouse, Orders | Chỉ ISSUED và lượng đã xuất là nguồn tạo mã. Tạo lô con dưới khóa gốc/Order, giới hạn theo lượt đã xuất và lượng trả đủ điều kiện. | TC-111/125–126/149–150/155 |
| Admin/Carrier | Transport | Trạng thái và hạn mức cấu hình. Cùng khóa Carrier với các thao tác đổi nguồn giữ chỗ; hạ limit không thấp hơn cam kết hôm nay/tương lai. | TC-108–110/133–136 |
| Transport, Shipment, Attempt và ResultLine | Orders, Return, Control | DRAFT giữ chỗ, chỉ nhận đủ nguyên lô mới chuyển bên giữ. Kết quả local đủ dòng, bất biến, không cộng trùng. Hai cờ quá hạn/đủ giao có owner riêng. | TC-111–122/134–140 |
| Transport yêu cầu thu hồi trước bàn giao | Warehouse, Orders, Fulfillment | Khóa Order/lô cùng handover, ghi mốc yêu cầu và hủy DRAFT trong cùng transaction. Phần thực nhận do Warehouse đối soát. | TC-153 |
| Warehouse xác nhận hoàn/thu hồi, Inventory ledger | Fulfillment, Orders | Kiểm đúng kho và lượng còn ngoài. Confirm gọi Inventory tăng đúng lượng đủ điều kiện trong cùng commit. Phiếu ghi vật lý theo nguồn. Kho gốc hoàn tất thu hồi khi từng dòng đủ thực nhận, hỏng và thiếu/mất có chứng cứ. | TC-123–126/145–148/154 |
| Control đọc thiếu/trễ/lỗi | Coordinator/UI và owner commands | Đọc nguồn đã chuẩn hóa. Thao tác nhận trả/giao lại/đóng thiếu đi qua owner. Hồi quy đường liên quan, giữ chứng cứ/SPEC cũ cho nhánh hoãn. | TC-127/132, TC-148–152 |
| Vận hành chuyển đổi DB | Auth, Transport, Orders | Đối soát xong mới bật bản mới. Giữ dữ liệu lịch sử, chặn legacy writer/role. | TC-128–132 |

## Overlap cần giải quyết

| Bằng chứng ở baseline | Quyết định v0.3 |
| --- | --- |
| Control từng trực tiếp ghi Allocation, Task, Inventory và movement khi thay phân bổ/giao lại. ReturnService trực tiếp tạo phiếu và cập nhật tồn. [Audit chi tiết](../business/carrier-demo-impact-audit.md). | Chỉ tách command cần dùng cho giao lại và nhận trả trong CR-001. Giữ invariant tại Fulfillment và Warehouse/Inventory. Các đường thay phân bổ nâng cao và đề xuất legacy nằm trong phạm vi hồi quy của bản cũ, không mở thêm hệ thống đề xuất cho Carrier. |
| Điều phối Trip cũ gọi TransportService tại `recommendations.service.ts:241–260`. | Đây là phụ thuộc hợp lệ. Dùng bản cũ để hoàn tất nếu preflight phát hiện chuyến mở. Writer bị chặn sau chuyển. |
| Nhiều màn hình cùng cần số giao, còn thiếu và cờ quá hạn. | Dùng một công thức Orders và một phép đọc hạn tại owner. Control không lưu số tính lại hoặc sinh scheduler mới. |

Thứ tự tích hợp: Auth và dữ liệu nền → lô ISSUED và Carrier → vận đơn/bàn giao/kết quả → Orders/hoàn/giao lại/đóng thiếu → hồi quy và demo. TV1 điều phối schema và review hợp đồng. TV5 đối chiếu API, DB, audit và Chromium với cùng SHA. File dùng chung không làm phát sinh đồng sở hữu quy tắc.
