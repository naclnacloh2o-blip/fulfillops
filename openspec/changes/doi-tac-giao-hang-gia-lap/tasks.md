## 1. Duyệt

- [ ] 1.1 Xác nhận SPEC-007 v0.3, điểm giữ chỗ, cap và điều kiện chuyển. Ghi SHA.

## 2. Triển khai sau duyệt

- [ ] 2.1 Preflight, migration, Admin/Auth và Carrier. Đối soát DB sạch/nâng cấp, khóa phiên, lịch sử.
- [ ] 2.2 Vận đơn kiêm giữ chỗ, bàn giao và một kết quả local. Kiểm race TC-135, custody và rollback.
- [ ] 2.3 Orders đọc tiến độ/quá hạn, kho nhận trả, Fulfillment giao lại, Orders đóng thiếu. Control gọi owner; kiểm hậu điều kiện tồn theo TC-145–152.
- [ ] 2.4 Hồi quy, PostgreSQL/API, Chromium offline và báo cáo nghiệm thu theo SHA. [WBS](../../../docs/carrier-demo-wbs.md) · [RTM/Gate](../../../docs/specs/carrier-demo-traceability.md).
