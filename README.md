# Hệ thống điều phối thực hiện đơn hàng (FulfillOps)

### Doanh nghiệp đang gặp khó khăn gì?

- Doanh nghiệp bán hàng có **nhiều kho**, hằng ngày nhận đơn từ nhiều nguồn như Zalo, điện thoại, email, giấy tờ, file danh sách (Excel/CSV) hoặc hợp đồng đặt hàng, sau đó phải ghi nhận lại để kho xử lý.
- Doanh nghiệp **không có đội xe giao hàng riêng** mà sử dụng dịch vụ của các đơn vị vận chuyển bên thứ ba như Giao Hàng Nhanh, các hãng Express... đã hợp tác từ trước.

Khi xử lý đơn hàng, doanh nghiệp cần quản lý nhiều vấn đề:

- Mỗi kho đang có bao nhiêu hàng? Có đủ để đáp ứng đơn hàng mới không?
- Đơn hàng do ai xử lý? Đã xử lý đến đâu?
- Hàng được xuất từ kho nào, giao cho đơn vị vận chuyển nào?
- Khách đã nhận đủ hàng chưa? Nếu thiếu thì số hàng còn lại đang ở đâu?
- Hàng trả về có bị hư hỏng không? Có thể tiếp tục bán được không?

### Hệ thống giải quyết những gì?

- **Tiếp nhận đơn hàng:** Nhập từng đơn hoặc nhập hàng loạt từ file CSV.
- **Lựa chọn kho:** Kiểm tra kho nào còn đủ hàng và dành riêng số lượng hàng cần thiết cho đơn vừa nhận.
- **Soạn hàng:** Nhân viên kho lấy hàng, đóng gói và xác nhận đã sẵn sàng bàn giao.
- **Bàn giao vận chuyển:** Ghi nhận đơn vị vận chuyển nhận hàng và chỉ trừ số lượng hàng trong kho khi đã bàn giao đủ số kiện.
- **Theo dõi giao hàng:** Ghi nhận kết quả giao hàng, số lượng khách thực nhận và số lượng còn thiếu.
- **Xử lý giao thiếu:** Kiểm tra hàng hoàn về, ghi nhận hàng hỏng hoặc thất lạc để quyết định giao bù hay kết thúc đơn hàng.

Mọi thao tác đều được lưu lại để có thể kiểm tra ai đã thực hiện, thực hiện công việc gì và vào thời điểm nào.

### Ai sử dụng hệ thống?

Hệ thống được sử dụng nội bộ với 3 vai trò:

- **Quản trị viên (`ADMIN`):** Quản lý tài khoản nhân viên và danh sách đối tác vận chuyển.
- **Điều phối viên (`COORDINATOR`):** Quản lý sản phẩm, kho, tồn kho, tiếp nhận đơn hàng, lựa chọn kho, bàn giao vận chuyển và xử lý các vấn đề phát sinh khi giao hàng.
- **Nhân viên kho (`WAREHOUSE_STAFF`):** Soạn hàng, đóng gói và kiểm nhận hàng hoàn tại kho mình phụ trách. Nhân viên kho không được xem thông tin giá tiền.

### Phạm vi đề tài

Khách hàng và đơn vị vận chuyển không trực tiếp sử dụng hệ thống.

Trong phạm vi đồ án, hệ thống không thực hiện các công việc sau:

- Tự động lấy đơn hàng từ Zalo, email hoặc các kênh bán hàng khác.
- Quản lý hợp đồng mua bán.
- Quản lý và điều phối đội xe giao hàng nội bộ.
- Kết nối trực tiếp với API của các đơn vị vận chuyển.

Kết quả giao hàng được giả lập để phục vụ kiểm thử và demo.

---

### Hình ảnh giao diện thực tế

**Quản lý kho và sổ tồn kho theo từng điểm kho** *(phân tách tồn thực tế, đang giữ cho đơn và tồn khả dụng)*:

![Giao diện quản lý kho và tồn kho](docs/sprint-3/minh-chung/giao-dien-kho-ton.png)

**Đối soát giao hàng, phân loại hàng hoàn tốt/hỏng và đóng đơn giao thiếu**:

![Giao diện đối soát giao hàng và đóng đơn giao thiếu](docs/sprint-3/minh-chung/giao-dien-doi-soat.png)

---

## Tổng quan lộ trình & Hồ sơ tài liệu

Dự án đồ án môn **Công nghệ phần mềm (IT3180)** của **Nhóm 14**, phát triển qua đúng **3 Sprint**:

| Sprint | Trọng tâm nghiệp vụ & kỹ thuật | Trạng thái |
| --- | --- | --- |
| **Sprint 1** | Xác thực phiên & phân quyền cơ bản; danh mục sản phẩm, kho và tồn kho; tạo đơn thủ công, nhập CSV và kiểm tra khả năng đáp ứng. | Đã hoàn thành · [Báo cáo Sprint 1](docs/testing/acceptance-report-sprint-1.md) |
| **Sprint 2** | Phân bổ tồn kho, quản lý nhân sự & nhiệm vụ kho, lập vận đơn nháp và bàn giao đối tác (lưu mốc tại tag [`sprint-2`](https://github.com/naclnacloh2o-blip/fulfillops/tree/sprint-2)). | Đã hoàn thành · [Báo cáo Sprint 2](docs/testing/acceptance-report-sprint-2.md) |
| **Sprint 3** | Chuẩn hóa mô hình 3 vai trò; gộp xác nhận đơn và giữ đủ hàng tại một kho trong một giao dịch; cho phép sửa liên hệ trước bàn giao và chuyển giao nhiệm vụ kho có lý do; chỉ trừ tồn thực tế khi bàn giao đủ cho đối tác; giả lập kết quả giao hàng, phân loại hàng hoàn tốt/hỏng và đối soát giao bù hoặc đóng đơn thiếu có chứng cứ. | Đã hoàn thành & nghiệm thu (**214/214** bài kiểm thử tự động đạt trên bản cải tiến V2; **59/59** ca kiểm thử nghiệp vụ lõi đạt) · [Hồ sơ Sprint 3](docs/sprint-3/README.md) |

**Tài liệu chi tiết:** [Hồ sơ đặc tả Sprint 3 (DOC-01..06)](docs/sprint-3/README.md) · [Đặc tả thay đổi V2 (DOC-07)](docs/sprint-3/07-delta-spec-v2.md) · [Báo cáo nghiệm thu tích hợp](docs/sprint-3/ket-qua-kiem-thu-tich-hop.md) · [Đối chiếu phân công & lịch sử Git](docs/sprint-3/phan-cong-va-doi-chieu-commit.md) · [Mục lục tài liệu toàn dự án](docs/README.md)

---

## Hướng dẫn chạy dự án trên máy Local (Docker Compose)

1. Tạo tệp `.env` từ `.env.example` và sinh khóa `AUTH_CSRF_SECRET`:

```sh
cp .env.example .env
docker run --rm node:24.22.2-bookworm-slim node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

2. Khởi chạy PostgreSQL, áp dụng đủ 9 migration, nạp dữ liệu mẫu và bật ứng dụng:

```sh
docker compose build backend
docker compose up -d postgres
docker compose run --rm backend npm run prisma:migrate:deploy --workspace=@fulfillops/backend
docker compose run --rm backend npm run prisma:seed --workspace=@fulfillops/backend
docker compose run --rm backend npm run prisma:seed:catalog --workspace=@fulfillops/backend
docker compose up --build -d
```

**Demo UC-16.** Sau khi chạy `prisma:seed` rồi `prisma:seed:catalog`, đăng nhập điều phối viên,
tìm `demo-uc16-01`, `demo-uc16-02` hoặc `demo-uc16-03`. Mỗi đơn nháp đặt 10 áo `sp-uc16`.
Chọn kho `kho-hn-01` để xác nhận. Lần đầu, tồn thực tế / đang giữ / khả dụng
chuyển từ 100 / 0 / 100 sang 100 / 10 / 90 và nhiệm vụ kho ở trạng thái Chờ phân công.
Mỗi lần tập tiếp theo dùng một đơn khác. Chạy lại seed chỉ thêm mã còn thiếu khi đủ hàng,
giữ nguyên đơn đã xác nhận và số dư hiện tại. Nếu đã có database từ bản trước,
chạy lại bước 2 sau khi cập nhật mã nguồn để nạp dữ liệu mới.

**Demo bàn giao Carrier.** Cùng bước `prisma:seed:catalog` tạo hai đơn
`demo-carrier-001` (GHN) và `demo-carrier-002` (GHTK), có vận đơn đã bàn giao
và chưa ghi nhận kết quả giao. Seed trừ tồn theo số lượng bàn giao và ghi sổ kho.
Chạy lại giữ nguyên đơn đã có. Nếu thiếu tài khoản demo đang hoạt động, đối tác
hoặc tồn khả dụng tại `kho-hn-01`, seed bỏ qua đơn tương ứng và in cảnh báo.

**Demo UC-03 & UC-18 (Khóa nhân viên giữa ca & chuyển giao nhiệm vụ).** `prisma:seed:catalog` tạo thêm hai tài khoản kho tách biệt tại `kho-hn-01` với mật khẩu mặc định `12345` (có thể ghi đè qua `FULFILLOPS_SHIFT_DEMO_PASSWORD`): `kho1` (*Trần Văn Hùng (Ca trước)*) và `kho2` (*Lê Thị Mai (Ca sau)*), kèm sản phẩm `sp-ca` (tồn đầu màn **`100 / 10 / 90`**) và đơn `dh-ca` (`CONFIRMED`, `10` món, nhiệm vụ `IN_PROGRESS` đang do `kho1` phụ trách). Khóa và đổi vai trò `kho1` không ảnh hưởng tới `warehouse01` hay các kịch bản khác; chạy lại seed giữ nguyên dữ liệu đã thao tác.

3. Khởi tạo tài khoản Quản trị viên (`ADMIN`) đầu tiên (đặt trước `ADMIN_BOOTSTRAP_USERNAME` và `ADMIN_BOOTSTRAP_PASSWORD` có độ dài **12–128 ký tự** trong biến môi trường shell):

```sh
docker compose run --rm -e ADMIN_BOOTSTRAP_USERNAME -e ADMIN_BOOTSTRAP_PASSWORD backend npm run admin:bootstrap --workspace=@fulfillops/backend
```

4. Mở giao diện tại `http://localhost:5173`:
   - Tài khoản mẫu của Điều phối viên (`coordinator01`) và Nhân viên kho (`warehouse01`) sử dụng mật khẩu `FULFILLOPS_DEMO_PASSWORD` cấu hình trong `.env`.
   - Vai trò `DRIVER` từ giai đoạn trước đã được khóa đăng nhập trong mô hình 3 vai trò của Sprint 3 (`ADMIN`, `COORDINATOR`, `WAREHOUSE_STAFF`).

> **Chạy không cần Docker (dùng Node.js + PostgreSQL cục bộ):** Xem hướng dẫn cấu hình biến môi trường và lệnh chạy trực tiếp tại [Mục 4 — Báo cáo nghiệm thu tích hợp](docs/sprint-3/ket-qua-kiem-thu-tich-hop.md#4-hướng-dẫn-tái-lập-kết-quả-kiểm-thử-trên-máy-local-không-cần-docker).

---

## Luồng demo Sprint 3

1. **Quản trị tài khoản & đối tác (`ADMIN`):** Sau khi chạy seed demo, bảng `carriers` có sẵn GHN, GHTK và Viettel Post. Có thể chạy riêng `docker compose run --rm backend npm run prisma:seed:carriers --workspace=@fulfillops/backend` để thêm các đối tác này mà không tạo tài khoản. Seed giữ nguyên đối tác đã tồn tại theo mã. `warehouse01` chưa được gán kho. Đăng nhập `ADMIN` để quản lý **Tài khoản nội bộ** và **Đối tác vận chuyển**.
2. **Chuẩn bị tồn kho & tiếp nhận đơn (`COORDINATOR`):** Kiểm tra hoặc cập nhật tổng tồn thực tế kèm lý do kiểm kê. Tạo đơn thủ công hoặc nhập tệp [CSV mẫu](docs/mau/order_import.csv); đơn mới ở trạng thái `DRAFT` và chưa giữ tồn kho.
3. **Kiểm tra đáp ứng, xác nhận & giữ hàng (`COORDINATOR`):** Bấm **Kiểm tra khả năng đáp ứng**, chọn một kho đang hoạt động đủ toàn bộ dòng hàng rồi bấm **Xác nhận và giữ hàng**. Hệ thống chuyển đơn sang `CONFIRMED`, tăng lượng **đang giữ** và tạo nhiệm vụ kho trong cùng một giao dịch. Trước lần bàn giao thành công đầu tiên, điều phối viên vẫn được cập nhật số điện thoại hoặc địa chỉ nhận hàng (`QD-01`).
4. **Phân công, chuyển giao & soạn hàng tại kho (`COORDINATOR` & `WAREHOUSE_STAFF`):** Điều phối viên gán nhân sự vào kho và phân công nhiệm vụ (khi đổi ca hoặc nhân viên bận/bị khóa, dùng **Chuyển giao nhiệm vụ** kèm lý do bắt buộc sang nhân viên khác cùng kho — `UC-18`). Nhân viên kho bắt đầu soạn và đánh dấu **Sẵn sàng bàn giao (`READY`)**; lúc này hàng vẫn nằm tại kho nên tồn thực tế chưa giảm.
5. **Lập vận đơn & bàn giao trừ tồn (`COORDINATOR`):** Tìm lô hàng, lập vận đơn nháp với đối tác đang hoạt động, kiểm đếm khớp 100% từng mặt hàng và bấm **Xác nhận bàn giao nguyên lô**. Hệ thống trừ đồng thời **tồn thực tế** và **lượng đang giữ** đúng một lần (`DEDUCT`), đồng thời khóa chỉnh sửa thông tin liên hệ của đơn.
6. **Giả lập kết quả giao & nhận hàng hoàn (`COORDINATOR` & `WAREHOUSE_STAFF`):** Điều phối viên ghi nhận số lượng khách thực nhận trên vận đơn đã bàn giao. Nếu giao thiếu, hệ thống chưa tự động cộng lại tồn kho; nhân viên tại kho xuất gốc thực hiện **Nhận hàng trả**, phân loại rõ số lượng **hàng tốt** và **hàng hỏng** kèm lý do. Chỉ phần hàng tốt mới được cộng lại vào tồn thực tế để bán tiếp; hàng hỏng được tính là đã thu hồi về kho nên không bị coi là thất lạc.
7. **Giao bổ sung hoặc đóng đơn giao thiếu (`COORDINATOR`):**
   - **Giao bù (`QD-03, QD-04`):** Sau khi kho gốc đã thu hồi và phân loại hết lượng hàng chưa giao của đợt trước (`Ngoài kho = 0`), điều phối viên có thể giữ hàng tại kho gốc để tạo lô giao bổ sung, hoặc **Hủy lần giao bù** kèm lý do nếu khách đổi ý trước khi bàn giao lô bù.
   - **Đóng đơn giao thiếu (`QD-05`):** Khi khách đồng ý dừng nhận ở số lượng đã giao và không còn công việc mở, điều phối viên đóng đơn giao thiếu; nếu còn hàng thất lạc ngoài kho, bắt buộc khai báo khớp số lượng mất theo từng dòng kèm lý do và mã biên bản chứng cứ (không cộng hàng mất vào tồn kho).

---

## Kiểm tra chất lượng & Kiểm thử tự động

Kiểm tra nhanh kiểu dữ liệu, lint, bản dựng và kiểm thử đơn vị trước khi tạo Pull Request:

```sh
npm ci
npm run setup
npm run check
npm run lint
npm run build
npm run test --workspace=@fulfillops/frontend
npm run test:unit --workspace=@fulfillops/backend
```

Chạy bộ kiểm thử phát hành tích hợp trên cơ sở dữ liệu PostgreSQL thử nghiệm độc lập (đã migrate và seed — xem đủ biến môi trường tại [Báo cáo nghiệm thu tích hợp](docs/sprint-3/ket-qua-kiem-thu-tich-hop.md#4-hướng-dẫn-tái-lập-kết-quả-kiểm-thử-trên-máy-local-không-cần-docker)):

```sh
npm run test:admin:integration --workspace=@fulfillops/backend
npm run test:sprint3
npm run test:release
```

Chi tiết cấu hình môi trường, kết quả kiểm thử tự động trên bản cải tiến V2 (**214/214** bài đạt: `6` Admin HTTP, `81` Backend Unit, `4` Frontend API, `65` Frontend TS/React, `58` Sprint 3 HTTP/PostgreSQL — tách rõ `203` bài phạm vi Sprint 3/V2 hiện hành và `11` bài lịch sử giữ nguyên để tránh sửa/xóa test cũ; **59/59** ca kiểm thử nghiệp vụ lõi đặc tả đạt) và kiểm thử trình duyệt xem tại [Báo cáo nghiệm thu tích hợp Sprint 3](docs/sprint-3/ket-qua-kiem-thu-tich-hop.md).
