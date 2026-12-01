# Kiến trúc nghiệp vụ xuyên Sprint

[Thiết kế đề xuất CR-001](specs/carrier-demo-design.md) ghi ERD, dependency, cutover và các quyết định cho mô hình đối tác giả lập. Phần dưới là kiến trúc baseline.

Mỗi Sprint được nghiệm thu qua các tiêu chí và trường hợp kiểm thử trong đặc tả của Sprint đó. SRS gốc lưu bối cảnh và lộ trình. Các quyết định đã cụ thể hóa ở đây được áp dụng qua SPEC và hợp đồng API tương ứng.

| Quyết định | Căn cứ | Phạm vi và ảnh hưởng |
| --- | --- | --- |
| ADR-01. Giữ trạng thái tiếp nhận đơn độc lập với xử lý kho và giao hàng | Đơn xác nhận có thể chia cho nhiều kho và nhiều chuyến, mỗi phần tiến triển khác nhau | S1–S4. Order.status phản ánh tiếp nhận/hủy. Tiến độ xử lý suy ra từ trạng thái phân bổ, tác vụ và giao hàng. |
| ADR-02. Giữ tồn khi duyệt phân bổ, trừ tồn khi xuất kho | Giữ hàng tránh hứa cùng số lượng cho hai đơn. Sổ kho phản ánh hàng thực rời kho | S2–S4. Giữ tăng reserved, hủy trước xuất giảm reserved, xuất giảm cả on-hand và reserved. S3 không trừ lần thứ hai. |
| ADR-03. Dùng lô phân bổ theo đơn và kho làm đơn vị giao | Lô đã xuất có nguồn hàng và tập sản phẩm xác định rõ | S3–S4. Một lô đang giao chỉ gắn với một chuyến. Trả hàng xác nhận trước khi đưa lại vào tồn. |
| ADR-04. Điều phối viên duyệt mọi điều chuyển | Gợi ý dựa trên snapshot có thể mất hiệu lực do giao dịch khác | S4. Ghi người duyệt, lý do, trước/sau và chạy lại điều kiện trong giao dịch. |
| ADR-05. Không gán lại nguồn gốc tồn cũ thiếu chứng từ | Sổ kho dùng để giải trình | S1–S4. Migration cộng thêm bảng/cột, giữ dữ liệu hiện có và không quy tồn mở sổ cho một đơn cụ thể. |

## Mô hình dữ liệu và ranh giới trách nhiệm

```mermaid
erDiagram
  Order ||--|{ OrderItem : contains
  Product ||--o{ OrderItem : snapshots
  Product ||--o{ Inventory : tracked
  Warehouse ||--o{ Inventory : stores
  Inventory ||--o{ InventoryMovement : records
  Order ||--o{ Allocation : splits
  Warehouse ||--o{ Allocation : fulfills
  Allocation ||--|{ AllocationItem : contains
  OrderItem ||--o{ AllocationItem : apportioned
  Allocation ||--|| WarehouseTask : assigned
  Allocation ||--o{ Shipment : attempts
  Trip ||--o{ Shipment : carries
  Vehicle ||--o{ Trip : used
  Driver ||--o{ Trip : drives
  Shipment ||--o{ DeliveryResult : reconciles
  Order ||--o{ Alert : monitored
  Alert ||--o{ Recommendation : ranks
  Recommendation ||--o{ Reallocation : approval
  Reallocation ||--|| AuditLog : records
```

Sơ đồ mô tả mô hình nghiệp vụ đích. Driver là tài khoản vai trò tài xế. Shipment và DeliveryResult có thể dùng dữ liệu cùng bảng chi tiết chuyến khi vòng đời và khóa vẫn được bảo toàn. Alert được tính từ trạng thái nghiệp vụ và lưu từng lần phát hiện để truy lịch sử. Recommendation lưu snapshot đầu vào, thành phần xếp hạng và quyết định; chỉ lệnh đã duyệt mới thay nguồn dữ liệu.

| Biên giao dịch | Dữ liệu được cập nhật cùng nhau | Bất biến |
| --- | --- | --- |
| Duyệt hoặc hủy phân bổ | Đơn, lượng giữ, allocation, task, movement, audit | Tổng phần hiệu lực bằng lượng của từng dòng trong phương án đã duyệt. |
| Xuất kho | Task, allocation, on-hand, reserved, movement, audit | `0 ≤ reserved ≤ on-hand`. Mỗi lô chỉ trừ tồn khi chuyển từ HELD sang ISSUED. |
| Lập/phân công chuyến | Chuyến, tài xế, phương tiện và lô đã xuất | Lô chỉ có một chuyến đang hoạt động. Kho lấy hàng, tải và lịch phải thỏa tại thời điểm giữ chỗ. |
| Ghi nhận giao hàng | Kết quả theo từng mặt hàng, trạng thái chuyến, audit | Số giao thành công cộng số chưa giao bằng số đã bàn giao cho chuyến. |
| Điều phối lại | Tài nguyên nguồn và đích, nguồn cảnh báo, audit quyết định | Đọc lại khuyến nghị trước khi ghi, mọi phần cùng commit hoặc rollback. |

## Quan hệ phân quyền

Điều phối viên quản lý danh mục, đơn, phân bổ, nhân sự được gán kho, tài nguyên vận chuyển và phê duyệt xử lý sự cố. Nhân viên chỉ thao tác với tác vụ được giao trong kho của mình. Tài xế xử lý chuyến được gán. Trường giao nhận trên chuyến phải được giới hạn theo chính sách của SPEC-005. Giao diện giảm lựa chọn sai vai trò, còn API kiểm soát quyền và phạm vi trên từng lần gọi.

## Phương án đã cân nhắc

- Dùng trạng thái chung cho cả đơn và chuyến sẽ làm mất chi tiết đơn tách kho. Chọn lưu trạng thái trên thực thể chịu trách nhiệm và dẫn xuất tiến độ đơn.
- Lưu Reservation riêng sẽ lặp số lượng đã cam kết. Chọn dùng AllocationItem trong trạng thái HELD làm chứng từ giữ và InventoryMovement ghi biến động.
- Trừ tồn ngay khi duyệt sẽ làm số tồn sổ lệch với hàng vật lý còn ở kho. Chọn trừ khi xuất và giữ riêng phần đã cam kết.
- Tự động điều phối lại sẽ khó kiểm soát thay đổi lịch, hàng và trách nhiệm. Chọn gợi ý giải thích được và giao dịch phê duyệt có audit.

Quyết định trên là giả định thiết kế của bản tích hợp, dựa trên phạm vi Sprint trong SRS gốc, dữ liệu đã có và yêu cầu nhất quán khi một đơn được tách ra nhiều nơi.
