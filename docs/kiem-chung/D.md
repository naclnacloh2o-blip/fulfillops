# CSV và kết quả nghiệm thu

[Nhận việc](README.md) · [Prompt](PROMPT.md) · [Kết quả đối chứng](minh-chung/doi-chieu.json)

<a name="d1"></a>

## CSV mẫu · Tệp mẫu trong README không khớp sản phẩm đã seed

*Phần A · Mã đối chiếu `D1`*

[UC-12 và AC-12.1](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L369-L389) quy định cách gom đơn và trạng thái sau nhập. Làm trên DB thử mới. Chạy migrate, seed tài khoản, seed catalog theo [README](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/README.md#L24-L36). Dùng điều phối viên nhập [order_import.csv](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/mau/order_import.csv). [Danh mục](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/prisma/seed-catalog.ts#L30-L62) không có sp001 hoặc sp002.

| Tệp thử | Phản hồi | Đơn mới | Dòng mới | Đang giữ |
|---|---|---:|---:|---:|
| Mẫu trong repo | 422, PRODUCT_NOT_FOUND tại dòng 2, 3, 4 | 0 | 0 | 0 |
| Bản sao chỉ thay sp001 bằng sp-keyboard-k2 và sp002 bằng sp-mouse-mx3 | 201 | 2 DRAFT | 3 | 0 |

**Đạt khi** tệp README nhập được ngay sau seed và có cùng kết quả với bản đối chứng. Thử thêm một bản có mã sản phẩm lạ, dùng mã đơn mới để tránh lỗi trùng đơn. Phải nhận lỗi sản phẩm và không thêm đơn nào. Mẫu này khác mẫu demo 100 áo và khác bộ ba đơn trong TC-027.

<a name="d2"></a>

## Lỗi lưu CSV đã hoàn tác nhưng phản hồi chưa đủ rõ

*Phần B · Mã đối chiếu `D2`*

[UC-12 và AC-12.2](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/02-functional-specification.md#L380-L389) yêu cầu báo lỗi chi tiết kể cả khi lỗi lưu trữ. [Khối xử lý](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/backend/src/modules/orders/csv-order-import.ts#L176-L203) nhận diện trùng mã và chuyển tiếp lỗi khác.

Trên PostgreSQL thử, nhập CSV hợp lệ gồm hai đơn. Dùng cơ chế gây lỗi của test để từ chối ghi đơn thứ hai, tháo sau khi chạy. Đã kiểm được HTTP 500, `INTERNAL_ERROR`, `details: []`, 0 đơn mới và dữ liệu đối chiếu không đổi. Phần hủy toàn bộ lô hoạt động đúng.

**Cần chốt** cách báo lỗi hệ thống khi không thể quy về một dòng dữ liệu. Đề xuất tách lỗi dữ liệu theo dòng khỏi lỗi lưu trữ có thông báo thử lại và mã tra cứu. Không lộ câu SQL, cấu hình DB hoặc tự suy ra dòng lỗi. Sau khi chốt, kiểm cả thông báo và việc không lưu dở dang.

<a name="d5"></a>

## Bổ sung bằng chứng ngoại tuyến

*Phần C · Mã đối chiếu `D5`*

[NFR-12](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/03-non-functional-requirements.md#L33) và [TC-060](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L130) cần được đối chiếu cùng [phần giới hạn của báo cáo](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L155-L157). Đã có log check, lint, build, hiệu năng, health và nâng cấp. Lượt này chưa chạy Docker ngoại tuyến ở cấp hệ điều hành.

Dựng riêng môi trường thử có sẵn thư viện và image. Cô lập kết nối đi Internet của môi trường đó, duy trì UI → API → PostgreSQL. Chạy simulator với giao đủ, thiếu và thất bại. Lưu SHA, lệnh, bằng chứng cấu hình mạng và kết quả. Không ngắt mạng máy của người khác. Đây là việc bổ sung minh chứng.

<a name="d6"></a>

## Chốt báo cáo theo từng phiên bản

*Phần C · Mã đối chiếu `D6`*

[Đầu DOC-04](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L3-L7) còn ghi 161 bài ở mốc cũ. Mốc 550fe91 có 170. Bản d8889fe có 171 bài trong các lệnh CI và 1 bài API thông báo chạy riêng. Test case đặc tả, số test trong runner và phép đối chiếu độc lập là ba đơn vị khác nhau.

Tập hợp các đề xuất đã duyệt về [TC-037, nhãn kiểm thử và ma trận truy vết](G.md). Gắn SHA và đường dẫn đến log của đúng mốc. Không dùng kết quả ngoại tuyến của phiên bản khác để xác nhận bản mới. Giữ kết quả cũ theo lịch sử. Chưa công bố 60/60 khi các sai lệch vẫn còn.
