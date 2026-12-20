# CSV mẫu

**Phần A đã ghép.** [Xem kết quả và nhận việc phần B](../README.md) · [Kết quả trước khi sửa](../KET-QUA.md) · [Dữ liệu đối chứng](../minh-chung/doi-chieu.json)

## Tệp mẫu dùng hai mã sản phẩm ngoài danh mục khởi tạo

[UC-12 và AC-12.1](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L369-L389) quy định cách gom đơn và trạng thái sau nhập. Làm trên DB thử mới. Chạy migrate, seed tài khoản, seed catalog theo [README](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/README.md#L24-L36). Dùng điều phối viên nhập [order_import.csv](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/mau/order_import.csv). [Danh mục](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/prisma/seed-catalog.ts#L30-L62) không có sp001 hoặc sp002.

| Tệp thử | Phản hồi | Đơn mới | Dòng mới | Đang giữ |
|---|---|---:|---:|---:|
| Mẫu trong repo | 422, PRODUCT_NOT_FOUND tại dòng 2, 3, 4 | 0 | 0 | 0 |
| Bản sao chỉ thay sp001 bằng sp-keyboard-k2 và sp002 bằng sp-mouse-mx3 | 201 | 2 DRAFT | 3 | 0 |

**Đạt khi** tệp README nhập được ngay sau seed và có cùng kết quả với bản đối chứng. Thử thêm một bản có mã sản phẩm lạ, dùng mã đơn mới để tránh lỗi trùng đơn. Phải nhận lỗi sản phẩm và không thêm đơn nào. Mẫu này khác mẫu demo 100 áo và khác bộ ba đơn trong TC-027.
