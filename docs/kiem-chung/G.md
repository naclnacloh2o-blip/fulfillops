# Số dư sau bàn giao và độ khớp của tài liệu

[Nhận việc](README.md) · [Prompt](PROMPT.md) · [Kết quả kiểm chứng](KET-QUA.md)

<a name="g3"></a>

## TC-037 gộp hai trạng thái có số dư khác nhau

*Phần B · Mã đối chiếu `G3`*

[TC-037](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L79) đang dùng kỳ vọng giữ nguyên 10 cho cả trường hợp đã bàn giao. [TC-049](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L105) yêu cầu lúc bàn giao thành công lượng giữ giảm từ 10 về 0.

Đã chạy thật một đơn 10 ở kho có 100. Các cặp số sau là tồn thực tế và số đang giữ.

| Lúc gửi yêu cầu đổi kho | Trước | API | Sau |
|---|---|---|---|
| Trước bàn giao, đích chỉ có 4 | 100 / 10 | 409 INSUFFICIENT_AVAILABLE_STOCK | 100 / 10 |
| Đã bàn giao, đích đủ hàng | 90 / 0 | 409 ORDER_ALREADY_HANDED_OVER | 90 / 0 |

**Đề xuất sửa câu kỳ vọng** “Yêu cầu bị từ chối. Tồn, nhiệm vụ và phân bổ giữ nguyên như ngay trước yêu cầu. Trước bàn giao lượng giữ vẫn là 10. Sau bàn giao, lượng giữ vẫn bằng 0, tồn thực tế bằng 90 và chỉ có một DEDUCT.” Đề nghị nhóm duyệt hai nhánh riêng. Tuyệt đối không phục hồi giữ 10 khi đã bàn giao. Ca đích ngừng hoạt động cần được kiểm riêng.

<a name="g1"></a>

## Nhãn test chưa khớp với DOC-04

*Phần B · Mã đối chiếu `G1`*

- [TC-031 đến TC-034](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L73-L76) lần lượt nói về chọn kho, hai kho 6 + 6 cho đơn 10, giữ hàng nguyên tử và hai đơn tranh tồn.
- [Test hàm giữ hàng](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/test/reserve-order-allocation.test.cjs#L143-L170) gắn TC-031 cho việc giữ hàng và TC-032 cho SKU lặp. [Test đổi kho](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/test/orders.test.cjs#L1150) gắn TC-034 cho điều kiện bắt buộc lý do. [Ghi chú TV6](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/specs/tv6-uc16-24-25-allocation-reconciliation.md#L31) lại gọi tranh tồn là TC-032.
- [Test tồn](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/test/inventory.test.cjs#L57) dùng TC-012 cho 0/UNKNOWN, còn [test danh mục](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/test/catalog-inventory-ui.test.tsx#L54) dùng TC-036. Theo Sprint 3 đây là mã quản trị đối tác và đổi kho.

**Đạt khi** mỗi liên kết chỉ tới assertion đúng hành vi. Test biên nội bộ có thể đặt tên hành vi, không cần gán mã TC nếu không bao phủ ca đó. Tách mã lịch sử theo Sprint. Kiểm tra các lệnh chọn test theo tên trước khi đổi.

<a name="g6"></a>

## So liên kết giữa DOC-04 và DOC-05

*Phần B · Mã đối chiếu `G6`*

Bảng dưới so cột tham chiếu yêu cầu của 60 ca với chiều truy vết ngược. Đây là khác biệt cần giải thích. Một UC bổ trợ có thể được ghi thêm có chủ đích.

| Ca | Chỉ ở DOC-04 | Chỉ ở DOC-05 |
|---|---|---|
| [013](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L41) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/05-traceability-matrix.md#L125) | UC-20 | — |
| [023](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L58) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/05-traceability-matrix.md#L135) | — | UC-07 |
| [035](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L77) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/05-traceability-matrix.md#L147) | NFR-04, NFR-05 | — |
| [048](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L104) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/05-traceability-matrix.md#L160) | UC-18 | — |
| [049](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L105) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/05-traceability-matrix.md#L161) | — | UC-07 |
| [054](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L117) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/05-traceability-matrix.md#L166) | — | UC-07 |

Với từng dòng, xác định UC chính, UC liên quan, NFR thực sự được kiểm và assertion tương ứng. Gửi một bản đề xuất chung cho [người tổng hợp hồ sơ](D.md#d6), tránh nhiều PR cùng sửa ma trận.
