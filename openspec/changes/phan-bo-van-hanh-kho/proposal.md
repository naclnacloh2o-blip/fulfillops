## Why

Một đơn xác nhận có thể cần nhiều kho. Điều phối viên cần giữ đủ hàng trước khi kho soạn để tránh giữ trùng, đồng thời trả lại lượng giữ khi hủy đơn trước xuất.

## What Changes

- Duyệt phân bổ theo dòng và kho, giao nhiệm vụ kho, báo và giải quyết sai lệch.
- Chuẩn hóa tồn khả dụng, ghi ledger RESERVE/RELEASE/DEDUCT.
- Khóa sửa đơn sau duyệt và tích hợp hủy với hoàn lại lượng giữ.

## Capabilities

### New Capabilities

- `warehouse-fulfillment`: Phân bổ, giữ hàng và tác vụ kho.

### Modified Capabilities

## Impact

Bổ sung PostgreSQL migration, backend fulfillment và giao diện /fulfillment. Chuyến giao và điều phối lại thuộc Sprint 3–4.
