## ADDED Requirements

### Requirement: Approve an exact multi-warehouse allocation

Điều phối viên SHALL duyệt một phương án phủ đủ lượng mỗi dòng và kiểm tra tồn khả dụng tại thời điểm giữ.

#### Scenario: Each warehouse has enough stock

- **WHEN** điều phối viên duyệt đúng số lượng từng dòng trên các kho hoạt động
- **THEN** mỗi kho có một phân bổ và tác vụ, số lượng giữ và ledger được ghi nguyên tử (AC-FR019-01)

#### Scenario: Stock or requested coverage is insufficient

- **WHEN** phương án thiếu lượng, trùng dòng/kho hoặc các đơn tranh cùng lượng hàng
- **THEN** giao dịch không hợp lệ bị từ chối và không để lại ghi dở (AC-FR019-02)

### Requirement: Process the warehouse task and reconcile stock

Hệ thống SHALL áp dụng phân quyền theo kho, phân công và trạng thái của tác vụ.

#### Scenario: Assigned staff report and resolve an issue

- **WHEN** nhân viên được phân công báo sai lệch và điều phối viên giải quyết có lý do
- **THEN** tác vụ tạm chặn, ghi nguyên nhân và có thể tiếp tục chuẩn bị (AC-FR020-01, AC-FR020-02)

#### Scenario: Issue and cancel are mutually consistent

- **WHEN** tác vụ sẵn sàng được xuất hoặc một đơn chưa xuất bị hủy
- **THEN** hàng xuất chỉ được trừ một lần, lượng giữ của đơn hủy được trả lại, và đơn có phần đã xuất không thể hủy (AC-FR021-01, AC-FR022-01)
