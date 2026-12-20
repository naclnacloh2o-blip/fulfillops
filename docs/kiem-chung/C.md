# Nhật ký nghiệp vụ

[Nhận việc](README.md) · [Prompt](PROMPT.md) · [Mẫu trích từ DB thử](minh-chung/doi-chieu.json)

<a name="c1"></a>

## Ba thao tác quan trọng thiếu lý do

*Phần B · Mã đối chiếu `C1`*

[NFR-06](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/03-non-functional-requirements.md#L27) yêu cầu lưu người thực hiện, thời điểm và lý do cho các thay đổi quan trọng. [Hàm ghi chung](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/orders/order-write.ts#L23-L45) lưu null khi không nhận lý do.

**Tái hiện.** Tạo hai đơn 10 và 5. Xác nhận cả hai. Sửa liên hệ của đơn thứ nhất hai lần trước bàn giao, trong đó một lần sau khi đối tác từ chối. Bàn giao thành công cả hai đơn. Lọc theo đúng hai mã định danh đơn và hai mã định danh vận đơn của lượt thử.

| Hành động | Số bản ghi | Có người và thời điểm | Có lý do |
|---|---:|---:|---:|
| [ORDER_UPDATED](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/orders/orders.service.ts#L733-L755) | 2 | 2 | 0 |
| [ORDER_CONFIRMED](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/orders/orders.service.ts#L844-L857) | 2 | 2 | 0 |
| [CARRIER_SHIPMENT_HANDED_OVER](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/transport/carrier-shipment.service.ts#L854-L868) | 2 | 2 | 0 |

**Đạt khi** truy ra được lý do có nghĩa và đúng nguồn cho từng lần thao tác. Phân biệt lý do người dùng nhập với sự kiện tự động có ngữ cảnh rõ ràng. Nếu cần thêm trường nhập bắt buộc, trình nhóm chốt trước. Không thêm chuỗi giả, sửa dữ liệu lịch sử hoặc tạo màn hình audit tổng.

<a name="c4"></a>

## Đối chiếu phạm vi ghi lý do

*Phần B · Mã đối chiếu `C4`*

Trong cùng đợt thử còn có bản ghi tạo tài khoản, tạo đối tác và ghi kết quả giao với `reason` trống. Xem [số liệu theo hành động](minh-chung/audit.json). Mẫu này đã gồm [sáu bản ghi của ba thao tác trên](C.md#c1). Chỉ đếm mỗi bản ghi một lần.

```sql
SELECT action, count(*) AS total, count(actor_id) AS actors,
       count(created_at) AS timestamps, count(reason) AS reasons
FROM audit_logs
GROUP BY action
ORDER BY action;
```

**Việc cần làm** là đối chiếu NFR-06 với từng hành động quan trọng và trường dữ liệu thật. Kiểm cả trường hợp lý do đã có trong bản ghi nghiệp vụ liên quan. Nêu rõ thao tác tự động như mở cảnh báo, không tự gán tên người cho sự kiện hệ thống. Tránh sửa hàng loạt khi chưa chốt phạm vi.
