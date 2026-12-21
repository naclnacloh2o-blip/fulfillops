# Đối chiếu trước khi ghép #11

> Tài liệu này dùng để xem lại lần kiểm cũ. Mở [tồn đọng phần B](phan-b/TON-DONG.md), [cách tái hiện](phan-b/TAI-HIEN.md) hoặc [prompt hiện hành](phan-b/PROMPT.md) để nhận việc.

[Bảng nhận việc](README.md) · [Prompt](PROMPT.md) · [Bằng chứng sau #16](minh-chung/sau-pr16.json)

Đã kiểm lại trên [main sau #16](https://github.com/naclnacloh2o-blip/fulfillops/tree/a788df6b0b62165816a952363ab12e7c2a77076e) bằng dữ liệu thử riêng. Lịch sử kho được thử thêm trên bản ghép cục bộ với #11. Các câu đề xuất bên dưới chờ nhóm chốt.

## Tài liệu và test

<a name="so-du-sau-ban-giao"></a>

### TC-037 gộp hai trạng thái có số dư khác nhau

[TC-037](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/04-test-cases.md#L79) đang dùng kỳ vọng giữ nguyên 10 cho cả trường hợp đã bàn giao. [TC-049](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/04-test-cases.md#L105) yêu cầu lúc bàn giao thành công lượng giữ giảm từ 10 về 0.

Đã chạy thật một đơn 10 ở kho có 100. Các cặp số sau là tồn thực tế và số đang giữ.

| Lúc gửi yêu cầu đổi kho | Trước | API | Sau |
|---|---|---|---|
| Trước bàn giao, đích chỉ có 4 | 100 / 10 | 409 INSUFFICIENT_AVAILABLE_STOCK | 100 / 10 |
| Trước bàn giao, đích có 12 nhưng ngừng hoạt động | 100 / 10 | 409 WAREHOUSE_INACTIVE | 100 / 10 |
| Đã bàn giao, đích đủ hàng | 90 / 0 | 409 ORDER_ALREADY_HANDED_OVER | 90 / 0 |

**Đề xuất sửa câu kỳ vọng** “Yêu cầu bị từ chối. Tồn, nhiệm vụ và phân bổ giữ nguyên như ngay trước yêu cầu. Trước bàn giao lượng giữ vẫn là 10. Sau bàn giao, lượng giữ vẫn bằng 0, tồn thực tế bằng 90 và chỉ có một DEDUCT.” Tách cả điều kiện đầu và kết quả theo ba trường hợp trong bảng. Giữ mã TC-037. Không sửa số dư kho đã đúng.

<a name="nhan-test"></a>

### Nhãn test chưa khớp với DOC-04

- [TC-031 đến TC-034](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/04-test-cases.md#L73-L76) lần lượt nói về chọn kho, hai kho 6 + 6 cho đơn 10, giữ hàng nguyên tử và hai đơn tranh tồn.
- [Test hàm giữ hàng](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/backend/test/reserve-order-allocation.test.cjs#L143-L170) gắn TC-031 cho việc giữ hàng và TC-032 cho SKU lặp. [Test đổi kho](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/backend/test/orders.test.cjs#L1150) gắn TC-034 cho điều kiện bắt buộc lý do. [Ghi chú TV6](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/specs/tv6-uc16-24-25-allocation-reconciliation.md#L31) lại gọi tranh tồn là TC-032.
- [Test tồn](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/backend/test/inventory.test.cjs#L57) dùng TC-012 cho 0/UNKNOWN, còn [test danh mục](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/frontend/test/catalog-inventory-ui.test.tsx#L54) dùng TC-036. Theo Sprint 3 đây là mã quản trị đối tác và đổi kho.
- Hai bài frontend mang nhãn TC-037 lại kiểm [giao diện CSV](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/frontend/test/order-workflow-ui.test.tsx#L16) và [yêu cầu API đơn hàng](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/frontend/test/orders-api.test.ts#L92). Chúng chưa kiểm đổi kho bị từ chối.

**Đạt khi** mỗi liên kết chỉ tới điều kiện thực sự được kiểm. Test biên nội bộ có thể đặt tên hành vi, không cần gán mã TC nếu không bao phủ ca đó. Tách mã lịch sử theo Sprint. Kiểm tra các lệnh chọn test theo tên trước khi đổi.

<a name="truy-vet"></a>

### So liên kết giữa DOC-04 và DOC-05

Cả hai bảng có đủ 60 mã TC. So mọi mã UC và NFR trên từng dòng DOC-04, kể cả ghi chú, với bảng truy vết ngược ở DOC-05 cho ra 6 chỗ khác nhau. Đọc ngữ cảnh trước khi sửa.

| Ca | Chỉ ở DOC-04 | Chỉ ở DOC-05 |
|---|---|---|
| [013](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/04-test-cases.md#L41) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/05-traceability-matrix.md#L125) | UC-20 | — |
| [023](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/04-test-cases.md#L58) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/05-traceability-matrix.md#L135) | — | UC-07 |
| [035](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/04-test-cases.md#L77) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/05-traceability-matrix.md#L147) | NFR-04, NFR-05 | — |
| [048](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/04-test-cases.md#L104) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/05-traceability-matrix.md#L160) | UC-18 | — |
| [049](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/04-test-cases.md#L105) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/05-traceability-matrix.md#L161) | — | UC-07 |
| [054](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/04-test-cases.md#L117) · [ma trận](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/05-traceability-matrix.md#L166) | — | UC-07 |

- TC-013 và TC-048 nhắc bước nghiệp vụ tiếp theo. Làm rõ trong ghi chú, tránh gán thêm phạm vi kiểm.
- TC-023, TC-049 và TC-054 đều kiểm điều kiện ngừng hoạt động trong AC-07.4. Đề xuất ghi rõ UC-07 liên quan trong DOC-04.
- TC-035 có [test hai người sửa cùng phiên bản](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/backend/test/sprint3-handover-legacy.integration.test.cjs#L146-L162) cho NFR-05. Với NFR-04, khi đơn có vận đơn nháp, đã thử gây lỗi ghi nhật ký `ORDER_UPDATED` trên DB riêng. Sửa địa chỉ trả 500, 9 bảng nghiệp vụ giữ nguyên. Đề xuất thêm bước này vào test tích hợp và ghi căn cứ vào TC-035. Đối chiếu cả [bảng NFR](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/05-traceability-matrix.md#L97-L98) và dòng truy vết ngược.

Gửi một bản đề xuất chung cho [người tổng hợp hồ sơ](NGHIEM-THU.md#ho-so), tránh nhiều PR cùng sửa ma trận.

## Lịch sử tồn kho

<a name="loc-ton-kho"></a>

### Bộ lọc đang có trong PR riêng

[AC-10.1](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/02-functional-specification.md#L330-L337) · [BR-09](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/01-business-requirements.md#L217-L222) · [TC-024](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/04-test-cases.md#L59).

[Trên main](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/frontend/src/features/catalog/catalog-api.ts#L116-L120), giao diện chỉ gửi phân trang. [Backend](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/backend/src/modules/inventory/inventory.service.ts#L120-L134) có sẵn loại và thời gian. [PR #11](https://github.com/naclnacloh2o-blip/fulfillops/pull/11) tại `8942356` đã bổ sung bộ lọc. [Thẻ trên #11](https://github.com/naclnacloh2o-blip/fulfillops/blob/8942356967d047a3bc609e9bd97a0f224f24e637/frontend/src/features/catalog/CatalogInventoryPage.tsx#L1233-L1262) vẫn thiếu số đang giữ và nghiệp vụ nguồn.

**Đã kiểm trên bản ghép thử.** [Test giao diện](https://github.com/naclnacloh2o-blip/fulfillops/blob/8942356967d047a3bc609e9bd97a0f224f24e637/frontend/test/catalog-inventory-ui.test.tsx#L227) đạt. Trên Chromium với API và PostgreSQL, dùng 28 bản ghi dựng riêng cho bộ lọc. Cả 6 loại đều đúng. Lọc điều chỉnh ngày 01/03/2026 theo giờ Việt Nam được 21 dòng chia 20 + 1, có cả hai biên trong ngày, loại bản ghi sát trước và đầu ngày kế. Đổi trang, xóa lọc và chặn ngày đảo đều đúng.

**Lỗi khi đổi bộ lọc.** Lọc `RESERVE` thành công, chọn `RELEASE` rồi cho lần tải mới trả 500. [Giao diện](https://github.com/naclnacloh2o-blip/fulfillops/blob/8942356967d047a3bc609e9bd97a0f224f24e637/frontend/src/features/catalog/CatalogInventoryPage.tsx#L402-L455) báo lỗi nhưng vẫn hiện dòng `RESERVE`. Thử lại thành công mới thấy `RELEASE`. Giữ form và thông báo lỗi, ẩn dữ liệu cũ cùng phân trang khi lọc thất bại. Test phải bắt được bản hiện tại và kiểm lần thử lại.

Phối hợp với tác giả #11 để sửa cùng [phần tồn giữ và nguồn](#ton-dang-giu). Giữ rõ yêu cầu tách tồn thực và tồn giữ ở AC-10.1 và TC-024 khi cập nhật tài liệu. Tránh làm lại bộ lọc.

<a name="ton-dang-giu"></a>

### Không thấy số lượng đang giữ và nghiệp vụ nguồn

[AC-10.1](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/02-functional-specification.md#L330-L337) · [BR-09](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/01-business-requirements.md#L217-L222) · [TC-024](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/04-test-cases.md#L59).

1. Dùng một kho có 100 sản phẩm, giữ lần lượt 10 và 5 trên hai đơn. Mở **Kho & tồn kho → Lịch sử biến động** của đúng cặp kho và sản phẩm.
2. Giao diện hiện hai lần “Tồn 100 → 100 (+0)”. Đây là số tồn thực. PostgreSQL và API ghi đúng hai lần giữ `0 → 10 → 15`, mỗi lần gắn một mã phân bổ khác nhau. Cả lượng giữ và mã phân bổ đều chưa xuất hiện trên thẻ.
3. So phản hồi `GET /api/warehouses/{warehouseId}/inventory/{productId}/movements` với thẻ UI. [API](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/backend/src/modules/inventory/inventory.service.ts#L135-L151) trả cả ba số tồn giữ và nguồn, còn [UI](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/frontend/src/features/catalog/CatalogInventoryPage.tsx#L1105-L1165) bỏ qua.

**Đạt khi** cả hai số dư đều có trước, biến động, sau. Giữ phải hiện `0 → 10 → 15`, nhả lô bù 3 phải giảm đúng 3 đang giữ. Hiện loại và mã nghiệp vụ nguồn, người, thời gian và lý do. Không cần thêm API nếu dữ liệu đã có.

## Đơn hàng

<a name="tien-do"></a>

### Chi tiết tiến độ chưa đủ từng dòng

[UC-13 và AC-13.1](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/02-functional-specification.md#L404-L422) · [TC-029](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/04-test-cases.md#L71) · [Giao diện](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/frontend/src/features/orders/OrdersPage.tsx#L1146-L1151) · [API tiến độ](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/backend/src/modules/transport/transport.service.ts#L816-L912).

Tạo đơn 5, xác nhận, soạn, bàn giao, giao 3, nhận hoàn 1 tốt, khai mất 1 có chứng cứ rồi đóng thiếu. So **Đơn hàng → Chi tiết → Tiến độ xử lý** với **Đối soát giao hàng**. Tiến độ chỉ hiện kết quả chung và “Đã giao 3/5”. API tiến độ chỉ trả số đặt và số giao theo dòng. Đối soát đã có thêm số thiếu, hoàn và mất.

**Đạt khi** xem được số đặt, phân bổ, đang soạn/chờ, đã bàn giao, đã giao, thiếu, đang xử lý bù, hoàn và tình trạng đối soát theo từng dòng. Kiểm thêm nhiều sản phẩm và lô bù đã hủy để tránh cộng lặp. Dùng lại số liệu đối soát hiện có, giữ quyền nhân viên kho.

<a name="loc-don"></a>

### Thiếu lọc theo kết quả thực hiện và hạn giao

[UC-13, bước 1](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/02-functional-specification.md#L405-L407) nêu cả hai điều kiện. AC-13.1 và TC-029 chỉ nêu một phần bộ lọc. [Form](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/frontend/src/features/orders/OrdersPage.tsx#L801-L853) và [danh sách tham số được nhận](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/backend/src/modules/orders/orders.validation.ts#L80-L99) hiện chỉ hỗ trợ trạng thái đơn, từ khóa, mã lô và phân trang.

Tạo hai đơn cùng `CONFIRMED` nhưng khác kết quả giao và hạn giao. Thử lọc từng điều kiện, kết hợp với lô CSV, chuyển trang và bỏ lọc. Hai tên truy vấn thử `fulfillment_status` và `expected_delivery_at` trả 400. Đây là tên thử nghiệm, tài liệu chưa bắt buộc cách đặt tên.

**Đạt khi** lọc được đúng tập mã đơn từ UI đến API, giữ bộ lọc qua phân trang và tôn trọng phạm vi kho. Ghi rõ quy ước hạn giao, múi giờ và đơn không có hạn. Phần chưa có căn cứ cần nhóm chốt. Bổ sung ca tương ứng trong đề xuất cập nhật TC-029.

## Nhật ký

<a name="pham-vi-nhat-ky"></a>

### Đối chiếu phạm vi ghi lý do

Đợt thử sau #9 còn có bản ghi tạo tài khoản, tạo đối tác và ghi kết quả giao với `reason` trống. Xem [số liệu theo hành động](minh-chung/audit.json). Đợt sau #16 kiểm lại riêng [ba thao tác dưới đây](#ly-do). Không cộng lẫn hai lượt kiểm.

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

[NFR-06](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/03-non-functional-requirements.md#L27) yêu cầu lưu người thực hiện, thời điểm và lý do cho các thay đổi quan trọng. [Hàm ghi chung](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/backend/src/modules/orders/order-write.ts#L23-L45) lưu null khi không nhận lý do.

**Tái hiện.** Tạo hai đơn 10 và 5. Xác nhận cả hai. Sửa liên hệ của đơn thứ nhất hai lần trước bàn giao, trong đó một lần sau khi đối tác từ chối. Bàn giao thành công cả hai đơn. Lọc theo đúng hai mã định danh đơn và hai mã định danh vận đơn của lượt thử.

| Hành động | Số bản ghi | Có người và thời điểm | Có lý do |
|---|---:|---:|---:|
| [ORDER_UPDATED](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/backend/src/modules/orders/orders.service.ts#L733-L755) | 2 | 2 | 0 |
| [ORDER_CONFIRMED](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/backend/src/modules/orders/orders.service.ts#L844-L857) | 2 | 2 | 0 |
| [CARRIER_SHIPMENT_HANDED_OVER](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/backend/src/modules/transport/carrier-shipment.service.ts#L854-L868) | 2 | 2 | 0 |

Hai bản ghi bàn giao đều có chứng từ trong `after_state.evidence`. Chốt riêng lý do người dùng sửa liên hệ và ngữ cảnh hệ thống có thể dùng cho xác nhận, bàn giao.

**Đạt khi** truy ra được lý do có nghĩa và đúng nguồn cho từng lần thao tác. Phân biệt lý do người dùng nhập với sự kiện tự động có ngữ cảnh rõ ràng. Nếu cần thêm trường nhập bắt buộc, trình nhóm chốt trước. Không thêm chuỗi giả, sửa dữ liệu lịch sử hoặc tạo màn hình audit tổng.

## Lỗi lưu CSV

<a name="loi-luu-csv"></a>

### Lỗi lưu CSV đã hoàn tác nhưng phản hồi chưa đủ rõ

[UC-12 và AC-12.2](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/02-functional-specification.md#L380-L389) yêu cầu báo lỗi chi tiết kể cả khi lỗi lưu trữ. [Khối xử lý](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/backend/src/modules/orders/csv-order-import.ts#L176-L203) nhận diện trùng mã và chuyển tiếp lỗi khác.

Trên PostgreSQL thử, nhập CSV hợp lệ gồm hai đơn. Dùng cơ chế gây lỗi của test để từ chối ghi đơn thứ hai, tháo sau khi chạy. Đã kiểm được HTTP 500, `INTERNAL_ERROR`, `details: []`, 0 đơn mới và dữ liệu đối chiếu không đổi. Phần hủy toàn bộ lô hoạt động đúng. Phản hồi có `X-Request-Id`. Giao diện chỉ báo chưa ghi đơn nào và lỗi ngoài dự kiến, chưa đưa mã tra cứu cho người dùng.

**Cần chốt** cách báo lỗi hệ thống khi không thể quy về một dòng dữ liệu. Đề xuất tách lỗi dữ liệu theo dòng khỏi lỗi lưu trữ có thông báo thử lại và mã tra cứu. Không lộ câu SQL, cấu hình DB hoặc tự suy ra dòng lỗi. Sau khi chốt, kiểm cả thông báo và việc không lưu dở dang.

## Đăng nhập

<a name="dang-nhap"></a>

### Làm rõ yêu cầu trước và sau khi có phiên

[UC-01 và AC-01.4](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/02-functional-specification.md#L75-L92) vừa mô tả cấp token sau đăng nhập, vừa nhắc yêu cầu đăng nhập thiếu CSRF phải bị từ chối. [Client](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/frontend/src/shared/api/client.ts#L27-L40) tách login khỏi các lệnh ghi có phiên. Đăng nhập hợp lệ có Origin thành công. Sau đăng nhập, thiếu CSRF hoặc Origin bị chặn 403.

**Đề xuất cho AC-01.4.** “Đăng nhập lần đầu yêu cầu Origin hợp lệ. Sau khi xác thực thành công, hệ thống cấp phiên và mã CSRF gắn với phiên. Đăng xuất và các lệnh ghi có phiên phải kiểm tra phiên, Origin và mã CSRF hợp lệ.”

[TC-004](https://github.com/naclnacloh2o-blip/fulfillops/blob/a788df6b0b62165816a952363ab12e7c2a77076e/docs/sprint-3/04-test-cases.md#L32) bắt đầu khi đã có phiên. Lần thử này đăng nhập có Origin, chưa có CSRF trả 200. Sau đó thử riêng lệnh tạo đơn và đăng xuất thiếu Origin hoặc thiếu CSRF đều bị 403. Đăng xuất hợp lệ trả 204. Giữ kiểm tra phiên hết hạn và bị thu hồi trong TC-004. Thống nhất câu chữ trước khi sửa tài liệu, giữ cơ chế xác thực hiện tại.
