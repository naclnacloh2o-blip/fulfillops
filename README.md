> **Nhóm 14 · [Nhận việc phần B](docs/kiem-chung/README.md)** · [Danh sách còn lại](docs/kiem-chung/phan-b/TON-DONG.md) · [Cách tái hiện](docs/kiem-chung/phan-b/TAI-HIEN.md) · [Prompt cho AI](docs/kiem-chung/phan-b/PROMPT.md)
>
> Nhánh `qa/doi-chieu-sprint-3` lưu tài liệu và bằng chứng. Tạo nhánh sửa từ `origin/main` mới nhất. Phần A và lịch sử kho #11 đã ghép. Hướng dẫn dự án bên dưới thuộc bản cũ của nhánh QA.

# FulfillOps — Hệ thống điều phối thực hiện đơn hàng

Hệ thống hỗ trợ doanh nghiệp bán hàng đa kho tiếp nhận đơn hàng, kiểm tra khả năng đáp ứng theo tồn khả dụng, giữ hàng nguyên tử tại một kho, điều phối soạn hàng, bàn giao cho đối tác vận chuyển và đối soát các trường hợp giao thiếu hoặc hoàn hàng.

Dự án đồ án môn **Công nghệ phần mềm (IT3180)** của **Nhóm 14**, phát triển qua đúng **3 Sprint**:

| Sprint | Trọng tâm nghiệp vụ & kỹ thuật | Trạng thái |
| --- | --- | --- |
| **Sprint 1** | Xác thực phiên & phân quyền cơ bản; danh mục sản phẩm, kho và tồn kho; tạo đơn thủ công, nhập CSV và kiểm tra khả năng đáp ứng. | Đã hoàn thành · [Báo cáo Sprint 1](docs/testing/acceptance-report-sprint-1.md) |
| **Sprint 2** | Phân bổ tồn kho, quản lý nhân sự & nhiệm vụ kho, lập vận đơn nháp và bàn giao đối tác (lưu mốc tại tag [`sprint-2`](https://github.com/naclnacloh2o-blip/fulfillops/tree/sprint-2)). | Đã hoàn thành · [Báo cáo Sprint 2](docs/testing/acceptance-report-sprint-2.md) |
| **Sprint 3** | Chuẩn hóa mô hình 3 vai trò; gộp xác nhận đơn và giữ đủ hàng tại một kho trong một giao dịch; cho phép sửa liên hệ trước bàn giao và chuyển giao nhiệm vụ kho có lý do; chỉ trừ tồn thực tế khi bàn giao đủ cho đối tác; giả lập kết quả giao hàng, phân loại hàng hoàn tốt/hỏng và đối soát giao bù hoặc đóng đơn thiếu có chứng cứ. | Đã hoàn thành & nghiệm thu (**161/161** bài kiểm thử tự động đạt; **59/59** ca kiểm thử nghiệp vụ đạt) · [Hồ sơ Sprint 3](docs/sprint-3/README.md) |

**Tài liệu chính:** [Hồ sơ đặc tả Sprint 3 (DOC-01..06)](docs/sprint-3/README.md) · [Báo cáo nghiệm thu tích hợp](docs/sprint-3/ket-qua-kiem-thu-tich-hop.md) · [Đối chiếu phân công & lịch sử Git](docs/sprint-3/phan-cong-va-doi-chieu-commit.md) · [Mục lục tài liệu toàn dự án](docs/README.md)

---

## Khởi chạy trên môi trường Local (Docker Compose)

1. Tạo tệp `.env` từ `.env.example` và sinh khóa `AUTH_CSRF_SECRET`:

```sh
cp .env.example .env
docker run --rm node:24.22.2-bookworm-slim node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

2. Khởi chạy PostgreSQL, áp dụng đủ 9 migration, nạp dữ liệu mẫu và bật ứng dụng:

```sh
docker compose up -d postgres
docker compose run --rm backend npm run prisma:migrate:deploy --workspace=@fulfillops/backend
docker compose run --rm backend npm run prisma:seed --workspace=@fulfillops/backend
docker compose run --rm backend npm run prisma:seed:catalog --workspace=@fulfillops/backend
docker compose up --build -d
```

3. Khởi tạo tài khoản Quản trị viên (`ADMIN`) đầu tiên (đặt trước `ADMIN_BOOTSTRAP_USERNAME` và `ADMIN_BOOTSTRAP_PASSWORD` trong biến môi trường shell):

```sh
docker compose run --rm -e ADMIN_BOOTSTRAP_USERNAME -e ADMIN_BOOTSTRAP_PASSWORD backend npm run admin:bootstrap --workspace=@fulfillops/backend
```

4. Mở giao diện tại `http://localhost:5173`:
   - Tài khoản mẫu của Điều phối viên (`coordinator01`) và Nhân viên kho (`warehouse01`) sử dụng mật khẩu `FULFILLOPS_DEMO_PASSWORD` cấu hình trong `.env`.
   - Vai trò `DRIVER` từ giai đoạn trước đã được khóa đăng nhập trong mô hình 3 vai trò của Sprint 3 (`ADMIN`, `COORDINATOR`, `WAREHOUSE_STAFF`).

---

## Luồng demo Sprint 3

1. **Quản trị tài khoản & đối tác (`ADMIN`):** Mở **Tài khoản nội bộ** để tạo thêm nhân viên kho (ví dụ `warehouse02`) hoặc kiểm soát trạng thái hoạt động/vai trò; mở **Đối tác vận chuyển** để tạo hoặc kích hoạt đối tác giao nhận.
2. **Chuẩn bị tồn kho & tiếp nhận đơn (`COORDINATOR`):** Kiểm tra hoặc cập nhật tổng tồn thực tế kèm lý do kiểm kê (ví dụ kho có **100 chiếc áo**, đang giữ `0`, khả dụng `100`). Tạo đơn thủ công hoặc nhập tệp [CSV mẫu](docs/mau/order_import.csv); đơn mới ở trạng thái `DRAFT` và chưa giữ tồn kho.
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

Chạy bộ kiểm thử phát hành tích hợp trên cơ sở dữ liệu PostgreSQL thử nghiệm độc lập (đã migrate và seed):

```sh
npm run test:admin:integration --workspace=@fulfillops/backend
npm run test:sprint3
npm run test:release
```

Chi tiết cấu hình môi trường, kết quả kiểm thử tự động (**161/161** bài đạt: `6` Admin HTTP, `71` Backend Unit, `4` Frontend API, `38` Frontend TS/React, `42` Sprint 3 HTTP/PostgreSQL; **59/59** ca kiểm thử nghiệp vụ đặc tả đạt) và kiểm thử trình duyệt xem tại [Báo cáo nghiệm thu tích hợp Sprint 3](docs/sprint-3/ket-qua-kiem-thu-tich-hop.md). Lịch sử nghiệm thu các giai đoạn trước được lưu tại [Báo cáo Sprint 1](docs/testing/acceptance-report-sprint-1.md) và [Báo cáo Sprint 2](docs/testing/acceptance-report-sprint-2.md).
