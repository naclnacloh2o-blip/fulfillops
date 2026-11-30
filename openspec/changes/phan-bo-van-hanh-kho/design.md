## Context

SPEC-004 và docs/architecture-fulfillment.md quy định mô hình, trạng thái, API và trách nhiệm.

## Goals / Non-Goals

Giữ, xuất và hủy nhất quán qua nhiều kho. Chuyến xe có quy trình riêng.

## Decisions

- Một tác vụ cho mỗi phân bổ theo đơn và kho, một dòng phân bổ tham chiếu snapshot dòng đơn.
- Khóa theo Order → Inventory theo thứ tự ổn định, ghi thay đổi số dư, ledger và audit trong giao dịch.
- Duy trì vòng đời tiếp nhận đơn riêng với vòng đời kho.

## Risks / Trade-offs

Phân bổ phải phủ hết đơn, vì duyệt một phần sẽ khó phân biệt tác vụ đã cam kết và thiếu hàng trong quy trình tại kho.
