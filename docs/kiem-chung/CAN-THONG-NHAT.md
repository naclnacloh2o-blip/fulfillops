# Phần B · Các việc cần thống nhất sau phần A

[Bảng nhận việc](README.md) · [Kết quả đã kiểm](KET-QUA.md) · [Dữ liệu đối chứng](minh-chung/doi-chieu.json)

Mỗi nhóm dưới đây ghi rõ việc cần đối chiếu trước khi sửa. Nếu đang nhận CSV mẫu, Mã đơn, Hàng hoàn hoặc Thông báo, mở [phần A](README.md) để xem đúng phạm vi.

## Tài liệu và test

<a name="so-du-sau-ban-giao"></a>

### TC-037 gộp hai trạng thái có số dư khác nhau

[TC-037](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L79) đang dùng kỳ vọng giữ nguyên 10 cho cả trường hợp đã bàn giao. [TC-049](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L105) yêu cầu lúc bàn giao thành công lượng giữ giảm từ 10 về 0.

Đã chạy thật một đơn 10 ở kho có 100. Các cặp số sau là tồn thực tế và số đang giữ.

| Lúc gửi yêu cầu đổi kho | Trước | API | Sau |
|---|---|---|---|
| Trước bàn giao, đích chỉ có 4 | 100 / 10 | 409 INSUFFICIENT_AVAILABLE_STOCK | 100 / 10 |
| Đã bàn giao, đích đủ hàng | 90 / 0 | 409 ORDER_ALREADY_HANDED_OVER | 90 / 0 |

**Đề xuất sửa câu kỳ vọng** “Yêu cầu bị từ chối. Tồn, nhiệm vụ và phân bổ giữ nguyên như ngay trước yêu cầu. Trước bàn giao lượng giữ vẫn là 10. Sau bàn giao, lượng giữ vẫn bằng 0, tồn thực tế bằng 90 và chỉ có một DEDUCT.” Đề nghị nhóm duyệt hai nhánh riêng. Tuyệt đối không phục hồi giữ 10 khi đã bàn giao. Ca đích ngừng hoạt động cần được kiểm riêng.

<a name="nhan-test"></a>

### Nhãn test chưa khớp với DOC-04

- [TC-031 đến TC-034](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L73-L76) lần lượt nói về chọn kho, hai kho 6 + 6 cho đơn 10, giữ hàng nguyên tử và hai đơn tranh tồn.
- [Test hàm giữ hàng](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/test/reserve-order-allocation.test.cjs#L143-L170) gắn TC-031 cho việc giữ hàng và TC-032 cho SKU lặp. [Test đổi kho](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/test/orders.test.cjs#L1150) gắn TC-034 cho điều kiện bắt buộc lý do. [Ghi chú TV6](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/specs/tv6-uc16-24-25-allocation-reconciliation.md#L31) lại gọi tranh tồn là TC-032.
- [Test tồn](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/test/inventory.test.cjs#L57) dùng TC-012 cho 0/UNKNOWN, còn [test danh mục](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/test/catalog-inventory-ui.test.tsx#L54) dùng TC-036. Theo Sprint 3 đây là mã quản trị đối tác và đổi kho.

**Đạt khi** mỗi liên kết chỉ tới assertion đúng hành vi. Test biên nội bộ có thể đặt tên hành vi, không cần gán mã TC nếu không bao phủ ca đó. Tách mã lịch sử theo Sprint. Kiểm tra các lệnh chọn test theo tên trước khi đổi.

<a name="truy-vet"></a>

### So liên kết giữa DOC-04 và DOC-05

Bảng dưới so cột tham chiếu yêu cầu của 60 ca với chiều truy vết ngược. Đây là khác biệt cần giải thích. Một UC bổ trợ có thể được ghi thêm có chủ đích.

| Ca | Chỉ ở DOC-04 | Chỉ ở DOC-05 |
|---|---|---|
| [013](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L41) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/05-traceability-matrix.md#L125) | UC-20 | — |
| [023](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L58) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/05-traceability-matrix.md#L135) | — | UC-07 |
| [035](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L77) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/05-traceability-matrix.md#L147) | NFR-04, NFR-05 | — |
| [048](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L104) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/05-traceability-matrix.md#L160) | UC-18 | — |
| [049](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L105) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/05-traceability-matrix.md#L161) | — | UC-07 |
| [054](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L117) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/05-traceability-matrix.md#L166) | — | UC-07 |

Với từng dòng, xác định UC chính, UC liên quan, NFR thực sự được kiểm và assertion tương ứng. Gửi một bản đề xuất chung cho [người tổng hợp hồ sơ](NGHIEM-THU.md#ho-so), tránh nhiều PR cùng sửa ma trận.

## Lịch sử tồn kho

<a name="loc-ton-kho"></a>

### Bộ lọc đang có trong PR riêng

[AC-10.1](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L330-L337) · [BR-09](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/01-business-requirements.md#L217-L222) · [TC-024](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L59).

[Trên main](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/src/features/catalog/catalog-api.ts#L116-L120), giao diện chỉ gửi phân trang. [Backend](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/inventory/inventory.service.ts#L120-L134) có sẵn loại và thời gian. [PR #11](https://github.com/naclnacloh2o-blip/fulfillops/pull/11) tại `8942356` đã bổ sung bộ lọc. [Thẻ trên #11](https://github.com/naclnacloh2o-blip/fulfillops/blob/8942356967d047a3bc609e9bd97a0f224f24e637/frontend/src/features/catalog/CatalogInventoryPage.tsx#L1233-L1262) vẫn thiếu số đang giữ và nghiệp vụ nguồn.

**Phối hợp trước khi sửa.** Gửi kết quả kiểm bộ lọc cho tác giả #11 để phối hợp bổ sung [số đang giữ và nguồn](#ton-dang-giu) trên cùng nhánh. Thử đủ INIT, ADJUST, RESERVE, RELEASE, DEDUCT, RETURN. Lọc một ngày có bản ghi sát nửa đêm, đổi trang, xóa bộ lọc và nhập ngày đảo. So mốc đầu bao gồm và mốc cuối loại trừ trong API. Kiểm tra lại sau khi ghép. Giữ rõ yêu cầu tách tồn thực và tồn giữ trong AC-10.1.

<a name="ton-dang-giu"></a>

### Không thấy số lượng đang giữ và nghiệp vụ nguồn

[AC-10.1](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L330-L337) · [BR-09](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/01-business-requirements.md#L217-L222) · [TC-024](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L59).

1. Dùng một kho có 100 sản phẩm, giữ lần lượt 10 và 5 trên hai đơn. Mở **Kho & tồn kho → Lịch sử biến động** của đúng cặp kho và sản phẩm.
2. Giao diện hiện hai lần “Tồn 100 → 100 (+0)”. Số này đúng cho tồn thực nhưng làm người xem không biết đã giữ bao nhiêu.
3. So phản hồi `GET /api/warehouses/{warehouseId}/inventory/{productId}/movements` với thẻ UI. [API](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/inventory/inventory.service.ts#L135-L151) trả cả ba số tồn giữ và nguồn, còn [UI](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/src/features/catalog/CatalogInventoryPage.tsx#L1105-L1165) bỏ qua.

**Đạt khi** cả hai số dư đều có trước, biến động, sau. Giữ phải hiện `0 → 10 → 15`, nhả lô bù 3 phải giảm đúng 3 đang giữ. Hiện loại và mã nghiệp vụ nguồn, người, thời gian và lý do. Không cần thêm API nếu dữ liệu đã có.

## Đơn hàng

<a name="tien-do"></a>

### Chi tiết tiến độ chưa đủ từng dòng

[UC-13 và AC-13.1](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L404-L422) · [TC-029](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L71) · [Giao diện](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/src/features/orders/OrdersPage.tsx#L1109-L1116) · [API tiến độ](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/transport/transport.service.ts#L816-L912).

Tạo đơn 5, xác nhận, soạn, bàn giao, giao 3, nhận hoàn 1 tốt, khai mất 1 có chứng cứ rồi đóng thiếu. So **Đơn hàng → Chi tiết → Tiến độ xử lý** với **Đối soát giao hàng**. Tiến độ chỉ hiện kết quả chung và “Đã giao 3/5”. API tiến độ chỉ trả số đặt và số giao theo dòng. Đối soát đã có thêm số thiếu, hoàn và mất.

**Đạt khi** xem được số đặt, phân bổ, đang soạn/chờ, đã bàn giao, đã giao, thiếu, đang xử lý bù, hoàn và tình trạng đối soát theo từng dòng. Kiểm thêm nhiều sản phẩm và lô bù đã hủy để tránh cộng lặp. Dùng lại số liệu đối soát hiện có, giữ quyền nhân viên kho.

<a name="loc-don"></a>

### Thiếu lọc theo kết quả thực hiện và hạn giao

[UC-13, bước 1](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L405-L407) nêu cả hai điều kiện. AC-13.1 và TC-029 chỉ nêu một phần bộ lọc. [Form](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/src/features/orders/OrdersPage.tsx#L752-L821) và [danh sách tham số được nhận](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/orders/orders.validation.ts#L80-L99) hiện chỉ hỗ trợ trạng thái đơn, từ khóa, mã lô và phân trang.

Tạo hai đơn cùng `CONFIRMED` nhưng khác kết quả giao và hạn giao. Thử lọc từng điều kiện, kết hợp với lô CSV, chuyển trang và bỏ lọc. Hai tên truy vấn thử `fulfillment_status` và `expected_delivery_at` trả 400. Đây là tên thử nghiệm, tài liệu chưa bắt buộc cách đặt tên.

**Đạt khi** lọc được đúng tập mã đơn từ UI đến API, giữ bộ lọc qua phân trang và tôn trọng phạm vi kho. Ghi rõ quy ước hạn giao, múi giờ và đơn không có hạn. Phần chưa có căn cứ cần nhóm chốt. Bổ sung ca tương ứng trong đề xuất cập nhật TC-029.

## Nhật ký

<a name="pham-vi-nhat-ky"></a>

### Đối chiếu phạm vi ghi lý do

Trong cùng đợt thử còn có bản ghi tạo tài khoản, tạo đối tác và ghi kết quả giao với `reason` trống. Xem [số liệu theo hành động](minh-chung/audit.json). Mẫu này đã gồm [sáu bản ghi của ba thao tác dưới đây](#ly-do). Chỉ đếm mỗi bản ghi một lần.

```sql
SELECT action, count(*) AS total, count(actor_id) AS actors,
       count(created_at) AS timestamps, count(reason) AS reasons
FROM audit_logs
GROUP BY action
ORDER BY action;
```

**Việc cần làm** là đối chiếu NFR-06 với từng hành động quan trọng và trường dữ liệu thật. Kiểm cả trường hợp lý do đã có trong bản ghi nghiệp vụ liên quan. Nêu rõ thao tác tự động như mở cảnh báo, không tự gán tên người cho sự kiện hệ thống. Tránh sửa hàng loạt khi chưa chốt phạm vi.

<a name="ly-do"></a>

### Ba thao tác quan trọng thiếu lý do

[NFR-06](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/03-non-functional-requirements.md#L27) yêu cầu lưu người thực hiện, thời điểm và lý do cho các thay đổi quan trọng. [Hàm ghi chung](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/orders/order-write.ts#L23-L45) lưu null khi không nhận lý do.

**Tái hiện.** Tạo hai đơn 10 và 5. Xác nhận cả hai. Sửa liên hệ của đơn thứ nhất hai lần trước bàn giao, trong đó một lần sau khi đối tác từ chối. Bàn giao thành công cả hai đơn. Lọc theo đúng hai mã định danh đơn và hai mã định danh vận đơn của lượt thử.

| Hành động | Số bản ghi | Có người và thời điểm | Có lý do |
|---|---:|---:|---:|
| [ORDER_UPDATED](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/orders/orders.service.ts#L733-L755) | 2 | 2 | 0 |
| [ORDER_CONFIRMED](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/orders/orders.service.ts#L844-L857) | 2 | 2 | 0 |
| [CARRIER_SHIPMENT_HANDED_OVER](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/transport/carrier-shipment.service.ts#L854-L868) | 2 | 2 | 0 |

**Đạt khi** truy ra được lý do có nghĩa và đúng nguồn cho từng lần thao tác. Phân biệt lý do người dùng nhập với sự kiện tự động có ngữ cảnh rõ ràng. Nếu cần thêm trường nhập bắt buộc, trình nhóm chốt trước. Không thêm chuỗi giả, sửa dữ liệu lịch sử hoặc tạo màn hình audit tổng.

## Lỗi lưu CSV

<a name="loi-luu-csv"></a>

### Lỗi lưu CSV đã hoàn tác nhưng phản hồi chưa đủ rõ

[UC-12 và AC-12.2](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L380-L389) yêu cầu báo lỗi chi tiết kể cả khi lỗi lưu trữ. [Khối xử lý](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/orders/csv-order-import.ts#L176-L203) nhận diện trùng mã và chuyển tiếp lỗi khác.

Trên PostgreSQL thử, nhập CSV hợp lệ gồm hai đơn. Dùng cơ chế gây lỗi của test để từ chối ghi đơn thứ hai, tháo sau khi chạy. Đã kiểm được HTTP 500, `INTERNAL_ERROR`, `details: []`, 0 đơn mới và dữ liệu đối chiếu không đổi. Phần hủy toàn bộ lô hoạt động đúng.

**Cần chốt** cách báo lỗi hệ thống khi không thể quy về một dòng dữ liệu. Đề xuất tách lỗi dữ liệu theo dòng khỏi lỗi lưu trữ có thông báo thử lại và mã tra cứu. Không lộ câu SQL, cấu hình DB hoặc tự suy ra dòng lỗi. Sau khi chốt, kiểm cả thông báo và việc không lưu dở dang.

## Đăng nhập

<a name="dang-nhap"></a>

### Làm rõ yêu cầu trước và sau khi có phiên

[UC-01 và AC-01.4](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L75-L92) vừa mô tả cấp token sau đăng nhập, vừa nhắc yêu cầu đăng nhập thiếu CSRF phải bị từ chối. [Client](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/src/shared/api/client.ts#L27-L40) tách login khỏi các lệnh ghi có phiên. Đăng nhập hợp lệ có Origin thành công. Sau đăng nhập, thiếu CSRF hoặc Origin bị chặn 403.

**Cần nhóm chốt** bảng điều kiện cho login trước phiên, logout và lệnh ghi sau phiên. Đưa ra câu chữ nhất quán cho DOC-02 và TC-004, giữ nguyên bảo vệ đang có. Chưa có căn cứ gọi đây là lỗ hổng hay giao thay cơ chế xác thực.
