## ADDED Requirements

### Requirement: Plan a feasible trip

Hệ thống SHALL kiểm tra quyền, tài nguyên hoạt động, kho nguồn, thời gian, tải và membership khi lưu chuyến.

#### Scenario: Issued cargo reaches exact capacity

- **WHEN** điều phối viên chọn lô đã xuất cùng kho và tải đúng giới hạn của xe
- **THEN** chuyến được tạo và không có chuyển động tồn (AC-FR032-01, AC-FR033-01)

#### Scenario: Concurrent booking or allocation collision

- **WHEN** hai chuyến cạnh tranh cùng tài nguyên, hoặc một lô đã có chuyến hiệu lực
- **THEN** lệnh không hợp lệ trả lỗi nghiệp vụ và giữ nguyên dữ liệu (AC-FR034-01, AC-FR035-01)

### Requirement: Track delivery quantities on assigned trips

Tài xế SHALL chỉ xử lý chuyến được gán và kết quả theo từng phần hàng.

#### Scenario: Retry a partial or failed result

- **WHEN** tài xế gửi lại cùng idempotency key và cùng payload đã xử lý
- **THEN** hệ thống trả cùng mã lần giao và giữ nguyên tổng đã giao (AC-FR038-02)

#### Scenario: Order status reflects actual quantities

- **WHEN** chuyến hoàn thành với hàng chưa giao hết
- **THEN** trình bày số lượng giao thực tế, phần còn lại và tiến độ đơn, không tăng tồn hoặc thay trạng thái tiếp nhận (AC-FR038-03, AC-FR039-01, AC-FR039-02)
