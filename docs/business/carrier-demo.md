# Mô hình nghiệp vụ đối tác giao hàng giả lập

**CR-001 v0.3.** [Phạm vi thu gọn](../specs/carrier-demo-final-review.md) · [SPEC-007](../specs/SPEC-007-carrier-demo.md) · [RTM](../specs/carrier-demo-traceability.md).

## Bài toán, mục tiêu và nguồn yêu cầu

Doanh nghiệp có nhiều kho cần tiếp nhận một đơn, chuẩn bị đủ theo từng kho và biết ai giữ hàng từ khi xuất đến khi khách nhận. Doanh nghiệp chọn đối tác và xác nhận bàn giao. Đối tác chịu trách nhiệm với lô đã nhận. FulfillOps theo dõi lô, mã và kết quả; một service trong hệ thống giả lập đối tác cho demo offline.

| ID | Nhu cầu và dấu hiệu đạt |
| --- | --- |
| BP-014 → BO-08 | Bàn giao từng phần hàng đã xuất cho đơn vị bên ngoài. Một đơn chia hai kho có thể có hai mã, truy ra lô và thời điểm nhận nguyên lô. |
| BP-015 → BO-09 | Tránh ghi sai lượng giao và tồn khi hàng không đến đủ. Xem theo dòng đã giao, còn thiếu, giao thất bại và thực hoàn; ghi giao lại hoặc kết thúc thiếu có chứng cứ. |

Yêu cầu từ chủ dự án thu gọn về năm nhóm. Quản trị giữ quyền truy cập. Orders tiếp nhận và theo dõi đơn. Warehouse/Fulfillment giữ và xuất hàng. Transport bàn giao đối tác. Control hiển thị và hỗ trợ xử lý ngoại lệ. [Phạm vi chi tiết](../specs/SPEC-007-carrier-demo.md).

## Bên liên quan, tác nhân, vai trò và đối tượng dữ liệu

| Bên hoặc tác nhân | Trách nhiệm |
| --- | --- |
| Khách hàng và doanh nghiệp | Khách chờ đủ hàng. Doanh nghiệp giữ trách nhiệm với đơn, tồn, chuẩn bị và đối soát. |
| Đối tác vận chuyển | Danh mục có tên, trạng thái và giới hạn ngày. Đơn vị nhận nguyên lô để giao. Đồ án không cấp tài khoản đối tác. |
| ADMIN | Cấp tài khoản và vai trò, khóa/mở khóa, quản danh mục Carrier. Không kế thừa quyền vận hành. |
| COORDINATOR | Đơn, chọn kho/đối tác, xác nhận bàn giao, vận hành giả lập và xử lý ngoại lệ theo quyền. |
| WAREHOUSE_STAFF | Soạn, xuất theo task và phạm vi kho; xác nhận thực nhận và nhập tồn đúng phần đủ điều kiện. |
| Simulator | Sinh mã DEMO và kết quả/tín hiệu hoàn theo kịch bản. Ghi nguồn và người kích hoạt. |
| Lịch sử | Giữ tài xế, chuyến và phương tiện làm bằng chứng. Thao tác chuyển tiếp trước triển khai dùng bản cũ nếu preflight cần. |

## Quy tắc nghiệp vụ

| Mốc | Quy tắc và trách nhiệm |
| --- | --- |
| Giữ và xuất | Giữ theo phân bổ, trừ tồn đúng một lần khi xuất. Chứng cứ kho làm đầu vào tạo mã. SPEC-002/004. |
| Chọn và bàn giao | Carrier active và còn chỗ. Tạo DRAFT giữ một chỗ cho ngày tính từ hạn bàn giao. Hủy nháp trả chỗ. Coordinator chỉ xác nhận đủ nguyên lô, sai lệch ghi nhận giữ hàng ở điểm xuất. BR-049–051/056. |
| Hai thời hạn | Hạn bàn giao của vận đơn và hạn giao đủ của Order. Quá hạn tính khi đọc. Người đổi hạn lưu lý do cùng audit. BR-057. |
| Kết quả | HANDED_OVER là đang giao; Simulator ghi một kết quả theo dòng. Giao đủ ở cấp đơn chỉ khi mọi dòng đủ. BR-052/058. |
| Hoàn và giao lại | Kho xác nhận lượng đủ/không đủ điều kiện, chỉ lượng đủ tăng tồn. Tạo lô con cùng gốc từ lượng thực trả đủ điều kiện, có cap mặc định 2 tại mốc tái xuất. BR-053/059/060. |
| Kết thúc thiếu | Điều phối ghi CLOSED_SHORT sau đối soát. Số giao, tồn và Order.status giữ theo nghiệp vụ nguồn. BR-060. |

## Sơ đồ tổng thể

```mermaid
flowchart LR
  A[Quản trị viên] -->|Tài khoản và đối tác| S[FulfillOps]
  C[Điều phối viên] -->|Đơn và bàn giao| S
  W[Nhân viên kho] -->|Giữ, soạn, xuất và thực nhận| S
  S <-->|Kịch bản local| M[Simulator nội bộ]
  F[Đối tác theo danh mục] -. giữ và giao hàng mô phỏng .-> K[Khách hàng]
  S -. ghi nhận bàn giao .-> F
```

```mermaid
flowchart LR
  subgraph C[Điều phối viên]
    O[Tiếp nhận và phân bổ hai kho] --> R[Giữ, giao việc]
    D[Tạo mã DEMO và giữ chỗ] --> H[Xác nhận nhận nguyên lô]
    E[Xử lý lỗi, giao lại hoặc đóng thiếu]
  end
  subgraph W[Kho]
    P[Soạn và xuất]
    B[Xác nhận lượng thực trả]
  end
  subgraph M[Simulator nội bộ]
    X[Ghi kết quả và dự kiến hoàn]
  end
  R --> P --> D
  H -->|Đã bàn giao| X
  H -->|Sai lệch: ghi lý do| D
  X -->|Thiếu hoặc thất bại| B
  B --> E
  E -->|Đủ điều kiện giao lại| R
```

Use Case theo năm nhóm trong [SPEC-007](../specs/SPEC-007-carrier-demo.md) và [Use Case nền](../use-cases/use-case-catalog.md).

## Luồng theo trách nhiệm

### Fixture dùng chung

Đơn X10/Y4, kho A X6/Y4 và kho B X4. Ca chính chọn Carrier có giới hạn demo 2 lô/ngày, hai vận đơn đầu ngày N và lô giao lại ngày N+1. Giá trị 1 dùng cho kiểm thử tranh chỗ cuối. Dữ liệu thời gian/danh tính là giả lập.

1. Tiếp nhận, kiểm khả dụng, xác nhận và phân bổ hai kho. Tồn chỉ giảm khi nhân viên kho xuất.
2. Tạo hai vận đơn DRAFT; mỗi mã giữ một chỗ. Điều phối xác nhận nhận đủ nguyên lô. Nếu lệch, ghi lý do và đối chiếu trước khi nhận.
3. Điều phối kích hoạt kết quả. A giao X6/Y2; B chưa giao X4. Đơn còn X4/Y2. Dự kiến hoàn không tăng tồn.
4. A thực nhận Y2; B nhận X3 rồi X1. Ghi riêng phần không đủ điều kiện nếu có. Ca chính dùng lượng đều đủ điều kiện.
5. Duyệt lô con Y2 và X4, giữ/soạn/xuất rồi phát vận đơn mới. Cả hai giao đủ thì tiến độ X10/Y4. Ca phản biện thay bằng hàng không thể thu hồi hoặc hết lượt để minh họa CLOSED_SHORT.

### Vòng đời và điều kiện chuyển

| Thực thể | Chuyển đổi, điều kiện và tác động |
| --- | --- |
| Order tiếp nhận | DRAFT → CONFIRMED/CANCELLED. CONFIRMED có thể hủy trước khi xuất theo SPEC-004. Kết quả giao không đổi vòng đời tiếp nhận. |
| Allocation/Task | HELD → ISSUED khi task đã READY và phạm vi kho/nhân viên đúng. Hủy HELD giải phóng giữ. Movement đi cùng cập nhật trạng thái/audit. |
| Shipment | DRAFT → HANDED_OVER → RESULT_RECORDED. DRAFT → CANCELLED giải phóng chỗ. Ghi từ chối giữ DRAFT. Không hủy/đổi Carrier sau nhận. |
| Kết quả và hàng hoàn | Simulator phát kết quả. Kho xác nhận từng lượng vật lý sau kết quả thiếu/thất bại. Lô con đi lại vòng đời chuẩn. |
| Kết thúc thực hiện | Giao đủ theo mọi dòng. Trong trường hợp thiếu, Orders chỉ cho CLOSED_SHORT sau đối soát quy định, gồm chứng cứ phần không thể thu hồi. |

[Quyền, nguồn và bằng chứng](../specs/carrier-demo-boundaries.md) · [ERD](../specs/carrier-demo-design.md#mô-hình-dữ-liệu-và-quyền-ghi).
