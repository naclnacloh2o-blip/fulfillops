# Đặc tả Yêu cầu Nghiệp vụ — Điều phối thực hiện đơn hàng

- **Mã tài liệu:** `DOC-01`
- **Trạng thái áp dụng:** Bản đặc tả chuẩn hóa hiện hành (Mục tiêu hoàn thiện **Sprint 3** của lộ trình 03 Sprint)
- **Phạm vi:** Toàn bộ 06 cụm nghiệp vụ · 14 Feature (`FEAT-01` .. `FEAT-14`) · 25 Use Case (`UC-01` .. `UC-25`)
- **Mốc tài liệu đã lưu trong Git:** `762c6cc`; mốc hành vi Sprint 2 dùng để so sánh: tag `sprint-2` tại commit hợp nhất `535777a`.
- **Nguyên tắc trạng thái:** Nội dung trong tài liệu này là yêu cầu cần nghiệm thu. Việc một yêu cầu đã được mô tả hoặc đã có mã nguồn không đồng nghĩa đã đạt cho đến khi có kết quả chạy gắn với đúng commit bàn giao trong `ket-qua-kiem-thu-tich-hop.md`.

---

## 1. Bối cảnh và Phạm vi Hệ thống

### 1.1. Mô hình hoạt động của doanh nghiệp giả định

Doanh nghiệp trong bài toán là một đơn vị kinh doanh hàng hóa vật lý tổ chức lưu trữ hàng tại nhiều kho hàng ở các khu vực khác nhau. Hàng ngày, bộ phận điều phối tiếp nhận đơn đặt hàng của khách hàng (theo từng đơn lẻ hoặc theo danh sách đơn tổng hợp), kiểm tra nguồn hàng giữa các kho, phân bổ đơn về kho phù hợp và giao việc cho nhân viên tại kho đó thực hiện soạn hàng, kiểm đếm và đóng gói.

Doanh nghiệp không tự vận hành đội xe giao hàng nội bộ mà đã ký sẵn thỏa thuận hợp tác với các đối tác vận chuyển bên ngoài. Sau khi kho chuẩn bị xong kiện hàng, doanh nghiệp lập vận đơn và bàn giao nguyên lô cho đối tác vận chuyển đi giao tới người nhận. Trường hợp giao thành công toàn bộ thì đơn hàng hoàn tất; trường hợp giao thiếu hoặc giao thất bại, phần hàng chưa giao được đối tác hoàn trả vật lý về lại kho gốc để kiểm đếm, phân loại và phối hợp với khách hàng quyết định giao bổ sung phần còn thiếu hoặc kết thúc đơn giao thiếu.

### 1.2. Những khó khăn trong quá trình vận hành

Khi chưa có một hệ thống điều phối tập trung và nhất quán, doanh nghiệp gặp phải các vướng mắc thực tế xuyên suốt chuỗi thực hiện đơn hàng:

- **Quản lý danh mục và nhiều kho thiếu đồng nhất:** Mã sản phẩm, đơn vị tính, trạng thái hoạt động của từng kho và từng đối tác vận chuyển dễ bị sửa đổi hoặc ngừng sử dụng thiếu kiểm soát, gây nhầm lẫn ý nghĩa số liệu tồn kho và làm gián đoạn các lô hàng đang xử lý dở dang.
- **Khó nắm bắt lượng hàng thực sự có thể bán và cam kết giao:** Dễ nhầm lẫn giữa tổng hàng đang nằm vật lý trong kho với lượng hàng đã hứa giữ cho các đơn hàng khác, hoặc đánh đồng mặt hàng chưa từng được kiểm kê khai báo với mặt hàng đã kiểm kê hết hàng.
- **Tiếp nhận đơn hàng dễ trùng lặp và thất lạc tiến độ:** Việc nhập đơn lẻ hoặc nhập danh sách nhiều đơn dễ xảy ra trùng mã đơn, lặp mặt hàng, lưu dở dang một phần danh sách khi có dòng sai sót và rất khó theo dõi từng mặt hàng đã đi tới khâu nào.
- **Khó chọn kho đáp ứng đủ hàng và rủi ro hứa giao vượt tồn kho:** Điều phối viên phải đối chiếu thủ công nhiều kho để tìm kho đủ toàn bộ đơn; nếu chốt xác nhận đơn mà chưa giữ hàng ngay thì dễ dẫn tới nhiều đơn cùng tranh một lượng hàng cuối cùng.
- **Phân công công việc tại kho và xử lý thiếu hàng còn rời rạc:** Khó kiểm soát nhân viên nào thuộc kho nào, xử lý chuyển giao ra sao khi nhân viên nghỉ hoặc bị khóa tài khoản, và thiếu quy trình chuẩn khi nhân viên phát hiện hàng thực tế trên kệ không đủ như sổ sách.
- **Mơ hồ trách nhiệm giữ hàng và thời điểm trừ tồn kho khi bàn giao:** Nếu trừ tồn kho quá sớm ngay khi nhân viên mới đóng gói xong nhưng đối tác chưa nhận hàng, số liệu kho sẽ bị lệch khi đối tác từ chối nhận hoặc đổi đơn vị vận chuyển; ngược lại, nếu bàn giao thiếu đối chiếu nguyên lô sẽ dễ phát sinh tranh chấp.
- **Đối soát hàng giao thiếu, hàng hoàn và giao bổ sung dễ sai số:** Việc giao thất bại ngoài thực địa dễ bị hiểu nhầm là hàng đã quay về kho làm sinh ra tồn kho ảo; khi giao bù nhiều đợt dễ tính chồng chéo dẫn tới giao vượt số lượng khách đặt hoặc khép đơn khi vẫn còn hàng ngoài kho chưa đối soát.

### 1.3. Người dùng và các bên liên quan gặp khó khăn

- **Quản trị viên nội bộ (`ADMIN`):** Cần kiểm soát tập trung việc cấp tài khoản, phân định đúng quyền hạn chức năng, thu hồi quyền truy cập kịp thời khi thay đổi nhân sự và quản lý danh sách đối tác vận chuyển đang hợp tác.
- **Điều phối viên (`COORDINATOR`):** Chịu áp lực lớn nhất trong việc duy trì danh mục sản phẩm/kho, cập nhật số liệu tồn kho chính thức, tiếp nhận đơn, chọn kho đủ hàng, phân công/gỡ vướng nhiệm vụ kho, lập vận đơn bàn giao và đối soát minh bạch với khách hàng khi phát sinh giao thiếu.
- **Nhân viên kho (`WAREHOUSE_STAFF`):** Cần danh sách công việc rõ ràng thuộc đúng kho mình phụ trách để soạn hàng – kiểm đếm – đóng gói, có kênh báo cáo sai lệch thực tế và xác nhận hàng hoàn về kho, đồng thời không bị tiếp cận nhầm dữ liệu giá cả thương mại hay dữ liệu của kho khác.
- **Các bên liên quan bên ngoài (Khách hàng và Đối tác vận chuyển):** Không trực tiếp đăng nhập hệ thống nhưng chịu tác động trực tiếp từ độ chính xác của cam kết giữ hàng, biên bản bàn giao nguyên lô và kết quả đối soát giao bổ sung / hàng hoàn.

### 1.4. Giá trị cốt lõi Điều phối thực hiện đơn hàng mang lại

Điều phối thực hiện đơn hàng giải quyết các khó khăn trên thông qua một nền tảng điều phối thực hiện đơn hàng nội bộ thống nhất:

1. **Tập trung hóa một nguồn dữ liệu chuẩn** cho danh mục đối tác, sản phẩm, kho hàng, tồn kho và đơn hàng với cơ chế ngừng hoạt động an toàn, bảo toàn nguyên vẹn lịch sử.
2. **Phân định chặt chẽ quyền hạn và phạm vi dữ liệu** giữa quản trị, điều phối và nhân viên từng kho ngay tại tầng xử lý nghiệp vụ.
3. **Kiểm soát minh bạch ba đại lượng tồn kho** (tồn thực tế, tồn đang giữ, tồn khả dụng) kèm sổ lịch sử biến động bất biến xuyên suốt mọi khâu.
4. **Bảo đảm tính chắc chắn của cam kết đơn hàng** bằng cách cho điều phối viên chọn một kho đang hoạt động đáp ứng đủ 100% đơn và gắn kết việc xác nhận đơn với giữ đủ hàng và tạo nhiệm vụ kho trong cùng một bước không tách rời.
5. **Chuẩn hóa ranh giới trách nhiệm giữa kho và đối tác vận chuyển**, trong đó nhân viên kho chuẩn bị hàng tới mốc sẵn sàng bàn giao (`READY`) mà chưa trừ tồn, còn bước xác nhận bàn giao đủ 100% nguyên lô cho đối tác (`HANDED_OVER`) là thời điểm duy nhất trừ tồn kho thực tế.
6. **Khép kín vòng đời xử lý sau giao hàng**, chỉ cộng lại tồn kho khi kho gốc thực nhận hàng hoàn đủ điều kiện sử dụng, kiểm soát trần số lượng giao bổ sung không vượt số đặt và chỉ đóng đơn giao thiếu sau khi đã đối soát sạch.

### 1.5. Phạm vi chức năng chính thức

Hệ thống bao gồm đúng **06 cụm nghiệp vụ · 14 Feature (`FEAT-01` .. `FEAT-14`) · 25 Use Case (`UC-01` .. `UC-25`)**:

| Cụm | Tên cụm nghiệp vụ | Phạm vi Feature | Phạm vi Use Case |
| :---: | :--- | :--- | :--- |
| **1** | Định danh, phân quyền và quản trị đối tác | `FEAT-01` .. `FEAT-03` | `UC-01` .. `UC-04` |
| **2** | Danh mục sản phẩm, kho hàng và tồn kho | `FEAT-04` .. `FEAT-05` | `UC-05` .. `UC-10` |
| **3** | Tiếp nhận và quản lý đơn hàng | `FEAT-06` .. `FEAT-08` | `UC-11` .. `UC-15` |
| **4** | Phân bổ và thực thi tác vụ kho | `FEAT-09` .. `FEAT-10` | `UC-16` .. `UC-19` |
| **5** | Điều phối vận đơn và vận chuyển | `FEAT-11` .. `FEAT-12` | `UC-20` .. `UC-22` |
| **6** | Hàng hoàn, đối soát và kết thúc đơn | `FEAT-13` .. `FEAT-14` | `UC-23` .. `UC-25` |

### 1.5.1. Phần mở rộng V2 và ranh giới tương thích lịch sử (sau bản nộp V1)

Bản cải tiến **V2** trên nhánh `main` giữ nguyên đúng **03 Sprint** và **25 Use Case lõi (`UC-01` .. `UC-25`)**, đồng thời ghi nhận minh bạch các thành phần bổ sung và tương thích lịch sử thực tế đang tồn tại trong mã nguồn (chi tiết đặc tả thay đổi và trung thực lịch sử xem [DOC-07](07-delta-spec-v2.md)):

1. **Hộp thông báo vận hành chỉ đọc (`UC-026-A` — Overlay V2 ngoài 25 UC lõi):** Cho phép `COORDINATOR` xem danh sách cảnh báo `OperationalAlert` sẵn có tại `/notifications` (`GET /api/control/alerts`) theo [SPEC-006 §24-A](../specs/SPEC-006-exceptions-control.md#24-a-phạm-vi-alert-inbox-tích-hợp) và [DOC-02 Mục 3](02-functional-specification.md#3-phần-mở-rộng-v2-ngoài-25-use-case-lõi-read-only-overlay). Mã `FEAT-013` trong `SPEC-006` (Cảnh báo vận hành) **tách biệt hoàn toàn** với `FEAT-13` của Sprint 3 (Quản lý hàng hoàn / `UC-23`); không gộp hai nghiệp vụ dù trùng số thứ tự. Toàn bộ Control Plane ghi dữ liệu (`evaluate`, `acknowledge/resolve`, `recommendations`, `dashboard`, `control/returns`) **không được đăng ký** và nằm ngoài phạm vi. *(Hạng mục bổ sung sau V1 này cần giảng viên xác nhận phạm vi khi nghiệm thu V2).*
2. **Chế độ giao diện Sáng / Tối (`Light / Dark Mode` — Bổ trợ UX V2):** Không phải Use Case nghiệp vụ riêng; được đặc tả và kiểm chứng ở nhóm yêu cầu phi chức năng giao diện tại [DOC-03 Mục 2.1](03-non-functional-requirements.md#21-yêu-cầu-giao-diện-và-trải-nghiệm-người-dùng-v2--chế-độ-sáng--tối-bổ-trợ-nfr-12).
3. **Luồng tương thích dữ liệu nâng cấp từ Sprint 1–2 (`NFR-10`):**
   - *Giữ hàng cho đơn `CONFIRMED` lịch sử chưa có phân bổ* (`/fulfillment` + `POST /api/fulfillment/orders/:id/approve`): Chỉ dùng để hoàn tất phân bổ 1 kho đủ 100% cho bản ghi nâng cấp từ giai đoạn trước Sprint 3 chưa có `Allocation`; đơn mới của Sprint 3 luôn giữ hàng ngay tại bước xác nhận đơn (`UC-14` + `UC-16`).
   - *API chuyến vận chuyển cũ chỉ đọc không có màn hình* (`GET /api/transport/trips`, `GET /api/transport/trips/:id` dành cho `COORDINATOR`): Chỉ giữ để tra cứu bản ghi `trips` lịch sử trên cơ sở dữ liệu nâng cấp; giao diện `/transport` chỉ dùng vận đơn đối tác (`CarrierHandoverPanel`), còn toàn bộ endpoint ghi/điều phối đội xe, tài xế và phương tiện nội bộ không được đăng ký (`404`).

### 1.6. Giới hạn hệ thống (Ngoài phạm vi dự án)

- Hệ thống chỉ phục vụ vận hành nội bộ với đúng 03 vai trò người dùng; **không** xây dựng tài khoản, ứng dụng hay cổng thông tin riêng cho khách hàng hoặc đối tác vận chuyển.
- Hệ thống sử dụng thành phần giả lập giao hàng nội bộ (`Simulator`) để phục vụ triển khai, kiểm thử và trình diễn; **không** tích hợp API hãng vận chuyển thật và **không** quản lý tài khoản kết nối đối tác.
- **Không** thuộc phạm vi hệ thống: quản lý đội xe, tài xế và lập chuyến xe nội bộ; Control Plane ghi dữ liệu (đánh dấu xử lý cảnh báo, sinh/duyệt đề xuất tự động, bảng KPI điều hành); hạn mức lô theo ngày và cơ chế giữ/chuyển/trả slot vận chuyển; chia đơn ban đầu qua nhiều kho hoặc thuật toán tối ưu đa kho; quy trình thu hồi riêng ngoài việc hủy đơn hoặc hủy lần giao bù chưa bàn giao, quản lý nhà cung cấp, phiếu nhập mua hàng, điều chuyển hàng liên kho, quy trình phê duyệt kiểm kê nhiều cấp, quy đổi đơn vị tính; tính cước phí vận chuyển, khuyến mãi, thanh toán hoặc bồi thường tài chính. *(Việc còn lưu tệp nguồn lịch sử không gắn route như `ControlModule`, `ControlPage.tsx`, `TransportPage.tsx` hoặc hai API chỉ đọc `GET /api/transport/trips*` cho dữ liệu nâng cấp không đưa đội xe nội bộ hay Control Plane ghi dữ liệu trở lại phạm vi dự án).*

### 1.7. Thay đổi phạm vi qua ba Sprint

| Mốc | Phạm vi được ghi nhận | Cách dùng trong hồ sơ Sprint 3 |
| :--- | :--- | :--- |
| Sprint 1 | SRS ban đầu đề cập phân bổ một đơn qua nhiều kho. | Giữ làm lịch sử yêu cầu và nguồn gốc mã cũ; không dùng để nghiệm thu quy tắc xác nhận đơn hiện hành. |
| Sprint 2 | Tag `sprint-2` tại `535777a` là mốc hành vi tích hợp cũ, gồm phần gợi ý/phân bổ nhiều kho đã được hợp nhất. | Dùng làm baseline hồi quy và xác định dữ liệu cần nâng cấp. |
| Sprint 3 (V1 nộp gốc) | Nhánh `sprint-3` tại `9b00c5f`: đơn ban đầu chỉ được xác nhận khi **một kho đang hoạt động** đủ 100% từng dòng; bàn giao nguyên lô trừ tồn (`DEDUCT`); đối soát hàng hoàn, giao bù và đóng đơn thiếu. | Bản nộp gốc V1 được giữ nguyên tuyệt đối để đối chiếu. |
| Sprint 3 · Bản cải tiến V2 (`main`) | Giữ nguyên 3 Sprint và 25 UC lõi; bổ sung lọc lịch sử tồn (`UC-10`), lọc đơn theo tiến độ/hạn giao VN (`UC-13`), bắt buộc lý do sửa đơn & hoàn thiện `AuditLog.reason` (`NFR-06`), bảo vệ mã đơn nhập tay (`UC-11`), overlay Hộp thông báo chỉ đọc (`UC-026-A`), giao diện Sáng/Tối (`DOC-03 §2.1`) và dọn trường thừa `daily_lot_limit`. | Đặc tả thay đổi và trạng thái lịch sử trung thực được quản lý tại [DOC-07](07-delta-spec-v2.md) và đồng bộ trực tiếp vào `DOC-01..06`. |

Thay đổi trên phải xuất hiện đồng nhất trong backlog, SRS, sơ đồ, mã nguồn, dữ liệu nâng cấp và kịch bản demo. Một kết quả kiểm thử đa kho của Sprint 1/2 không chứng minh yêu cầu một kho của Sprint 3 đã đạt.

### 1.8. Product Backlog Item và User Story của Sprint 3

Các PBI dưới đây là lớp truy vết giữa mục tiêu nghiệp vụ và Use Case. Chúng không thay thế mô tả chi tiết UC trong `02-functional-specification.md`.

| PBI | User Story | BP / BO / BR nguồn | Use Case |
| :--- | :--- | :--- | :--- |
| `PBI-01` · Định danh và quyền truy cập | Là `ADMIN`, tôi muốn quản trị tài khoản và thu hồi phiên theo đúng vai trò để quyền truy cập thay đổi có hiệu lực ngay. | `BP-01`; `BO-02`, `BO-08`; `BR-01..03` | `UC-01..03` |
| `PBI-02` · Danh mục đối tác | Là `ADMIN`, tôi muốn quản lý trạng thái đối tác vận chuyển để ngăn dùng đối tác ngừng hoạt động cho lô mới mà vẫn xử lý được lịch sử. | `BP-02`, `BP-07`; `BO-01`, `BO-06`, `BO-08`; `BR-04` | `UC-04` |
| `PBI-03` · Danh mục và tồn kho | Là `COORDINATOR`, tôi muốn quản lý sản phẩm, kho và số dư có truy vết để biết chính xác hàng thực tế, hàng giữ và hàng khả dụng; lọc lịch sử biến động của cặp kho–sản phẩm theo loại và ngày. | `BP-02`, `BP-03`; `BO-01`, `BO-03`, `BO-08`; `BR-05..09` | `UC-05..10` |
| `PBI-04` · Tiếp nhận đơn | Là `COORDINATOR`, tôi muốn tạo hoặc nhập nguyên tử các đơn nháp để dữ liệu sai không làm phát sinh đơn dở dang. | `BP-04`; `BO-01`, `BO-08`; `BR-10`, `BR-11` | `UC-11..13` |
| `PBI-05` · Xác nhận và giữ đủ hàng | Là `COORDINATOR`, tôi muốn xác nhận đơn cùng lúc giữ đủ hàng tại một kho để không hứa giao vượt tồn khả dụng. | `BP-03`, `BP-05`; `BO-03..05`; `BR-12..16` | `UC-14..16` |
| `PBI-06` · Thực thi tại kho | Là `WAREHOUSE_STAFF`, tôi muốn nhận đúng nhiệm vụ tại kho của mình và chuẩn bị hàng tới `READY` để bàn giao có kiểm soát mà chưa trừ tồn thực tế. | `BP-01`, `BP-06`; `BO-02`, `BO-03`, `BO-05`; `BR-17`, `BR-18` | `UC-17..19` |
| `PBI-07` · Vận đơn và bàn giao | Là `COORDINATOR`, tôi muốn lập vận đơn và chỉ trừ tồn khi đối tác nhận đủ nguyên lô để ranh giới trách nhiệm được ghi nhận chính xác. | `BP-07`; `BO-03`, `BO-06`, `BO-08`; `BR-19`, `BR-20` | `UC-20`, `UC-21` |
| `PBI-08` · Kết quả giao và đối soát | Là `COORDINATOR` hoặc `WAREHOUSE_STAFF` đúng kho, tôi muốn ghi kết quả giao, thực nhận hàng hoàn và xử lý phần thiếu để không cộng tồn ảo hoặc giao vượt số đặt. | `BP-08`; `BO-03`, `BO-07`, `BO-08`; `BR-21..24` | `UC-22..25` |

---

## 2. Tác nhân Chính thức (Actors)

Hệ thống chỉ có đúng **03 vai trò người dùng** đăng nhập:

| Vai trò (Actor) | Trách nhiệm chính | Giới hạn phạm vi |
| :--- | :--- | :--- |
| `ADMIN` | Quản trị tài khoản nội bộ, phân quyền vai trò và quản lý danh mục đối tác vận chuyển. | Không thao tác dữ liệu danh mục sản phẩm/kho, tồn kho, đơn hàng, phân bổ, vận đơn; không gán kho hoặc phân công nhiệm vụ kho. |
| `COORDINATOR` | Quản lý danh mục sản phẩm/kho, tồn kho, đơn hàng, đánh giá đáp ứng, phân bổ và giữ tồn, quản lý nhân sự theo kho, điều phối nhiệm vụ, lập vận đơn, xác nhận bàn giao, kích hoạt giả lập giao hàng, đối soát giao bổ sung và đóng đơn giao thiếu. | Không quản trị tài khoản/vai trò người dùng và danh mục đối tác vận chuyển; không trực tiếp thực hiện thao tác soạn hàng của nhân viên kho hoặc xác nhận phiếu thực nhận hàng hoàn tại kho. |
| `WAREHOUSE_STAFF` | Tra cứu danh mục sản phẩm (ẩn giá) và dữ liệu được phép tại kho được gán; thực hiện soạn hàng, kiểm đếm, đóng gói, báo cáo sai lệch, xác nhận sẵn sàng bàn giao (`READY`) trên nhiệm vụ được giao và xác nhận thực nhận hàng hoàn tại kho gốc. | Không truy cập giá bán, đơn giá, tổng tiền đơn, thông tin khách hàng ngoài phạm vi nhiệm vụ, nhật ký quản trị hoặc bất kỳ dữ liệu nào thuộc kho khác. |

*(Ghi chú: `Simulator` là thành phần giả lập nội bộ của hệ thống được `COORDINATOR` kích hoạt để ghi nhận kết quả giao hàng của đối tác, không phải một vai trò người dùng độc lập).*

---

## 3. Bài toán Nghiệp vụ (`BP-01` .. `BP-08`)

| Mã BP | Tên bài toán nghiệp vụ | Mô tả vấn đề thực tế và hậu quả nghiệp vụ | Mục tiêu liên quan |
| :--- | :--- | :--- | :--- |
| `BP-01` | **Khó kiểm soát quyền hạn và trách nhiệm giữa các nhân viên** | Quyền quản trị hệ thống, quyền điều phối đơn hàng và quyền tác nghiệp tại từng kho dễ bị chồng chéo nếu không được phân định rạch ròi. Hậu quả là nhân viên có thể thực hiện thao tác vượt thẩm quyền, nhân viên kho tiếp cận được giá bán thương mại hoặc dữ liệu của kho khác, khó thu hồi quyền truy cập tức thời khi nhân sự thay đổi và khó quy trách nhiệm khi xảy ra sai sót. | `BO-02`, `BO-08` |
| `BP-02` | **Thông tin sản phẩm, kho và đối tác thiếu đồng nhất, khó quản lý lịch sử thay đổi** | Mã danh mục sản phẩm, kho hàng và đối tác vận chuyển nếu bị đặt trùng, xóa bỏ hoặc thay đổi đơn vị tính, giá bán tùy tiện sẽ làm mất căn cứ đối chiếu các đơn hàng đã xác nhận và làm sai lệch ý nghĩa số lượng tồn kho. Ngược lại, nếu ngừng sử dụng một mặt hàng, kho hoặc đối tác mà chặn cứng toàn bộ thao tác liên quan sẽ làm tắc nghẽn các lô hàng cũ đang thực hiện dở. | `BO-01`, `BO-08` |
| `BP-03` | **Khó xác định chính xác lượng hàng còn trong kho và lượng hàng có thể cung cấp** | Việc theo dõi tồn kho dễ nhầm lẫn giữa lượng hàng thực tế đang nằm trong kho với lượng hàng đã cam kết giữ cho các đơn chưa bàn giao, đồng thời dễ đánh đồng mặt hàng đã kiểm kê hết hàng với mặt hàng chưa từng khai báo số liệu. Khi nhiều điều phối viên cùng cập nhật số liệu kiểm kê hoặc hạ tồn kho xuống thấp hơn lượng hàng đang giữ cho khách, số liệu kho sẽ mất chính xác và thiếu lịch sử truy nguyên nguyên nhân tăng/giảm. | `BO-03`, `BO-04`, `BO-08` |
| `BP-04` | **Tiếp nhận và quản lý nhiều đơn hàng dễ phát sinh sai sót, trùng lặp và khó theo dõi** | Khi tiếp nhận đơn hàng lẻ hoặc nhập danh sách nhiều đơn hàng cùng lúc, điều phối viên dễ gặp lỗi trùng mã đơn, khai báo lặp mặt hàng trong một đơn, hoặc lưu dở dang một phần danh sách khi có dòng dữ liệu sai. Khi số lượng đơn tăng lên, doanh nghiệp cũng khó theo dõi chi tiết từng mặt hàng trong đơn đã được chuẩn bị, bàn giao và giao thực tế bao nhiêu. | `BO-01`, `BO-07`, `BO-08` |
| `BP-05` | **Khó lựa chọn kho phù hợp và bảo đảm đủ hàng cho đơn đã xác nhận** | Khi doanh nghiệp có nhiều kho hàng, việc kiểm tra thủ công xem kho nào còn đủ toàn bộ mặt hàng của đơn tốn nhiều thời gian và dễ nhầm lẫn. Nếu đơn hàng được xác nhận với khách nhưng chưa giữ hàng ngay tại kho được chọn, hai đơn hàng có thể cùng tranh một lượng tồn cuối cùng làm phát sinh đơn đã xác nhận nhưng không có hàng để giao, hoặc làm thất thoát hàng giữ khi cần đổi kho. | `BO-03`, `BO-04`, `BO-05` |
| `BP-06` | **Khó phân công nhân viên và theo dõi quá trình chuẩn bị hàng** | Nếu không tách rõ việc quản lý nhân viên thuộc biên chế kho nào với việc giao từng nhiệm vụ soạn hàng cụ thể, công việc tại kho dễ bị bỏ sót hoặc đình trệ khi nhân viên chuyển kho, vắng mặt hay bị khóa tài khoản. Ngoài ra, kho thiếu cơ chế tạm dừng có kiểm soát khi phát hiện hàng thực tế trên kệ bị thiếu, hoặc dễ trừ tồn kho quá sớm ngay lúc mới đóng gói xong khi hàng thực chất vẫn chưa rời kho. | `BO-02`, `BO-03`, `BO-05`, `BO-08` |
| `BP-07` | **Khó quản lý vận đơn và kiểm soát quá trình bàn giao hàng cho đối tác** | Một lô hàng chuẩn bị tại kho có nguy cơ bị lập trùng nhiều vận đơn, hoặc khi hủy vận đơn để đổi sang đối tác vận chuyển khác lại làm mất nhầm lượng hàng đang giữ cho đơn. Nếu xác nhận bàn giao khi hàng chưa chuẩn bị đủ, khi đối tác đã ngừng hợp tác hoặc không đối chiếu đủ 100% số lượng từng mặt hàng của lô, doanh nghiệp dễ gặp tranh chấp trách nhiệm giữ hàng và trừ sai hoặc trừ trùng tồn kho thực tế. | `BO-03`, `BO-06`, `BO-08` |
| `BP-08` | **Khó theo dõi kết quả giao hàng và xử lý các đơn giao thiếu, giao thất bại** | Sau khi bàn giao cho đối tác, các trường hợp giao một phần hoặc giao thất bại nếu bị tự động cộng ngược vào tồn kho khi hàng chưa thực sự về tới kho gốc (hoặc đã hư hỏng) sẽ tạo ra số tồn kho ảo. Đồng thời, khi tổ chức giao bổ sung phần còn thiếu qua nhiều đợt, việc tính trùng số lượng đang xử lý dễ dẫn tới giao vượt số lượng khách đặt, hoặc kết thúc đơn giao thiếu khi vẫn còn công việc và hàng hóa ngoài kho chưa đối soát xong. | `BO-03`, `BO-07`, `BO-08` |

---

## 4. Mục tiêu Nghiệp vụ (`BO-01` .. `BO-08`)

| Mã BO | Tên mục tiêu nghiệp vụ | Kết quả nghiệp vụ doanh nghiệp mong muốn đạt được | Bài toán giải quyết |
| :--- | :--- | :--- | :--- |
| `BO-01` | **Quản lý tập trung và thống nhất danh mục, thông tin đơn hàng** | Duy trì một nguồn thông tin chuẩn xác, không trùng lặp cho toàn bộ danh mục đối tác vận chuyển, sản phẩm, kho hàng và đơn hàng tiếp nhận (cả đơn tạo lẻ lẫn đơn nhập theo lô), bảo toàn thông tin mặt hàng và đơn giá tại thời điểm chốt đơn. | `BP-02`, `BP-04` |
| `BO-02` | **Bảo đảm người dùng thực hiện đúng quyền hạn và trách nhiệm được giao** | Phân định rõ ràng phạm vi thao tác và phạm vi dữ liệu được phép tiếp cận của Quản trị viên, Điều phối viên và Nhân viên từng kho; ngăn chặn mọi truy cập trái thẩm quyền, bảo mật thông tin giá bán/giá trị đơn hàng và cô lập dữ liệu giữa các kho. | `BP-01`, `BP-06` |
| `BO-03` | **Nâng cao độ chính xác và khả năng kiểm soát số lượng tồn kho** | Tách biệt và duy trì chính xác ở mọi thời điểm ba đại lượng tồn thực tế, tồn đang giữ và tồn khả dụng tại từng kho; phân biệt rõ mặt hàng hết hàng với mặt hàng chưa khai báo tồn; ngăn chặn tồn âm, ghi đè số liệu hoặc cộng/trừ tồn kho sai thời điểm nghiệp vụ. | `BP-03`, `BP-05`, `BP-06`, `BP-07`, `BP-08` |
| `BO-04` | **Hỗ trợ điều phối viên nhanh chóng xác định kho có khả năng đáp ứng đơn hàng** | Cung cấp khả năng đánh giá tức thời mức độ đáp ứng của từng kho đang hoạt động đối với toàn bộ đơn hàng để điều phối viên chọn một kho đủ 100% đơn mà chưa làm ảnh hưởng số dư tồn kho. | `BP-03`, `BP-05` |
| `BO-05` | **Bảo đảm đủ hàng cho đơn đã xác nhận và nâng cao hiệu quả điều phối công việc tại kho** | Bảo đảm mọi đơn hàng khi được xác nhận lần đầu đều được cam kết giữ đủ 100% hàng tại một kho phù hợp và sinh ngay nhiệm vụ chuẩn bị hàng; hỗ trợ điều phối nhân sự theo kho, chuyển giao công việc an toàn, xử lý vướng mắc thiếu hàng và chuẩn bị kiện hàng sẵn sàng bàn giao. | `BP-05`, `BP-06` |
| `BO-06` | **Kiểm soát chính xác số lượng và trách nhiệm khi bàn giao hàng cho đối tác** | Quản lý chặt chẽ vận đơn theo từng lô phân bổ và xác lập mốc đối tác vận chuyển đang hoạt động nhận đủ 100% số lượng nguyên lô là thời điểm chính thức duy nhất chuyển giao trách nhiệm giữ hàng và trừ tồn kho thực tế. | `BP-07` |
| `BO-07` | **Theo dõi tiến độ giao hàng và xử lý hiệu quả các trường hợp giao thiếu, hàng hoàn** | Theo dõi xuyên suốt kết quả giao hàng theo từng mặt hàng; kiểm soát việc kiểm đếm phân loại hàng hoàn thực tế về kho gốc, điều phối giao bổ sung đúng phần còn thiếu không vượt số lượng đặt và khép lại đơn giao thiếu minh bạch khi khách hàng thống nhất dừng nhận. | `BP-04`, `BP-08` |
| `BO-08` | **Bảo toàn lịch sử và nâng cao khả năng truy vết trách nhiệm trong quá trình vận hành** | Lưu giữ nguyên vẹn mọi biến động tồn kho, lịch sử thay đổi danh mục, phân công, bàn giao và chứng cứ đối soát kèm thông tin người thực hiện, thời điểm và lý do; không xóa mất dữ liệu lịch sử để luôn đối chiếu được trách nhiệm vận hành. | `BP-01`, `BP-02`, `BP-03`, `BP-04`, `BP-06`, `BP-07`, `BP-08` |

---

## 5. Quy tắc Nghiệp vụ Chính thức (`BR-01` .. `BR-24`)

Mọi đặc tả chức năng (`DOC-02`), tiêu chí nghiệm thu (`AC`) và ca kiểm thử (`DOC-04`) tham chiếu thống nhất vào 24 quy tắc dưới đây. Các phương pháp triển khai kỹ thuật chi tiết để thực thi các quy tắc này được quy định riêng tại tài liệu thiết kế hệ thống (`DOC-06`).

### 5.1. Định danh, Phân quyền, Tài khoản và Đối tác

#### `BR-01` — Phiên đăng nhập 8 giờ và bảo vệ truy cập
- **Quyền hạn & Điều kiện áp dụng:** Áp dụng cho cả 03 vai trò nội bộ (`ADMIN`, `COORDINATOR`, `WAREHOUSE_STAFF`) khi đăng nhập, sử dụng và đăng xuất hệ thống.
- **Hành vi được phép và không được phép:**
  - Cho phép một tài khoản đang hoạt động đăng nhập đồng thời trên nhiều thiết bị; thao tác đăng xuất chỉ thu hồi đúng phiên làm việc hiện tại.
  - Không cho phép đăng nhập khi thông tin xác thực không hợp lệ hoặc tài khoản đang bị khóa (`inactive`), đồng thời không tiết lộ lý do chi tiết giúp dò tên tài khoản.
  - Không mở rộng sang xác thực đa yếu tố hoặc dịch vụ định danh bên ngoài.
- **Kết quả bắt buộc:** Mỗi phiên đăng nhập có thời hạn cố định 8 giờ kể từ lúc khởi tạo; mật khẩu phải được băm an toàn và mọi yêu cầu thay đổi dữ liệu phải được bảo vệ chống giả mạo phiên/nguồn gửi.
- **Use Case liên quan:** `UC-01`, `UC-02`, `UC-03`.

#### `BR-02` — Kiểm soát quyền truy cập (RBAC) và phạm vi dữ liệu tại Backend
- **Quyền hạn & Điều kiện áp dụng:** Áp dụng bắt buộc tại tầng xử lý máy chủ (Backend) cho mọi thao tác nghiệp vụ và truy vấn dữ liệu, không chỉ giới hạn trên giao diện:
  - `ADMIN`: Chỉ quản lý tài khoản nội bộ và danh mục đối tác vận chuyển.
  - `COORDINATOR`: Quản lý danh mục sản phẩm/kho, tồn kho, đơn hàng, đánh giá đáp ứng, phân bổ, nhân sự/nhiệm vụ kho, vận đơn, bàn giao, giả lập kết quả giao, đối soát giao bổ sung và đóng đơn giao thiếu.
  - `WAREHOUSE_STAFF`: Tra cứu sản phẩm toàn hệ thống (ẩn giá) và dữ liệu thuộc đúng kho mình được gán; thực hiện soạn hàng trên đúng nhiệm vụ được giao và xác nhận hàng hoàn thuộc đúng kho gốc của mình.
- **Hành vi được phép và không được phép:**
  - `WAREHOUSE_STAFF` được tra cứu toàn bộ danh mục sản phẩm không phụ thuộc kho mình có tồn hay chưa, nhưng **tuyệt đối không được xem** giá bán sản phẩm, đơn giá dòng đơn, tổng giá trị đơn hàng, thông tin khách hàng ngoài phạm vi nhiệm vụ, nhật ký quản trị và bất kỳ dữ liệu nào thuộc kho khác.
- **Kết quả bắt buộc:** Mọi yêu cầu trái vai trò hoặc vượt phạm vi kho/nhiệm vụ đều bị từ chối và không làm lộ trường dữ liệu nhạy cảm.
- **Use Case liên quan:** `UC-02`, `UC-03`, `UC-04`, `UC-05`, `UC-06`, `UC-08`, `UC-10`, `UC-13`, `UC-19`, `UC-23`.

#### `BR-03` — Quản trị tài khoản, bảo vệ `ADMIN` cuối cùng và thu hồi phiên
- **Quyền hạn & Điều kiện áp dụng:** Chỉ `ADMIN` đang hoạt động thực hiện; tài khoản `ADMIN` đầu tiên phải được khởi tạo an toàn trước khi vận hành hệ thống.
- **Hành vi được phép và không được phép:**
  - `username` phải duy nhất; không được xóa cứng tài khoản; `ADMIN` không thực hiện gán kho hoặc phân công nhiệm vụ kho.
  - Không cho phép khóa hoặc hạ vai trò làm mất `ADMIN` đang hoạt động cuối cùng (kể cả khi có nhiều thao tác diễn ra cùng lúc).
  - Được phép khóa ngay tài khoản `WAREHOUSE_STAFF` đang có nhiệm vụ kho (nhiệm vụ vẫn được giữ nguyên để `COORDINATOR` chuyển giao), nhưng **không được đổi vai trò khỏi `WAREHOUSE_STAFF`** khi người đó vẫn còn nhiệm vụ đang mở.
- **Kết quả bắt buộc:** Mọi thao tác đặt lại mật khẩu, đổi vai trò hoặc khóa tài khoản phải đồng thời thu hồi toàn bộ phiên đăng nhập cũ của tài khoản đó và lưu nhật ký kiểm toán.
- **Use Case liên quan:** `UC-03`, `UC-18`.

#### `BR-04` — Danh mục và trạng thái hoạt động của Đối tác vận chuyển
- **Quyền hạn & Điều kiện áp dụng:** Chỉ `ADMIN` quản lý danh mục đối tác; `COORDINATOR` sử dụng đối tác đang hoạt động trong điều phối vận đơn và bàn giao.
- **Hành vi được phép và không được phép:**
  - Mã đối tác phải duy nhất và **không được sửa sau khi tạo**; không xóa cứng đối tác; không áp dụng hạn mức lô theo ngày hay cơ chế giữ/trả slot.
  - Không được chọn đối tác `inactive` khi lập vận đơn mới và **không được xác nhận bàn giao** cho đối tác đang `inactive`.
  - Vận đơn chưa bàn giao của đối tác `inactive` được phép đổi sang đối tác đang hoạt động khác hoặc hủy; các vận đơn **đã bàn giao** trước đó vẫn tiếp tục được ghi nhận kết quả giao hàng và xử lý hàng hoàn.
- **Kết quả bắt buộc:** Trạng thái đối tác được kiểm tra nhất quán tại thời điểm lập/đổi vận đơn và thời điểm bàn giao, kèm lưu lịch sử thay đổi.
- **Use Case liên quan:** `UC-04`, `UC-20`, `UC-21`, `UC-22`, `UC-23`.

### 5.2. Danh mục Sản phẩm, Kho hàng và Tồn kho

#### `BR-05` — Định danh, chỉnh sửa Danh mục và thay đổi đơn vị tính
- **Quyền hạn & Điều kiện áp dụng:** Chỉ `COORDINATOR` được tạo mới và cập nhật danh mục sản phẩm và kho hàng.
- **Hành vi được phép và không được phép:**
  - `ID` nội bộ do hệ thống tự sinh và không được sửa; không được xóa cứng sản phẩm hoặc kho hàng; không xây dựng chức năng quy đổi đơn vị tính.
  - Được phép sửa mã sản phẩm, mã kho (miễn vẫn duy nhất), tên, giá bán không âm, khối lượng, đơn vị tính và tên/địa chỉ kho.
  - Khi sửa đơn vị tính của sản phẩm đang còn tồn kho: bắt buộc cảnh báo trước khi áp dụng và **không tự động quy đổi** số lượng tồn kho hiện có.
- **Kết quả bắt buộc:** Việc chỉnh sửa danh mục (kể cả giá và đơn vị tính) không làm thay đổi thông tin snapshot của các đơn hàng đã xác nhận và phải lưu lịch sử thay đổi để truy vết ý nghĩa số liệu tồn.
- **Use Case liên quan:** `UC-05`, `UC-06`, `UC-07`.

#### `BR-06` — Quy tắc `INACTIVE` dùng chung cho Kho hàng và Sản phẩm
- **Quyền hạn & Điều kiện áp dụng:** `COORDINATOR` quyết định ngừng hoạt động hoặc kích hoạt lại kho hàng/sản phẩm (hệ thống phát cảnh báo nếu đối tượng đang còn tồn kho hoặc nghiệp vụ đang xử lý). Quy tắc này tách biệt với quy tắc `inactive` của tài khoản (`BR-03`) và đối tác vận chuyển (`BR-04`).
- **Hành vi được phép và không được phép:**
  - **Không cho phép cho nghiệp vụ mới:** Cấm tạo đơn mới dùng sản phẩm `inactive`; cấm phân bổ mới vào kho `inactive`; cấm tăng hoặc tạo cam kết phân bổ mới cho đối tượng `inactive`; cấm gán nhân sự mới vào kho `inactive`.
  - **Vẫn cho phép hoàn tất và quản lý số liệu:** Cho phép hoàn thành nhiệm vụ kho đã phát sinh, bàn giao lô hàng đã phân bổ hợp lệ trước đó, tiếp nhận hàng hoàn về kho gốc, khởi tạo và điều chỉnh số liệu tồn kho phục vụ quản lý/kiểm kê, tra cứu dữ liệu/lịch sử và đối soát nghiệp vụ cũ.
- **Kết quả bắt buộc:** Không áp đặt điều kiện `active` máy móc lên mọi thao tác làm kẹt các lô hàng hợp lệ đang đi dở hoặc chặn công tác kiểm kê.
- **Use Case liên quan:** `UC-05`, `UC-06`, `UC-07`, `UC-09`, `UC-11`, `UC-12`, `UC-14`, `UC-15`, `UC-16`, `UC-17`, `UC-19`, `UC-21`, `UC-23`, `UC-24`, `UC-25`.

#### `BR-07` — Công thức Tồn khả dụng và phân biệt `KNOWN(0)` với `UNKNOWN`
- **Quyền hạn & Điều kiện áp dụng:** Áp dụng trên toàn bộ nghiệp vụ tra cứu, điều chỉnh, đánh giá đáp ứng, giữ tồn, bàn giao và nhận hàng hoàn theo từng cặp `(Kho, Sản phẩm)`.
- **Hành vi được phép và không được phép:**
  - Không được đánh đồng trạng thái chưa từng khai báo số liệu tồn (`UNKNOWN`) với trạng thái đã khai báo và hiện hết hàng (`KNOWN(0)`).
  - Không cho phép bất kỳ thao tác nào làm tồn thực tế âm hoặc làm tồn đang giữ vượt quá tồn thực tế.
- **Kết quả bắt buộc:** Tồn khả dụng luôn được xác định theo công thức `available_quantity = quantity - reserved_quantity` và bảo đảm bất biến `0 <= reserved_quantity <= quantity` tại mọi thời điểm.
- **Use Case liên quan:** `UC-08`, `UC-09`, `UC-15`, `UC-16`, `UC-21`, `UC-23`, `UC-24`.

#### `BR-08` — Khởi tạo và điều chỉnh tồn kho thực tế (`INIT` / `ADJUST`)
- **Quyền hạn & Điều kiện áp dụng:** Nhân viên kho kiểm đếm thực tế và báo cáo ngoài hệ thống; chỉ `COORDINATOR` thực hiện khởi tạo số dư lần đầu (`INIT`) hoặc điều chỉnh số dư (`ADJUST`) trên hệ thống.
- **Hành vi được phép và không được phép:**
  - Bắt buộc nhập số lượng tồn thực tế mới không âm và ghi nhận lý do điều chỉnh; không được bỏ trống lý do.
  - **Không được điều chỉnh tồn thực tế xuống thấp hơn lượng tồn đang giữ (`quantity < reserved_quantity`)**. Nếu kiểm kê thực tế thấp hơn lượng đang giữ, `COORDINATOR` phải rà soát các đơn liên quan và giải quyết giảm lượng tồn giữ qua phân bổ lại hoặc thống nhất/hủy đơn với khách hàng trước khi điều chỉnh tồn.
- **Kết quả bắt buộc:** Hệ thống tự tính lượng chênh lệch, ngăn chặn việc nhiều người cập nhật cùng lúc ghi đè làm mất dữ liệu của nhau, đồng thời việc cập nhật số dư tồn và ghi lịch sử biến động phải thành công hoặc hủy bỏ cùng nhau.
- **Use Case liên quan:** `UC-09`.

#### `BR-09` — Tính bất biến của Lịch sử biến động tồn kho và Nhật ký kiểm toán
- **Quyền hạn & Điều kiện áp dụng:** Hệ thống tự động ghi nhận khi thực thi các nghiệp vụ thay đổi dữ liệu; chỉ vai trò được phép mới được tra cứu lịch sử tương ứng (`COORDINATOR` tra cứu sổ biến động tồn kho và lịch sử đơn hàng; `ADMIN` quản lý kiểm toán tài khoản/đối tác).
- **Hành vi được phép và không được phép:**
  - Chỉ được tra cứu lịch sử; không vai trò nào được phép sửa hoặc xóa trực tiếp các bản ghi lịch sử biến động tồn kho và nhật ký kiểm toán.
- **Kết quả bắt buộc:** Mỗi bản ghi biến động tồn phải lưu đủ sản phẩm, kho, số lượng trước – biến động – sau (phân biệt rõ biến động tồn thực tế và biến động tồn giữ), người thực hiện, thời điểm, lý do, đúng một trong 6 loại (`INIT`, `ADJUST`, `RESERVE`, `RELEASE`, `DEDUCT`, `RETURN`) và tham chiếu tới nghiệp vụ nguồn.
- **Use Case liên quan:** `UC-03`, `UC-04`, `UC-07`, `UC-09`, `UC-10`, `UC-11`, `UC-12`, `UC-13`, `UC-14`, `UC-16`, `UC-17`, `UC-18`, `UC-20`, `UC-21`, `UC-22`, `UC-23`, `UC-24`, `UC-25`.

### 5.3. Tiếp nhận, Đánh giá Đáp ứng và Vòng đời Đơn hàng

#### `BR-10` — Đơn hàng nháp (`DRAFT`), không lặp sản phẩm và Snapshot
- **Quyền hạn & Điều kiện áp dụng:** Chỉ `COORDINATOR` tạo và chỉnh sửa đơn hàng trước khi xác nhận.
- **Hành vi được phép và không được phép:**
  - Trước khi xác nhận, được phép điều chỉnh danh sách sản phẩm đang `active`, số lượng nguyên dương và đơn giá áp dụng.
  - Không được trùng mã đơn hàng trên hệ thống; không được lặp lại cùng một sản phẩm trên nhiều dòng chi tiết của cùng một đơn hàng; không xây dựng khuyến mãi, giảm giá hay thanh toán.
- **Kết quả bắt buộc:** Đơn mới tạo ở trạng thái `DRAFT`, **chưa giữ tồn kho**, tính chính xác tổng tiền đơn hàng và lưu bản chụp (snapshot) thông tin sản phẩm cùng đơn giá đã chọn.
- **Use Case liên quan:** `UC-11`, `UC-12`, `UC-14`.

#### `BR-11` — Nhập đơn hàng CSV nguyên tử (All-or-Nothing) và quy tắc gom dòng theo mã đơn
- **Quyền hạn & Điều kiện áp dụng:** Chỉ `COORDINATOR` tải và nhập file CSV trong giới hạn định dạng, dung lượng và số dòng bản ghi của hệ thống.
- **Hành vi được phép và không được phép:**
  - **Nhiều dòng thuộc cùng một đơn hàng:** Cho phép nhiều dòng trong cùng một file CSV có cùng mã đơn hàng để khai báo các sản phẩm khác nhau của đơn hàng đó, với điều kiện thông tin người nhận/số điện thoại/địa chỉ nhận hàng giữa các dòng cùng mã đơn phải hoàn toàn thống nhất và không lặp lại cùng một mã sản phẩm trong đơn đó.
  - **Trùng hoặc xung đột mã đơn bị từ chối:** Từ chối nếu mã đơn trong file đã tồn tại từ trước trong hệ thống, hoặc các dòng cùng mã đơn ngay trong file lại có thông tin nhận hàng mâu thuẫn nhau (như hai đơn hàng khác nhau dùng trùng một mã).
  - Không được lưu một phần danh sách đơn khi trong file có bất kỳ dòng nào không hợp lệ.
- **Kết quả bắt buộc:** Toàn bộ file CSV phải thành công trọn vẹn hoặc hủy bỏ toàn bộ (All-or-Nothing); khi hợp lệ, tất cả đơn hàng trong file được tạo ở trạng thái `DRAFT` (chưa giữ tồn) và gắn chung một mã lô `import_batch_id` để truy vết.
- **Use Case liên quan:** `UC-12`.

#### `BR-12` — Đánh giá chỉ đọc các kho đáp ứng 100% đơn hàng
- **Quyền hạn & Điều kiện áp dụng:** Chỉ `COORDINATOR` thực hiện đánh giá khả năng đáp ứng cho đơn hàng dựa trên các kho đang hoạt động (`active`).
- **Hành vi được phép và không được phép:**
  - Đây là nghiệp vụ đánh giá và dự kiến hoàn toàn chỉ đọc: **không** ghi nhận phân bổ chính thức, **không** tạo nhiệm vụ kho, **không** giữ tồn hay trừ tồn và **không** đổi trạng thái đơn.
  - **Không** tự động chia đơn hàng ban đầu qua nhiều kho (kể cả khi tổng tồn của nhiều kho cộng lại đủ số lượng đặt) và không xây dựng thuật toán tối ưu chi phí phức tạp.
- **Kết quả bắt buộc:** Hệ thống kiểm tra từng dòng sản phẩm để phân biệt `ENOUGH`, `SHORTAGE`, `UNKNOWN` và hiển thị các kho đáp ứng đủ 100% toàn bộ đơn để `COORDINATOR` tự chọn. Không tính hoặc xếp hạng khoảng cách. Nếu không có kho nào đủ 100% thì báo chưa đủ điều kiện xác nhận kèm chi tiết thiếu hàng.
- **Use Case liên quan:** `UC-15`, `UC-16`.

#### `BR-13` — Xác nhận đơn hàng đồng thời phân bổ một kho và giữ tồn không tách rời
- **Quyền hạn & Điều kiện áp dụng:** `COORDINATOR` quyết định xác nhận đơn hàng từ trạng thái `DRAFT` sang `CONFIRMED`.
- **Hành vi được phép và không được phép:**
  - Chỉ được xác nhận khi có phương án phân bổ đáp ứng đủ **100% số lượng từng sản phẩm** của đơn tại đúng **một kho đang hoạt động** (do `COORDINATOR` tự chọn; không lưu bản phân bổ nháp riêng).
  - Không cho phép tạo ra đơn `CONFIRMED` lần đầu nhưng chưa giữ đủ tồn kho, và không giữ tồn hai lần cho cùng một lần xác nhận.
- **Kết quả bắt buộc:** Việc kiểm tra lại tồn khả dụng tại thời điểm xác nhận, chuyển đơn sang `CONFIRMED`, tạo lô phân bổ (`Allocation`), tăng tồn đang giữ (`RESERVE`), tạo nhiệm vụ kho (`WarehouseTask`) và ghi lịch sử phải thành công hoặc hủy bỏ cùng nhau (chưa trừ tồn thực tế).
- **Use Case liên quan:** `UC-14`, `UC-16`.

#### `BR-14` — Bảo vệ đơn hàng sau xác nhận và giới hạn sửa thông tin nhận hàng
- **Quyền hạn & Điều kiện áp dụng:** Áp dụng đối với mọi đơn hàng đã chuyển sang trạng thái `CONFIRMED`.
- **Hành vi được phép và không được phép:**
  - Nghiêm cấm sửa danh sách sản phẩm, số lượng và đơn giá sau khi đã xác nhận để bảo toàn nguyên vẹn snapshot đã chốt.
  - Sau xác nhận, chỉ `COORDINATOR` được sửa số điện thoại và địa chỉ nhận hàng đến trước lần bàn giao thành công đầu tiên của bất kỳ lô nào thuộc đơn. Vận đơn `DRAFT` hoặc lần đối tác từ chối nhận không làm mất quyền sửa.
  - Khi đã có một lô `HANDED_OVER`, hệ thống khóa hai trường liên hệ. Tên người nhận, hạn giao, sản phẩm, số lượng và đơn giá không được sửa sau xác nhận.
- **Kết quả bắt buộc:** Mọi chỉnh sửa thông tin nhận hàng hợp lệ sau xác nhận giữ nguyên snapshot mặt hàng/giá trị đơn, tăng phiên bản đơn và được ghi nhận vào nhật ký thay đổi. Yêu cầu cập nhật đồng thời hoặc sau bàn giao phải bị từ chối mà không làm thay đổi dữ liệu.
- **Use Case liên quan:** `UC-14`.

#### `BR-15` — Phân bổ đơn hàng, phân bổ lại trước bàn giao và tái sử dụng cho giao bổ sung
- **Quyền hạn & Điều kiện áp dụng:** Chỉ `COORDINATOR` thực hiện phân bổ và giữ tồn kho theo ba tình huống: phân bổ ban đầu (theo `BR-13`), phân bổ lại trước bàn giao, và phân bổ giao bổ sung (do `UC-24` tái sử dụng theo `BR-23`).
- **Hành vi được phép và không được phép:**
  - Được phép đổi kho cho lô ban đầu trước khi lô hàng được bàn giao thành công (`HANDED_OVER`); nghiêm cấm thay đổi dữ liệu hàng đã bàn giao thành công.
  - Khi phương án mới có sử dụng lại phần tồn đang giữ của chính đơn hàng đó, phải tính đúng lượng giữ hiện có để không giữ trùng và không từ chối nhầm phương án hợp lệ.
  - Nếu lô cũ đã lập vận đơn nhưng chưa bàn giao và kho thay đổi, vận đơn cũ không còn phù hợp phải được hủy/xử lý qua nghiệp vụ vận đơn (`UC-20`).
  - Nếu khách dừng nhận một lô giao bổ sung chưa bàn giao, cho phép hủy riêng lô đó kèm lý do; hủy nhiệm vụ và vận đơn nháp liên quan, đồng thời giải phóng đúng lượng tồn giữ một lần. Không hủy đơn gốc và không thay đổi phần đã giao.
- **Kết quả bắt buộc:** Khi phân bổ lại, việc giữ hàng ở kho mới, giải phóng tồn giữ cũ (`RELEASE`), cập nhật phân bổ/nhiệm vụ và lưu lý do + lịch sử phải thành công cùng nhau; nếu kho mới không đủ hàng hoặc gặp lỗi thì phải **bảo toàn nguyên vẹn phương án và lượng tồn giữ cũ**.
- **Use Case liên quan:** `UC-16`, `UC-24`.

#### `BR-16` — Hủy đơn hàng trước khi có hàng bàn giao thành công
- **Quyền hạn & Điều kiện áp dụng:** `COORDINATOR` thực hiện hủy toàn bộ đơn hàng kèm lý do bắt buộc.
- **Hành vi được phép và không được phép:**
  - Chỉ cho phép hủy toàn bộ đơn hàng (`CANCELLED`) khi **chưa có bất kỳ lô hàng nào của đơn được bàn giao thành công cho đối tác vận chuyển**.
  - Nếu đơn đã có hàng bàn giao thành công thì không được hủy toàn bộ đơn theo luồng thông thường, mà phải xử lý qua đối soát, giao bổ sung (`UC-24`) hoặc đóng đơn giao thiếu (`UC-25`).
- **Kết quả bắt buộc:** Việc hủy đơn, hủy các nhiệm vụ kho, phân bổ và vận đơn chưa bàn giao liên quan, giải phóng tồn đang giữ (`RELEASE`) và lưu nhật ký phải thành công cùng nhau; tuyệt đối **không cộng tăng tồn thực tế** (không sinh `RETURN`) vì hàng chưa từng bị trừ tồn.
- **Use Case liên quan:** `UC-14`, `UC-24`, `UC-25`.

### 5.4. Nhân sự Kho, Nhiệm vụ Kho, Vận đơn, Bàn giao và Đối soát Kết thúc

#### `BR-17` — Tách bạch Quản lý nhân sự theo kho và Điều phối nhiệm vụ kho
- **Quyền hạn & Điều kiện áp dụng:** Chỉ `COORDINATOR` thực hiện gán/chuyển/gỡ kho cho nhân viên (`UC-17`) và phân công/chuyển giao/gỡ vướng nhiệm vụ kho (`UC-18`).
- **Hành vi được phép và không được phép:**
  - Mỗi `WAREHOUSE_STAFF` thuộc tối đa một kho tại một thời điểm; không gán nhân sự mới vào kho `inactive`; không chuyển hoặc gỡ kho khi nhân viên còn nhiệm vụ đang mở chưa hoàn tất hoặc chưa chuyển giao; không sửa thông tin tài khoản/mật khẩu/vai trò tại đây.
  - Phân công lần đầu khi nhiệm vụ chưa có người phụ trách. Người nhận phải đang hoạt động tại đúng kho. Khi người cũ bị khóa hoặc không thể tiếp tục, điều phối viên phải chọn người khác cùng kho và ghi lý do chuyển giao. Chỉ chuyển nhiệm vụ đã phân công, đang soạn, sẵn sàng hoặc đang bị chặn. Giữ nguyên trạng thái và lưu người cũ, người mới, người thao tác cùng lý do.
- **Kết quả bắt buộc:** Việc chuyển giao nhiệm vụ không làm thay đổi lượng tồn đang giữ và phải lưu lịch sử phân công/chuyển giao; nhiệm vụ gặp vướng mắc thiếu hàng giữ trạng thái `BLOCKED` cho tới khi `COORDINATOR` rà soát giải quyết.
- **Use Case liên quan:** `UC-17`, `UC-18`.

#### `BR-18` — Soạn hàng tới mốc `READY` không trừ tồn thực tế
- **Quyền hạn & Điều kiện áp dụng:** Chỉ `WAREHOUSE_STAFF` được phân công chính nhiệm vụ kho đó thực hiện theo luồng `PENDING → ASSIGNED → IN_PROGRESS → READY` (hoặc `BLOCKED` khi có vướng mắc).
- **Hành vi được phép và không được phép:**
  - Nhân viên kho không được thao tác trên nhiệm vụ không giao cho mình và không được xác nhận `READY` nếu chưa chuẩn bị đủ 100% số lượng của lô (khi thiếu hoặc lệch phải báo cáo lý do chuyển sang `BLOCKED`).
  - Không còn bước xuất kho trừ tồn trước bàn giao.
- **Kết quả bắt buộc:** Trong suốt quá trình soạn hàng, kiểm đếm, đóng gói và xác nhận `READY`, hệ thống **không trừ tồn thực tế (`quantity`)** và giữ nguyên `reserved_quantity`; hàng `READY` vẫn thuộc trách nhiệm giữ hàng của kho và nhiệm vụ chỉ hoàn tất bàn giao khi `UC-21` thành công.
- **Use Case liên quan:** `UC-19`, `UC-21`.

#### `BR-19` — Lập, điều chỉnh và hủy vận đơn trước bàn giao
- **Quyền hạn & Điều kiện áp dụng:** Chỉ `COORDINATOR` quản lý vận đơn giả lập cho các lô phân bổ hợp lệ.
- **Hành vi được phép và không được phép:**
  - Được lập vận đơn với đối tác đang `active` cho lô phân bổ hợp lệ, chưa hủy và chưa bàn giao (kể cả khi nhiệm vụ kho đang chuẩn bị chưa đạt `READY`, nhưng phải đạt `READY` trước khi xác nhận bàn giao).
  - Mỗi lô phân bổ chỉ có tối đa một vận đơn chưa bị hủy tại một thời điểm (chống tạo trùng, mã vận đơn duy nhất); không được sửa hoặc hủy vận đơn đã `HANDED_OVER`.
- **Kết quả bắt buộc:** Mọi thao tác tạo, sửa hoặc hủy vận đơn chưa bàn giao không cộng/trừ tồn thực tế; việc chỉ hủy vận đơn để chọn đối tác khác không hủy đơn hàng và tiếp tục giữ nguyên `reserved_quantity` của lô phân bổ.
- **Use Case liên quan:** `UC-20`.

#### `BR-20` — Bàn giao đủ 100% nguyên lô và trừ tồn thực tế (`DEDUCT`)
- **Quyền hạn & Điều kiện áp dụng:** Chỉ `COORDINATOR` xác nhận bàn giao đối tác; đây là **nghiệp vụ duy nhất trong toàn hệ thống thực hiện trừ tồn kho thực tế (`DEDUCT`)**.
- **Hành vi được phép và không được phép:**
  - Chỉ được xác nhận bàn giao thành công khi đơn và phân bổ còn hiệu lực, nhiệm vụ kho đã `READY`, vận đơn hợp lệ chưa bàn giao, đối tác vận chuyển đang `active` và đối tác nhận đủ **100% số lượng từng dòng sản phẩm của lô**.
  - Không cho phép xác nhận bàn giao và trừ tồn hai lần cho cùng một lô; không xây dựng nghiệp vụ thu hồi hàng trước bàn giao.
- **Kết quả bắt buộc:**
  - *Khi bàn giao thành công:* Việc chuyển vận đơn sang `HANDED_OVER`, hoàn tất phân bổ và nhiệm vụ kho tương ứng, giảm đồng thời `quantity` và `reserved_quantity` đúng lượng bàn giao, ghi biến động `DEDUCT` và lưu thời điểm/nhật ký kiểm toán phải thành công hoặc hủy bỏ cùng nhau.
  - *Khi bàn giao thất bại:* Không chuyển sang `HANDED_OVER`, không trừ `quantity` và giữ nguyên `reserved_quantity` nếu tiếp tục thực hiện đơn. Phân biệt hai hướng xử lý: (1) nếu đối tác từ chối tiếp nhận trong khi kiện hàng vẫn đủ `READY`, giữ trạng thái `READY` để hẹn bàn giao lại hoặc đổi đối tác tại `UC-20`; (2) nếu kiểm đếm lúc bàn giao phát hiện kiện hàng thực tế bị thiếu/lệch, chuyển nhiệm vụ kho về trạng thái `BLOCKED` để `COORDINATOR` rà soát kiểm tra lại qua `UC-18` (hoặc hủy/phân bổ lại trong phạm vi cho phép).
- **Use Case liên quan:** `UC-21`.

#### `BR-21` — Giả lập kết quả giao hàng theo dòng một lần duy nhất
- **Quyền hạn & Điều kiện áp dụng:** `COORDINATOR` kích hoạt thành phần `Simulator` nội bộ cho vận đơn đã ở trạng thái `HANDED_OVER`.
- **Hành vi được phép và không được phép:**
  - Mỗi dòng sản phẩm phải thỏa `0 <= delivered_quantity <= handed_over_quantity`; mỗi vận đơn chỉ có đúng một kết quả giao hàng cuối cùng hợp lệ (chống ghi trùng kết quả).
  - Không xây dựng chức năng kích hoạt tín hiệu dự kiến hoàn hàng riêng; kết quả giao thiếu hoặc thất bại không đồng nghĩa hàng đã về lại kho.
- **Kết quả bắt buộc:** Xác định chính xác một trong ba kết quả cấp lô: `FAILED` (không giao được sản phẩm nào), `PARTIAL` (giao được một phần `> 0` nhưng chưa đủ toàn bộ lô — bao gồm cả lô có nhiều dòng sản phẩm mỗi dòng số lượng bằng `1` mà chỉ một số dòng giao được), hoặc `DELIVERED` (giao đủ 100% lô); tuyệt đối **không tự động cộng tồn kho** khi giao thiếu hoặc thất bại.
- **Use Case liên quan:** `UC-22`.

#### `BR-22` — Thực nhận hàng hoàn vật lý tại kho gốc (`RETURN`)
- **Quyền hạn & Điều kiện áp dụng:** Chỉ `WAREHOUSE_STAFF` thuộc đúng kho gốc đã xuất lô hàng đó thực hiện kiểm đếm và xác nhận phiếu thực nhận hàng hoàn (có thể thực hiện theo một hoặc nhiều đợt).
- **Hành vi được phép và không được phép:**
  - Không cho phép cộng vượt tổng số lượng hàng chưa giao còn đang ở ngoài kho; không cộng tồn hai lần; không tự động tạo phiếu hoàn từ kết quả `Simulator`; không khóa việc nhận hoàn và đối soát hợp lệ của lô lỗi trong dữ liệu cũ ngay cả khi khách hàng đã nhận đủ đơn qua đợt giao bổ sung.
- **Kết quả bắt buộc:** Chỉ cộng tăng tồn thực tế (`quantity`) kèm biến động `RETURN` khi hàng đã thực sự về kho và thuộc loại **đủ điều kiện sử dụng**; hàng hư hỏng phải ghi rõ lý do và không được cộng vào tồn sử dụng được; không làm thay đổi `reserved_quantity` hay số lượng khách đã nhận.
- **Use Case liên quan:** `UC-23`, `UC-25`.

#### `BR-23` — Công thức tiến độ và kiểm soát số lượng giao bổ sung
- **Quyền hạn & Điều kiện áp dụng:** `COORDINATOR` thực hiện đối soát với khách hàng khi khách chưa nhận đủ hàng và quyết định phân bổ giao bổ sung phần thiếu hợp lệ.
- **Hành vi được phép và không được phép:**
  - Không tự động tạo lô giao bổ sung khi chưa thống nhất với khách hàng; không xây dựng luồng giao hàng riêng biệt (phải tái sử dụng chuỗi phân bổ giữ tồn `UC-16` → soạn hàng `UC-19` → vận đơn `UC-20` → bàn giao `UC-21`); không áp dụng lại quy tắc đủ 100% toàn đơn ban đầu cho lô bổ sung và không giới hạn cứng số lượt giao bổ sung.
  - Chỉ tạo lô giao bổ sung từ kho gốc sau khi kho đã thực nhận và đối soát đủ toàn bộ phần chưa giao của lần giao trước. Tuyệt đối không cho phép phân bổ giao bổ sung vượt số lượng khách đặt, kể cả khi nhiều `COORDINATOR` thao tác đồng thời.
- **Kết quả bắt buộc:** Kiểm soát trần theo từng sản phẩm bằng công thức `Số còn thiếu = Số đặt - Số đã giao thành công` và `Số có thể phân bổ bổ sung = Số còn thiếu - Số đang được xử lý bổ sung` (trong đó số đang xử lý tính mọi lượng hàng đã cam kết từ giữ tồn, đang soạn, chờ bàn giao đến đang giao chưa có kết quả cuối, mỗi lô chỉ tính đúng một lần).
- **Use Case liên quan:** `UC-13`, `UC-16`, `UC-24`.

#### `BR-24` — Điều kiện đóng đơn giao thiếu (`CLOSED_SHORT`)
- **Quyền hạn & Điều kiện áp dụng:** `COORDINATOR` thực hiện khi khách hàng chưa nhận đủ số lượng đặt nhưng đã thống nhất không tiếp tục giao bổ sung.
- **Hành vi được phép và không được phép:**
  - Không được đóng giao thiếu đối với đơn đã giao đủ (`DELIVERED`), khi đơn vẫn còn nhiệm vụ kho, phân bổ, cam kết tồn giữ hoặc vận đơn đang xử lý chưa được giải quyết, hoặc khi mỗi phần hàng ngoài kho chưa được đối soát bằng hàng thực nhận hay khai báo mất đúng lô, dòng hàng và số lượng, kèm lý do cùng mã hoặc liên kết chứng cứ.
  - Không tiếp tục phân bổ hoặc giao bổ sung trên đơn đã đóng.
- **Kết quả bắt buộc:** Chuyển kết quả thực hiện đơn sang `CLOSED_SHORT` (phân biệt rõ với `CANCELLED` và `DELIVERED`), lưu đầy đủ số lượng còn thiếu, lý do kết thúc và từng khai báo hàng mất vào `AuditLog` mà không tự động sửa số lượng khách đã nhận hay cộng hàng mất vào tồn kho.
- **Use Case liên quan:** `UC-13`, `UC-25`.

---

## 6. Bảng Tổng hợp Ranh giới Biến động Tồn kho và Quy tắc `INACTIVE`

### 6.1. Luồng biến động tồn kho chuẩn (Ví dụ: Kho có `100` sản phẩm, đơn đặt `10` sản phẩm)

| Giai đoạn nghiệp vụ | Tồn thực tế (`quantity`) | Tồn giữ (`reserved_quantity`) | Tồn khả dụng (`available_quantity`) | Loại `InventoryMovement` |
| :--- | ---: | ---: | ---: | :--- |
| Ban đầu (sau khởi tạo tồn) | 100 | 0 | 100 | `INIT` |
| Tạo đơn `DRAFT` / Nhập CSV | 100 | 0 | 100 | *(Không phát sinh)* |
| Kiểm tra kho đủ hàng | 100 | 0 | 100 | *(Không phát sinh)* |
| Xác nhận đơn & giữ tồn 1 kho | 100 | 10 | 90 | `RESERVE` (+10 tồn giữ) |
| Phân công, đang soạn, xác nhận `READY` | 100 | 10 | 90 | *(Không phát sinh)* |
| Lập / sửa / hủy vận đơn (đổi đối tác) | 100 | 10 | 90 | *(Không phát sinh)* |
| Bàn giao thất bại (tiếp tục xử lý đơn) | 100 | 10 | 90 | *(Không phát sinh)* |
| *(Nhánh hủy đơn trước bàn giao)* | *100* | *0* | *100* | *`RELEASE` (-10 tồn giữ)* |
| **Bàn giao đối tác thành công (`HANDED_OVER`)** | **90** | **0** | **90** | **`DEDUCT` (-10 thực tế, -10 giữ)** |
| Giả lập giao thất bại / giao thiếu | 90 | 0 | 90 | *(Không phát sinh)* |
| Kho gốc thực nhận hoàn `4` hàng tốt (+ hàng hỏng nếu có) | 94 | 0 | 94 | `RETURN` (+4 thực tế) |

### 6.2. Ma trận hành vi với Kho hàng / Sản phẩm đang `INACTIVE` (`BR-06`)

| Nghiệp vụ | Cho phép với Kho / Sản phẩm `inactive`? |
| :--- | :--- |
| Tạo đơn hàng mới sử dụng sản phẩm `inactive` | **Không** |
| Phân bổ mới vào kho `inactive` | **Không** |
| Tăng hoặc tạo cam kết phân bổ mới cho đối tượng `inactive` | **Không** |
| Hoàn thành nhiệm vụ kho đã phát sinh hợp lệ trước đó | **Có** |
| Bàn giao lô hàng đã được phân bổ hợp lệ trước đó | **Có** |
| Tiếp nhận và xác nhận hàng hoàn về kho gốc | **Có** |
| Khởi tạo và điều chỉnh số liệu tồn kho phục vụ quản lý, kiểm kê | **Có** |
| Tra cứu dữ liệu và lịch sử biến động | **Có** |
| Đối soát và đóng nghiệp vụ cũ | **Có** |
