# Phân công Sprint 3 và đối chiếu lịch sử Git — Nhóm 14

Tài liệu này đối chiếu minh bạch giữa **phạm vi nghiệp vụ được phân công** và **bằng chứng mã nguồn/kiểm thử thực tế trên Git** qua ba Sprint của dự án FulfillOps. Nguyên tắc ghi nhận: tách biệt rõ tác giả viết mã gốc, người gửi Pull Request bổ sung, người tích hợp liên phân hệ và người phụ trách tài liệu/kiểm thử — không gán ghép commit trên Git thay cho thành viên khác.

Đọc kèm: [Yêu cầu nghiệp vụ (DOC-01)](01-business-requirements.md) · [Đặc tả chức năng (DOC-02)](02-functional-specification.md) · [Ca kiểm thử (DOC-04)](04-test-cases.md) · [Thiết kế hệ thống (DOC-06)](06-system-design.md) · [Báo cáo nghiệm thu tích hợp](ket-qua-kiem-thu-tich-hop.md).

---

## 1. Các mốc tích hợp trên lịch sử Git

| Giai đoạn / Mốc | Tác giả Git & Pull Request | Nội dung kỹ thuật trên kho mã | Vai trò trong bản cuối Sprint 3 |
| --- | --- | --- | --- |
| **Sprint 1** · `4afc28d` | `concumaunang` · TV1 Nguyễn Minh Khôi | Xác thực phiên, RBAC nền, migration khởi tạo và cấu trúc dự án. | Nền tảng xác thực & cơ sở dữ liệu xuyên suốt 3 Sprint. |
| **Sprint 1** · `add1e8a`–`9e1320e` | `Tung Vu` · TV3 Vũ Đức Tùng *(TV1 ghép tại `e0b3b7b`)* | Mô-đun Sản phẩm, Kho hàng, Tồn kho và dữ liệu seed danh mục. | Nền tảng `UC-05`–`UC-10`, được mở rộng quy tắc kiểm kê và trạng thái `INACTIVE` ở Sprint 3. |
| **Sprint 1** · `7391162`, `484b195`, `9d88d44` | `hquy2106` · TV4 Hoàng Bình Ngọc Quý *(TV1 ghép tại `f6d8631`)* | Tạo đơn thủ công, nhập CSV, kiểm tra khả năng đáp ứng và kiểm thử đơn hàng. | Nền tảng `UC-11`–`UC-15`, giữ tương thích mẫu CSV 5 cột và mở rộng 6 cột ở Sprint 3. |
| **Sprint 2** · `e85b726` · [PR #1](https://github.com/naclnacloh2o-blip/fulfillops/pull/1) | `TranTuan22` / `ts1mplr` · TV8 Trần Ngọc Tuấn *(merge `33a9989`)* | Vận đơn đối tác, bàn giao kiểm đếm theo từng dòng, migration, API/UI và kiểm thử. | Nền tảng trực tiếp của `UC-20`–`UC-21`; Sprint 3 chuyển mốc trừ tồn thực tế (`DEDUCT`) về bước xác nhận bàn giao này. |
| **Sprint 2** · `9f7d9f6`, `f04614e` | `giaotn202416189` · TV7 Trần Ngọc Giao *(TV1 ghép tại `9098074`)* | Quản lý gán/bỏ gán kho cho nhân viên và kiểm thử hồi quy tác vụ kho. | Nền tảng `UC-17`–`UC-18`, kết hợp với PR #7 ở Sprint 3. |
| **Sprint 2** · `a154141`–`bb1fa0a` | `Phan Trung Kiên` · TV6 *(TV1 ghép tại tag `sprint-2` `535777a`)* | Dự thảo phân bổ tồn kho, UI, đặc tả và kiểm thử phân bổ Sprint 2. | Mốc so sánh kiến trúc khi Sprint 3 chuẩn hóa về giữ hàng nguyên tử tại một kho (`QD-02`). |
| **Sprint 3** · `b45c61e`–`810a6a8`, `0f3594f` | `concumaunang` · TV1 Nguyễn Minh Khôi | Quản trị tài khoản `ADMIN` (`UC-01`–`UC-03`), migration đối soát, ghép giao dịch xác nhận–giữ hàng 1 kho, trừ tồn tại bàn giao, đối soát hàng hoàn tốt/hỏng/mất, giao bù/hủy bù, bộ kiểm thử tự động và GitHub Actions CI. | Khung tích hợp xuyên phân hệ và bộ kiểm thử phát hành của Sprint 3. |
| **Sprint 3** · `57bc007` · [PR #6](https://github.com/naclnacloh2o-blip/fulfillops/pull/6) | `dyaz1011` · TV2 Nguyễn Duy Anh *(TV1 merge `667aa0b`)* | Sửa số điện thoại và địa chỉ nhận hàng sau xác nhận đến trước lần bàn giao thành công đầu tiên (`QD-01`), cập nhật UI đơn/vận đơn và `TC-035`. | Đã tích hợp hoàn chỉnh vào bản cuối Sprint 3. |
| **Sprint 3** · `93a3d45` · [PR #7](https://github.com/naclnacloh2o-blip/fulfillops/pull/7) | `giaotn` · TV7 Trần Ngọc Giao *(TV1 merge `938e474`)* | Hành động chuyển giao nhiệm vụ kho (`transfer`) bắt buộc nhập lý do, ghi nhật ký `AuditLog`, giao diện điều phối và `TC-042`. | Đã tích hợp hoàn chỉnh vào bản cuối Sprint 3. |
| **Rà soát sau bản nộp 1** · `1706645`, `a1b51fd`, `59c5393` · [PR #10](https://github.com/naclnacloh2o-blip/fulfillops/pull/10) | `Phan Trung Kiên` (`phantrungkienpe-png`) · TV6 | Gia cố kiểm tra biên giữ hàng nguyên tử 1 kho (`reserve-order-allocation.ts`), thêm bộ unit test `UC-16`/`UC-24`/`UC-25` trên 3 tệp kiểm thử backend và bổ sung đặc tả TV6 (`docs/specs/tv6-uc16-24-25-allocation-reconciliation.md`). | Chỉnh sửa có ghi nhận sau bản nộp 1 (mốc 15/12/2026), tăng độ phủ kiểm thử phát hành lên 80/80 unit test. |

*(Ghi chú: Các nhánh thử nghiệm cá nhân ngoài nhánh chính không thuộc phạm vi bản phát hành Sprint 3).*

---

## 2. Tổng hợp vai trò & đóng góp của 8 thành viên

| Thành viên | Phạm vi nghiệp vụ phụ trách & thuyết trình | Minh chứng mã nguồn trên Git | Đóng góp thiết kế, đặc tả & kiểm thử |
| --- | --- | --- | --- |
| **TV1 — Nguyễn Minh Khôi** *(Nhóm trưởng)* | Kiến trúc tổng thể, schema/migration, RBAC & quản trị tài khoản (`UC-01`–`UC-03`), tích hợp liên phân hệ và CI. | Tác giả nền tảng xác thực, tích hợp 3 Sprint, triển khai lõi giao dịch Sprint 3 và cấu hình GitHub Actions CI. | Chủ trì bộ SRS Sprint 3 (`DOC-01..06`), sơ đồ triển khai, rà soát PR và vận hành bộ kiểm thử phát hành. |
| **TV2 — Nguyễn Duy Anh** | Giao diện theo vai trò, phân tách phạm vi hiển thị giữa 3 tác nhân và luồng cập nhật liên hệ đơn hàng (`QD-01`). | Tác giả [PR #6](https://github.com/naclnacloh2o-blip/fulfillops/pull/6) (`57bc007`, API + UI + kiểm thử `QD-01` / `TC-035`). | Phụ trách trình bày sơ đồ Use Case tổng quan, sơ đồ thành phần và kiểm chứng phân quyền giao diện. |
| **TV3 — Vũ Đức Tùng** | Quản lý đối tác vận chuyển, danh mục sản phẩm, kho hàng và sổ biến động tồn kho (`UC-04`–`UC-10`). | Tác giả mô-đun Product, Warehouse, Inventory và catalog seed từ Sprint 1 (`add1e8a`–`9e1320e`). | Phụ trách trình bày sơ đồ lớp phân tích, ERD tồn kho và quy tắc kiểm kê/ẩn giá với nhân viên kho. |
| **TV4 — Hoàng Bình Ngọc Quý** | Tiếp nhận đơn thủ công, nhập CSV hàng loạt, vòng đời đơn và kiểm tra khả năng đáp ứng (`UC-11`–`UC-15`). | Tác giả mô-đun Orders, CSV import và kiểm tra đáp ứng từ Sprint 1 (`7391162`–`9d88d44`). | Phụ trách trình bày sơ đồ hoạt động tiếp nhận–xác nhận đơn và các ca kiểm thử dữ liệu CSV/snapshot giá. |
| **TV5 — Lương Tuấn Anh** | Nghiệp vụ giả lập kết quả giao hàng của đối tác (`UC-22`), kịch bản đối soát và hồ sơ kiểm thử hệ thống. | Không có commit trực tiếp trên nhánh chính (`0` non-merge commit trên `main`); tham gia trên nhánh thử cục bộ `test-local`. | Phụ trách đối chiếu kịch bản kiểm thử 60 TC, trình bày sơ đồ lớp/trình tự đối soát giao thiếu và luồng giả lập kết quả giao. |
| **TV6 — Phan Trung Kiên** | Phân bổ giữ hàng tại một kho, đổi kho trước bàn giao, giao bổ sung và đóng đơn giao thiếu (`UC-16`, `UC-24`, `UC-25`). | Tác giả cụm phân bổ, UI, spec và kiểm thử Sprint 2 ([PR #4](https://github.com/naclnacloh2o-blip/fulfillops/pull/4), `a154141`–`bb1fa0a`) và bản gia cố `UC-16`, 3 tệp unit test backend (`UC-16`/`UC-24`/`UC-25`), tài liệu đặc tả TV6 sau bản nộp 1 ([PR #10](https://github.com/naclnacloh2o-blip/fulfillops/pull/10), `1706645`–`59c5393`). | Phụ trách phân tích bước chuyển kiến trúc từ chia đơn đa kho (Sprint 2) sang giao dịch giữ hàng nguyên tử 1 kho (Sprint 3), đặc tả & sơ đồ trình tự `UC-16`/`UC-24`/`UC-25` và thực hiện 3 video demo hệ thống. |
| **TV7 — Trần Ngọc Giao** | Quản lý nhân sự theo kho, phân công/chuyển giao nhiệm vụ, soạn hàng tới `READY`, xử lý sai lệch và nhận hàng hoàn (`UC-17`–`UC-19`, `UC-23`). | Tác giả cụm nhân sự kho Sprint 2 (`9f7d9f6`, `f04614e`) và [PR #7](https://github.com/naclnacloh2o-blip/fulfillops/pull/7) ở Sprint 3 (`93a3d45`, chuyển giao nhiệm vụ + `TC-042`). | Phụ trách trình bày máy trạng thái nhiệm vụ kho và sơ đồ trình tự thực nhận/phân loại hàng hoàn tốt – hỏng. |
| **TV8 — Trần Ngọc Tuấn** | Lập vận đơn nháp, đổi/hủy vận đơn trước bàn giao và xác nhận bàn giao nguyên lô trừ tồn (`UC-20`–`UC-21`). | Tác giả [PR #1](https://github.com/naclnacloh2o-blip/fulfillops/pull/1) (`e85b726`, migration + backend + UI + test vận đơn & bàn giao). | Phụ trách trình bày sơ đồ trình tự bàn giao vận đơn, cơ chế chống trừ tồn hai lần và phân biệt đối tác từ chối với đếm lệch kiện. |
