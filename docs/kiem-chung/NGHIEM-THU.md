# Phần C · Nghiệm thu sau khi ghép các bản sửa

[Bảng nhận việc](README.md) · [Kết quả lần kiểm trước](KET-QUA.md)

Chọn một mã commit chung để chạy lại các ca đã sửa, kiểm thử tích hợp và demo ngoại tuyến. Ghi rõ những ca chưa chạy được trước khi cập nhật hồ sơ.

<a name="kiem-thu"></a>

## Bổ sung bằng chứng ngoại tuyến

[NFR-12](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/03-non-functional-requirements.md#L33) và [TC-060](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L130) cần được đối chiếu cùng [phần giới hạn của báo cáo](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L155-L157). Đã có log check, lint, build, hiệu năng, health và nâng cấp. Lượt này chưa chạy Docker ngoại tuyến ở cấp hệ điều hành.

Dựng riêng môi trường thử có sẵn thư viện và image. Cô lập kết nối đi Internet của môi trường đó, duy trì UI → API → PostgreSQL. Chạy simulator với giao đủ, thiếu và thất bại. Lưu SHA, lệnh, bằng chứng cấu hình mạng và kết quả. Không ngắt mạng máy của người khác. Đây là việc bổ sung minh chứng.

<a name="ho-so"></a>

## Chốt báo cáo theo từng phiên bản

[Đầu DOC-04](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/docs/sprint-3/04-test-cases.md#L3-L7) còn ghi 161 bài ở mốc cũ. Mốc 550fe91 có 170. Bản d8889fe có 171 bài trong các lệnh CI và 1 bài API thông báo chạy riêng. Test case đặc tả, số test trong runner và phép đối chiếu độc lập là ba đơn vị khác nhau.

Tập hợp các đề xuất đã duyệt về [TC-037, nhãn kiểm thử và ma trận truy vết](CAN-THONG-NHAT.md#so-du-sau-ban-giao). Gắn SHA và đường dẫn đến log của đúng mốc. Không dùng kết quả ngoại tuyến của phiên bản khác để xác nhận bản mới. Giữ kết quả cũ theo lịch sử. Chưa công bố 60/60 khi các sai lệch vẫn còn.
