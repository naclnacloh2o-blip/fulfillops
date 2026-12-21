# Phần B còn gì sau khi ghép #11?

**Còn 5 nhóm việc.** Đã đối chiếu ngày 21/12/2026 tại [main 57a5b56](https://github.com/naclnacloh2o-blip/fulfillops/commit/57a5b56291dca7daa57417d0fa9faff60d32e77c) trên bản sao sạch. [Trạng thái PR](minh-chung/phien-ban.json) · [Chạy lại từ đầu](TAI-HIEN.md) · [Prompt giao cho AI](PROMPT.md)

| Thứ tự | Việc | Hướng xử lý |
|---|---|---|
| 1 | Tài liệu và test | Để riêng TC-037 của [Kiên trong #17](https://github.com/naclnacloh2o-blip/fulfillops/pull/17). Chốt lại liên kết và bằng chứng cho các mã còn lại. |
| 2 | Đăng nhập | Làm rõ thời điểm cấp phiên và kiểm CSRF. Thử lại các trường hợp từ chối. |
| 3 | Lỗi lưu CSV | Giữ cơ chế hoàn tác. Thống nhất cách báo lỗi lưu khi không có dòng cụ thể. |
| 4 | Nhật ký | Xác định nguồn lý do cho từng thao tác trước khi thêm bất kỳ trường nhập nào. |
| 5 | Đơn hàng | Làm tiến độ theo sản phẩm trước, bộ lọc sau. Cả hai cùng tác động màn hình đơn hàng. |

[Bảng nhận việc cũ](https://github.com/naclnacloh2o-blip/fulfillops/blob/7cbc21a38697c967de11dded9fdff5fb9b352449/docs/kiem-chung/README.md) mô tả mốc trước #11. Lịch sử kho đã ghép tại [#11](https://github.com/naclnacloh2o-blip/fulfillops/pull/11). [#12](https://github.com/naclnacloh2o-blip/fulfillops/pull/12) là giao diện tối. Không đưa hai việc này vào PR sửa phần B.

<a name="b1"></a>

## 1. Tài liệu và test

### TC-037 đã có bản sửa, chờ ghép

[DOC-04 trên main](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/04-test-cases.md#L79) ghi giữ 10 cả sau bàn giao. [Bản sửa của Kiên](minh-chung/PR17.diff) tách đúng ba kết quả sau. PR chỉ có thay đổi tài liệu. Dùng đơn 10, kho nguồn ban đầu 100. Đọc số dư theo thứ tự tồn thực tế, đang giữ và số lần trừ kho.

| Thử đổi kho | HTTP và mã lỗi | Trước và sau yêu cầu |
|---|---|---|
| Trước bàn giao, kho đích chỉ có 4 | 409 `INSUFFICIENT_AVAILABLE_STOCK` | 100 / 10 / 0 |
| Trước bàn giao, kho đích đã ngừng hoạt động | 409 `WAREHOUSE_INACTIVE` | 100 / 10 / 0 |
| Sau bàn giao, kho đích đủ hàng | 409 `ORDER_ALREADY_HANDED_OVER` | 90 / 0 / 1 |

Cả ba lần đều giữ nguyên 9 bảng nghiệp vụ được kiểm. Xem `TC037` trong [kết quả chạy](minh-chung/observations.json). Trước khi ghép #17, tránh sửa trùng dòng TC-037. Nếu bổ sung test, phải kiểm cả mã lỗi, số dư hai kho, số lần DEDUCT, phân bổ và nhiệm vụ.

### Truy vết có bốn dòng lệch ở cột chính, hai dòng cần đọc ngữ cảnh

[Đối chiếu tự động](minh-chung/truy-vet.json) tìm đủ 60 mã trong mỗi bảng. Bảng thuận và ngược UC/NFR nội bộ DOC-05 hiện khớp nhau. Các khác biệt sau xuất hiện khi so với DOC-04.

| Ca | Phát hiện và căn cứ | Cách giải quyết |
|---|---|---|
| [023](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/04-test-cases.md#L58), [049](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/04-test-cases.md#L105), [054](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/04-test-cases.md#L117) | DOC-04 có AC-07.4 nhưng thiếu UC-07 trong cột truy vết. [DOC-05](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/05-traceability-matrix.md#L37) đã liên kết cả ba với UC-07. | Đối chiếu từng điều kiện liên quan tới kho, sản phẩm ngừng hoạt động. Ghi rõ UC-07 khi có kiểm, bổ sung bước còn thiếu nếu cần. |
| [035](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/04-test-cases.md#L77) | DOC-04 nêu NFR-04, NFR-05. [Bảng NFR](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/05-traceability-matrix.md#L97-L98) và [dòng TC-035](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/05-traceability-matrix.md#L147) của DOC-05 chưa nêu đủ. | Đã có [test tranh phiên bản](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/backend/test/sprint3-handover-legacy.integration.test.cjs#L146-L162). Khi chặn ghi ORDER_UPDATED cho đơn có vận đơn nháp, sửa liên hệ trả 500, 9 bảng giữ nguyên. Đưa kịch bản hoàn tác vào bộ tích hợp và cập nhật đồng thời cả hai chiều. |
| [013](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/04-test-cases.md#L41), [048](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/04-test-cases.md#L104) | TC-013 nhắc UC-20..23 trong ghi chú, TC-048 nhắc UC-18 ở bước rà soát tiếp theo. Cột truy vết chính khớp. | Đọc phạm vi assertion. Đừng tự thêm liên kết chỉ vì mã xuất hiện trong mô tả. |

**Nhãn test trùng giữa các Sprint.** [TC-012 Sprint 1](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/testing/test-cases-sprint-1.md#L29) là tồn 0 và chưa ghi nhận tồn. [TC-036, 037 Sprint 1](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/testing/test-cases-sprint-1.md#L63-L64) liên quan giao diện danh mục và đơn hàng. Vì vậy hai test [nhập CSV](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/frontend/test/order-workflow-ui.test.tsx#L16) và [API đơn](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/frontend/test/orders-api.test.ts#L92) mang TC-037 có thể giữ nguồn gốc cũ. Chúng không chứng minh đổi kho bị từ chối ở Sprint 3.

Đối chiếu thêm [giữ hàng và mã sản phẩm lặp](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/backend/test/reserve-order-allocation.test.cjs#L143-L170), [lý do đổi kho](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/backend/test/orders.test.cjs#L1150), [ghi chú TV6](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/specs/tv6-uc16-24-25-allocation-reconciliation.md#L31) với [TC-031 đến TC-034 Sprint 3](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/04-test-cases.md#L73-L76). Tranh tồn giữa hai đơn thuộc TC-034. Giữ đúng Sprint, đặt tên hành vi cho test nhỏ và dẫn tới đoạn kiểm điều kiện thực tế. Không đổi hàng loạt theo số TC.

<a name="b2"></a>

## 2. Đăng nhập có mâu thuẫn trong tài liệu

[UC-01](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/02-functional-specification.md#L75-L92) mô tả cấp CSRF sau đăng nhập. Dòng 85 lại gộp đăng nhập với lệnh ghi cần CSRF. [TC-004](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/04-test-cases.md#L32) và [SPEC-001](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/specs/SPEC-001-authentication-rbac.md#L56-L59) xét lệnh ghi khi đã có phiên. Với tài khoản thử hợp lệ, đã nhận các kết quả sau.

| Thao tác | HTTP thực tế |
|---|---|
| Đăng nhập thiếu Origin | 400 |
| Đăng nhập có Origin đúng, chưa có CSRF | 200 |
| Tạo đơn hoặc đăng xuất thiếu riêng Origin hoặc CSRF sau khi có phiên | 403 cho cả bốn lần |
| Đăng xuất đủ thông tin, sau đó dùng lại cookie của phiên vừa thu hồi | 204 rồi 401 |

Đề xuất mô tả đúng hai giai đoạn trong UC-01, AC-01.4 và TC-004. Giữ kiểm tra phiên hết hạn, bị thu hồi và các kiểm soát hiện hành. Lượt tái hiện riêng này chưa giả lập hết hạn tám giờ.

<a name="b3"></a>

## 3. CSV hoàn tác đúng, hướng xử lý khi lưu lỗi còn thiếu

Dùng [UC-12, AC-12.2](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/02-functional-specification.md#L388-L393), [TC-028](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/04-test-cases.md#L70), [SPEC-003](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/specs/SPEC-003-orders-csv-availability.md#L102-L105) và [OpenSpec CSV](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/openspec/changes/don-hang-csv-kiem-tra-dap-ung/specs/nhap-don-hang-csv/spec.md#L71-L73). Kiểm thử cùng một tệp có hai đơn, sản phẩm `sp-b`.

| Lượt thử | Kết quả |
|---|---|
| Chặn ghi đơn thứ hai trên DB thử | 500, `INTERNAL_ERROR`, chi tiết rỗng, không lưu đơn nào, 9 bảng không đổi. Có `X-Request-Id` nhưng [màn hình](minh-chung/loi-csv.png) chỉ báo lỗi chung. |
| Gỡ lỗi lưu, đổi SKU ở dòng 3 sang mã lạ | 422, đúng dòng 3, trường `product_code` và lý do `PRODUCT_NOT_FOUND`. Không lưu đơn. |
| Khôi phục SKU ban đầu | 201, có 2 đơn nháp. |

Chốt cách diễn đạt khi lỗi hệ thống không xác định được dòng. Hiện hướng dẫn thử lại và mã tra cứu là đề xuất. Giữ khả năng chỉ đúng dòng khi lỗi do dữ liệu, bảo toàn giao dịch và tránh lộ thông tin hệ thống. Vị trí liên quan gồm [xử lý lỗi API](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/backend/src/modules/auth/api-error.ts#L60-L78) và [giao diện nhập](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/frontend/src/features/orders/OrderCsvImportPage.tsx#L227-L249).

<a name="b4"></a>

## 4. Sáu bản ghi thiếu lý do

[NFR-06](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/03-non-functional-requirements.md#L27) yêu cầu người thực hiện, thời điểm và lý do. Tạo hai đơn 10 và 5, xác nhận cả hai. Sửa địa chỉ đơn đầu hai lần, trong đó một lần sau khi đối tác từ chối nhận. Bàn giao thành công cả hai. Lọc nhật ký theo ID hai đơn và hai vận đơn vừa tạo.

| Hành động | Có người và thời điểm | Có lý do |
|---|---|---|
| [ORDER_UPDATED](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/backend/src/modules/orders/orders.service.ts#L735) | 2/2 | 0/2 |
| [ORDER_CONFIRMED](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/backend/src/modules/orders/orders.service.ts#L846) | 2/2 | 0/2 |
| [CARRIER_SHIPMENT_HANDED_OVER](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/backend/src/modules/transport/carrier-shipment.service.ts#L856) | 2/2 | 0/2 |

[Hàm ghi chung](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/backend/src/modules/orders/order-write.ts#L23-L45) ghi null nếu không có lý do. Hai dòng bàn giao có chứng từ. Cần chốt nguồn lý do theo từng hành động. Chỉ điền thông tin có thật. Kiểm lại sáu dòng mới, không sửa dữ liệu lịch sử. Kết quả này giới hạn ở ba hành động trên.

<a name="b5"></a>

## 5. Tiến độ đơn và bộ lọc

[UC-13 và AC-13.1–13.2](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/02-functional-specification.md#L409-L427) cùng [TC-029](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/sprint-3/04-test-cases.md#L71) quy định tiến độ từng sản phẩm. [Hợp đồng API hiện có](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/docs/specs/SPEC-005-api-contract.md#L21-L23) mới mô tả số đặt và giao theo dòng.

**Tiến độ.** Đơn 5 đã bàn giao, giao 3, nhận hoàn 1 tốt, khai mất 1 có chứng từ, đóng thiếu. [Màn hình](minh-chung/tien-do.png) hiện “Đã đóng giao thiếu” và “Đã giao 3/5”. [API tiến độ](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/backend/src/modules/transport/transport.service.ts#L816-L911) chỉ có hai số lượng này. Đối soát có số thiếu 2, đã hoàn 1, mất 1. Thiếu là 5 trừ 3. Hoàn và mất giải thích 2 đơn vị thiếu. Nhân viên kho gọi API tiến độ bị chặn 403, đúng phạm vi.

Cần đối chiếu số đặt, phân bổ, đang soạn/chờ, đã bàn giao, đã giao, còn thiếu, đang bù, hoàn và đối soát theo từng sản phẩm. Giữ lịch sử thay đổi và phân quyền. Thêm ca nhiều SKU, lô bổ sung đã hủy, kiểm không cộng lặp. Những ca mở rộng này là việc nghiệm thu tiếp theo.

**Bộ lọc.** Bước 1 của UC-13 có kết quả thực hiện và hạn giao. AC và TC chưa mô tả đủ. [Form](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/frontend/src/features/orders/OrdersPage.tsx#L801-L853) và [danh sách tham số API](https://github.com/naclnacloh2o-blip/fulfillops/blob/57a5b56291dca7daa57417d0fa9faff60d32e77c/backend/src/modules/orders/orders.validation.ts#L81-L99) hiện thiếu hai điều kiện. Thử `fulfillment_status` và `expected_delivery_at` đều nhận 400, `unknown_query_param`. Hai tên này chỉ dùng khi thử.

| Đơn kiểm thử | Trạng thái | Kết quả | Hạn theo giờ Việt Nam |
|---|---|---|---|
| dh-b-10 | CONFIRMED | IN_TRANSIT | 13/08/2030 lúc 23 giờ 59 phút 59 giây |
| dh-b-5 | CONFIRMED | CLOSED_SHORT | 14/08/2030 lúc 0 giờ |
| dh-037 | CONFIRMED | IN_TRANSIT | Chưa có hạn |

[Ảnh danh sách](minh-chung/loc-don.png) · [Dữ liệu UI, API và DB](minh-chung/observations.json). Chốt cách tính khoảng ngày, múi giờ và quy tắc đơn chưa có hạn. Sau sửa, kiểm đúng tập mã khi kết hợp kết quả với trạng thái, mã lô, phân trang, xóa lọc và quyền kho. Đối chiếu cả tổng số kết quả. Không chỉ lọc các dòng đang hiện trên một trang.
