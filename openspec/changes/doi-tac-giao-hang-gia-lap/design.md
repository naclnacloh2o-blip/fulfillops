## Context

Baseline `61b78a7455f938f8364987db683753fc153aad23` dùng xe, tài xế nội bộ và Trip. Scope gồm ba Sprint chính thức và phần mở rộng ngoại lệ mang nhãn Sprint 4 trong hồ sơ. [Audit](../../../docs/business/carrier-demo-impact-audit.md).

## Goals / Non-Goals

Giữ luồng tiếp nhận và xuất. Tách tạo mã, xác nhận phương án giữ slot, bàn giao, đang giao và kết quả. Truy lượng hàng thực trả đến attempt/lô và audit; có demo nội bộ. Phạm vi mở rộng gồm tích hợp hãng thật, cước, GPS và bồi thường.

## Decisions

- Một vận đơn chưa hủy cho lô ISSUED. Bên giữ chỉ thay khi xác nhận nhận nguyên lô. Giữ event từ chối trước bàn giao.
- Dùng nguồn DeliveryAttempt chung, FK phân biệt lịch sử Trip với vận đơn demo. Giao lại qua phiếu và lô con; giữ số dư theo Inventory hiện có.
- Tách quyền quản trị khỏi quyền nghiệp vụ. Guard API và recheck quyền trong owner command. Control phê duyệt gọi module sở hữu.
- Marker DB chốt luồng tạo mới; hoàn tất chuyến đang giao theo phạm vi và chứng cứ chuyển tiếp. [ERD, transaction, dependency và DEC-CD-01–06](../../../docs/specs/carrier-demo-design.md).

- Carrier/ngày là biên serialize năng lực. Hạn giao chỉ ở Order; mã DRAFT có hạn bàn giao. Quá hạn đọc từ nguồn, không trạng thái.
- Tách gross qua nhiều vòng khỏi số giao theo nhu cầu. Phiếu kho gồm lượng đủ/không đủ điều kiện, còn cap đóng băng theo lineage. Outcome CLOSED_SHORT ghi riêng.

## Risks / Trade-offs

Bàn giao sai hoặc claim đồng thời làm sai bên giữ. Test đấu version, idempotency, khóa Allocation và partial unique. Đổi role/khóa tài khoản chạy cạnh tranh với command nghiệp vụ cần kiểm chứng commit order. Dữ liệu thiếu chứng cứ cần đối soát.

## Migration Plan

Expand bằng migration mới, kiểm ID/số dư, thử restore, triển khai bản đọc được hai nguồn, chốt marker sau khi chặn writer cũ và đối soát. Có ca DB trống và DB cũ có chuyến mở. [Chi tiết nâng cấp và khôi phục](../../../docs/specs/carrier-demo-design.md#nâng-cấp-và-chuyển-tiếp).
