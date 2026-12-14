# Điều phối thực hiện đơn hàng
<!-- ON-TAP-NHOM-14:START -->

## Ôn bảo vệ Nhóm 14 · Đọc phần nào?

Đọc ví dụ 10 áo, rồi bấm tên mình và dành 5–10 phút thử một thao tác, tập trả lời thành tiếng.

| Tên và mã TV | Phần cần nắm | Dễ nhầm nhất |
| --- | --- | --- |
| [TV1 · Nguyễn Minh Khôi](#tv1) | Tài khoản, quyền và tích hợp | Giữ hàng thất bại thì đơn ở trạng thái nào? |
| [TV2 · Nguyễn Duy Anh](#tv2) | Màn hình theo vai trò | Ẩn nút đã đủ chưa? |
| [TV3 · Vũ Đức Tùng](#tv3) | Đối tác, sản phẩm, kho và tồn | Nhập tổng mới hay số tăng thêm? |
| [TV4 · Hoàng Bình Ngọc Quý](#tv4) | Tạo, nhập và sửa đơn, kiểm tra kho | Kiểm tra có giữ hàng không? |
| [TV5 · Lương Tuấn Anh](#tv5) | Giả lập giao hàng và kiểm thử | Báo thiếu có tự cộng tồn? |
| [TV6 · Phan Trung Kiên](#tv6) | Giữ hàng, đổi kho, giao bù và đóng thiếu | Còn thiếu bao nhiêu, được bù thêm bao nhiêu? |
| [TV7 · Trần Ngọc Giao](#tv7) | Phân công, soạn hàng và nhận hoàn | Hàng hỏng có tính là đã về kho? |
| [TV8 · Trần Ngọc Tuấn](#tv8) | Vận đơn và bàn giao | Đối tác từ chối khác gì đếm thiếu? |

### Cả nhóm cần biết trong 2 phút

TV1–TV8 là người ôn từng phần. Trong phần mềm, **quản trị viên** chuẩn bị tài khoản và đối tác → **điều phối viên** tạo đơn, chọn kho, xác nhận, phân công → **nhân viên kho** soạn hàng → **điều phối viên** bàn giao và giả lập kết quả của đối tác → giao đủ thì kết thúc, giao thiếu thì kho nhận hoàn để điều phối viên giao bù hoặc đóng thiếu.

| Ở Sprint 2 | Bản hiện tại | Vì sao đổi hoặc tác động khi demo |
| --- | --- | --- |
| Xác nhận đơn trước, duyệt phân bổ để giữ hàng sau. | Xác nhận và giữ hàng cùng lúc. | Hai đơn tranh số áo cuối thì đơn không giữ được vẫn là nháp. |
| Có thể chia đơn qua nhiều kho. | Điều phối viên tự chọn một kho hoạt động đủ mọi dòng. Chưa xếp theo khoảng cách. | Kho A có 6, B có 4 thì chưa kho nào đáp ứng đơn 10 áo. |
| Nhân viên kho có thể tra tồn ngoài kho được gán và thấy giá niêm yết. | Chỉ tra tồn kho được gán, danh mục dành cho nhân viên kho ẩn giá. | Đổi tài khoản để kiểm tra phạm vi dữ liệu. |
| Nhân viên xác nhận xuất kho thì trừ tồn, sau đó mới lập vận đơn. | Có thể lập nháp khi đang giữ hàng. Bàn giao đủ mới trừ tồn. | Soạn xong, áo vẫn ở kho. |
| Đã có ghi kết quả theo chuyến và nhận hàng trả theo số lượng. | Ghi theo từng sản phẩm trên vận đơn đã bàn giao, tách hoàn tốt và hỏng. | Theo dõi riêng số khách còn thiếu, số về kho và số được bán lại. |

**Cùng kể một đơn 10 áo.** Kho có 100 áo. Xác nhận xong và cả khi soạn xong, kho vẫn có **100 thực tế, 10 đã giữ, 90 có thể bán**. Bàn giao đủ 10 thì còn **90 thực tế, 0 giữ**. Khách nhận 7, còn thiếu 3. Từ đây chọn một trong hai tình huống.

- **Cả 3 áo tốt về kho.** Kho ghi nhận một lần, tồn lên **93**. Giữ 3 áo để giao bù tại kho gốc thì còn 90 có thể bán. Bàn giao lần bù thì tồn thực tế xuống 90. Nếu khách đổi ý và hủy lần bù trước bàn giao, chỉ bỏ giữ, cả 93 áo lại có thể bán.
- **Về 2 áo tốt, mất 1.** Tồn lên **92**. Khách thiếu 10 − 7 = 3, nhưng chỉ mất 3 − 2 = 1. Khi khách đồng ý dừng nhận và hết việc mở, điều phối viên ghi lý do và chứng cứ cho đúng 1 áo mất để đóng thiếu. Tồn vẫn là 92. Bản này chưa hỗ trợ giao bù phần mất.

<a id="tv1"></a>

### TV1 · Nguyễn Minh Khôi · Tài khoản, phân quyền và tích hợp (UC-01–03)

1. **Bạn cần nhớ** — Máy chủ kiểm quyền người thao tác và chỉ xác nhận đơn khi giữ đủ hàng.
2. **Trước và sau** — Sprint 2 đã có đăng nhập và phân quyền. Nay quản trị viên tạo, khóa và đổi vai trò tài khoản. Đổi vai trò hoặc khóa tài khoản sẽ thu hồi phiên cũ. Trước đây xác nhận và phân bổ tách riêng, nay một giao dịch lưu cả đơn, hàng giữ, lô và nhiệm vụ.
3. **Đọc theo thứ tự** — [UC-01–03](docs/sprint-3/02-functional-specification.md#uc-01--xác-thực-và-quản-lý-phiên-đăng-nhập) để phân biệt đăng nhập và quyền → [`confirmOrder`](backend/src/modules/orders/orders.service.ts) để tìm chỗ gọi `reserveOrderAllocation` → [TC-034](backend/test/sprint3-orders.integration.test.cjs) để xem hai đơn tranh tồn.
4. **Thử trên màn hình** — Đăng nhập quản trị viên, mở **Tài khoản nội bộ**, chọn một tài khoản và xem vai trò, trạng thái hiện tại.
5. **Nếu thầy cô hỏi** — “Bấm xác nhận mà giữ hàng thất bại thì sao?” Đơn vẫn là nháp. Hệ thống hoàn tác cả giao dịch nên không sót hàng giữ, lô hay nhiệm vụ mới.

<a id="tv2"></a>

### TV2 · Nguyễn Duy Anh · Giao diện theo vai trò

1. **Bạn cần nhớ** — Cùng một đường dẫn, mỗi vai trò có thể thấy công việc khác nhau.
2. **Trước và sau** — Sprint 2 có màn hình chuyến giao cho tài xế. Nay quản trị viên thấy tài khoản và đối tác, điều phối viên quản lý đơn và ghi kết quả tại **Vận đơn và bàn giao**. Nhân viên kho soạn hàng, báo sai lệch và nhận hoàn. Nút xuất kho trước đây đã được bỏ.
3. **Đọc theo thứ tự** — [UC-02](docs/sprint-3/02-functional-specification.md#uc-02--kiểm-soát-quyền-truy-cập) để nắm quyền → [`featureSets` và `Workspace`](frontend/src/app/App.tsx) để tìm `CarrierHandoverPanel` và `ReconciliationPage` → [`recordResult` và `recordReturn`](backend/src/modules/reconciliation/reconciliation.controller.ts) để so quyền của hai API.
4. **Thử trên màn hình** — Mở `/control` bằng tài khoản điều phối rồi đổi sang nhân viên kho. **Đối soát giao hàng** chuyển thành **Nhận hàng trả**.
5. **Nếu thầy cô hỏi** — “Ẩn nút là đủ chưa?” Người dùng vẫn có thể gửi yêu cầu trực tiếp. Máy chủ chỉ cho điều phối viên ghi kết quả giao, còn nhân viên kho được ghi nhận hoàn tại kho mình.

<a id="tv3"></a>

### TV3 · Vũ Đức Tùng · Đối tác, sản phẩm, kho và tồn (UC-04–10)

1. **Bạn cần nhớ** — Tồn khả dụng là số có thể bán, bằng tồn thực tế trừ phần đã giữ cho đơn.
2. **Trước và sau** — Sprint 2 đã quản lý sản phẩm, kho và tồn. Nay quản trị viên quản lý đối tác vận chuyển, điều phối viên quản lý sản phẩm và kho. Khi điều chỉnh tồn, lý do từ tùy chọn thành bắt buộc. Tổng mới vẫn phải đủ cho phần đang giữ.
3. **Đọc theo thứ tự** — [UC-04–10](docs/sprint-3/02-functional-specification.md#uc-04--quản-lý-danh-mục-đối-tác-vận-chuyển) để chia quyền → [`setInventory`](backend/src/modules/inventory/inventory.service.ts) để xem giới hạn khi giảm tồn → [`saveInventory`](frontend/src/features/catalog/CatalogInventoryPage.tsx) để xem số gửi đi.
4. **Thử trên màn hình** — Trước khi TV4 tạo đơn, điều phối viên chọn kho và áo, nhập 100 cùng lý do kiểm kê, bấm **Cập nhật tồn kho**. Kiểm tra tổng mới là 100.
5. **Nếu thầy cô hỏi** — “Đang có 97, đếm thêm 3 thì nhập gì?” Nhập tổng 100 vì đây là điều chỉnh sau kiểm kê, không lập phiếu mua hàng. Nếu 3 áo do đối tác trả, kho dùng phiếu nhận hoàn, tránh cộng hai lần.

<a id="tv4"></a>

### TV4 · Hoàng Bình Ngọc Quý · Tiếp nhận đơn và kiểm tra kho (UC-11–15)

1. **Bạn cần nhớ** — Kiểm tra chỉ cho biết kho nào đủ lúc xem, xác nhận mới giữ hàng.
2. **Trước và sau** — Vẫn tạo đơn thủ công hoặc nhập CSV. Nay CSV nhận thêm số điện thoại và vẫn đọc mẫu 5 cột cũ. Khi xác nhận, TV4 chuyển mã kho sang bước giữ hàng của TV6. Sản phẩm, số lượng và giá được chốt ngay lúc đó.
3. **Đọc theo thứ tự** — [UC-11–15](docs/sprint-3/02-functional-specification.md#uc-11--tạo-đơn-hàng-thủ-công) để xem lúc được sửa → [`getOrderAvailability` và `confirmOrder`](backend/src/modules/orders/orders.service.ts) để phân biệt xem và giữ → [TC-031](backend/test/sprint3-orders.integration.test.cjs) để xem kho nào được chọn.
4. **Thử trên màn hình** — Sau khi TV3 chuẩn bị tồn, điều phối viên tạo nháp 10 áo, bấm **Kiểm tra khả năng đáp ứng**. Kho đủ hàng nhưng vẫn giữ 0 áo.
5. **Nếu thầy cô hỏi** — “Đã xác nhận thì còn sửa được gì?” Chỉ điều phối viên được sửa số điện thoại và địa chỉ trước lần bàn giao thành công đầu tiên. Nếu đã lập vận đơn nháp hoặc bên vận chuyển từ chối nhận, vẫn sửa được. Đổi thông tin xong phải tải lại vận đơn trước khi bàn giao.

<a id="tv5"></a>

### TV5 · Lương Tuấn Anh · Giả lập giao hàng và kiểm thử (UC-22)

1. **Bạn cần nhớ** — Số khách nhận và số kho nhận lại được ghi riêng.
2. **Trước và sau** — Sprint 2 ghi kết quả theo chuyến của tài xế. Nay điều phối viên giả lập đối tác trên vận đơn đã bàn giao, nhập từng sản phẩm và lý do phần chưa giao. Nhận hết là giao đủ, nhận một phần là giao thiếu, không nhận gì là thất bại.
3. **Đọc theo thứ tự** — [UC-22](docs/sprint-3/02-functional-specification.md#uc-22--giả-lập-kết-quả-giao-hàng) để phân loại → [`recordResult`](backend/src/modules/reconciliation/reconciliation.service.ts) để xem cách kiểm từng dòng → [TC-052](frontend/test/reconciliation-ui.test.tsx) để thử hai sản phẩm. Báo cáo 13/12 ghi 27/27 bài tích hợp đạt, chưa xác nhận hết mọi nhánh của 60 ca đặc tả.
4. **Thử trên màn hình** — Sau khi TV8 bàn giao 10 áo, điều phối viên nhập 7 ở **Khách nhận**, điền lý do rồi bấm **Xác nhận kết quả**. Đối soát còn thiếu 3.
5. **Nếu thầy cô hỏi** — “Sao tồn chưa lên 93?” Ba áo có thể còn trên đường. Chỉ khi kho nhận đủ 3 áo tốt thì tồn mới tăng từ 90 lên 93.

<a id="tv6"></a>

### TV6 · Phan Trung Kiên · Giữ hàng, đổi kho và xử lý giao thiếu (UC-16/24/25)

1. **Bạn cần nhớ** — Chờ kho gốc nhận đủ hàng hoàn rồi mới giữ hàng giao bù tại đó.
2. **Trước và sau** — Sprint 2 cho chia kho, nay giữ tại một kho. Đổi kho ban đầu trước bàn giao cần lý do, đổi thất bại vẫn giữ hàng ở kho cũ. Khách dừng nhận thì đối soát hết việc mở trước khi đóng thiếu.
3. **Đọc theo thứ tự** — [UC-16](docs/sprint-3/02-functional-specification.md#uc-16--phân-bổ-đơn-hàng-và-giữ-tồn) về đổi kho → [`supplement`, `cancelSupplement`, `closeShort`](backend/src/modules/reconciliation/reconciliation.service.ts) về UC-24/25 → [QD-03 và QD-05](backend/test/reconciliation.integration.test.cjs) về hủy bù và chứng cứ mất hàng.
4. **Thử trên màn hình** — TV7 nhận đủ 3 áo tốt. Điều phối viên nhập 2, ghi lý do, bấm **Giữ hàng giao bổ sung**. Có thể giữ thêm tối đa 10 − 7 − 2 = 1 áo nếu đủ tồn.
5. **Nếu thầy cô hỏi** — “Đã giao 7, khách đổi ý thì hủy đơn à?” Đã bàn giao nên không hủy cả đơn. Trước bàn giao lô bù, ghi lý do và chọn **Hủy lần giao bù**. Hệ thống bỏ giữ một lần, hủy nhiệm vụ và vận đơn nháp của lô, giữ nguyên 7 áo đã giao.

<a id="tv7"></a>

### TV7 · Trần Ngọc Giao · Phân công, soạn hàng và nhận hoàn (UC-17–19/23)

1. **Bạn cần nhớ** — Soạn xong nghĩa là kiện đã sẵn sàng, hàng vẫn ở kho và vẫn được giữ.
2. **Trước và sau** — Điều phối viên vẫn gán nhân viên vào kho rồi phân công từng nhiệm vụ. Nếu thiếu áo, người soạn nhập lý do và **Báo sai lệch** để chặn bàn giao. Thay cho bước xuất kho của Sprint 2, nay soạn đủ thì chuyển sang TV8. Khi nhận hoàn, kho gốc tách hàng tốt và hỏng, ghi lý do hỏng từng dòng.
3. **Đọc theo thứ tự** — [UC-17–19](docs/sprint-3/02-functional-specification.md#uc-17--quản-lý-nhân-sự-theo-kho) để phân biệt gán kho với giao việc → [`updateTask`](backend/src/modules/fulfillment/fulfillment.service.ts) để xem lúc chặn nhiệm vụ → [TC-054](frontend/test/reconciliation-ui.test.tsx) để xem phiếu hoàn UC-23.
4. **Thử trên màn hình** — Với lô TV6 đã giữ và điều phối viên đã phân công, nhân viên kho bấm **Bắt đầu soạn** rồi **Đánh dấu sẵn sàng**. Tồn vẫn 100, giữ 10.
5. **Nếu thầy cô hỏi** — “Về 2 tốt, 1 hỏng thì mất mấy áo?” Không mất áo nào vì kho đã nhận đủ 3. Chỉ 2 áo tốt tăng tồn lên 92.

<a id="tv8"></a>

### TV8 · Trần Ngọc Tuấn · Vận đơn nháp và bàn giao (UC-20/21)

1. **Bạn cần nhớ** — Bàn giao thành công mới trừ tồn, từng sản phẩm phải đủ số lượng.
2. **Trước và sau** — Sprint 2 đã có vận đơn nháp nhưng phải xuất kho trước. Nay lập nháp được khi hàng đang giữ. Đối tác từ chối kiện đủ thì nhiệm vụ vẫn sẵn sàng. Ghi nhận đếm lệch sẽ chặn nhiệm vụ để kiểm lại. Cả hai đều chưa trừ tồn.
3. **Đọc theo thứ tự** — [UC-20/21](docs/sprint-3/02-functional-specification.md#uc-20--lập-và-quản-lý-vận-đơn) để phân biệt nháp và bàn giao → [`handover` và `rejectHandover`](backend/src/modules/transport/carrier-shipment.service.ts) để xem khi nào trừ → [TC-049](backend/test/sprint3-handover.integration.test.cjs) để kiểm tra gửi lặp.
4. **Thử trên màn hình** — Khi TV7 soạn đủ, điều phối viên chọn đối tác hoạt động, bấm **Tạo vận đơn nháp** cho đúng lô, nhập 10 áo rồi bấm **Xác nhận bàn giao nguyên lô**. Tồn còn 90, giữ 0.
5. **Nếu thầy cô hỏi** — “Bấm hai lần có còn 80 áo không?” Máy chủ khóa vận đơn rồi kiểm tra phiên bản và trạng thái nháp. Lần đầu thành công thì yêu cầu cũ không còn hợp lệ, nên tồn vẫn là 90.

---

<!-- ON-TAP-NHOM-14:END -->

Hỗ trợ doanh nghiệp nhiều kho tiếp nhận đơn, kiểm tra và phân bổ tồn kho, theo dõi đơn đến khi giao hàng.

Sprint 3 theo dõi đơn từ lúc xác nhận và giữ đủ hàng tại một kho đến bàn giao, giao hàng giả lập và đối soát phần chưa giao.

Dự án của **Nhóm 14** gồm ba sprint. Mốc Sprint 2 đã tích hợp trên `main` và được ghi bằng tag [`sprint-2`](https://github.com/naclnacloh2o-blip/fulfillops/tree/sprint-2).

| Sprint | Mục tiêu | Trạng thái |
| --- | --- | --- |
| **Sprint 1** | Đăng nhập và phân quyền cơ bản. Quản lý sản phẩm, kho và tồn. Tạo đơn, nhập CSV và kiểm tra khả năng đáp ứng. | Đã tích hợp |
| **Sprint 2** | Phân bổ và giữ hàng theo kho, giao việc cho nhân viên kho, lập vận đơn nháp và xác nhận bàn giao đối tác. | Đã tích hợp. Xem kết quả theo từng lượt kiểm thử trong báo cáo Sprint 2. |
| **Sprint 3** | Chuẩn hóa xác nhận đơn và giữ hàng tại một kho. Hoàn thiện phân quyền, bàn giao, giao hàng giả lập, hàng hoàn và đối soát đơn giao thiếu. | Đã chạy nghiệm thu tích hợp trên nhánh `sprint-3`. Xem [cách xử lý giao thiếu và nội dung còn chờ duyệt](docs/sprint-3/README.md#quy-tắc-xử-lý-đơn-hàng). |

[Nghiệm thu tích hợp Sprint 3](docs/sprint-3/ket-qua-kiem-thu-tich-hop.md) · [Checklist Sprint 2](docs/sprint-2.md) · [Mục lục tài liệu và BO/BP/BR](docs/README.md) · [Phân công thành viên](docs/phan-cong.md)

## Bắt đầu

Cần Docker Compose. Tạo `.env` từ `.env.example` và đặt `AUTH_CSRF_SECRET` bằng giá trị do lệnh sau sinh:

```sh
docker run --rm node:24.22.2-bookworm-slim node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

```sh
docker compose up -d postgres
docker compose run --rm backend npm run prisma:migrate:deploy --workspace=@fulfillops/backend
docker compose run --rm backend npm run prisma:seed --workspace=@fulfillops/backend
docker compose run --rm backend npm run prisma:seed:catalog --workspace=@fulfillops/backend
docker compose up --build
```

Mở [giao diện local](http://localhost:5173). Tài khoản mẫu `coordinator01` và `warehouse01` dùng mật khẩu `FULFILLOPS_DEMO_PASSWORD` trong `.env`.

Khởi tạo Admin đầu tiên bằng tên đăng nhập và mật khẩu riêng cho môi trường local.

```sh
docker compose run --rm -e ADMIN_BOOTSTRAP_USERNAME -e ADMIN_BOOTSTRAP_PASSWORD backend npm run admin:bootstrap --workspace=@fulfillops/backend
```

Đặt hai biến `ADMIN_BOOTSTRAP_USERNAME` và `ADMIN_BOOTSTRAP_PASSWORD` trong môi trường shell trước khi chạy lệnh.

## Luồng demo Sprint 3

1. Admin mở **Đối tác vận chuyển** và tạo một đối tác đang hoạt động.
2. Điều phối viên kiểm tra tồn của từng sản phẩm tại kho. Khi cần cập nhật, nhập **tổng tồn thực tế mới** và lý do. Ví dụ có 7 áo, nhập thêm 3 thì điền 10. Sau đó tạo đơn nháp hoặc nhập [CSV mẫu](docs/mau/order_import.csv). Kiểm tra khả năng đáp ứng, chọn một kho đủ mọi dòng rồi **Xác nhận và giữ hàng**.
3. Điều phối viên gán nhân viên vào kho và phân công nhiệm vụ. Nhân viên kho bắt đầu soạn rồi đánh dấu **Sẵn sàng bàn giao**.
4. Điều phối viên tìm lô theo mã đơn, kho hoặc sản phẩm, kiểm tra mã lô và số lượng rồi lập vận đơn nháp, nhập số đối tác thực nhận theo từng mặt hàng và xác nhận bàn giao. Hệ thống trừ tồn tại bước này.
5. Điều phối viên ghi số khách nhận trong biểu mẫu giả lập. Khi giao thiếu, nhân viên kho gốc đếm cả hàng tốt và hàng hỏng, ghi lý do hỏng theo từng dòng. Nếu mất phản hồi, bấm xác nhận lại ngay trên phiếu đang mở. Điều phối viên mở **Chi tiết từng lô** để rà tổng thực nhận, số tốt, số hỏng, lý do và thời điểm theo phiếu. Ví dụ 2 áo tốt và 1 áo hỏng là đã nhận đủ 3 áo, tồn sử dụng được tăng 2 và không có áo mất.
6. Nếu khách muốn nhận bù, đợi kho gốc nhận đủ hàng hoàn rồi giữ hàng tại kho đó. Nếu khách đổi ý trước bàn giao, mở **Chi tiết từng lô**, nhập lý do và chọn **Hủy lần giao bù**. Số hàng đã giao không thay đổi.
7. Nếu khách đồng ý dừng nhận, xử lý xong các lô còn mở rồi đóng giao thiếu. Hàng thất lạc phải có lý do và chứng cứ theo từng dòng. Không cộng hàng mất vào kho.

## Kiểm tra trước khi tạo Pull Request

```sh
npm ci
npm run setup
npm run check
npm run lint
npm run build
npm run test --workspace=@fulfillops/frontend
npm run test:unit --workspace=@fulfillops/backend
```

## Kiểm thử phát hành

Dùng PostgreSQL thử riêng đã migrate và seed. Chạy `npm run test:sprint3` để kiểm API Sprint 3 hoặc `npm run test:release` để chạy thêm backend unit và frontend. Xem cách cấu hình, ca Chromium và kết quả theo commit trong [báo cáo nghiệm thu tích hợp Sprint 3](docs/sprint-3/ket-qua-kiem-thu-tich-hop.md).

Bộ nghiệm thu Sprint 1/2 dùng các hợp đồng API tại mốc lịch sử tương ứng. [Báo cáo Sprint 1](docs/testing/acceptance-report-sprint-1.md) · [Báo cáo Sprint 2](docs/testing/acceptance-report-sprint-2.md)
