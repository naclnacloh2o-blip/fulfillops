## Context

SPEC-005 và SPEC-005-api-contract quy định các trạng thái và hợp đồng giữa Sprint 2–4.

## Goals / Non-Goals

Gắn lô đã xuất vào đúng chuyến, báo kết quả không nhân đôi dữ liệu tồn. Không tạo hệ thống kho hoặc tài khoản tài xế thứ hai.

## Decisions

- Một Allocation là đơn vị bàn giao. Lưu membership và kết quả theo lần thử có idempotency key.
- So sánh tải bằng gram nguyên từ snapshot, lịch nửa mở, khóa tài nguyên để kiểm tra cạnh tranh.
- Tiến độ đơn là phép chiếu đọc; liên hệ chỉ cho vai trò được phép.
