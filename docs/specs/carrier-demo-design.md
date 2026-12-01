# CR-001 · Thiết kế, quyết định và nâng cấp

**v0.3, chờ duyệt phạm vi thu gọn.** Điểm so sánh `d1d7d729517d9263739ffba112427f3b483dcc04`, runtime nền `61b78a7`. [SPEC-007](SPEC-007-carrier-demo.md) · [Bản đồ thay đổi](carrier-demo-final-review.md).

## Decision Log

Các ID DEC-CD-01–09 kế thừa nghĩa ở `d1d7d72`. Bảng dưới cập nhật phần thay đổi. Bằng chứng trước đó và các quyết định kỹ thuật cũ còn truy được trên Git.

| ID | Quyết định cho v0.3 | Lý do |
| --- | --- | --- |
| DEC-CD-01/02 | Giữ ba role cố định, quyền Admin riêng, bàn giao nguyên lô và một vận đơn chưa hủy/lô. | Đủ quản trị và bảo toàn trách nhiệm giữ hàng của đồ án. |
| DEC-CD-03 | Simulator trong Transport cấp mã và ghi một kết quả sau bàn giao. Dự kiến hoàn là sự kiện riêng; kho xác nhận thực nhận. | Giữ khả năng demo offline, nguồn và người kích hoạt, bỏ bước start riêng. |
| DEC-CD-04/09 | Phiếu thực nhận hai loại. Lô con trỏ thẳng về gốc, đếm số lô con đã xuất, mặc định tối đa hai từ cấu hình chung. CLOSED_SHORT lưu ở Order, audit giữ lượng thiếu và chứng cứ. | Bảo toàn tồn và số giao mà không cần cây lineage, snapshot chính sách hay thực thể mất/hỏng. |
| DEC-CD-05 | Chuyển một lần khi đối soát xong; dữ liệu Trip cũ chỉ đọc sau chuyển. | Tránh vận hành song song hai mô hình. DB đích chưa xác minh thì phải kiểm trước triển khai. |
| DEC-CD-06 | Dùng kết quả có sẵn làm nguồn. Control gọi command sở hữu cho xử lý mới. Hoãn đề xuất/xếp hạng/KPI Carrier. | Tái sử dụng cùng bất biến và giảm API/luồng phê duyệt. |
| DEC-CD-07 | Một cờ active, giới hạn khai báo rõ, DRAFT tự giữ chỗ. Ngày lấy từ hạn bàn giao theo giờ Việt Nam. | Dùng chính vận đơn và khóa Carrier để tránh ghi hai nguồn giữ chỗ. |
| DEC-CD-08 | Hạn bàn giao thuộc vận đơn, hạn giao đủ thuộc Order; quá hạn tính khi đọc và thay đổi có audit. | Đủ theo dõi chậm và giải thích lịch sử. |

Các chi tiết cần xác nhận nằm tại [bàn giao và đề cương](carrier-demo-final-review.md#quyết-định-cần-xác-nhận).

## Mô hình dữ liệu và quyền ghi

```mermaid
erDiagram
  ORDER ||--|{ ORDER_ITEM : contains
  ORDER ||--o{ ALLOCATION : allocated
  WAREHOUSE ||--o{ ALLOCATION : supplies
  ALLOCATION ||--|{ ALLOCATION_ITEM : contains
  ORDER_ITEM ||--o{ ALLOCATION_ITEM : allocated
  ALLOCATION ||--o{ ALLOCATION : original_for
  ALLOCATION ||--o| WAREHOUSE_TASK : prepares
  CARRIER ||--o{ CARRIER_SHIPMENT : receives
  ALLOCATION ||--o{ CARRIER_SHIPMENT : history
  TRIP |o--o{ DELIVERY_ATTEMPT : legacy
  CARRIER_SHIPMENT |o--o| DELIVERY_ATTEMPT : result
  DELIVERY_ATTEMPT ||--|{ DELIVERY_RESULT_LINE : contains
  ALLOCATION_ITEM ||--o{ DELIVERY_RESULT_LINE : reported
  DELIVERY_ATTEMPT |o--o{ RETURN_RECEIPT : returned
  RETURN_RECEIPT ||--|{ RETURN_RECEIPT_LINE : contains
  ALLOCATION_ITEM ||--o{ RETURN_RECEIPT_LINE : counted
  USER |o--o{ AUDIT_LOG : acts
```

| Bổ sung | Dữ liệu tối thiểu và bất biến |
| --- | --- |
| Admin/Auth | Thêm role ADMIN, cập nhật User có version. Giữ enum DRIVER để đọc lịch sử, không cấp quyền vận hành. Session revoke theo nghiệp vụ Auth. |
| Carrier/Shipment | Carrier UUID/code/name/active/limit/version. Shipment UUID, mã DEMO unique, allocation_id, carrier_id, trạng thái, handover_due_at, thông tin bàn giao và version. Dùng index theo Carrier/hạn/trạng thái và unique Allocation có shipment chưa hủy. Count theo ngày lấy từ shipment, không lưu một bộ đếm quota riêng. |
| Attempt / ResultLine | Giữ Trip và lịch sử cũ. Attempt mới có carrier_shipment_id, source, người kích hoạt. Có đúng một parent Trip hoặc Shipment và tối đa một attempt cho mỗi shipment. Source thiếu ở row cũ vẫn null. Tái dùng line, không lưu số giao tại Shipment hoặc Order. |
| Return / Allocation | Phiếu Carrier tham chiếu attempt, giữ lượng nhập được và không đủ điều kiện từng dòng. Lô con thêm retry_no, trỏ thẳng về allocation gốc. Unique root + retry_no cho lô con chưa hủy. Lịch sử không đủ provenance giữ nguyên. |
| Order / Audit | Hạn giao đủ ở Order. Lưu outcome CLOSED_SHORT và thời điểm ở Order; số thiếu, lý do và chứng cứ theo dòng lưu ở AuditLog. Dùng audit cho thay đổi hạn, bàn giao thất bại, đóng thiếu và tín hiệu dự kiến hoàn. Không thêm thực thể hồ sơ đóng thiếu. |

### Tính nguyên tử

Lệnh có nguồn Order khóa Order trước khi đổi sức chứa, số lượng hoặc điều kiện đóng thiếu. Sau đó khóa Allocation/gốc theo ID, Carrier theo ID, Shipment và các dòng cần cập nhật. Nếu đổi Carrier, khóa cả hai Carrier theo ID rồi kiểm lại dữ liệu. Admin đổi capacity chỉ khóa Carrier và tính count theo cùng ngày/nguồn. Ghi receipt/recovery dùng khóa Order/gốc và các dòng tồn theo hợp đồng kho hiện có. Rule/custody, tồn và audit phải commit hoặc rollback cùng lệnh; idempotency đọc lại kết quả trong cùng phạm vi quyền. Auth bảo vệ Admin cuối và phiên cũ bằng kiểm tra lại khi ghi. [Hợp đồng cụ thể](carrier-demo-boundaries.md).

## Dependency và ranh giới sở hữu

Chỉ nguồn sở hữu được ghi. Orders quản nhu cầu, hạn giao đủ, tiến độ đọc và kết thúc thiếu. Fulfillment/Warehouse quản phân bổ, task, xuất, phiếu hoàn và giao lại. Inventory giữ số dư/movement. Transport quản vận đơn, năng lực sử dụng, bàn giao và kết quả. Control đọc tín hiệu và gọi lệnh của owner. API/client dùng chung quyền và DTO. [Ownership, overlap, interface và WBS](carrier-demo-boundaries.md).

## Nâng cấp và chuyển tiếp

**Bằng chứng lượt rà này.** Kiểm tra PostgreSQL local ở `127.0.0.1:5432` và socket local không có phản hồi. Docker daemon không truy cập được. Checkout này chưa có cấu hình trỏ tới DB đích. Vì vậy trạng thái chuyến hoạt động là **chưa xác minh**, chưa có kết luận count bằng 0. Báo cáo nghiệm thu ghi các DB thử ở lượt trước, không dùng thay cho truy vấn hiện tại.

1. Chọn DB đích, chụp sao lưu và dùng truy vấn chỉ đọc để kiểm kê. Lưu tổng theo trạng thái, đơn/lô liên quan tới chuyến mở và số dư tồn ở cùng revision. Điều kiện tối thiểu kiểm trên đúng DB ngay trước chuyển:

   ```sql
   SELECT status, count(*) AS trips
   FROM trips
   WHERE status IN ('DRAFT', 'READY', 'IN_TRANSIT')
   GROUP BY status
   ORDER BY status;
   ```

2. Có chuyến mở thì chưa triển khai lên DB đó. Trên bản hiện hành: kiểm hàng còn ở điểm xuất rồi hủy DRAFT/READY thông qua lệnh cũ. Chuyến IN_TRANSIT được hoàn tất bằng nghiệp vụ cũ khi có kết quả xác thực, gồm đối soát lượng hoàn còn chờ. Nếu không thể kết thúc bằng lệnh cũ hoặc còn sai lệch chưa giải quyết, giữ trạng thái chờ và trình chứng cứ cho nhóm quyết định trước khi chuyển. Không ghi tay số tồn để hợp thức hóa.
3. Đối soát lượng từ kết quả legacy bằng tổng từng `allocation_item_id`: số đã xuất trừ số giao thành công và tổng thực nhận đã xác nhận. Tách nghiệp vụ chưa khép khỏi dữ liệu chỉ còn dùng để đọc. Ngay cả khi truy vấn không có dòng, đối chiếu các lô legacy đã dispatch có kết quả thiếu/thất bại mà lượng còn ngoài kho chưa xử lý, phiếu còn dở hoặc giao lại legacy đã tạo. Đối soát lô giao lại legacy đang HELD/ISSUED bằng nghiệp vụ cũ, hoàn tất hoặc hủy đúng điều kiện trước chuyển để không phải đoán lượt hoặc nguồn hoàn. Các lô thông thường chưa dispatch vẫn đủ điều kiện xét mô hình mới. Không cấp vận đơn mới cho lô đã dispatch. Mọi custody không rõ phải xử lý trước chuyển. Nếu lịch sử thuần túy thiếu thông tin giải thích mà số dư đã đối soát, tiếp tục đọc giá trị thiếu.
4. Chặn ghi trên bản cũ trong cửa sổ triển khai. Migrate cộng thêm trên bản sao/DB thử trước. Xác minh giữ ID, quan hệ, số dư, audit và kết quả. Chuyển sang bản mới một lần sau khi chạy lại kiểm kê. Endpoint ghi Trip/Driver/Vehicle và quyền DRIVER vận hành bị chặn. Coordinator đọc lịch sử, một luồng mới chạy sau chuyển. Không dùng marker runtime hoặc bộ writer song song.
5. Nếu migration lỗi, giữ hệ thống ở bản cũ trước khi ghi dữ liệu Carrier hoặc dùng phương án restore đã thử sau khi đối chiếu. Sau khi có thao tác Carrier, sửa tiến hoặc đối soát và có phương án phục hồi đã duyệt để giữ các lần bàn giao/kết quả phát sinh. Kiểm chứng bằng TC-128–132 trên DB sạch và DB nâng cấp.

**Phạm vi:** Các chuyến lưu lịch sử giữ bảng và ID. Hồ sơ của ba Sprint chính thức và phần mở rộng ngoại lệ giữ nguyên.
