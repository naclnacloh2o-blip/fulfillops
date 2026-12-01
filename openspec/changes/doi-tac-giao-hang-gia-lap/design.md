## Context

Kế thừa CR-001 tại d1d7d72. Giữ ba Sprint và hồ sơ phần mở rộng ngoại lệ.

## Decisions

- DRAFT là một chỗ theo Carrier/ngày từ hạn bàn giao; khóa Carrier để kiểm cạnh tranh. Hạn giao đủ nằm ở Order; quá hạn là projection đọc.
- Simulator trong monolith ghi một lần kết quả sau bàn giao, có nguồn/người kích hoạt. Hàng thực trả chỉ nhập tồn phần đủ điều kiện.
- Dùng direct root và số lần xuất để giới hạn giao lại. CLOSED_SHORT ghi outcome và audit, giữ nguyên số giao thực tế.
- Control gọi owner command và dùng kết quả đọc từ nguồn. [Thiết kế và Decision Log](../../../docs/specs/carrier-demo-design.md).

## Migration Plan

Chạy preflight trên đúng DB đích, đối soát chuyến mở/nghiệp vụ cũ trước chuyển; sau chuyển legacy chỉ đọc. Trạng thái chuyến mở thực tế chưa xác minh ở lượt rà soát. [Chi tiết](../../../docs/specs/carrier-demo-design.md#nâng-cấp-và-chuyển-tiếp).
