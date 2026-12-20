# Lịch sử tồn kho

[Nhận việc](README.md) · [Prompt](PROMPT.md) · [Dữ liệu đối chứng](minh-chung/doi-chieu.json)

[AC-10.1](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L330-L337) · [BR-09](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/01-business-requirements.md#L217-L222) · [TC-024](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L59).

<a name="b1"></a>

## Không thấy số lượng đang giữ và nghiệp vụ nguồn

*Phần B · Mã đối chiếu `B1`*

1. Dùng một kho có 100 sản phẩm, giữ lần lượt 10 và 5 trên hai đơn. Mở **Kho & tồn kho → Lịch sử biến động** của đúng cặp kho và sản phẩm.
2. Giao diện hiện hai lần “Tồn 100 → 100 (+0)”. Số này đúng cho tồn thực nhưng làm người xem không biết đã giữ bao nhiêu.
3. So phản hồi `GET /api/warehouses/{warehouseId}/inventory/{productId}/movements` với thẻ UI. [API](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/inventory/inventory.service.ts#L135-L151) trả cả ba số tồn giữ và nguồn, còn [UI](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/src/features/catalog/CatalogInventoryPage.tsx#L1105-L1165) bỏ qua.

**Đạt khi** cả hai số dư đều có trước, biến động, sau. Giữ phải hiện `0 → 10 → 15`, nhả lô bù 3 phải giảm đúng 3 đang giữ. Hiện loại và mã nghiệp vụ nguồn, người, thời gian và lý do. Không cần thêm API nếu dữ liệu đã có.

<a name="b2"></a>

## Bộ lọc đang có trong PR riêng

*Phần B · Mã đối chiếu `B2`*

[Trên main](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/frontend/src/features/catalog/catalog-api.ts#L116-L120), giao diện chỉ gửi phân trang. [Backend](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/inventory/inventory.service.ts#L120-L134) có sẵn loại và thời gian. [PR #11](https://github.com/naclnacloh2o-blip/fulfillops/pull/11) tại `8942356` đã bổ sung bộ lọc. [Thẻ trên #11](https://github.com/naclnacloh2o-blip/fulfillops/blob/8942356967d047a3bc609e9bd97a0f224f24e637/frontend/src/features/catalog/CatalogInventoryPage.tsx#L1233-L1262) vẫn thiếu số đang giữ và nghiệp vụ nguồn.

**Phối hợp trước khi sửa.** Gửi kết quả kiểm bộ lọc cho tác giả #11 để phối hợp bổ sung [số đang giữ và nguồn](B.md#b1) trên cùng nhánh. Thử đủ INIT, ADJUST, RESERVE, RELEASE, DEDUCT, RETURN. Lọc một ngày có bản ghi sát nửa đêm, đổi trang, xóa bộ lọc và nhập ngày đảo. So mốc đầu bao gồm và mốc cuối loại trừ trong API. Kiểm tra lại sau khi ghép. Giữ rõ yêu cầu tách tồn thực và tồn giữ trong AC-10.1.
