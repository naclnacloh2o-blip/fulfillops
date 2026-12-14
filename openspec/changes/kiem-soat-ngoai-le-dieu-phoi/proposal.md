## Why

Workflow phân bổ, kho và giao hàng đã có trạng thái nguồn nhưng chưa có hàng đợi ngoại lệ chung. Nếu thay phân bổ sau issue, gán lại chuyến sau departure hoặc tăng tồn ngay khi giao thất bại, hệ thống có thể giữ/trừ trùng hoặc ghi nhận hàng ảo. Coordinator cần Alert, Recommendation và Dashboard có thể giải thích, nhưng mọi thay đổi vẫn phải qua command nghiệp vụ gốc và transaction.

## What Changes

- Phát hiện Alert idempotent từ task blocked/quá hạn, chuyến trễ, đơn quá hẹn, delivery partial/failed và dữ liệu vận chuyển thiếu.
- Cho Coordinator acknowledge/resolve Alert có version, reason và audit; resolve không tự sửa entity nguồn.
- Sinh Recommendation offline, deterministic, lưu hard constraints, rank components, tie-break và input versions; sinh recommendation không có side effect.
- Phê duyệt thay toàn bộ kế hoạch Allocation trước issue hoặc điều phối Trip trước departure, và kiểm tra lại trên dữ liệu đã khóa.
- Tách delivery failure khỏi ReturnReceipt; chỉ confirmed physical return mới tăng tồn và cho phép lập recovery allocation cho outstanding quantity.
- Cung cấp Dashboard theo UTC `[from,to)` với numerator, denominator, công thức và drill-down.
- Cho manual Order write nhận phone/deadline nullable; giữ CSV v1 đúng 5 cột và giữ legacy null.

## Capabilities

### New Capabilities

- `operations-control`: Alert, Recommendation, approval/reallocation an toàn, confirmed return và Dashboard vận hành.

### Modified Capabilities

- `quan-ly-don-hang`: Manual write có contact/deadline nullable; không thay contract CSV v1.
- `warehouse-fulfillment`: Cung cấp command thay kế hoạch pre-issue và recovery allocation có lineage.
- `transport`: Cung cấp command reassign pre-departure; Control Plane không viết trực tiếp bảng Trip.

## Impact

Migration cộng thêm Alert, Recommendation, candidate, ReturnReceipt và movement `RETURN`; backend control; UI `/control` và dashboard; test PostgreSQL/concurrency/browser Sprint 4. Không triển khai Sprint 4 trước khi Sprint 3 đã có acceptance evidence cho `SPEC-005`.
