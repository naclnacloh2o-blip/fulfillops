# Danh mục User Story — Điều phối thực hiện đơn hàng

Danh mục giữ mã User Story của nền tảng, vận hành kho và các thử nghiệm trước đây. Xem [kế hoạch ba sprint](../phan-cong.md) để xác định phạm vi hiện hành. Mỗi dòng ghi đối tượng sử dụng, nhu cầu, giá trị nghiệp vụ và các ID Feature, Use Case, Functional Requirement tương ứng. Bản mô tả đầy đủ và các tiêu chí nghiệm thu nằm trong Spec được dẫn ở từng dòng.

## Sprint 1 — Nền tảng, catalog, tồn kho và đơn hàng

Nguồn chi tiết: [SPEC-001](SPEC-001-authentication-rbac.md), [SPEC-002](SPEC-002-catalog-inventory.md), [SPEC-003](SPEC-003-orders-csv-availability.md). Các UC/FR tương ứng được nêu trong phần Metadata, Actors và Traceability của từng Spec.

| ID | Actor | Nhu cầu và giá trị | Feature / UC / FR |
|---|---|---|---|
| `FEAT-001-US-01` | Người dùng nội bộ | Đăng nhập và duy trì phiên an toàn để làm việc đúng tài khoản. | `FEAT-001`; `UC-001`; `UC-002`; `FR-001`; `FR-002`; [SPEC-001](SPEC-001-authentication-rbac.md) |
| `FEAT-001-US-02` | Hệ thống | Chặn truy cập trái quyền và bảo vệ request ghi để dữ liệu không bị thao tác sai. | `FEAT-001`; `UC-002`; `FR-003`; [SPEC-001](SPEC-001-authentication-rbac.md) |
| `FEAT-001-US-03` | Điều phối viên | Kiểm tra riêng trạng thái API và database trước thao tác/demo để nhận biết hệ thống sẵn sàng. | `FEAT-001`; `UC-001`; `UC-002`; `FR-018`; [SPEC-001](SPEC-001-authentication-rbac.md) |
| `FEAT-002-US-01` | Điều phối viên | Quản lý sản phẩm chuẩn hóa và ngừng hoạt động an toàn thay vì xóa dữ liệu tham chiếu. | `FEAT-002`; `UC-004`; `FR-005`; [SPEC-002](SPEC-002-catalog-inventory.md) |
| `FEAT-002-US-02` | Điều phối viên | Quản lý kho có địa chỉ bắt buộc để dữ liệu catalog đủ dùng cho vận hành. | `FEAT-002`; `UC-003`; `UC-004`; `FR-006`; [SPEC-002](SPEC-002-catalog-inventory.md) |
| `FEAT-002-US-03` | Điều phối viên, nhân viên kho | Tra cứu và thao tác catalog trên giao diện theo vai trò để tìm đúng dữ liệu được phép. | `FEAT-002`; `UC-003`; `FR-004`; [SPEC-002](SPEC-002-catalog-inventory.md) |
| `FEAT-003-US-01` | Nhân viên kho, điều phối viên | Phân biệt tồn bằng 0 với chưa có dữ liệu (`UNKNOWN`) để không nhầm thiếu hàng với chưa khai báo. | `FEAT-003`; `UC-005`; `FR-007`; [SPEC-002](SPEC-002-catalog-inventory.md) |
| `FEAT-003-US-02` | Điều phối viên | Điều chỉnh tồn an toàn, chống ghi đè và ghi sổ cái để số dư có thể đối soát. | `FEAT-003`; `UC-005`; `FR-008`; [SPEC-002](SPEC-002-catalog-inventory.md) |
| `FEAT-003-US-03` | Điều phối viên | Tra cứu sổ biến động tồn để truy vết nguồn gốc thay đổi. | `FEAT-003`; `UC-005`; `FR-009`; [SPEC-002](SPEC-002-catalog-inventory.md) |
| `FEAT-004-US-01` | Điều phối viên | Tạo đơn thủ công có snapshot và mã đơn không kẹt để lưu đúng dữ liệu tại thời điểm tạo. | `FEAT-004`; `UC-006`; `FR-010`; [SPEC-003](SPEC-003-orders-csv-availability.md) |
| `FEAT-004-US-02` | Điều phối viên | Cập nhật, xác nhận và hủy đơn an toàn đồng thời; sau xác nhận chỉ sửa liên hệ trước vận đơn đầu tiên (hoặc Trip nội bộ) để giữ snapshot và thông tin giao chính xác. | `FEAT-004`; `UC-009`; `UC-010`; `UC-011`; `FR-013`; `FR-014`; `FR-015`; [SPEC-003](SPEC-003-orders-csv-availability.md) |
| `FEAT-004-US-03` | Nhân viên kho, tài xế | Xem đơn theo projection bảo mật vai trò để chỉ tiếp cận thông tin cần cho công việc. | `FEAT-004`; `UC-008`; `FR-012`; [SPEC-003](SPEC-003-orders-csv-availability.md) |
| `FEAT-004-US-04` | Điều phối viên | Tra cứu lịch sử thay đổi đơn để giải trình thao tác và trạng thái. | `FEAT-004`; `UC-008`; `UC-009`; `UC-010`; `UC-011`; `FR-016`; [SPEC-003](SPEC-003-orders-csv-availability.md) |
| `FEAT-005-US-01` | Điều phối viên | Nhập CSV nguyên tử, báo lỗi theo dòng và tra cứu theo lô để xử lý hàng loạt mà không ghi dở dang. | `FEAT-005`; `UC-007`; `UC-008`; `FR-011`; `FR-012`; [SPEC-003](SPEC-003-orders-csv-availability.md) |
| `FEAT-006-US-01` | Điều phối viên, nhân viên kho | Đánh giá từng kho theo `ENOUGH`/`SHORTAGE`/`UNKNOWN` chỉ đọc để biết khả năng đáp ứng mà không giữ hàng. | `FEAT-006`; `UC-012`; `FR-017`; [SPEC-003](SPEC-003-orders-csv-availability.md) |

## Sprint 2 — Phân bổ và thực hiện tại kho

Nguồn chi tiết: [SPEC-004](SPEC-004-warehouse-fulfillment.md). Specification định danh `UC-013`–`UC-015`, `FEAT-007`–`FEAT-008` và `FR-019`–`FR-022`.

| ID | Actor | Nhu cầu và giá trị | Feature / UC / FR |
|---|---|---|---|
| `US-019` | Điều phối viên | Chia đơn đã xác nhận theo tồn khả dụng để cam kết đủ hàng. | `FEAT-007`; `UC-013`; `FR-019`; [SPEC-004](SPEC-004-warehouse-fulfillment.md) |
| `US-020` | Nhân viên kho | Xử lý phần hàng được giao qua danh sách công việc, soạn hàng và báo sai lệch. | `FEAT-008`; `UC-014`; `FR-020`; [SPEC-004](SPEC-004-warehouse-fulfillment.md) |
| `US-021` | Điều phối viên | Truy vết sai lệch và xuất kho để kiểm soát phần hàng thực tế. | `FEAT-008`; `UC-014`; `FR-021`; [SPEC-004](SPEC-004-warehouse-fulfillment.md) |
| `US-022` | Điều phối viên | Hoàn lại lượng giữ của đơn chưa xuất khi hủy phân bổ để tồn được dùng cho đơn khác. | `FEAT-007`; `UC-015`; `FR-022`; [SPEC-004](SPEC-004-warehouse-fulfillment.md) |

## Sprint 3 — Điều phối vận chuyển và giao hàng

Nguồn chi tiết: [SPEC-005 — transport](SPEC-005-transport.md). Specification định danh `UC-020`–`UC-025`, `FEAT-010`–`FEAT-012` và `FR-030`–`FR-039`.

| ID | Actor | Nhu cầu và giá trị | Feature / UC / FR |
|---|---|---|---|
| `US-023` | Điều phối viên | Quản lý xe và biết tài xế có thể nhận chuyến để không lập kế hoạch trên nguồn lực vô hiệu/bận. | `FEAT-010`; `UC-020`; `FR-030..031`; [SPEC-005](SPEC-005-transport.md) |
| `US-024` | Điều phối viên | Gom allocation đã issue cùng kho thành chuyến phù hợp tải trọng và lịch, không nhân đôi hàng. | `FEAT-011`; `UC-021`; `FR-032..034`; [SPEC-005](SPEC-005-transport.md) |
| `US-025` | Điều phối viên | Sửa, sẵn sàng hoặc hủy chuyến trước departure có kiểm tra version để thay đổi kế hoạch an toàn. | `FEAT-011`; `UC-022`; `FR-035..036`; [SPEC-005](SPEC-005-transport.md) |
| `US-026` | Tài xế | Xem và bắt đầu chuyến được gán để chỉ nhận đúng phần hàng và trách nhiệm của mình. | `FEAT-012`; `UC-023`; `FR-037`; [SPEC-005](SPEC-005-transport.md) |
| `US-027` | Tài xế | Báo kết quả giao full/partial/fail theo dòng và cộng dồn để phản ánh đúng thực tế giao hàng. | `FEAT-012`; `UC-024`; `FR-038`; [SPEC-005](SPEC-005-transport.md) |
| `US-028` | Điều phối viên | Xem tiến độ fulfillment suy ra từ bản ghi nguồn để không nhầm trạng thái tiếp nhận với tiến độ thực hiện. | `FEAT-012`; `UC-025`; `FR-039`; [SPEC-005](SPEC-005-transport.md) |

## Sprint 4 — Ngoại lệ, điều phối lại và dashboard

Nguồn chi tiết: [SPEC-006 — exceptions control](SPEC-006-exceptions-control.md). Specification định danh `UC-026`–`UC-030`, `FEAT-013`–`FEAT-015` và `FR-040`–`FR-049`.

| ID | Actor | Nhu cầu và giá trị | Feature / UC / FR |
|---|---|---|---|
| `US-029` | Điều phối viên | Có hàng đợi cảnh báo không trùng từ workflow hiện tại để phát hiện task chặn/quá hạn, chuyến trễ và giao thất bại. | `FEAT-013`; `UC-026`; `FR-040`; [SPEC-006](SPEC-006-exceptions-control.md) |
| `US-030` | Điều phối viên | Nhận xử lý và đóng cảnh báo có lý do để biết ai chịu trách nhiệm và cách xử lý. | `FEAT-013`; `UC-026`; `FR-041`; [SPEC-006](SPEC-006-exceptions-control.md) |
| `US-031` | Điều phối viên | Xem phương án hợp lệ, thành phần xếp hạng và lý do loại để giải thích quyết định điều phối. | `FEAT-014`; `UC-027`; `FR-042..043`; [SPEC-006](SPEC-006-exceptions-control.md) |
| `US-032` | Điều phối viên | Thay kế hoạch phân bổ trước issue để giải phóng reservation cũ và giữ phương án mới nguyên tử. | `FEAT-014`; `UC-028`; `FR-044`; [SPEC-006](SPEC-006-exceptions-control.md) |
| `US-033` | Điều phối viên | Đổi tài xế, xe, lịch hoặc chuyến trước departure để xử lý sự cố mà không trừ tồn hay nhân đôi issued quantity. | `FEAT-014`; `UC-029`; `FR-045`; [SPEC-006](SPEC-006-exceptions-control.md) |
| `US-034` | Nhân viên kho | Xác nhận đúng số hàng thực sự trả về để tồn chỉ tăng sau kiểm đếm và giao lại không dùng hàng ảo. | `FEAT-014`; `UC-030`; `FR-046..047`; [SPEC-006](SPEC-006-exceptions-control.md) |
| `US-035` | Điều phối viên | Xem KPI có numerator, denominator và nguồn trong một khoảng thời gian để báo cáo đối soát được. | `FEAT-015`; `UC-030`; `FR-048..049`; [SPEC-006](SPEC-006-exceptions-control.md) |

## Phạm vi danh mục

- Tổng số **32 User Story** — Sprint 1: 15, Sprint 2: 4, Sprint 3: 6, Sprint 4: 7.
- Sprint 1 dùng ID phân cấp theo Feature. Sprint 2–4 dùng dải `US-019`–`US-035` theo các Spec hiện hành.
- Dùng ID Story để tìm Acceptance Criteria, Test Case, Business Rule và bằng chứng trong Spec và [ma trận truy vết](traceability-matrix.md).
