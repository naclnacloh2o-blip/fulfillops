## 1. Phê duyệt

- [ ] 1.1 Chủ dự án duyệt SPEC-007 v0.2, các đề xuất còn mở và Decision Log và chỉ rõ SHA được dùng cho Bước 2. Kiểm diff, crosswalk, TC và đường dẫn trong mục lục.

## 2. Triển khai sau duyệt

- [ ] 2.1 Mở rộng Prisma, migration và seed demo. Kiểm DB trống, DB nâng cấp, bảo toàn ID/tồn và lần chuyển tiếp.
- [ ] 2.2 Mở quyền Admin/Auth và giao diện quản trị. Kiểm role, CSRF, bootstrap, last-admin, thu hồi phiên và tài khoản còn task.
- [ ] 2.3 Nối lô ISSUED với vận đơn, handover và provider. Kiểm create/replay đồng thời, sai lệch nhận, trạng thái và audit.
- [ ] 2.4 Nối Orders projection, Control, Fulfillment và Inventory. Kiểm lượng giao/nhận trả, cạnh tranh duyệt giao lại, rollback và drill-down.
- [ ] 2.5 Nối Carrier/day reservation, hai deadline và Alert. Kiểm TC-133–140 bằng hai kết nối PostgreSQL và đồng hồ test.
- [ ] 2.6 Nối trace Order/lô/vận đơn/attempt, phiếu hai loại, policy, lineage và outcome đóng thiếu. Kiểm TC-141–152, hợp đồng đọc, rollback và bảo toàn tồn.
- [ ] 2.7 Kiểm tra Gate D/E, chạy Chromium offline, cập nhật hướng dẫn demo, bằng chứng và RTM theo SHA. Bàn giao Gate F cho nhóm review.

[WBS, hợp đồng và người review đề xuất](../../../docs/carrier-demo-wbs.md) · [Kế hoạch kiểm thử](../../../docs/testing/test-cases-carrier-demo.md).
