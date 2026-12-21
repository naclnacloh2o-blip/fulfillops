# FulfillOps · Kiểm tra commit ở PR #18 và #19

> **Cập nhật sau khi ghép [#17](https://github.com/naclnacloh2o-blip/fulfillops/pull/17)** · [Duy Anh sửa tiếp #19](DUY-ANH.md) · [Tuấn Anh sửa tiếp #18](TUAN-ANH.md) · [Hai test tái hiện](README.md#kiem-tra)
>
> Hai bạn dùng prompt riêng phía trên để cập nhật PR hiện có. Các kết quả bên dưới ghi nhận thời điểm kiểm tra trước khi ghép #17.

**Đề nghị sửa cả hai PR trước khi ghép.** Đã kiểm ngày 21/12/2026 trên bản sao riêng. [Log rút gọn](minh-chung.txt) ghi kết quả từ lần chạy độc lập, kể cả các phép thử thất bại.

| Phiên bản | Đích | Nội dung | Kết quả |
|---|---|---|---|
| [#18 · Tuấn Anh](https://github.com/naclnacloh2o-blip/fulfillops/pull/18) · `32e772f` | `qa/doi-chieu-sprint-3` | 4 commit, 8 tệp tài liệu và bằng chứng | [CI đạt](https://github.com/naclnacloh2o-blip/fulfillops/actions/runs/50811498241). Cần chỉnh cách đếm và nguồn bằng chứng. |
| [#19 · Duy Anh](https://github.com/naclnacloh2o-blip/fulfillops/pull/19) · `c41352f` | `main` | 6 commit, 24 tệp. Đang ở dạng nháp | [CI đạt](https://github.com/naclnacloh2o-blip/fulfillops/actions/runs/50810691186). Tái hiện thêm 2 lỗi. B4 còn mở. |

`main` vẫn ở [57a5b56](https://github.com/naclnacloh2o-blip/fulfillops/commit/57a5b56291dca7daa57417d0fa9faff60d32e77c). [Bộ phần B](https://github.com/naclnacloh2o-blip/fulfillops/tree/2b88221cf351a2e9d1522141932bd7b26ce6a938/docs/kiem-chung/phan-b) ở nhánh QA, [CI đạt](https://github.com/naclnacloh2o-blip/fulfillops/actions/runs/50806017723). Thử ghép bằng `git merge-tree` cho thấy #18 ghép được với nhánh QA, #19 ghép được với [#17 của Kiên](https://github.com/naclnacloh2o-blip/fulfillops/pull/17) về TC-037. Sau lần kiểm tra, [merge commit 480e38f](https://github.com/naclnacloh2o-blip/fulfillops/commit/480e38fb5a2b5af7bc9e54e0545c2bd9475363c4) đã đưa TC-037 vào main.

## #19 · Hai lỗi đã tái hiện

### 1. Ưu tiên cao · Lưu địa chỉ xong có thể hiển thị sai danh sách đơn

1. Mở chi tiết một đơn đã xác nhận, sửa địa chỉ và cho yêu cầu lưu phản hồi chậm.
2. Trong lúc chờ, chọn kết quả “Đã giao đủ”. Dữ liệu thử không có đơn nào khớp.
3. Để yêu cầu lưu hoàn tất. Bộ lọc vẫn là `DELIVERED` nhưng giao diện gửi lại `/api/orders?page=1&page_size=20` và hiện đơn cũ. Kỳ vọng danh sách vẫn trống.

Đã tái hiện bằng [test JSDOM với phản hồi HTTP giả lập](filter-race.test.tsx). [Hàm lưu](https://github.com/naclnacloh2o-blip/fulfillops/blob/c41352f0570a16e32d027117ae214463591d52d6/frontend/src/features/orders/OrdersPage.tsx#L389-L402) gọi lại phiên bản `fetchOrders` được giữ từ trước khi đổi bộ lọc. [Số thứ tự yêu cầu](https://github.com/naclnacloh2o-blip/fulfillops/blob/c41352f0570a16e32d027117ae214463591d52d6/frontend/src/features/orders/OrdersPage.tsx#L112-L148) khiến truy vấn sai điều kiện này được coi là mới nhất. Nên để thao tác lưu báo cần tải lại và dùng bộ lọc đang hiển thị khi tải. Kiểm thêm các thao tác tạo, xác nhận và hủy có cùng cách gọi.

### 2. Ưu tiên vừa · API lịch sử nhận bộ lọc nhưng bỏ qua

[Trình kiểm tra truy vấn lịch sử](https://github.com/naclnacloh2o-blip/fulfillops/blob/c41352f0570a16e32d027117ae214463591d52d6/backend/src/modules/orders/orders.validation.ts#L210-L218) dùng lại quy tắc của danh sách đơn. Nó chưa loại hai tham số vừa thêm. Đã dùng [test HTTP thật](audit-probe.cjs) với một đơn mới có nhật ký, vai trò điều phối và DB PostgreSQL riêng cho từng phiên bản.

| Tham số của `GET /api/orders/:id/audit` | Main | PR #19 | Kỳ vọng |
|---|---|---|---|
| `status=CONFIRMED` | 400 | 400 | 400 |
| `fulfillment_status=DELIVERED` | 400 | 200, trả nguyên lịch sử | 400 |
| `expected_delivery_at=2030-08-13` | 400 | 200, trả nguyên lịch sử | 400 |

Chỉ nhận `page` và `page_size` ở API lịch sử. Giữ hai bộ lọc cho danh sách đơn. Bổ sung hai ca từ chối vào bộ kiểm thử.

## #19 · Đối chiếu phần B

- **B1.** Đã so 60 mã mỗi tài liệu. Bốn chỗ lệch cột đã hết. TC-013 và TC-048 là tham chiếu trong diễn giải. Ba ca TC-037 đạt trên DB thử, còn cần ghép dòng tài liệu của #17.
- **B2.** [Test phiên đăng nhập](https://github.com/naclnacloh2o-blip/fulfillops/blob/c41352f0570a16e32d027117ae214463591d52d6/backend/test/sprint3-session.integration.test.cjs#L5-L23) kiểm riêng các lần đăng nhập, tạo đơn, đăng xuất và dùng lại phiên. Có thể dẫn đúng test này trong #18, ghi rõ thuộc #19.
- **B3.** Trên DB tạm, lỗi ghi đơn thứ hai trả 500 và hoàn tác. Sai SKU ở dòng 3 trả 422. File đúng tạo hai đơn nháp. Test giao diện giả lập kiểm cách báo lỗi và mã tra cứu. Nhóm còn cần chốt thông báo.
- **B4.** [NFR-06](https://github.com/naclnacloh2o-blip/fulfillops/blob/c41352f0570a16e32d027117ae214463591d52d6/docs/sprint-3/03-non-functional-requirements.md#L27) yêu cầu lý do nhưng 0/6 bản ghi có lý do. [Test mới](https://github.com/naclnacloh2o-blip/fulfillops/blob/c41352f0570a16e32d027117ae214463591d52d6/backend/test/sprint3-handover-legacy.integration.test.cjs#L329-L345) chỉ in số lượng. Tác giả [đã ghi rõ chưa đạt](https://github.com/naclnacloh2o-blip/fulfillops/blob/c41352f0570a16e32d027117ae214463591d52d6/docs/sprint-3/doi-chieu-b.md#L19), trong khi [bảng tổng hợp cũ](https://github.com/naclnacloh2o-blip/fulfillops/blob/c41352f0570a16e32d027117ae214463591d52d6/docs/sprint-3/03-non-functional-requirements.md#L37-L42) vẫn ghi PASS. Nên tách tiêu chí này ra, chốt nguồn lý do cho sửa đơn, xác nhận và bàn giao. Khi đã có quy tắc, test phải thất bại nếu thiếu lý do bắt buộc.
- **B5.** Test hai SKU, đơn đặt 5 giao 3 hoàn 1 mất 1, lọc ngày và phân trang đã đạt. Cần xử lý hai lỗi trên. Nhóm còn phải chốt ngày UTC+7 và cách xử lý đơn không có hạn. [Bộ lọc kết quả](https://github.com/naclnacloh2o-blip/fulfillops/blob/c41352f0570a16e32d027117ae214463591d52d6/backend/src/modules/orders/orders.service.ts#L332-L353) đang duyệt tất cả ứng viên theo nhóm 250. Chưa đo tải lớn. [BR-039](https://github.com/naclnacloh2o-blip/fulfillops/blob/c41352f0570a16e32d027117ae214463591d52d6/docs/specs/SPEC-005-transport.md#L253-L265) chưa nêu đầy đủ ưu tiên `CLOSED_SHORT` và bàn giao qua đối tác như [hàm tính trạng thái](https://github.com/naclnacloh2o-blip/fulfillops/blob/c41352f0570a16e32d027117ae214463591d52d6/backend/src/modules/orders/fulfillment-status.ts#L39-L68). Nên chỉ rõ quy tắc áp dụng cho Sprint 3.

**Kiểm tra độc lập trên #19.** Cài theo lockfile, setup, kiểm tra kiểu, lint và build đều đạt. Bộ admin đạt 6/6. Release đạt 194/194. Tổng 200 lượt, không bỏ qua. Khi thay riêng test trên bản nền `57a5b56`, 5/10 bài mới thất bại đúng ở thông báo CSV và tiến độ, bộ lọc. Cả 10 đều đạt trên #19. Năm bài còn lại kiểm hành vi có sẵn hoặc đo thực trạng. Hai test độc lập ở trên nằm ngoài 200 lượt và đều thất bại trên #19. Chưa nghiệm thu thủ công trọn 60 ca hoặc xác nhận luồng tài xế cũ.

## #18 · Chỉnh bằng chứng trước khi ghép vào QA

- [Bảng kết quả](https://github.com/naclnacloh2o-blip/fulfillops/blob/32e772ffd3733e32dc7df905502460edda2bd689/docs/kiem-chung/DOI-CHIEU-KIEM-THU-BACKEND.md#L9-L20) có 127 lượt chạy đạt, 124 tên test riêng. Cả 3 bài auth chạy lại trong [lệnh Sprint 3](https://github.com/naclnacloh2o-blip/fulfillops/blob/32e772ffd3733e32dc7df905502460edda2bd689/backend/package.json#L18-L20). Sáu bài quản trị bị chặn vì DB có sẵn 3 admin. Tác giả đã tách riêng số này.
- [Bảng đăng nhập](https://github.com/naclnacloh2o-blip/fulfillops/blob/32e772ffd3733e32dc7df905502460edda2bd689/docs/kiem-chung/DOI-CHIEU-DANG-NHAP.md#L11-L29) dẫn [log một bài](https://github.com/naclnacloh2o-blip/fulfillops/blob/32e772ffd3733e32dc7df905502460edda2bd689/docs/kiem-chung/minh-chung/dang-nhap-log.txt). [Bài được dẫn](https://github.com/naclnacloh2o-blip/fulfillops/blob/32e772ffd3733e32dc7df905502460edda2bd689/backend/test/sprint3-task-lifecycle.integration.test.cjs#L274-L358) kiểm đăng nhập lỗi, ghi kho, phiên hết hạn và thu hồi trực tiếp. Nó không thử thao tác đăng xuất thiếu CSRF. Gắn từng dòng với test có kiểm đúng mã HTTP.
- Log ghi Node 22 trong khi dự án dùng Node 24 hoặc 26. Lệnh Sprint 3 trong log còn thiếu `alert-inbox.integration.test.cjs` so với hai mốc main ghi trong báo cáo. Nên ghi đúng SHA cho mỗi lượt và chạy lại trên DB sạch nếu dùng làm bằng chứng nghiệm thu.

<a name="kiem-tra"></a>

## Cách chạy hai test bổ sung

Mở Bash trong thư mục chứa README này, dùng Node 24 hoặc 26, npm, Git, Python 3, PostgreSQL 16 với các lệnh `initdb`, `createdb`, `pg_ctl` trong PATH, cùng `curl` và `openssl`. Chạy bằng tài khoản thường. Script API mở cổng cục bộ 55637, 3547, 5547, tự tạo cụm DB riêng và dừng khi xong. Không chia sẻ thư mục DB tạm có chứa thông tin đăng nhập thử.

```bash
KIT="$PWD"
WORK="$(mktemp -d)"
git clone https://github.com/naclnacloh2o-blip/fulfillops.git "$WORK/fulfillops"
cd "$WORK/fulfillops"
git fetch origin refs/pull/19/head
git switch --detach c41352f0570a16e32d027117ae214463591d52d6
npm ci && npm run setup && npm run build
bash "$KIT/chay-ui.sh"
bash "$KIT/chay-api.sh"
```

Chạy riêng từng lệnh test. Tại commit trên, lỗi giao diện in `unmatchedRowAppears true`, lỗi API in `200 OK sameRows true` hai lần. Để đối chứng API, tạo bản sao sạch ở `57a5b56291dca7daa57417d0fa9faff60d32e77c`, cài và build rồi chạy cùng `chay-api.sh`. Bản nền trả 400 cả ba ca. Khi sửa xong, cả hai test phải đạt trên commit mới.
