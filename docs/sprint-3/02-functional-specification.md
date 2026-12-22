# Đặc tả Chức năng Hệ thống — Điều phối thực hiện đơn hàng

- **Mã tài liệu:** `DOC-02`
- **Trạng thái áp dụng:** Bản đặc tả chuẩn hóa hiện hành (Mục tiêu hoàn thiện **Sprint 3** của lộ trình 03 Sprint)
- **Phạm vi:** 06 cụm nghiệp vụ · 14 Feature (`FEAT-01` .. `FEAT-14`) · 25 Use Case (`UC-01` .. `UC-25`) · 78 Tiêu chí nghiệm thu (`AC-01.1` .. `AC-25.3`)
- **Tài liệu nền tảng:** [01-business-requirements.md](01-business-requirements.md), [03-non-functional-requirements.md](03-non-functional-requirements.md)
- **Mốc đặc tả đã lưu:** `762c6cc`; baseline hành vi Sprint 2: `535777a`.
- **Cách đọc trạng thái:** `AC` là điều kiện nghiệm thu mục tiêu. Trạng thái mã nguồn và kết quả chạy được quản lý riêng trong `05-traceability-matrix.md` và báo cáo `ket-qua-kiem-thu-tich-hop.md`.

---

## 0. Quyết định nghiệp vụ có ảnh hưởng tới AC

| Quyết định | Use Case | Tình huống | AC chịu ảnh hưởng | Trạng thái áp dụng |
| :--- | :--- | :--- | :--- | :--- |
| `QD-01` | `UC-14` | Mốc khóa sửa số điện thoại và địa chỉ sau xác nhận. | `AC-14.3` | Đã chốt: khóa từ lần bàn giao thành công đầu tiên; vận đơn nháp hoặc lần đối tác từ chối nhận chưa khóa. |
| `QD-02` | `UC-15` | Cách chọn kho khi nhiều kho đủ hàng. | `AC-15.2`, `AC-15.3` | Đã chốt: điều phối viên tự chọn, không tính khoảng cách. |
| `QD-03` | `UC-16` | Cách hủy lô bổ sung chưa bàn giao khi khách dừng nhận. | `AC-16.4`, `AC-24.2` | Đã chốt: hủy riêng lô, nhả tồn giữ đúng một lần. |
| `QD-04` | `UC-24` | Nguồn kho của lô bổ sung và quan hệ với phiếu nhận hoàn. | `AC-24.2`, `AC-24.3` | Đã chốt: dùng kho gốc sau khi nhận đủ phần chưa giao của lần trước. |
| `QD-05` | `UC-25` | Dữ liệu chứng minh hàng ngoài kho không thể thu hồi. | `AC-25.1`, `AC-25.2`, `AC-25.3` | Đã chốt: khai báo theo lô/dòng, số lượng, lý do và mã hoặc liên kết chứng cứ. |

Nguồn quyết định dùng chung là [mục Quy tắc xử lý đơn hàng](README.md#quy-tắc-xử-lý-đơn-hàng). Kết quả kiểm thử vẫn phải ghi đúng phiên bản thực tế. Việc một quyết định đã chốt không đồng nghĩa mã nguồn đã triển khai hoặc ca thử đã đạt.

---

## 1. Danh mục Tổng quan Feature và Use Case Chính thức

| Cụm | Feature | Use Case | Actor |
| :---: | :--- | :--- | :--- |
| **1** | `FEAT-01` — Xác thực và bảo vệ truy cập | `UC-01` — Xác thực và quản lý phiên đăng nhập | `ADMIN`, `COORDINATOR`, `WAREHOUSE_STAFF` |
| **1** | `FEAT-01` — Xác thực và bảo vệ truy cập | `UC-02` — Kiểm soát quyền truy cập | `ADMIN`, `COORDINATOR`, `WAREHOUSE_STAFF` |
| **1** | `FEAT-02` — Quản trị tài khoản | `UC-03` — Quản lý tài khoản và phân quyền nội bộ | `ADMIN` |
| **1** | `FEAT-03` — Quản trị đối tác vận chuyển | `UC-04` — Quản lý danh mục đối tác vận chuyển | `ADMIN` |
| **2** | `FEAT-04` — Quản lý danh mục | `UC-05` — Tra cứu danh mục sản phẩm | `COORDINATOR`, `WAREHOUSE_STAFF` |
| **2** | `FEAT-04` — Quản lý danh mục | `UC-06` — Tra cứu danh mục kho hàng | `COORDINATOR`, `WAREHOUSE_STAFF` |
| **2** | `FEAT-04` — Quản lý danh mục | `UC-07` — Quản lý danh mục sản phẩm và kho hàng | `COORDINATOR` |
| **2** | `FEAT-05` — Quản lý tồn kho | `UC-08` — Tra cứu tồn kho | `COORDINATOR`, `WAREHOUSE_STAFF` |
| **2** | `FEAT-05` — Quản lý tồn kho | `UC-09` — Khởi tạo và điều chỉnh tồn kho | `COORDINATOR` |
| **2** | `FEAT-05` — Quản lý tồn kho | `UC-10` — Tra cứu lịch sử biến động tồn kho | `COORDINATOR` |
| **3** | `FEAT-06` — Tiếp nhận đơn hàng | `UC-11` — Tạo đơn hàng thủ công | `COORDINATOR` |
| **3** | `FEAT-06` — Tiếp nhận đơn hàng | `UC-12` — Nhập đơn hàng từ CSV | `COORDINATOR` |
| **3** | `FEAT-07` — Quản lý vòng đời đơn hàng | `UC-13` — Tra cứu và theo dõi đơn hàng | `COORDINATOR`, `WAREHOUSE_STAFF` |
| **3** | `FEAT-07` — Quản lý vòng đời đơn hàng | `UC-14` — Quản lý vòng đời đơn hàng | `COORDINATOR` |
| **3** | `FEAT-08` — Đánh giá khả năng đáp ứng | `UC-15` — Kiểm tra kho đủ hàng cho đơn | `COORDINATOR` |
| **4** | `FEAT-09` — Phân bổ và giữ tồn | `UC-16` — Phân bổ đơn hàng và giữ tồn | `COORDINATOR` |
| **4** | `FEAT-10` — Quản lý nhân sự và tác vụ kho | `UC-17` — Quản lý nhân sự theo kho | `COORDINATOR` |
| **4** | `FEAT-10` — Quản lý nhân sự và tác vụ kho | `UC-18` — Điều phối nhiệm vụ kho | `COORDINATOR` |
| **4** | `FEAT-10` — Quản lý nhân sự và tác vụ kho | `UC-19` — Soạn hàng và chuẩn bị bàn giao | `WAREHOUSE_STAFF` |
| **5** | `FEAT-11` — Quản lý vận đơn và bàn giao | `UC-20` — Lập và quản lý vận đơn | `COORDINATOR` |
| **5** | `FEAT-11` — Quản lý vận đơn và bàn giao | `UC-21` — Xác nhận bàn giao đối tác | `COORDINATOR` |
| **5** | `FEAT-12` — Giả lập kết quả giao hàng | `UC-22` — Giả lập kết quả giao hàng | `COORDINATOR` |
| **6** | `FEAT-13` — Quản lý hàng hoàn | `UC-23` — Xác nhận thực nhận hàng hoàn | `WAREHOUSE_STAFF` |
| **6** | `FEAT-14` — Đối soát và kết thúc đơn | `UC-24` — Đối soát và giao bổ sung | `COORDINATOR` |
| **6** | `FEAT-14` — Đối soát và kết thúc đơn | `UC-25` — Đóng đơn giao thiếu | `COORDINATOR` |

---

## 2. Đặc tả Chi tiết Từng Cụm, Feature và Use Case

---

# CỤM 1 — ĐỊNH DANH, PHÂN QUYỀN VÀ QUẢN TRỊ ĐỐI TÁC

## `FEAT-01` — Xác thực và bảo vệ truy cập

Bảo đảm người dùng thuộc ba vai trò nội bộ được xác thực an toàn bằng phiên đăng nhập có thời hạn cố định 8 giờ, đồng thời thực thi phân quyền (RBAC) và giới hạn phạm vi dữ liệu nghiêm ngặt tại Backend.

### `UC-01` — Xác thực và quản lý phiên đăng nhập

- **Mã:** `UC-01`
- **Tên:** Xác thực và quản lý phiên đăng nhập
- **Feature sở hữu:** `FEAT-01` — Xác thực và bảo vệ truy cập
- **Mục tiêu:** Cho phép người dùng nội bộ đăng nhập, khôi phục phiên làm việc hợp lệ trên nhiều thiết bị và chủ động đăng xuất phiên hiện tại một cách an toàn.
- **Actor:** `ADMIN`, `COORDINATOR`, `WAREHOUSE_STAFF`
- **Điều kiện trước:** Người dùng đã được cấp tài khoản trong hệ thống; yêu cầu gửi từ nguồn (`Origin`) hợp lệ.
- **Luồng chính:**
  1. Người dùng gửi tên đăng nhập và mật khẩu để đăng nhập.
  2. Hệ thống chuẩn hóa tên đăng nhập, xác minh mật khẩu đã băm, kiểm tra tài khoản đang hoạt động (`active = true`) và thuộc một trong ba vai trò hợp lệ.
  3. Hệ thống khởi tạo phiên đăng nhập có thời hạn cố định 8 giờ, cập nhật thời điểm đăng nhập gần nhất, cấp cookie phiên (`HttpOnly`) cùng token chống `CSRF` và trả thông tin danh tính/vai trò hiện hành.
  4. Khi người dùng mở lại hoặc tải lại ứng dụng trong thời hạn phiên, hệ thống xác minh phiên chưa hết hạn, chưa bị thu hồi và tài khoản vẫn đang hoạt động để khôi phục không gian làm việc đúng vai trò (không tự động kéo dài thời hạn 8 giờ).
  5. Khi người dùng thực hiện đăng xuất, hệ thống thu hồi đúng phiên hiện tại và xóa cookie xác thực trên thiết bị đó.
- **Luồng thay thế và ngoại lệ:**
  - *Đăng nhập đa thiết bị:* Cùng một tài khoản đăng nhập trên nhiều trình duyệt/thiết bị được cấp các phiên độc lập; đăng xuất ở thiết bị này không làm mất phiên ở thiết bị khác.
  - *Thông tin xác thực sai hoặc tài khoản bị khóa:* Tên đăng nhập không tồn tại, sai mật khẩu hoặc tài khoản đang `inactive` đều bị từ chối với thông báo đồng nhất, không tạo phiên.
  - *Vi phạm bảo vệ yêu cầu ghi:* Đăng nhập cần Origin hợp lệ. Khi đăng nhập thành công hệ thống cấp phiên và CSRF. Đăng xuất và các lệnh ghi dùng phiên cần cả Origin hợp lệ và CSRF khớp phiên.
- **Điều kiện sau:** Phiên đăng nhập hợp lệ tồn tại đúng 8 giờ kể từ lúc tạo (hoặc bị thu hồi ngay khi đăng xuất); không lộ mật khẩu hay token thô trong cơ sở dữ liệu, phản hồi hoặc log.
- **BR liên quan:** `BR-01`
- **AC liên quan:**
  - `AC-01.1`: Tài khoản đang hoạt động thuộc một trong ba vai trò đăng nhập đúng mật khẩu được tạo phiên có thời hạn cố định 8 giờ, khôi phục đúng danh tính/vai trò khi tải lại trang và không làm lộ mật khẩu hay token thô.
  - `AC-01.2`: Yêu cầu đăng nhập với tên đăng nhập không tồn tại, mật khẩu sai hoặc tài khoản bị khóa đều bị từ chối đồng nhất và không phát sinh phiên đăng nhập.
  - `AC-01.3`: Tài khoản đăng nhập đồng thời trên hai thiết bị khi đăng xuất tại một thiết bị thì chỉ phiên tại thiết bị đó bị thu hồi, phiên còn lại vẫn hoạt động bình thường.
  - `AC-01.4`: Đăng nhập thiếu/sai Origin, lệnh ghi bằng phiên (kể cả đăng xuất) thiếu/sai Origin hoặc CSRF, hoặc sử dụng phiên đã hết hạn/đã thu hồi đều bị từ chối.

### `UC-02` — Kiểm soát quyền truy cập

- **Mã:** `UC-02`
- **Tên:** Kiểm soát quyền truy cập
- **Feature sở hữu:** `FEAT-01` — Xác thực và bảo vệ truy cập
- **Mục tiêu:** Bảo đảm mọi truy cập chức năng và dữ liệu đều được kiểm tra phân quyền (RBAC) và lọc phạm vi dữ liệu trực tiếp tại Backend, không phụ thuộc vào việc ẩn/hiện trên giao diện.
- **Actor:** `ADMIN`, `COORDINATOR`, `WAREHOUSE_STAFF`
- **Điều kiện trước:** Người dùng gửi yêu cầu truy cập tài nguyên hoặc thực hiện thao tác nghiệp vụ trên hệ thống.
- **Luồng chính:**
  1. Backend xác định phiên đăng nhập, trạng thái hoạt động hiện hành, vai trò và kho được phân công (đối với `WAREHOUSE_STAFF`) của người dùng.
  2. Hệ thống đối chiếu thao tác và phạm vi dữ liệu yêu cầu với ma trận phân quyền chính thức:

| Quyền hạn | `ADMIN` | `COORDINATOR` | `WAREHOUSE_STAFF` |
| :--- | :--- | :--- | :--- |
| Quản lý tài khoản | Có | Không | Không |
| Quản lý đối tác | Có | Không | Không |
| Tra cứu sản phẩm | Không | Toàn bộ | Toàn bộ, ẩn giá |
| Quản lý danh mục | Không | Có | Không |
| Tra cứu kho, tồn kho | Không | Toàn bộ | Kho được gán |
| Điều chỉnh tồn kho | Không | Có | Không |
| Quản lý đơn hàng | Không | Có | Không |
| Tra cứu đơn hàng | Không | Toàn bộ | Giới hạn theo kho và trường dữ liệu |
| Phân bổ hàng | Không | Có | Không |
| Quản lý nhân sự kho | Không | Có | Không |
| Phân công nhiệm vụ | Không | Có | Không |
| Soạn hàng | Không | Không | Có, đúng nhiệm vụ |
| Quản lý vận đơn | Không | Có | Không |
| Xác nhận bàn giao | Không | Có | Không |
| Xác nhận hàng hoàn | Không | Không | Có, đúng kho |
| Đối soát và đóng đơn | Không | Có | Không |

  3. Nếu hợp lệ, hệ thống cho phép thực thi và chỉ trả về đúng tập bản ghi cùng các trường dữ liệu được phép theo vai trò.
- **Luồng thay thế và ngoại lệ:**
  - *Chưa xác thực hoặc phiên vừa mất hiệu lực:* Từ chối truy cập yêu cầu xác thực lại.
  - *Truy cập trái vai trò:* `ADMIN` gọi các nghiệp vụ vận hành, `COORDINATOR` gọi quản trị tài khoản/đối tác hoặc thao tác riêng của kho, hoặc `WAREHOUSE_STAFF` gọi các chức năng quản trị/điều phối đều bị chặn tại Backend.
  - *Vượt phạm vi kho hoặc trường nhạy cảm:* `WAREHOUSE_STAFF` truy cập trực tiếp API sang dữ liệu kho khác, nhiệm vụ không được giao hoặc `AuditLog` quản trị đều bị từ chối; mọi phản hồi sản phẩm và đơn hàng cho `WAREHOUSE_STAFF` đều loại bỏ giá bán, đơn giá, tổng tiền đơn và thông tin khách hàng không cần thiết cho nhiệm vụ.
- **Điều kiện sau:** Không có thao tác trái quyền nào làm thay đổi dữ liệu và không có dữ liệu nhạy cảm hay dữ liệu ngoài kho được lộ ra ngoài phạm vi cho phép.
- **BR liên quan:** `BR-01`, `BR-02`
- **AC liên quan:**
  - `AC-02.1`: Mọi yêu cầu gọi trực tiếp API không khớp vai trò theo ma trận quyền (giữa `ADMIN`, `COORDINATOR` và `WAREHOUSE_STAFF`) đều bị Backend từ chối và không làm thay đổi dữ liệu.
  - `AC-02.2`: `WAREHOUSE_STAFF` tra cứu được toàn bộ danh mục sản phẩm nhưng không bao giờ nhận được giá bán sản phẩm, đơn giá dòng đơn, tổng giá trị đơn hàng, thông tin khách hàng ngoài nhiệm vụ hoặc `AuditLog` quản trị.
  - `AC-02.3`: `WAREHOUSE_STAFF` chỉ truy cập được kho, tồn kho, đơn hàng, nhiệm vụ được giao và phiếu hàng hoàn thuộc đúng kho mình được phân công; mọi truy cập trực tiếp vào dữ liệu kho khác hoặc nhân viên chưa được gán kho thao tác kho đều bị chặn.

---

## `FEAT-02` — Quản trị tài khoản

Cung cấp chức năng quản lý vòng đời tài khoản và vai trò người dùng nội bộ cho `ADMIN`, bảo đảm luôn còn ít nhất một `ADMIN` hoạt động và đồng bộ tức thời hiệu lực phiên khi quyền thay đổi.

### `UC-03` — Quản lý tài khoản và phân quyền nội bộ

- **Mã:** `UC-03`
- **Tên:** Quản lý tài khoản và phân quyền nội bộ
- **Feature sở hữu:** `FEAT-02` — Quản trị tài khoản
- **Mục tiêu:** Cho phép `ADMIN` tra cứu, tạo mới, cập nhật thông tin, đặt lại mật khẩu, khóa/mở khóa và thay đổi vai trò tài khoản nội bộ một cách an toàn, có kiểm toán.
- **Actor:** `ADMIN`
- **Điều kiện trước:** Tài khoản `ADMIN` đầu tiên đã được khởi tạo an toàn trước khi vận hành hệ thống; người thực hiện đang đăng nhập với vai trò `ADMIN` hoạt động.
- **Luồng chính:**
  1. `ADMIN` tra cứu, lọc và xem chi tiết danh sách tài khoản người dùng nội bộ (bao gồm trạng thái hoạt động, vai trò và tình trạng còn nhiệm vụ kho đang mở hay không).
  2. Khi tạo tài khoản mới: `ADMIN` nhập `username` duy nhất, họ tên, mật khẩu và một trong ba vai trò (`ADMIN`, `COORDINATOR`, `WAREHOUSE_STAFF`); hệ thống băm mật khẩu, lưu tài khoản hoạt động và ghi `AuditLog` (`ADMIN` không gán kho hay phân công nhiệm vụ).
  3. Khi cập nhật tài khoản: `ADMIN` thực hiện sửa thông tin, đặt lại mật khẩu, khóa/mở khóa tài khoản hoặc thay đổi vai trò.
  4. Nếu thao tác là đặt lại mật khẩu, thay đổi vai trò hoặc khóa tài khoản, hệ thống đồng thời thu hồi toàn bộ phiên đăng nhập cũ của tài khoản đó và ghi `AuditLog` trong cùng giao dịch.
- **Luồng thay thế và ngoại lệ:**
  - *Bảo vệ `ADMIN` cuối cùng:* Nếu thao tác khóa hoặc đổi vai trò làm hệ thống không còn `ADMIN` nào đang hoạt động (kể cả khi hai `ADMIN` thao tác đồng thời lên nhau), hệ thống từ chối và giữ nguyên dữ liệu.
  - *Khóa nhân viên đang có nhiệm vụ:* Hệ thống vẫn cho phép khóa ngay tài khoản `WAREHOUSE_STAFF` đang có nhiệm vụ kho để chặn truy cập tức thời, đồng thời giữ nguyên thông tin nhiệm vụ và tồn đang giữ để `COORDINATOR` chuyển giao tại `UC-18`.
  - *Đổi vai trò khỏi `WAREHOUSE_STAFF` khi còn nhiệm vụ mở:* Hệ thống từ chối đổi vai trò cho tới khi toàn bộ nhiệm vụ kho đang mở của nhân viên đó được hoàn tất hoặc chuyển giao.
  - *Trùng `username`, xung đột cập nhật đồng thời hoặc yêu cầu xóa cứng:* Đều bị từ chối; hệ thống không hỗ trợ xóa cứng tài khoản.
- **Điều kiện sau:** Trạng thái tài khoản, vai trò, phiên đăng nhập và `AuditLog` nhất quán nguyên tử; luôn tồn tại tối thiểu một `ADMIN` đang hoạt động.
- **BR liên quan:** `BR-01`, `BR-02`, `BR-03`, `BR-09`
- **AC liên quan:**
  - `AC-03.1`: Khởi tạo `ADMIN` đầu tiên hoạt động an toàn, không ghi đè khi chạy lại; `ADMIN` tạo, tra cứu và cập nhật được tài khoản thuộc 3 vai trò với `username` duy nhất, không xóa cứng tài khoản và mọi thay đổi quan trọng đều có `AuditLog`.
  - `AC-03.2`: Hệ thống từ chối khóa hoặc hạ vai trò của `ADMIN` đang hoạt động cuối cùng, kể cả khi có hai thao tác đồng thời cùng khóa hoặc đổi vai trò lẫn nhau.
  - `AC-03.3`: Khi `ADMIN` đặt lại mật khẩu, đổi vai trò hoặc khóa tài khoản, toàn bộ phiên đăng nhập hiện có của tài khoản đó bị thu hồi ngay lập tức; khi mở khóa lại, người dùng phải đăng nhập phiên mới.
  - `AC-03.4`: `ADMIN` khóa được ngay tài khoản `WAREHOUSE_STAFF` đang có nhiệm vụ (nhiệm vụ vẫn được giữ nguyên để `COORDINATOR` chuyển giao), nhưng bị từ chối nếu đổi vai trò khỏi `WAREHOUSE_STAFF` khi người đó vẫn còn nhiệm vụ đang mở.

---

## `FEAT-03` — Quản trị đối tác vận chuyển

Quản lý danh mục các đơn vị vận chuyển bên ngoài hợp tác với doanh nghiệp và kiểm soát trạng thái hoạt động của từng đối tác.

### `UC-04` — Quản lý danh mục đối tác vận chuyển

- **Mã:** `UC-04`
- **Tên:** Quản lý danh mục đối tác vận chuyển
- **Feature sở hữu:** `FEAT-03` — Quản trị đối tác vận chuyển
- **Mục tiêu:** Cho phép `ADMIN` duy trì danh sách đối tác vận chuyển và bật/tắt trạng thái hoạt động mà không làm mất lịch sử vận đơn đã phát sinh.
- **Actor:** `ADMIN`
- **Điều kiện trước:** Người dùng đăng nhập với vai trò `ADMIN` đang hoạt động.
- **Luồng chính:**
  1. `ADMIN` tra cứu, tìm kiếm và lọc danh sách đối tác vận chuyển theo mã, tên và trạng thái hoạt động.
  2. Khi thêm mới đối tác: `ADMIN` nhập mã đối tác duy nhất và thông tin đối tác; hệ thống lưu đối tác ở trạng thái hoạt động và ghi lịch sử thay đổi.
  3. Khi cập nhật đối tác: `ADMIN` chỉnh sửa thông tin (giữ nguyên mã đối tác), ngừng hoạt động (`active = false`) hoặc kích hoạt lại (`active = true`); hệ thống kiểm soát cập nhật đồng thời và lưu lịch sử thay đổi.
- **Luồng thay thế và ngoại lệ:**
  - *Sửa mã đối tác, trùng mã hoặc xóa cứng:* Hệ thống từ chối sửa mã đối tác sau khi tạo, từ chối mã trùng và không cho phép xóa cứng đối tác.
  - *Hệ quả khi đối tác ngừng hoạt động:* Đối tác `inactive` bị loại khỏi lựa chọn tạo vận đơn mới và bị chặn xác nhận bàn giao tại `UC-21`; các vận đơn chưa bàn giao của đối tác đó có thể đổi sang đối tác khác hoặc hủy tại `UC-20`; các vận đơn đã bàn giao trước đó vẫn được ghi kết quả tại `UC-22` và nhận hàng hoàn tại `UC-23`.
- **Điều kiện sau:** Thông tin và trạng thái hoạt động của đối tác vận chuyển được cập nhật nhất quán cùng lịch sử kiểm toán; không tồn tại cấu hình hạn mức lô theo ngày hay slot vận chuyển.
- **BR liên quan:** `BR-02`, `BR-04`, `BR-09`
- **AC liên quan:**
  - `AC-04.1`: `ADMIN` thêm mới, tra cứu và cập nhật được thông tin đối tác vận chuyển với mã đối tác duy nhất không thể sửa sau khi tạo, không xóa cứng và ghi đầy đủ lịch sử thay đổi.
  - `AC-04.2`: Khi đối tác bị chuyển sang `inactive`, hệ thống không cho phép chọn đối tác đó khi tạo vận đơn mới và chặn xác nhận bàn giao đối với các vận đơn chưa bàn giao của đối tác đó.
  - `AC-04.3`: Đối với đối tác vừa chuyển sang `inactive`, các vận đơn chưa bàn giao vẫn có thể được đổi đối tác hoặc hủy, còn các vận đơn đã bàn giao thành công trước đó vẫn tiếp tục ghi nhận được kết quả giao hàng và thực nhận hàng hoàn.

---

# CỤM 2 — DANH MỤC SẢN PHẨM, KHO HÀNG VÀ TỒN KHO

## `FEAT-04` — Quản lý danh mục

Quản lý tập trung danh mục sản phẩm và kho hàng với phân tách phạm vi tra cứu theo vai trò và cơ chế ngừng hoạt động bảo toàn lịch sử.

### `UC-05` — Tra cứu danh mục sản phẩm

- **Mã:** `UC-05`
- **Tên:** Tra cứu danh mục sản phẩm
- **Feature sở hữu:** `FEAT-04` — Quản lý danh mục
- **Mục tiêu:** Cho phép `COORDINATOR` và `WAREHOUSE_STAFF` tra cứu thông tin sản phẩm chuẩn hóa trong toàn hệ thống theo đúng phạm vi trường dữ liệu được phép.
- **Actor:** `COORDINATOR`, `WAREHOUSE_STAFF`
- **Điều kiện trước:** Người dùng đã đăng nhập với vai trò `COORDINATOR` hoặc `WAREHOUSE_STAFF`.
- **Luồng chính:**
  1. Người dùng tìm kiếm sản phẩm theo mã hoặc tên, lọc theo trạng thái hoạt động (`active` / `inactive`), chuyển trang và mở xem chi tiết sản phẩm.
  2. Nếu người dùng là `COORDINATOR`, hệ thống trả về đầy đủ thông tin sản phẩm (bao gồm cả giá bán).
  3. Nếu người dùng là `WAREHOUSE_STAFF`, hệ thống vẫn trả về toàn bộ danh mục sản phẩm của doanh nghiệp (không phụ thuộc sản phẩm đã có tồn tại kho của nhân viên đó hay chưa), nhưng **ẩn hoàn toàn giá bán**.
- **Luồng thay thế và ngoại lệ:**
  - *Sản phẩm không tồn tại hoặc tham số truy vấn sai:* Hệ thống trả thông báo lỗi phù hợp.
  - *`ADMIN` truy cập danh mục sản phẩm:* Bị từ chối theo ma trận quyền `UC-02`.
- **Điều kiện sau:** Dữ liệu sản phẩm không thay đổi; giá bán được bảo mật đối với `WAREHOUSE_STAFF`.
- **BR liên quan:** `BR-02`, `BR-05`, `BR-06`
- **AC liên quan:**
  - `AC-05.1`: `COORDINATOR` tìm kiếm, lọc theo trạng thái hoạt động, phân trang và xem chi tiết được toàn bộ danh mục sản phẩm bao gồm đầy đủ giá bán, đơn vị tính và khối lượng.
  - `AC-05.2`: `WAREHOUSE_STAFF` tra cứu và xem chi tiết được toàn bộ danh mục sản phẩm toàn hệ thống (kể cả sản phẩm chưa có tồn tại kho mình) nhưng phản hồi từ Backend hoàn toàn không chứa giá bán.

### `UC-06` — Tra cứu danh mục kho hàng

- **Mã:** `UC-06`
- **Tên:** Tra cứu danh mục kho hàng
- **Feature sở hữu:** `FEAT-04` — Quản lý danh mục
- **Mục tiêu:** Cho phép tra cứu thông tin kho hàng với phạm vi dữ liệu được tách biệt giữa `COORDINATOR` (toàn hệ thống) và `WAREHOUSE_STAFF` (chỉ kho được phân công).
- **Actor:** `COORDINATOR`, `WAREHOUSE_STAFF`
- **Điều kiện trước:** Người dùng đã đăng nhập với vai trò `COORDINATOR` hoặc `WAREHOUSE_STAFF`.
- **Luồng chính:**
  1. Người dùng mở danh sách hoặc xem chi tiết kho hàng.
  2. Nếu là `COORDINATOR`, hệ thống cho phép tìm kiếm, lọc trạng thái và xem thông tin của toàn bộ các kho hàng.
  3. Nếu là `WAREHOUSE_STAFF`, Backend kiểm tra kho được phân công của nhân viên và chỉ cho phép xem thông tin đúng kho đó.
- **Luồng thay thế và ngoại lệ:**
  - *`WAREHOUSE_STAFF` chưa được gán kho hoặc truy cập trực tiếp ID của kho khác:* Backend chặn truy cập và không tiết lộ thông tin kho khác.
- **Điều kiện sau:** Dữ liệu kho hàng không thay đổi; phạm vi kho được cô lập chặt chẽ ở tầng Backend.
- **BR liên quan:** `BR-02`, `BR-05`, `BR-06`
- **AC liên quan:**
  - `AC-06.1`: `COORDINATOR` tra cứu, lọc và xem chi tiết được toàn bộ kho hàng đang hoạt động và ngừng hoạt động.
  - `AC-06.2`: `WAREHOUSE_STAFF` chỉ xem được đúng kho mình đang được phân công; yêu cầu truy cập trực tiếp API vào danh sách kho khác hoặc chi tiết kho khác đều bị Backend từ chối.

### `UC-07` — Quản lý danh mục sản phẩm và kho hàng

- **Mã:** `UC-07`
- **Tên:** Quản lý danh mục sản phẩm và kho hàng
- **Feature sở hữu:** `FEAT-04` — Quản lý danh mục
- **Mục tiêu:** Cho phép `COORDINATOR` tạo mới, chỉnh sửa thông tin, ngừng hoạt động và kích hoạt lại sản phẩm hoặc kho hàng mà vẫn bảo toàn tính toàn vẹn của tồn kho và lịch sử đơn hàng.
- **Actor:** `COORDINATOR`
- **Điều kiện trước:** Người dùng đăng nhập với vai trò `COORDINATOR`.
- **Luồng chính:**
  1. `COORDINATOR` tạo mới sản phẩm (mã sản phẩm, tên, đơn vị tính, giá bán, khối lượng) hoặc tạo mới kho hàng (mã kho, tên kho, địa chỉ); hệ thống tự sinh `ID` nội bộ bất biến, kiểm tra mã nghiệp vụ duy nhất và lưu bản ghi đang hoạt động.
  2. `COORDINATOR` cập nhật các thuộc tính được phép chỉnh sửa theo quy định:
     - *Sản phẩm:* Mã sản phẩm (duy nhất), tên sản phẩm, giá sản phẩm, khối lượng sản phẩm, đơn vị tính, trạng thái hoạt động (`active`).
     - *Kho hàng:* Mã kho (duy nhất), tên kho, địa chỉ kho, trạng thái hoạt động (`active`).
  3. Hệ thống lưu thay đổi, giữ nguyên `ID` nội bộ, không làm thay đổi snapshot của các đơn hàng đã xác nhận và ghi `AuditLog`.
- **Luồng thay thế và ngoại lệ:**
  - *Thay đổi đơn vị tính khi sản phẩm còn tồn kho:* Hệ thống hiển thị cảnh báo rõ ràng cho `COORDINATOR`; khi `COORDINATOR` xác nhận thực hiện, hệ thống cập nhật đơn vị tính mới kèm bản ghi lịch sử truy vết, **không tự động quy đổi** số lượng tồn kho và không sửa snapshot đơn đã xác nhận.
  - *Ngừng hoạt động đối tượng còn tồn kho hoặc nghiệp vụ đang xử lý:* Hệ thống hiển thị cảnh báo để `COORDINATOR` quyết định; sau khi chuyển sang `inactive`, đối tượng bị chặn đối với đơn mới/phân bổ mới nhưng vẫn được phép hoàn tất nhiệm vụ cũ, bàn giao lô đã phân bổ, nhận hàng hoàn, điều chỉnh tồn kiểm kê và đối soát theo `BR-06`.
  - *Trùng mã sản phẩm/mã kho, dữ liệu sai miền giá trị hoặc yêu cầu xóa cứng:* Bị từ chối; không xóa cứng sản phẩm hoặc kho hàng.
- **Điều kiện sau:** Danh mục được cập nhật nhất quán cùng lịch sử kiểm toán; `ID` nội bộ và snapshot đơn đã xác nhận được bảo toàn nguyên vẹn.
- **BR liên quan:** `BR-05`, `BR-06`, `BR-09`
- **AC liên quan:**
  - `AC-07.1`: `COORDINATOR` tạo mới, cập nhật, ngừng hoạt động và kích hoạt lại được sản phẩm và kho hàng; không tồn tại chức năng xóa cứng sản phẩm hoặc kho hàng.
  - `AC-07.2`: `COORDINATOR` sửa được mã sản phẩm và mã kho khi vẫn bảo đảm tính duy nhất mà không làm thay đổi `ID` nội bộ hay các liên kết dữ liệu hiện có; mã bị trùng bị từ chối.
  - `AC-07.3`: Khi sửa đơn vị tính của sản phẩm đang còn tồn kho, hệ thống phát cảnh báo, không tự động quy đổi số lượng tồn kho, không làm thay đổi snapshot của các đơn hàng đã xác nhận và ghi nhận đầy đủ lịch sử thay đổi đơn vị tính.
  - `AC-07.4`: Khi ngừng hoạt động sản phẩm hoặc kho còn tồn kho hay nghiệp vụ đang xử lý, hệ thống cảnh báo để `COORDINATOR` quyết định; đối tượng `inactive` bị chặn tạo đơn mới và phân bổ mới nhưng không làm gián đoạn việc hoàn thành nhiệm vụ cũ, bàn giao lô đã phân bổ, nhận hàng hoàn, điều chỉnh tồn kiểm kê hoặc đối soát.

---

## `FEAT-05` — Quản lý tồn kho

Theo dõi minh bạch tồn thực tế, tồn đang giữ và tồn khả dụng theo từng kho, cung cấp công cụ khởi tạo/điều chỉnh kiểm kê an toàn và sổ tra cứu lịch sử biến động tồn kho bất biến.

### `UC-08` — Tra cứu tồn kho

- **Mã:** `UC-08`
- **Tên:** Tra cứu tồn kho
- **Feature sở hữu:** `FEAT-05` — Quản lý tồn kho
- **Mục tiêu:** Cho phép xem chính xác tồn thực tế (`quantity`), tồn đang giữ (`reserved_quantity`), tồn khả dụng (`available_quantity`) và trạng thái khai báo tồn (`KNOWN(0)` hay `UNKNOWN`) theo đúng phạm vi quyền.
- **Actor:** `COORDINATOR`, `WAREHOUSE_STAFF`
- **Điều kiện trước:** Người dùng đã đăng nhập với vai trò `COORDINATOR` hoặc `WAREHOUSE_STAFF`.
- **Luồng chính:**
  1. Người dùng tra cứu tồn kho theo kho hàng và sản phẩm (`COORDINATOR` xem được toàn hệ thống; `WAREHOUSE_STAFF` chỉ xem được tồn thuộc kho mình được gán).
  2. Hệ thống tính toán và hiển thị ba chỉ số: tồn thực tế (`quantity`), tồn đang giữ (`reserved_quantity`) và tồn khả dụng (`available_quantity = quantity - reserved_quantity`).
  3. Với cặp kho–sản phẩm đã được khai báo số dư bằng `0`, hệ thống hiển thị `KNOWN(0)`; với cặp chưa từng khai báo số liệu tồn, hệ thống hiển thị `UNKNOWN`.
- **Luồng thay thế và ngoại lệ:**
  - *`WAREHOUSE_STAFF` cố tra cứu tồn của kho khác:* Backend chặn truy cập.
- **Điều kiện sau:** Không làm thay đổi dữ liệu tồn kho.
- **BR liên quan:** `BR-02`, `BR-07`
- **AC liên quan:**
  - `AC-08.1`: `COORDINATOR` xem được tồn kho toàn hệ thống, còn `WAREHOUSE_STAFF` chỉ xem được tồn kho thuộc kho mình; giao diện và API hiển thị đầy đủ tồn thực tế, tồn đang giữ và tồn khả dụng theo đúng công thức `available_quantity = quantity - reserved_quantity`.
  - `AC-08.2`: Hệ thống phân biệt chính xác cặp kho–sản phẩm đã khai báo hết hàng (`KNOWN(0)`) với cặp chưa từng khai báo số liệu (`UNKNOWN`), không đánh đồng hai trường hợp này.

### `UC-09` — Khởi tạo và điều chỉnh tồn kho

- **Mã:** `UC-09`
- **Tên:** Khởi tạo và điều chỉnh tồn kho
- **Feature sở hữu:** `FEAT-05` — Quản lý tồn kho
- **Mục tiêu:** Cho phép `COORDINATOR` ghi nhận số liệu tồn kho chính thức lần đầu (`INIT`) hoặc điều chỉnh sau kiểm kê thực tế (`ADJUST`) mà không vi phạm lượng tồn đang giữ và không bị ghi đè đồng thời.
- **Actor:** `COORDINATOR`
- **Điều kiện trước:** Kho hàng và sản phẩm tồn tại trong hệ thống (bao gồm cả đối tượng đang `active` hoặc `inactive` cần điều chỉnh số liệu kiểm kê); nhân viên kho đã kiểm đếm thực tế và báo cáo ngoài hệ thống khi cần kiểm kê.
- **Luồng chính:**
  1. `COORDINATOR` chọn cặp kho–sản phẩm, nhập số lượng tồn thực tế mới (`>= 0`) và nhập lý do điều chỉnh bắt buộc.
  2. Hệ thống kiểm tra đồng thời chống ghi đè, kiểm tra số lượng mới không âm và **không nhỏ hơn lượng tồn đang giữ (`reserved_quantity`)**, sau đó tính lượng chênh lệch so với số dư trước đó.
  3. Trong cùng một giao dịch, hệ thống cập nhật số dư tồn thực tế mới và ghi một bản ghi lịch sử biến động loại `INIT` (nếu khai báo lần đầu) hoặc `ADJUST` (nếu điều chỉnh bản ghi đã có) kèm người thực hiện, thời điểm và lý do.
- **Luồng thay thế và ngoại lệ:**
  - *Kiểm kê phát hiện tồn thực tế thấp hơn tồn đang giữ (`quantity < reserved_quantity`):* Hệ thống từ chối điều chỉnh trực tiếp. `COORDINATOR` rà soát các đơn hàng liên quan, kiểm tra lại số lượng thực tế và giải quyết lượng tồn đang giữ trước bằng nghiệp vụ phân bổ lại (`UC-16`) hoặc hủy/thống nhất phương án với khách hàng (`UC-14`), sau đó mới thực hiện điều chỉnh tồn tại `UC-09`.
  - *Xung đột cập nhật đồng thời, thiếu lý do hoặc số lượng âm:* Giao dịch bị từ chối và rollback hoàn toàn, không để lệch số dư với lịch sử biến động.
- **Điều kiện sau:** Số dư tồn thực tế và bản ghi biến động `INIT` / `ADJUST` được lưu nguyên tử; `reserved_quantity` không bị thay đổi trực tiếp bởi `UC-09` và bất biến `0 <= reserved_quantity <= quantity` được bảo toàn.
- **BR liên quan:** `BR-06`, `BR-07`, `BR-08`, `BR-09`
- **AC liên quan:**
  - `AC-09.1`: `COORDINATOR` khởi tạo (`INIT`) hoặc điều chỉnh (`ADJUST`) được số liệu tồn thực tế với lý do bắt buộc; hệ thống tự tính chênh lệch và cập nhật số dư cùng bản ghi lịch sử biến động nguyên tử trong một giao dịch.
  - `AC-09.2`: Hệ thống từ chối mọi yêu cầu nhập tồn âm hoặc điều chỉnh tồn thực tế xuống thấp hơn lượng tồn đang giữ (`quantity < reserved_quantity`), buộc phải giải quyết tồn giữ qua nghiệp vụ đơn/phân bổ trước.
  - `AC-09.3`: Khi hai yêu cầu điều chỉnh cùng một cặp kho–sản phẩm diễn ra đồng thời, hệ thống ngăn chặn ghi đè dữ liệu (chỉ một yêu cầu hợp lệ thành công, yêu cầu còn lại bị từ chối).
  - `AC-09.4`: Hệ thống vẫn cho phép `COORDINATOR` khởi tạo và điều chỉnh số liệu tồn kho phục vụ quản lý, kiểm kê đối với kho hàng hoặc sản phẩm đang ở trạng thái `inactive`.

### `UC-10` — Tra cứu lịch sử biến động tồn kho

- **Mã:** `UC-10`
- **Tên:** Tra cứu lịch sử biến động tồn kho
- **Feature sở hữu:** `FEAT-05` — Quản lý tồn kho
- **Mục tiêu:** Cho phép `COORDINATOR` đối soát lịch sử thay đổi tồn thực tế và tồn giữ của một cặp kho–sản phẩm được chọn, có lọc thời gian và loại biến động.
- **Actor:** `COORDINATOR`
- **Điều kiện trước:** Người dùng đăng nhập với vai trò `COORDINATOR`.
- **Luồng chính:**
  1. `COORDINATOR` chọn kho và sản phẩm trên màn hình tồn kho, sau đó lọc lịch sử của cặp đã chọn theo khoảng ngày và loại biến động (`INIT`, `ADJUST`, `RESERVE`, `RELEASE`, `DEDUCT`, `RETURN`).
  2. Hệ thống trả danh sách phân trang hiển thị rõ từng bản ghi gồm: sản phẩm, kho hàng, số lượng trước, số lượng biến động, số lượng sau (phân biệt rõ phần biến động trên tồn thực tế và phần biến động trên tồn giữ), loại biến động, người thực hiện, thời điểm, lý do và tham chiếu nghiệp vụ nguồn liên quan.
  3. UI chuyển ngày bắt đầu thành mốc UTC bao gồm đầu ngày `Asia/Ho_Chi_Minh`; ngày kết thúc được tính bao gồm cả ngày bằng cách gửi mốc UTC đầu ngày kế tiếp làm giới hạn loại trừ. Bỏ trống bộ lọc nào thì không áp dụng điều kiện đó.
- **Luồng thay thế và ngoại lệ:**
  - *Vai trò khác `COORDINATOR` truy cập sổ biến động hoặc yêu cầu sửa/xóa bản ghi lịch sử:* Đều bị từ chối; sổ biến động hoàn toàn bất biến và chỉ đọc.
  - *Ngày bắt đầu sau ngày kết thúc:* UI không gửi truy vấn và hiển thị lỗi xác thực.
  - *Đổi sản phẩm khi chưa bấm lọc:* Mở lịch sử sản phẩm mới ở trang đầu với các điều kiện đã áp dụng gần nhất. Ô lọc và truy vấn phải khớp nhau.
  - *Tải lịch sử thất bại:* Giữ điều kiện vừa gửi để thử lại, báo lỗi và ẩn kết quả cũ cùng phân trang.
- **Điều kiện sau:** Dữ liệu tồn kho và lịch sử biến động không bị thay đổi.
- **BR liên quan:** `BR-02`, `BR-09`
- **AC liên quan:**
  - `AC-10.1`: `COORDINATOR` tra cứu lịch sử của cặp kho–sản phẩm đã chọn, lọc theo khoảng ngày hoặc từng loại trong 6 loại (`INIT`, `ADJUST`, `RESERVE`, `RELEASE`, `DEDUCT`, `RETURN`) và kết hợp hai điều kiện. Phân trang giữ bộ lọc đã áp dụng. Mỗi dòng tách số trước, mức thay đổi và số sau của tồn thực tế và tồn đang giữ, kèm người thực hiện, thời điểm theo giờ Việt Nam, lý do và loại, mã nghiệp vụ nguồn nếu có.
  - `AC-10.2`: Lịch sử biến động tồn kho chỉ cho phép `COORDINATOR` tra cứu, không thể bị chỉnh sửa hay xóa trực tiếp bởi bất kỳ vai trò nào.

---

# CỤM 3 — TIẾP NHẬN VÀ QUẢN LÝ ĐƠN HÀNG

## `FEAT-06` — Tiếp nhận đơn hàng

Cho phép tiếp nhận nhu cầu đặt hàng mới của khách vào trạng thái nháp (`DRAFT`) thông qua nhập liệu thủ công hoặc tải file CSV hàng loạt nguyên tử mà chưa làm phát sinh giữ tồn kho.

### `UC-11` — Tạo đơn hàng thủ công

- **Mã:** `UC-11`
- **Tên:** Tạo đơn hàng thủ công
- **Feature sở hữu:** `FEAT-06` — Tiếp nhận đơn hàng
- **Mục tiêu:** Cho phép `COORDINATOR` lập đơn hàng mới ở trạng thái `DRAFT` với snapshot thông tin sản phẩm và đơn giá đã chọn.
- **Actor:** `COORDINATOR`
- **Điều kiện trước:** Hệ thống có sản phẩm đang hoạt động (`active = true`); người dùng đăng nhập với vai trò `COORDINATOR`.
- **Luồng chính:**
  1. `COORDINATOR` mở biểu mẫu tạo đơn thủ công và nhập thông tin đơn hàng (mã đơn duy nhất tự nhập hoặc mã gợi ý từ `GET /api/orders/suggest-code` theo định dạng `dh-YYYYMMDD-NNN` tính theo ngày Việt Nam `UTC+07:00` và tăng số thứ tự theo số học vượt mốc `999 → 1000`, tên người nhận, số điện thoại, địa chỉ nhận hàng và hạn giao dự kiến nếu có) cùng danh sách các sản phẩm đang `active`, số lượng và đơn giá áp dụng.
  2. Hệ thống kiểm tra dữ liệu bắt buộc, kiểm tra không có sản phẩm nào bị lặp lại trên nhiều dòng của cùng đơn, tính chính xác tổng tiền đơn hàng và chụp snapshot thông tin sản phẩm cùng đơn giá đã chọn cho từng dòng đơn.
  3. Hệ thống lưu đơn hàng ở trạng thái `DRAFT` (chưa giữ tồn kho) với đúng mã đơn đã nhập hoặc chọn và ghi `AuditLog`.
- **Luồng thay thế và ngoại lệ:**
  - *Trùng mã đơn, thiếu trường bắt buộc, số lượng/đơn giá không hợp lệ, lặp sản phẩm trong cùng đơn hoặc chọn sản phẩm `inactive`:* Hệ thống từ chối và không lưu đơn dở dang.
  - *Phản hồi gợi ý mã (`GET /api/orders/suggest-code`) đến muộn hoặc gặp lỗi (Cải tiến V2 — `DELTA-MOD-05`):*
    - Chỉ `COORDINATOR` được gọi `GET /api/orders/suggest-code` (`WAREHOUSE_STAFF` và `ADMIN` bị chặn `403 FORBIDDEN`).
    - Nếu người dùng đã tự gõ mã đơn trước khi phản hồi gợi ý trở về, hoặc đã đóng/mở lại biểu mẫu tạo đơn, phản hồi cũ đến muộn bị bỏ qua và **không được ghi đè** mã người dùng vừa nhập.
    - Khi mở form tạo mới mà API gợi ý tạm lỗi (`500`), biểu mẫu vẫn mở sạch (xóa mã của lần mở trước), không khóa thao tác nhập tay mã đơn và cho phép bấm nút *Gợi ý mã* để thử lại; mã tự nhập được gửi nguyên vẹn trong `POST /api/orders` và lưu đúng vào cột `orders.order_code` trên PostgreSQL.
- **Điều kiện sau:** Đơn hàng mới ở trạng thái `DRAFT` được lưu đúng `order_code` kèm snapshot dòng hàng và tổng tiền chính xác; `quantity` và `reserved_quantity` không thay đổi.
- **BR liên quan:** `BR-06`, `BR-09`, `BR-10`
- **AC liên quan:**
  - `AC-11.1`: `COORDINATOR` tạo được đơn hàng thủ công ở trạng thái `DRAFT` với đầy đủ thông tin người nhận, số điện thoại, địa chỉ, danh sách sản phẩm, số lượng và đơn giá được phép điều chỉnh trước xác nhận; hệ thống hỗ trợ gợi ý mã `dh-YYYYMMDD-NNN` theo ngày Việt Nam mà không ghi đè mã tự nhập khi phản hồi về muộn hoặc khi API gợi ý lỗi, lưu chính xác mã đã chọn vào DB, tính đúng tổng tiền, lưu snapshot dòng hàng và ghi `AuditLog` (đối chiếu thêm `TC-V2-02` tại `DOC-04`).
  - `AC-11.2`: Việc tạo đơn hàng `DRAFT` hoàn toàn không giữ tồn (`reserved_quantity` không đổi) và không trừ tồn thực tế (`quantity` không đổi).
  - `AC-11.3`: Hệ thống từ chối tạo đơn hàng nếu mã đơn bị trùng, thiếu thông tin bắt buộc, số lượng/giá không hợp lệ, lặp cùng một sản phẩm trên nhiều dòng của đơn hoặc sử dụng sản phẩm đang `inactive`.

### `UC-12` — Nhập đơn hàng từ CSV

- **Mã:** `UC-12`
- **Tên:** Nhập đơn hàng từ CSV
- **Feature sở hữu:** `FEAT-06` — Tiếp nhận đơn hàng
- **Mục tiêu:** Cho phép `COORDINATOR` nhập hàng loạt đơn hàng nháp (`DRAFT`) từ một file CSV theo nguyên tắc nguyên tử (All-or-Nothing) và gắn mã lô để truy vết.
- **Actor:** `COORDINATOR`
- **Điều kiện trước:** Người dùng đăng nhập với vai trò `COORDINATOR`; file CSV nằm trong giới hạn định dạng, dung lượng (`<= 5 MiB`) và số bản ghi (`<= 5.000` dòng logic) của hệ thống.
- **Luồng chính:**
  1. `COORDINATOR` tải file CSV lên hệ thống.
  2. Hệ thống đọc và kiểm tra toàn bộ dữ liệu trong file:
     - Các dòng trong file có **cùng mã đơn hàng** được gom thành nhiều dòng sản phẩm chi tiết của **cùng một đơn hàng** nếu thông tin người nhận, số điện thoại và địa chỉ nhận hàng giữa các dòng đó hoàn toàn thống nhất và không lặp lại cùng một mã sản phẩm trong đơn đó.
     - Kiểm tra cấu trúc cột, sản phẩm tồn tại và đang `active`, số lượng hợp lệ, đồng thời phát hiện **trùng/xung đột mã đơn** khi mã đơn trong file đã tồn tại từ trước trong cơ sở dữ liệu hoặc các dòng mang cùng mã đơn ngay trong file lại khai báo thông tin nhận hàng mâu thuẫn nhau.
  3. Nếu toàn bộ file hợp lệ, hệ thống sinh một mã lô `import_batch_id` duy nhất và tạo tất cả các đơn hàng ở trạng thái `DRAFT` (chưa giữ tồn kho) kèm snapshot và `AuditLog` lô trong cùng một bước không tách rời.
- **Luồng thay thế và ngoại lệ:**
  - *Có bất kỳ lỗi dữ liệu nào trong file (gồm trùng mã đơn đã có trong hệ thống, xung đột thông tin người nhận giữa các dòng cùng mã đơn, lặp sản phẩm trong cùng đơn, sản phẩm `inactive`), vượt giới hạn tài nguyên hoặc lỗi lưu trữ:* Hệ thống hủy bỏ toàn bộ (**không lưu một phần file**) và chỉ rõ dòng khi xác định được lỗi dữ liệu. Lỗi lưu bất ngờ trả 500 theo SPEC-003, không quy lỗi cho một dòng chưa xác định.
- **Điều kiện sau:** Hoặc toàn bộ đơn hàng (bao gồm các đơn nhiều dòng sản phẩm) trong file được tạo ở trạng thái `DRAFT` với cùng `import_batch_id` và không giữ tồn, hoặc cơ sở dữ liệu hoàn toàn không thay đổi.
- **BR liên quan:** `BR-06`, `BR-09`, `BR-10`, `BR-11`
- **AC liên quan:**
  - `AC-12.1`: Khi file CSV hợp lệ toàn bộ (bao gồm cả đơn hàng gồm nhiều dòng sản phẩm có cùng mã đơn và thống nhất thông tin người nhận), hệ thống gom đúng các dòng theo mã đơn để tạo đủ 100% đơn hàng ở trạng thái `DRAFT`, gắn cùng một `import_batch_id` để tra cứu theo lô, chụp đầy đủ snapshot và chưa giữ tồn kho.
  - `AC-12.2`: Khi file CSV sai định dạng/giới hạn hoặc chỉ cần có một lỗi dữ liệu (như mã đơn đã tồn tại trong hệ thống, các dòng cùng mã đơn trong file mâu thuẫn thông tin người nhận, lặp cùng sản phẩm trong một đơn, sản phẩm `inactive`), hệ thống trả chi tiết lỗi cho `COORDINATOR` chỉnh sửa. Lỗi lưu giữa chừng trả lỗi hệ thống. Trong cả hai trường hợp không lưu đơn, dòng hàng hay nhật ký của lô.

---

## `FEAT-07` — Quản lý vòng đời đơn hàng

Cung cấp khả năng tra cứu tiến độ thực hiện đơn hàng xuyên suốt theo từng mặt hàng và quản lý toàn bộ các mốc chuyển đổi vòng đời đơn hàng (cập nhật, xác nhận nguyên tử cùng giữ tồn, hủy trước bàn giao).

### `UC-13` — Tra cứu và theo dõi đơn hàng

- **Mã:** `UC-13`
- **Tên:** Tra cứu và theo dõi đơn hàng
- **Feature sở hữu:** `FEAT-07` — Quản lý vòng đời đơn hàng
- **Mục tiêu:** Cho phép theo dõi danh sách, chi tiết đơn hàng, tiến độ thực hiện theo từng sản phẩm qua mọi khâu và lịch sử thay đổi đơn theo đúng phạm vi quyền.
- **Actor:** `COORDINATOR`, `WAREHOUSE_STAFF`
- **Điều kiện trước:** Người dùng đã đăng nhập với vai trò `COORDINATOR` hoặc `WAREHOUSE_STAFF`.
- **Luồng chính:**
  1. Người dùng tìm kiếm và lọc danh sách đơn hàng theo từ khóa, trạng thái đơn, kết quả thực hiện, hạn giao hoặc mã lô nhập CSV (`import_batch_id`).
  2. Khi mở chi tiết đơn hàng, đối với `COORDINATOR`, hệ thống tổng hợp và hiển thị tiến độ chuẩn theo từng dòng sản phẩm gồm:
     - Số lượng khách đặt.
     - Số lượng đã phân bổ.
     - Số lượng đang soạn và chờ bàn giao.
     - Số lượng đã bàn giao cho đối tác vận chuyển.
     - Số lượng đã giao thành công cho khách.
     - Số lượng còn thiếu (`Số đặt - Số đã giao thành công`).
     - Số lượng đang được xử lý để giao bổ sung.
     - Thông tin hàng hoàn, tình trạng đối soát và lịch sử thay đổi (`AuditLog`) của đơn.
  3. Đối với `WAREHOUSE_STAFF`, hệ thống chỉ cho phép xem các đơn/phần việc liên quan tới kho mình được gán và chỉ hiển thị những trường dữ liệu cần thiết cho nhiệm vụ kho.
- **Luồng thay thế và ngoại lệ:**
  - *`WAREHOUSE_STAFF` truy cập đơn không thuộc kho mình hoặc gọi xem `AuditLog`/thông tin giá trị đơn:* Backend từ chối truy cập.
- **Điều kiện sau:** Không làm thay đổi dữ liệu đơn hàng hay tồn kho.
- **BR liên quan:** `BR-02`, `BR-09`, `BR-23`, `BR-24`
- **AC liên quan:**
  - `AC-13.1`: `COORDINATOR` tìm kiếm, lọc theo trạng thái, kết quả thực hiện, hạn giao và lô nhập CSV và xem được chi tiết tiến độ theo từng sản phẩm (số đặt, đã phân bổ, đang soạn/chờ bàn giao, đã bàn giao, đã giao thành công, còn thiếu, đang giao bổ sung, hàng hoàn/đối soát) cùng lịch sử thay đổi của đơn hàng mà không bị cộng lặp số lượng.
  - `AC-13.2`: `WAREHOUSE_STAFF` chỉ tra cứu được dữ liệu đơn hàng cần thiết thuộc kho mình được phân công, bị ẩn hoàn toàn đơn giá, tổng tiền đơn, thông tin khách hàng ngoài nhiệm vụ và không xem được `AuditLog` quản trị.

### `UC-14` — Quản lý vòng đời đơn hàng

- **Mã:** `UC-14`
- **Tên:** Quản lý vòng đời đơn hàng
- **Feature sở hữu:** `FEAT-07` — Quản lý vòng đời đơn hàng
- **Mục tiêu:** Quản lý thống nhất việc chỉnh sửa đơn hàng, xác nhận đơn hàng gắn liền với phân bổ giữ tồn nguyên tử và hủy đơn hàng trước khi bàn giao đối tác.
- **Actor:** `COORDINATOR`
- **Điều kiện trước:** Đơn hàng đã tồn tại trong hệ thống; người dùng đăng nhập với vai trò `COORDINATOR`.
- **Luồng chính:**
  1. **Cập nhật trước xác nhận (`DRAFT`):** `COORDINATOR` nhập lý do sửa và chỉnh sửa thông tin người nhận, số điện thoại, địa chỉ, hạn giao dự kiến, danh sách sản phẩm (`active`), số lượng và đơn giá; hệ thống tính lại tổng tiền, cập nhật snapshot và ghi `AuditLog` (chưa giữ tồn).
  2. **Xác nhận đơn hàng (`DRAFT → CONFIRMED`):** `COORDINATOR` kiểm tra phương án một kho đáp ứng đủ 100% đơn (từ danh sách tại `UC-15`) và quyết định xác nhận. Hệ thống thực hiện **trong cùng một giao dịch nguyên tử với `UC-16`**: kiểm tra lại tồn khả dụng tại kho được chọn, chuyển đơn sang `CONFIRMED`, khóa cứng snapshot dòng hàng, tạo `Allocation`, giữ đủ tồn (`reserved_quantity` tăng, ghi `RESERVE`), tạo `WarehouseTask` và ghi `AuditLog`.
  3. **Cập nhật sau xác nhận (`CONFIRMED`).** `COORDINATOR` chỉ được sửa số điện thoại và địa chỉ nhận hàng đến trước lần bàn giao thành công đầu tiên của đơn. Hệ thống yêu cầu lý do sửa và `expected_version`, giữ nguyên snapshot dòng hàng và giá trị đơn, tăng phiên bản, ghi `AuditLog`, đồng thời cho phép sửa khi mới có vận đơn nháp hoặc khi đối tác đã từ chối nhận. Vận đơn nháp liên quan tăng phiên bản để buộc điều phối viên tải lại dữ liệu mới trước khi bàn giao.
  4. **Hủy đơn hàng (`→ CANCELLED`):** Khi chưa có bất kỳ lô hàng nào của đơn được bàn giao thành công (`HANDED_OVER`), `COORDINATOR` nhập lý do hủy đơn; hệ thống thực hiện đồng bộ việc chuyển đơn sang `CANCELLED`, hủy toàn bộ nhiệm vụ kho, phân bổ và vận đơn chưa bàn giao liên quan, giải phóng lượng tồn đang giữ (`reserved_quantity` giảm, ghi `RELEASE`, **không cộng thêm `quantity` thực tế**) và ghi `AuditLog`.
- **Luồng thay thế và ngoại lệ:**
  - *Kho được chọn không đáp ứng đủ 100% hoặc xảy ra lỗi khi xác nhận:* Toàn bộ thao tác hủy bỏ, đơn hàng giữ nguyên trạng thái `DRAFT`, không tồn tại đơn `CONFIRMED` chưa giữ đủ tồn.
  - *Cố sửa sản phẩm/số lượng/đơn giá sau xác nhận, hoặc sửa địa chỉ/số điện thoại sau mốc cam kết vận chuyển:* Hệ thống từ chối.
  - *Cố hủy toàn bộ đơn sau khi đã có lô hàng bàn giao thành công (`HANDED_OVER`), hoặc đơn đã kết thúc:* Hệ thống từ chối hủy theo luồng thông thường; `COORDINATOR` phải xử lý qua đối soát, giao bổ sung (`UC-24`) hoặc đóng đơn giao thiếu (`UC-25`).
- **Điều kiện sau:** Trạng thái đơn hàng, snapshot, phân bổ, nhiệm vụ kho, vận đơn, tồn giữ và `AuditLog` luôn nhất quán ở mọi chặng vòng đời.
- **BR liên quan:** `BR-06`, `BR-09`, `BR-10`, `BR-13`, `BR-14`, `BR-16`
- **AC liên quan:**
  - `AC-14.1`: Khi đơn ở trạng thái `DRAFT`, `COORDINATOR` sửa được thông tin đơn, sản phẩm, số lượng và đơn giá mà chưa làm phát sinh giữ tồn kho.
  - `AC-14.2`: Khi xác nhận đơn hàng, hệ thống bắt buộc kiểm tra và thực hiện đồng thời cùng `UC-16` việc chuyển đơn sang `CONFIRMED`, giữ đủ 100% tồn tại một kho, tạo `Allocation`, tạo `WarehouseTask`, ghi `RESERVE` và `AuditLog`; nếu bất kỳ bước nào lỗi thì hủy bỏ toàn bộ về `DRAFT`.
  - `AC-14.3`: Khóa tên người nhận, hạn giao, sản phẩm, số lượng và đơn giá khi xác nhận. Chỉ `COORDINATOR` được sửa số điện thoại và địa chỉ không rỗng trước lần bàn giao thành công đầu tiên, kể cả khi đã có vận đơn nháp hoặc đối tác từng từ chối nhận; sau mốc đó hệ thống từ chối cập nhật. Người sửa nhập lý do. Mọi lần sửa thành công kiểm tra `expected_version`, tăng phiên bản đơn và vận đơn nháp liên quan, ghi `AuditLog`.
  - `AC-14.4`: Khi hủy đơn hàng trước khi có bất kỳ lô nào bàn giao thành công, hệ thống hủy nguyên tử đơn hàng cùng các nhiệm vụ, phân bổ và vận đơn chưa bàn giao liên quan, giải phóng đúng lượng `reserved_quantity` (`RELEASE`), không cộng tăng `quantity` thực tế và lưu lý do vào `AuditLog`.
  - `AC-14.5`: Nếu đơn hàng đã có ít nhất một lô bàn giao thành công cho đối tác vận chuyển (`HANDED_OVER`), hệ thống từ chối hủy toàn bộ đơn theo luồng hủy thông thường.

---

## `FEAT-08` — Đánh giá khả năng đáp ứng

Đánh giá chỉ đọc khả năng đáp ứng 100% đơn hàng của từng kho đang hoạt động để `COORDINATOR` tự chọn trước khi xác nhận/phân bổ.

### `UC-15` — Kiểm tra kho đủ hàng cho đơn

- **Mã:** `UC-15`
- **Tên:** Kiểm tra kho đủ hàng cho đơn
- **Feature sở hữu:** `FEAT-08` — Đánh giá khả năng đáp ứng
- **Mục tiêu:** Kiểm tra tồn khả dụng trên các kho đang hoạt động và hiển thị các kho có khả năng đáp ứng trọn vẹn 100% đơn hàng mà không tạo bất kỳ cam kết dữ liệu nào.
- **Actor:** `COORDINATOR`
- **Điều kiện trước:** Đơn hàng tồn tại và có danh sách dòng sản phẩm; người dùng đăng nhập với vai trò `COORDINATOR`.
- **Luồng chính:**
  1. `COORDINATOR` yêu cầu đánh giá khả năng đáp ứng cho đơn hàng.
  2. Hệ thống kiểm tra tất cả các kho đang hoạt động (`active = true`), đối chiếu nhu cầu từng dòng sản phẩm của đơn với `available_quantity` tại mỗi kho để phân loại từng dòng và từng kho thành `ENOUGH`, `SHORTAGE` hoặc `UNKNOWN`.
  3. Hệ thống hiển thị các kho đáp ứng đủ **100% mọi dòng sản phẩm của đơn (`ENOUGH`)** cùng bảng chi tiết khả năng đáp ứng để `COORDINATOR` tự chọn tại `UC-14` / `UC-16`. Không tính hoặc xếp hạng khoảng cách.
- **Luồng thay thế và ngoại lệ:**
  - *Không có kho đơn lẻ nào đáp ứng đủ 100% đơn hàng (kể cả khi tổng tồn nhiều kho cộng lại đủ hàng):* Hệ thống **không tự động chia đơn ban đầu qua nhiều kho**, thông báo rõ đơn chưa đủ điều kiện xác nhận và hiển thị chi tiết mặt hàng/số lượng thiếu hoặc `UNKNOWN` để `COORDINATOR` rà soát hoặc trao đổi lại với khách hàng.
- **Điều kiện sau:** Tuyệt đối không tạo `Allocation`, không tạo `WarehouseTask`, không giữ tồn, không trừ tồn và không thay đổi trạng thái đơn hàng.
- **BR liên quan:** `BR-06`, `BR-07`, `BR-12`
- **AC liên quan:**
  - `AC-15.1`: Hệ thống chỉ đánh giá trên các kho đang `active`, phân biệt đúng `ENOUGH`, `SHORTAGE` và `UNKNOWN` theo tồn khả dụng của từng dòng sản phẩm và hoàn toàn không tạo phân bổ, nhiệm vụ kho, giữ/trừ tồn hay đổi trạng thái đơn.
  - `AC-15.2`: Điều phối viên chọn một kho đang hoạt động đủ toàn bộ đơn. Không yêu cầu tọa độ hay xếp theo khoảng cách.
  - `AC-15.3`: Khi không có kho đơn lẻ nào đáp ứng đủ 100% đơn hàng (dù tổng tồn trên toàn hệ thống lớn hơn số đặt), hệ thống không tự động chia đơn qua nhiều kho, thông báo chưa đủ điều kiện xác nhận và hiển thị chi tiết phần hàng thiếu.

---

# CỤM 4 — PHÂN BỔ VÀ THỰC THI TÁC VỤ KHO

## `FEAT-09` — Phân bổ và giữ tồn

Thực hiện quyết định phân bổ chính thức đơn hàng vào kho, cam kết giữ tồn kho nguyên tử và cho phép phân bổ lại an toàn trước khi bàn giao cho đối tác vận chuyển.

### `UC-16` — Phân bổ đơn hàng và giữ tồn

- **Mã:** `UC-16`
- **Tên:** Phân bổ đơn hàng và giữ tồn
- **Feature sở hữu:** `FEAT-09` — Phân bổ và giữ tồn
- **Mục tiêu:** Thực thi việc giữ tồn kho và tạo lô phân bổ cùng nhiệm vụ kho cho đơn hàng (khi xác nhận lần đầu, khi phân bổ lại trước bàn giao, hoặc khi được `UC-24` tái sử dụng cho lô giao bổ sung).
- **Actor:** `COORDINATOR`
- **Điều kiện trước:** Người dùng đăng nhập với vai trò `COORDINATOR` và thuộc một trong ba tình huống hợp lệ:
  1. *Phân bổ ban đầu:* Đơn hàng đang ở `DRAFT` và đã xem danh sách kho đủ hàng từ `UC-15`.
  2. *Phân bổ lại trước bàn giao:* Lô phân bổ hiện tại của đơn đang giữ tồn và chưa được bàn giao thành công (`HANDED_OVER`).
  3. *Phân bổ giao bổ sung (do `UC-24` tái sử dụng):* Đơn hàng đã `CONFIRMED`, phát sinh giao thiếu/thất bại ở lô trước, chưa kết thúc và đã xác định được lượng còn thiếu hợp lệ tại `UC-24`.
- **Luồng chính:**
  1. **Nhánh 1 — Phân bổ ban đầu (thực hiện không tách rời cùng xác nhận đơn tại `UC-14`):**
     - `COORDINATOR` tự chọn một kho `active` đáp ứng đủ **100% từng sản phẩm trong toàn bộ đơn** (không lưu phương án phân bổ nháp riêng).
     - Hệ thống kiểm tra lại tồn khả dụng tại thời điểm thực thi, chuyển đơn sang `CONFIRMED`, tạo `Allocation`, tăng `reserved_quantity` đủ 100% đơn, tạo `WarehouseTask`, ghi biến động `RESERVE` và `AuditLog` (chưa trừ tồn thực tế `quantity`).
  2. **Nhánh 2 — Phân bổ lại (trước khi lô hàng được bàn giao thành công `HANDED_OVER`):**
     - `COORDINATOR` chọn phương án kho `active` mới đáp ứng đủ lượng hàng của lô kèm lý do phân bổ lại.
     - Hệ thống kiểm tra khả năng đáp ứng của kho mới (nếu có sử dụng lại tồn đang giữ của chính đơn hàng đó thì tính đúng lượng giữ hiện có để không giữ trùng hoặc từ chối nhầm), giữ đủ hàng ở kho mới, giải phóng tồn giữ của phương án cũ (`RELEASE`), cập nhật phân bổ và nhiệm vụ kho tương ứng, xử lý vận đơn chưa bàn giao không còn phù hợp thông qua `UC-20` và lưu `RESERVE` + `AuditLog`.
  3. **Nhánh 3 — Phân bổ giao bổ sung (được `UC-24` tái sử dụng cho phần thiếu hợp lệ):**
     - Không áp dụng lại quy tắc phải đủ 100% toàn đơn ban đầu, mà chỉ kiểm tra số lượng yêu cầu không vượt trần `Số có thể phân bổ bổ sung` từ `UC-24` và kho được chọn đang `active` có đủ tồn khả dụng cho lượng bổ sung đó.
     - Hệ thống giữ tồn (`RESERVE`), tạo `Allocation` bổ sung, tạo `WarehouseTask` mới và ghi `AuditLog` để lô bổ sung đi tiếp chu trình chuẩn `UC-18 → UC-19 → UC-20 → UC-21`.
- **Luồng thay thế và ngoại lệ:**
  - *Tranh chấp tồn khả dụng tại thời điểm thực thi, vượt trần giao bổ sung hoặc kho được chọn `inactive`:* Thao tác bị từ chối; với phân bổ ban đầu thì đơn giữ nguyên `DRAFT`, với phân bổ lại thì **bảo toàn toàn bộ phương án phân bổ và lượng tồn giữ cũ**, với giao bổ sung thì không phát sinh lô mới.
  - *Lô hàng đã được bàn giao thành công (`HANDED_OVER`):* Nghiêm cấm phân bổ lại dữ liệu hàng đã bàn giao; mọi thiếu hụt phát sinh sau bàn giao được xử lý qua `UC-24`.
  - *Khách dừng nhận một lô giao bổ sung chưa bàn giao:* `COORDINATOR` gọi `POST /api/reconciliation/orders/:id/supplements/:allocationId/cancel` kèm lý do. Hệ thống hủy riêng lô bổ sung, nhiệm vụ và vận đơn nháp liên quan, đồng thời giải phóng `reserved_quantity` bằng đúng một `RELEASE`. Không hủy đơn gốc hoặc thay đổi phần đã giao.
  - *Luồng tương thích lịch sử (`NFR-10`) — Giữ hàng cho đơn `CONFIRMED` chưa có phân bổ (dữ liệu nâng cấp trước Sprint 3):*
    - **Phân biệt với Nhánh 1 và Nhánh 2:** Đơn tạo mới trong Sprint 3 không bao giờ rơi vào trạng thái `CONFIRMED` mà thiếu phân bổ (vì `POST /api/orders/:id/confirm` luôn giữ hàng nguyên tử ở Nhánh 1); đổi kho cho đơn đã có phân bổ dùng `POST /api/orders/:id/reallocate` (Nhánh 2). Luồng tương thích này **chỉ kích hoạt** cho đơn `CONFIRMED` kế thừa từ cơ sở dữ liệu Sprint 1–2 chưa có `Allocation` (`allocations.length === 0`).
    - **Vai trò, điều kiện & thực thi:** Chỉ `COORDINATOR` thực hiện qua thẻ **"Giữ hàng cho đơn lịch sử"** trên màn hình `/fulfillment` (gọi `POST /api/fulfillment/orders/:id/approve`; `WAREHOUSE_STAFF` và `ADMIN` bị chặn `403`). Giao diện chỉ cho chọn các kho `active` đáp ứng đủ 100% (`ENOUGH`). Backend khóa dòng đơn hàng, kiểm tra đơn ở trạng thái `CONFIRMED` (`409 ORDER_STATE_CONFLICT`), chưa từng có phân bổ (`409 ORDER_ALREADY_ALLOCATED` — chống duyệt lặp), tất cả dòng thuộc đúng **một kho duy nhất** (`409 SINGLE_WAREHOUSE_REQUIRED`), khớp chính xác 100% các dòng và số lượng đặt (`409 ALLOCATION_COVERAGE_MISMATCH`), sau đó tái sử dụng `reserveOrderAllocation` để tạo 1 `Allocation(HELD)` + 1 `WarehouseTask(PENDING)`, tăng `reserved_quantity` (không đổi `quantity`), ghi `InventoryMovement(RESERVE)` với lý do `"Duyệt phân bổ đơn hàng xác nhận lịch sử"` và ghi `AuditLog(ALLOCATION_RESERVED)`. Kiểm chứng chi tiết xem `TC-V2-03` tại `DOC-04`.
- **Điều kiện sau:** Lượng tồn đang giữ (`reserved_quantity`), `Allocation`, `WarehouseTask` và `InventoryMovement` (`RESERVE` / `RELEASE`) hoàn toàn khớp nhau; tồn thực tế (`quantity`) chưa bị trừ.
- **BR liên quan:** `BR-06`, `BR-07`, `BR-09`, `BR-12`, `BR-13`, `BR-15`, `BR-23`
- **AC liên quan:**
  - `AC-16.1`: Phân bổ ban đầu chỉ chấp nhận một kho `active` đáp ứng đủ 100% số lượng từng sản phẩm của đơn (do `COORDINATOR` chọn tại `UC-15`), thực hiện giữ tồn (`RESERVE`), tạo `Allocation`, tạo `WarehouseTask` và xác nhận đơn trong cùng giao dịch mà chưa trừ tồn thực tế.
  - `AC-16.2`: Khi hai đơn hàng cùng xác nhận/phân bổ đồng thời tranh chấp lượng tồn khả dụng cuối cùng tại một kho, hệ thống bảo đảm chỉ đơn còn đủ 100% tồn khả dụng được giữ hàng, không bao giờ giữ vượt tồn thực tế hoặc giữ tồn hai lần cho cùng một đơn.
  - `AC-16.3`: Trước khi lô hàng được bàn giao thành công, `COORDINATOR` phân bổ lại được sang kho `active` đủ hàng trong một giao dịch nguyên tử (tính đúng lượng giữ hiện có nếu tái sử dụng tồn giữ của chính đơn), giữ hàng mới, giải phóng tồn giữ cũ, cập nhật nhiệm vụ/vận đơn chưa bàn giao liên quan và lưu lý do vào lịch sử.
  - `AC-16.4`: Nếu phân bổ lại thất bại, giữ nguyên phương án cũ. Khi khách dừng nhận, chỉ hủy lô bổ sung chưa bàn giao, ghi lý do, hủy nhiệm vụ và vận đơn nháp của lô, giải phóng đúng lượng đã giữ một lần. Không hủy đơn gốc.

---

## `FEAT-10` — Quản lý nhân sự và tác vụ kho

Phân định rõ trách nhiệm quản lý biên chế nhân sự theo kho (`UC-17`), điều phối và gỡ vướng nhiệm vụ kho (`UC-18`) và tác nghiệp chuẩn bị hàng tới mốc sẵn sàng bàn giao (`UC-19`).

### `UC-17` — Quản lý nhân sự theo kho

- **Mã:** `UC-17`
- **Tên:** Quản lý nhân sự theo kho
- **Feature sở hữu:** `FEAT-10` — Quản lý nhân sự và tác vụ kho
- **Mục tiêu:** Cho phép `COORDINATOR` quản lý việc phân bổ nhân viên kho (`WAREHOUSE_STAFF`) vào từng kho hàng độc lập với việc giao từng nhiệm vụ cụ thể.
- **Actor:** `COORDINATOR`
- **Điều kiện trước:** Người dùng đăng nhập với vai trò `COORDINATOR`; tài khoản `WAREHOUSE_STAFF` đã được `ADMIN` tạo tại `UC-03`.
- **Luồng chính:**
  1. `COORDINATOR` tra cứu danh sách nhân viên kho và kho hàng hiện tại của từng người.
  2. `COORDINATOR` thực hiện gán nhân viên vào một kho đang hoạt động (`active = true`), chuyển nhân viên sang một kho `active` khác, hoặc gỡ nhân viên khỏi kho hiện tại.
  3. Hệ thống kiểm tra điều kiện không còn nhiệm vụ mở, cập nhật phạm vi kho của nhân viên và ghi `AuditLog`.
- **Luồng thay thế và ngoại lệ:**
  - *Nhân viên đang còn nhiệm vụ kho chưa hoàn tất hoặc chưa được chuyển giao:* Hệ thống từ chối chuyển kho hoặc gỡ nhân viên khỏi kho hiện tại.
  - *Gán hoặc chuyển nhân viên vào kho đang `inactive`:* Hệ thống từ chối dùng kho `inactive` làm điểm phân công nhân sự mới (nhưng không làm mất khả năng hoàn thành và đối soát nghiệp vụ cũ đã phát sinh tại kho `inactive`).
- **Điều kiện sau:** Mỗi `WAREHOUSE_STAFF` thuộc tối đa một kho tại một thời điểm; `UC-17` không thay đổi thông tin tài khoản, mật khẩu hay vai trò.
- **BR liên quan:** `BR-06`, `BR-09`, `BR-17`
- **AC liên quan:**
  - `AC-17.1`: `COORDINATOR` tra cứu và thực hiện gán, chuyển hoặc gỡ kho cho `WAREHOUSE_STAFF` sao cho mỗi nhân viên thuộc tối đa một kho tại một thời điểm, không cho phép gán mới vào kho `inactive` và ghi nhận `AuditLog`.
  - `AC-17.2`: Hệ thống từ chối chuyển kho hoặc gỡ nhân viên khỏi kho nếu nhân viên đó vẫn còn nhiệm vụ kho đang mở chưa được hoàn thành hoặc chuyển giao sang người khác.

### `UC-18` — Điều phối nhiệm vụ kho

- **Mã:** `UC-18`
- **Tên:** Điều phối nhiệm vụ kho
- **Feature sở hữu:** `FEAT-10` — Quản lý nhân sự và tác vụ kho
- **Mục tiêu:** Cho phép `COORDINATOR` phân công, chuyển giao nhiệm vụ soạn hàng và rà soát giải quyết các nhiệm vụ kho gặp vướng mắc (`BLOCKED`).
- **Actor:** `COORDINATOR`
- **Điều kiện trước:** Đã có nhiệm vụ kho (`WarehouseTask`) sinh ra từ `UC-16`; người dùng đăng nhập với vai trò `COORDINATOR`.
- **Luồng chính:**
  1. `COORDINATOR` tra cứu danh sách và tiến độ các nhiệm vụ kho.
  2. **Phân công nhiệm vụ:** `COORDINATOR` gán nhiệm vụ cho một `WAREHOUSE_STAFF` đang hoạt động (`active = true`) thuộc đúng kho của nhiệm vụ (`PENDING → ASSIGNED`) và ghi lịch sử phân công.
  3. **Chuyển giao nhiệm vụ:** Khi nhân viên đang giữ nhiệm vụ mở bị khóa tài khoản hoặc không thể tiếp tục, `COORDINATOR` chuyển giao nhiệm vụ kèm lý do sang một nhân viên đang hoạt động khác thuộc cùng kho mà không làm thay đổi lượng tồn đang giữ (`reserved_quantity`), đồng thời ghi lịch sử chuyển giao.
  4. **Rà soát nhiệm vụ bị vướng mắc (`BLOCKED`):** Khi nhân viên kho báo thiếu hàng hoặc sai lệch, `COORDINATOR` rà soát thực tế:
     - Nếu tìm được đủ hàng tại kho: cho phép mở khóa để nhân viên tiếp tục thực hiện nhiệm vụ kèm lý do giải quyết.
     - Nếu thực tế kho thiếu hàng: `COORDINATOR` xử lý thông qua phân bổ lại (`UC-16`), thống nhất/hủy đơn với khách hàng (`UC-14`) và điều chỉnh tồn kho (`UC-09`). Nếu chưa xử lý xong, nhiệm vụ tiếp tục giữ trạng thái `BLOCKED`.
- **API chuyển giao:** `PATCH /api/fulfillment/tasks/:id` với `{action:"transfer",assignee_id,reason}` chỉ dành cho `COORDINATOR`. Chỉ nhiệm vụ đang mở và đã có người phụ trách mới được chuyển giao; nhân viên nhận phải đang hoạt động và thuộc cùng kho. Nhiệm vụ giữ nguyên trạng thái và lượng tồn giữ; lý do cùng người giao/người nhận được ghi vào `AuditLog`.
- **Luồng thay thế và ngoại lệ:**
  - *Phân công/chuyển giao cho nhân viên khác kho, nhân viên bị khóa (`inactive`) hoặc chuyển giao nhiệm vụ đã kết thúc:* Hệ thống từ chối.
- **Điều kiện sau:** Nhiệm vụ kho có người phụ trách hợp lệ đúng kho và đầy đủ lịch sử phân công/chuyển giao; `reserved_quantity` và `quantity` không bị thay đổi bởi thao tác phân công hay chuyển giao.
- **BR liên quan:** `BR-03`, `BR-09`, `BR-17`
- **AC liên quan:**
  - `AC-18.1`: `COORDINATOR` chỉ phân công được nhiệm vụ kho cho `WAREHOUSE_STAFF` đang hoạt động và thuộc đúng kho của nhiệm vụ; mọi yêu cầu gán nhân viên khác kho hoặc tài khoản `inactive` đều bị từ chối.
  - `AC-18.2`: Khi nhân viên đang giữ nhiệm vụ mở bị khóa tài khoản hoặc không thể tiếp tục, `COORDINATOR` chọn nhân viên khác đang hoạt động cùng kho và nhập lý do. Hệ thống giữ nguyên trạng thái và `reserved_quantity`, ghi người cũ, người mới, người thao tác và lý do. Từ chối phân công lại bằng `assign` hoặc chuyển giao nhiệm vụ đã kết thúc.
  - `AC-18.3`: Đối với nhiệm vụ đang ở trạng thái `BLOCKED`, `COORDINATOR` rà soát và cho phép tiếp tục nhiệm vụ kèm lý do khi đã có đủ hàng, hoặc giữ nguyên trạng thái `BLOCKED` cho tới khi xử lý xong bằng các nghiệp vụ phân bổ lại/đơn hàng/tồn kho.

### `UC-19` — Soạn hàng và chuẩn bị bàn giao

- **Mã:** `UC-19`
- **Tên:** Soạn hàng và chuẩn bị bàn giao
- **Feature sở hữu:** `FEAT-10` — Quản lý nhân sự và tác vụ kho
- **Mục tiêu:** Cho phép `WAREHOUSE_STAFF` thực hiện soạn hàng, kiểm đếm, đóng gói và xác nhận lô hàng đã sẵn sàng bàn giao (`READY`) mà không trừ tồn kho thực tế trước khi đối tác nhận hàng.
- **Actor:** `WAREHOUSE_STAFF`
- **Điều kiện trước:** Nhiệm vụ kho thuộc kho của nhân viên và đã được phân công cho chính nhân viên đó tại `UC-18`.
- **Luồng chính:**
  1. `WAREHOUSE_STAFF` xem danh sách nhiệm vụ thuộc kho mình và mở nhiệm vụ được giao cho mình (`ASSIGNED`).
  2. Nhân viên tiếp nhận bắt đầu thực hiện nhiệm vụ (`ASSIGNED → IN_PROGRESS`), tiến hành soạn hàng, kiểm đếm số lượng từng dòng sản phẩm và đóng gói kiện hàng.
  3. Khi đã chuẩn bị đủ 100% số lượng của lô hàng, nhân viên xác nhận hoàn tất chuẩn bị để chuyển nhiệm vụ sang trạng thái sẵn sàng bàn giao (`IN_PROGRESS → READY`).
- **Luồng thay thế và ngoại lệ:**
  - *Phát hiện thiếu hàng, hư hỏng hoặc sai lệch thực tế khi soạn/kiểm đếm:* Nhân viên không được xác nhận `READY`, mà ghi nhận báo cáo sai lệch kèm lý do để chuyển nhiệm vụ sang `BLOCKED` chờ `COORDINATOR` rà soát tại `UC-18`.
  - *Nhân viên thao tác trên nhiệm vụ chưa giao cho mình hoặc thuộc kho khác:* Hệ thống chặn truy cập.
- **Điều kiện sau:** Nhiệm vụ đạt trạng thái `READY` (hàng đã đóng gói xong và vẫn thuộc trách nhiệm giữ hàng của kho); **tồn thực tế (`quantity`) không bị trừ** và tồn đang giữ (`reserved_quantity`) tiếp tục được giữ nguyên cho tới khi `UC-21` bàn giao thành công.
- **BR liên quan:** `BR-02`, `BR-06`, `BR-18`
- **AC liên quan:**
  - `AC-19.1`: `WAREHOUSE_STAFF` chỉ xem được nhiệm vụ thuộc kho mình và chỉ được chuyển trạng thái thực hiện (`ASSIGNED → IN_PROGRESS → READY`) trên đúng nhiệm vụ được giao cho chính mình.
  - `AC-19.2`: Khi phát hiện thiếu hàng hoặc sai lệch chưa đủ số lượng chuẩn bị, `WAREHOUSE_STAFF` không được xác nhận `READY` mà báo cáo sai lệch kèm lý do để chuyển nhiệm vụ sang `BLOCKED`.
  - `AC-19.3`: Các thao tác bắt đầu soạn hàng, kiểm đếm, báo `BLOCKED` và xác nhận `READY` hoàn toàn không trừ tồn kho thực tế (`quantity` giữ nguyên) và tiếp tục giữ nguyên `reserved_quantity`; nhiệm vụ chỉ được ghi nhận hoàn tất bàn giao khi `UC-21` thành công.

---

# CỤM 5 — ĐIỀU PHỐI VẬN ĐƠN VÀ VẬN CHUYỂN

## `FEAT-11` — Quản lý vận đơn và bàn giao

Quản lý vận đơn giả lập theo từng lô phân bổ và kiểm soát mốc bàn giao nguyên lô 100% cho đối tác vận chuyển — mốc duy nhất trong toàn hệ thống chuyển giao trách nhiệm giữ hàng và thực hiện trừ tồn thực tế (`DEDUCT`).

### `UC-20` — Lập và quản lý vận đơn

- **Mã:** `UC-20`
- **Tên:** Lập và quản lý vận đơn
- **Feature sở hữu:** `FEAT-11` — Quản lý vận đơn và bàn giao
- **Mục tiêu:** Cho phép `COORDINATOR` tạo, tra cứu, điều chỉnh hoặc hủy vận đơn giả lập cho các lô phân bổ hợp lệ trước khi bàn giao cho đối tác vận chuyển.
- **Actor:** `COORDINATOR`
- **Điều kiện trước:** Đã có lô phân bổ (`Allocation`) hợp lệ, chưa hủy và chưa bàn giao; có ít nhất một đối tác vận chuyển đang hoạt động (`active = true`).
- **Luồng chính:**
  1. `COORDINATOR` tra cứu các lô hàng đã phân bổ hợp lệ đang chờ lập vận đơn (vận đơn có thể được chuẩn bị trước khi nhiệm vụ kho đạt `READY`).
  2. `COORDINATOR` chọn một đối tác vận chuyển đang `active` (cùng ghi chú hoặc mốc hạn bàn giao theo dõi tiến độ nếu có) để tạo vận đơn giả lập; hệ thống kiểm tra chống tạo trùng, sinh mã vận đơn duy nhất và lưu vận đơn kèm `AuditLog`.
  3. `COORDINATOR` tra cứu danh sách và chi tiết vận đơn.
  4. Khi vận đơn chưa bàn giao, `COORDINATOR` có thể điều chỉnh thông tin (ví dụ đổi sang đối tác `active` khác) hoặc hủy vận đơn kèm lý do và lưu `AuditLog`.
- **Luồng thay thế và ngoại lệ:**
  - *Lô hàng đã có một vận đơn chưa bị hủy, lô đã hủy/đã bàn giao hoặc chọn đối tác `inactive`:* Hệ thống từ chối tạo hoặc đổi sang đối tác đó.
  - *Sửa hoặc hủy vận đơn đã `HANDED_OVER`:* Hệ thống từ chối hoàn toàn.
  - *Hủy vận đơn để đổi đối tác khác:* Việc hủy vận đơn không hủy đơn hàng và không giải phóng tồn đang giữ (`reserved_quantity` vẫn tiếp tục được giữ cho lô phân bổ của đơn).
- **Điều kiện sau:** Mỗi lô phân bổ có tối đa một vận đơn chưa bị hủy; cả `quantity` và `reserved_quantity` đều không thay đổi khi tạo, sửa hoặc hủy vận đơn.
- **BR liên quan:** `BR-04`, `BR-09`, `BR-19`
- **AC liên quan:**
  - `AC-20.1`: `COORDINATOR` lập được vận đơn giả lập có mã duy nhất với đối tác đang `active` cho lô phân bổ hợp lệ chưa hủy và chưa bàn giao (kể cả khi nhiệm vụ kho chưa đạt `READY`, không yêu cầu trạng thái xuất kho trừ tồn trước đó).
  - `AC-20.2`: Mỗi lô phân bổ chỉ có tối đa một vận đơn chưa bị hủy tại một thời điểm; các yêu cầu tạo trùng vận đơn cho cùng lô hoặc chọn đối tác `inactive` đều bị từ chối.
  - `AC-20.3`: Khi vận đơn chưa bàn giao, `COORDINATOR` điều chỉnh (đổi đối tác `active`, cập nhật thông tin theo dõi) hoặc hủy được vận đơn; mọi thao tác tạo, sửa và hủy vận đơn đều không cộng/trừ `quantity` và không giải phóng nhầm `reserved_quantity` đang giữ cho đơn.
  - `AC-20.4`: Hệ thống chặn mọi thao tác sửa hoặc hủy đối với vận đơn đã được xác nhận bàn giao (`HANDED_OVER`).

### `UC-21` — Xác nhận bàn giao đối tác

- **Mã:** `UC-21`
- **Tên:** Xác nhận bàn giao đối tác
- **Feature sở hữu:** `FEAT-11` — Quản lý vận đơn và bàn giao
- **Mục tiêu:** Ghi nhận việc đối tác vận chuyển thực nhận đủ 100% nguyên lô hàng đã chuẩn bị xong (`READY`), đồng thời thực hiện nguyên tử việc chuyển giao trách nhiệm giữ hàng và trừ tồn kho thực tế (`DEDUCT`).
- **Actor:** `COORDINATOR`
- **Điều kiện trước:** Đơn hàng và lô phân bổ còn hiệu lực; nhiệm vụ kho của lô đã đạt trạng thái `READY`; lô đã có vận đơn hợp lệ chưa bàn giao; đối tác vận chuyển của vận đơn đang `active = true`.
- **Luồng chính:**
  1. Tại thời điểm bàn giao, `COORDINATOR` đối chiếu số lượng đối tác thực nhận trên từng dòng sản phẩm của lô và thông tin chứng từ bàn giao.
  2. Hệ thống kiểm tra đủ điều kiện bàn giao: đơn và phân bổ còn hiệu lực, nhiệm vụ kho đã `READY`, vận đơn hợp lệ chưa bàn giao, đối tác đang `active` và số lượng thực nhận khớp **100% số lượng từng dòng của lô**.
  3. Trong cùng một giao dịch nguyên tử, hệ thống thực hiện:
     - Xác nhận đối tác đã nhận hàng và chuyển trạng thái vận đơn sang `HANDED_OVER`.
     - Cập nhật trạng thái hoàn tất bàn giao cho lô phân bổ và nhiệm vụ kho tương ứng.
     - Giảm tồn thực tế (`quantity`) đúng bằng số lượng bàn giao.
     - Giảm tồn đang giữ (`reserved_quantity`) đúng bằng số lượng bàn giao.
     - Ghi bản ghi `InventoryMovement` loại `DEDUCT`.
     - Lưu thời điểm bàn giao, thông tin đối soát và `AuditLog`.
- **Luồng thay thế và ngoại lệ:**
  - *Bàn giao thất bại do đối tác từ chối tiếp nhận (kiện hàng tại kho vẫn đủ 100% số lượng `READY`):* Hệ thống ghi nhận lý do từ chối, **không chuyển vận đơn sang `HANDED_OVER`**, **không trừ `quantity` thực tế**, giữ nguyên `reserved_quantity` và trạng thái `READY` để `COORDINATOR` hẹn bàn giao lại hoặc đổi sang đối tác khác / hủy vận đơn qua `UC-20` (hoặc hủy đơn `UC-14` / phân bổ lại `UC-16` nếu dừng thực hiện).
  - *Bàn giao thất bại do kiểm đếm phát hiện hàng thực tế bị thiếu hoặc sai lệch số lượng:* Hệ thống không chuyển vận đơn sang `HANDED_OVER`, không trừ `quantity` và giữ nguyên `reserved_quantity`; đồng thời chuyển nhiệm vụ kho về trạng thái `BLOCKED` kèm lý do sai lệch để `COORDINATOR` rà soát kiểm tra lại tại kho thông qua `UC-18` (bù đủ hàng để xác nhận lại `READY`, hoặc xử lý qua `UC-16`/`UC-14`/`UC-09`; nếu đưa hàng đã đóng gói trở lại kệ lưu trữ thì chỉ là thao tác vật lý tại kho, không phát sinh nghiệp vụ thu hồi hay `RETURN`).
  - *Hàng chưa `READY`, đối tác đã chuyển sang `inactive`, yêu cầu bàn giao trùng lặp đồng thời hoặc lỗi giữa chừng:* Hệ thống từ chối và hủy bỏ toàn bộ thay đổi dở dang, tuyệt đối không để xảy ra trừ tồn hai lần hoặc lệch giữa trạng thái vận đơn với số dư tồn kho.
- **Điều kiện sau:** Khi bàn giao thành công, trách nhiệm giữ hàng chuyển sang đối tác vận chuyển, `quantity` và `reserved_quantity` cùng giảm đúng một lần (`DEDUCT`); khi bàn giao thất bại, số dư tồn được bảo toàn nguyên vẹn và nhiệm vụ được giữ ở `READY` hoặc chuyển sang `BLOCKED` tùy nguyên nhân thực tế.
- **BR liên quan:** `BR-04`, `BR-06`, `BR-07`, `BR-09`, `BR-18`, `BR-20`
- **AC liên quan:**
  - `AC-21.1`: Hệ thống từ chối xác nhận bàn giao nếu nhiệm vụ kho chưa đạt trạng thái `READY`, vận đơn không hợp lệ hoặc đối tác vận chuyển đang ở trạng thái `inactive`.
  - `AC-21.2`: Khi bàn giao không thành công, hệ thống không chuyển sang `HANDED_OVER`, không trừ tồn thực tế (`quantity`) và không giải phóng nhầm `reserved_quantity`; phân biệt rõ trường hợp đối tác từ chối nhận khi hàng vẫn đủ `READY` (cho phép đổi đối tác/bàn giao lại) với trường hợp kiểm đếm phát hiện thiếu/sai lệch hàng thực tế (chuyển nhiệm vụ về `BLOCKED` để rà soát qua `UC-18`, không có nghiệp vụ thu hồi riêng).
  - `AC-21.3`: Khi đối tác `active` nhận đủ 100% số lượng mọi dòng của lô đã `READY` (kể cả khi kho hoặc sản phẩm đã chuyển sang `inactive` sau lúc phân bổ hợp lệ), hệ thống thực hiện nguyên tử việc chuyển vận đơn sang `HANDED_OVER`, hoàn tất phân bổ/nhiệm vụ, giảm đồng thời `quantity` và `reserved_quantity`, ghi `DEDUCT` và `AuditLog`.
  - `AC-21.4`: Khi có hai yêu cầu xác nhận bàn giao đồng thời trên cùng vận đơn, cạnh tranh với hủy đơn/phân bổ lại, hoặc xảy ra lỗi giữa giao dịch bàn giao, hệ thống chỉ cho phép tối đa một lần `DEDUCT` thành công và rollback hoàn toàn nếu lỗi để trạng thái không bao giờ lệch với số dư tồn.

---

## `FEAT-12` — Giả lập kết quả giao hàng

Cho phép ghi nhận kết quả giao hàng theo từng dòng sản phẩm thông qua `Simulator` nội bộ để phục vụ vận hành thử nghiệm và demo hoàn toàn độc lập với dịch vụ bên ngoài.

### `UC-22` — Giả lập kết quả giao hàng

- **Mã:** `UC-22`
- **Tên:** Giả lập kết quả giao hàng
- **Feature sở hữu:** `FEAT-12` — Giả lập kết quả giao hàng
- **Mục tiêu:** Cho phép `COORDINATOR` sử dụng `Simulator` nội bộ để ghi nhận một kết quả giao hàng cuối cùng hợp lệ theo từng dòng sản phẩm cho vận đơn đã bàn giao.
- **Actor:** `COORDINATOR` *(sử dụng thành phần `Simulator` nội bộ)*
- **Điều kiện trước:** Vận đơn đang ở trạng thái đã bàn giao (`HANDED_OVER`) và chưa có kết quả giao hàng cuối cùng.
- **Luồng chính:**
  1. `COORDINATOR` chọn vận đơn đã `HANDED_OVER` và kích hoạt giả lập kết quả giao hàng qua `Simulator` nội bộ.
  2. Hệ thống kiểm tra trên từng dòng sản phẩm của lô điều kiện `0 <= delivered_quantity <= handed_over_quantity`, tính số lượng giao thành công và số lượng chưa giao được, đồng thời xác định kết quả nghiệp vụ của lô:
     - `FAILED`: Không giao được sản phẩm nào trong toàn bộ lô (`delivered_quantity = 0` ở mọi dòng).
     - `PARTIAL`: Giao được một phần (`> 0`) nhưng chưa giao đủ toàn bộ số lượng của lô (bao gồm cả trường hợp lô có nhiều dòng sản phẩm với số lượng mỗi dòng bằng `1`, trong đó một số dòng giao được và các dòng còn lại không giao được).
     - `DELIVERED`: Giao đủ 100% số lượng bàn giao của mọi dòng trong lô.
  3. Hệ thống lưu kết quả giao hàng cuối cùng duy nhất của vận đơn kèm `AuditLog` trong cùng một giao dịch.
- **Luồng thay thế và ngoại lệ:**
  - *Vận đơn chưa `HANDED_OVER`, vận đơn đã có kết quả cuối cùng hoặc yêu cầu ghi trùng đồng thời:* Hệ thống từ chối ghi trùng kết quả.
  - *Số lượng giao dòng bất kỳ âm hoặc vượt quá số lượng đã bàn giao:* Hệ thống từ chối và rollback toàn bộ.
- **Điều kiện sau:** Vận đơn có đúng một kết quả giao hàng cuối cùng hợp lệ theo từng dòng; kết quả giao thiếu hoặc thất bại **không tự động cộng lại tồn kho** và không tự động sinh phiếu hoàn hàng.
- **BR liên quan:** `BR-04`, `BR-09`, `BR-21`
- **AC liên quan:**
  - `AC-22.1`: `COORDINATOR` giả lập được kết quả giao hàng (`DELIVERED`, `PARTIAL`, `FAILED`) qua `Simulator` nội bộ cho vận đơn đã `HANDED_OVER` (kể cả khi đối tác đã ngừng hoạt động sau bàn giao), ghi nhận chính xác số lượng giao thành công và chưa giao được theo từng dòng thỏa `0 <= delivered_quantity <= handed_over_quantity`.
  - `AC-22.2`: Một lô hàng gồm nhiều dòng sản phẩm mà mỗi dòng có số lượng bằng `1` vẫn ghi nhận được kết quả `PARTIAL` hợp lệ khi một số dòng giao được (`1`) và các dòng còn lại không giao được (`0`).
  - `AC-22.3`: Hệ thống từ chối giả lập kết quả cho vận đơn chưa `HANDED_OVER`, từ chối số lượng giao vượt lượng bàn giao và chống ghi nhận kết quả cuối cùng hai lần cho cùng một vận đơn.
  - `AC-22.4`: Khi ghi nhận kết quả `PARTIAL` hoặc `FAILED`, hệ thống không tự động cộng tồn kho thực tế, không tự tạo phiếu thực nhận hàng hoàn và không có chức năng kích hoạt tín hiệu dự kiến hoàn riêng.

---

# CỤM 6 — HÀNG HOÀN, ĐỐI SOÁT VÀ KẾT THÚC ĐƠN

## `FEAT-13` — Quản lý hàng hoàn

Kiểm soát việc kiểm đếm vật lý và phân loại hàng chưa giao được quay trở về kho gốc, bảo đảm chỉ hàng thực sự về kho và còn đủ điều kiện sử dụng mới làm tăng lại tồn kho (`RETURN`).

### `UC-23` — Xác nhận thực nhận hàng hoàn

- **Mã:** `UC-23`
- **Tên:** Xác nhận thực nhận hàng hoàn
- **Feature sở hữu:** `FEAT-13` — Quản lý hàng hoàn
- **Mục tiêu:** Cho phép `WAREHOUSE_STAFF` tại đúng kho gốc xác nhận số lượng hàng hoàn thực tế nhận về sau khi đối tác giao thiếu hoặc thất bại, phân loại hàng tốt và hàng hư hỏng để cộng tồn chính xác.
- **Actor:** `WAREHOUSE_STAFF` *(thuộc đúng kho gốc của lô hàng)*
- **Điều kiện trước:** Vận đơn của lô hàng đã ghi nhận kết quả giao thiếu (`PARTIAL`) hoặc thất bại (`FAILED`) tại `UC-22` và vẫn còn số lượng hàng chưa giao nằm ngoài kho chưa được xác nhận hoàn hết và chưa ghi mất khi đóng giao thiếu. Nhân viên đăng nhập thuộc đúng kho gốc đã bàn giao lô hàng đó.
- **Luồng chính:**
  1. `WAREHOUSE_STAFF` tra cứu danh sách các lô hàng thuộc kho mình đang có hàng chưa giao cần hoàn về.
  2. Khi hàng vật lý về tới kho (có thể về một lần hoặc chia thành nhiều đợt), nhân viên kiểm đếm số lượng thực nhận trên từng dòng sản phẩm và phân loại thành:
     - Số lượng hàng đủ điều kiện sử dụng.
     - Số lượng hàng hư hỏng kèm lý do hư hỏng bắt buộc.
  3. Hệ thống kiểm tra tổng lượng xác nhận đợt này không vượt quá số lượng hàng còn đang ở ngoài kho của từng dòng, chống ghi trùng đồng thời và thực hiện nguyên tử trong một giao dịch: lưu phiếu thực nhận hàng hoàn, chỉ cộng tăng `quantity` thực tế kèm bản ghi `InventoryMovement` loại `RETURN` đối với **hàng đủ điều kiện sử dụng**, lưu thông tin hàng hư hỏng để đối soát và ghi `AuditLog`.
  4. Kho nhận thông báo số thực nhận theo từng mặt hàng. Điều phối viên xem tổng thực nhận bằng số tốt cộng số hỏng tại từng lô, rà số hỏng, lý do, mã phiếu và thời điểm nhận kể cả sau khi đóng đơn. Cả hai loại đều giảm lượng ngoài kho.
- **Luồng thay thế và ngoại lệ:**
  - *Nhân viên thuộc kho khác thao tác, tổng lượng hoàn vượt lượng còn ngoài kho, thiếu lý do cho hàng hư hỏng:* Hệ thống từ chối và không ghi phiếu.
  - *Mất phản hồi khi xác nhận:* Nhân viên gửi lại cùng phiếu trên màn hình đang mở. Nếu đã lưu, hệ thống trả phiếu cũ và không cộng tồn lần nữa. Đợt nhận tiếp theo dùng mã yêu cầu mới.
  - *Dữ liệu cũ trước QD-04. Khách hàng đã nhận đủ đơn qua đợt giao bổ sung nhưng hàng lỗi của lô trước mới quay về kho:* Hệ thống vẫn cho phép kho gốc xác nhận thực nhận hàng hoàn hợp lệ để khép đối soát vật lý.
- **Điều kiện sau:** `quantity` thực tế chỉ tăng đúng một lần bằng lượng hàng hoàn đủ điều kiện sử dụng (`RETURN`); hàng hư hỏng không cộng vào tồn sử dụng được; `reserved_quantity` và số lượng khách đã nhận không thay đổi.
- **BR liên quan:** `BR-02`, `BR-04`, `BR-06`, `BR-07`, `BR-09`, `BR-22`
- **AC liên quan:**
  - `AC-23.1`: `WAREHOUSE_STAFF` thuộc đúng kho gốc tra cứu và xác nhận được phiếu thực nhận hàng hoàn (một lần hoặc nhiều đợt, kể cả khi đối tác/kho/sản phẩm đã chuyển sang `inactive`), phân loại rõ hàng đủ điều kiện sử dụng và hàng hư hỏng có lý do.
  - `AC-23.2`: Hệ thống chỉ cộng tăng `quantity` thực tế và ghi biến động `RETURN` đối với lượng hàng hoàn đủ điều kiện sử dụng; hàng hư hỏng không được cộng vào tồn sử dụng được, đồng thời `reserved_quantity` và số lượng khách đã nhận giữ nguyên.
  - `AC-23.3`: Hệ thống chặn nhân viên thuộc kho khác xác nhận hàng hoàn, chặn xác nhận vượt quá số lượng hàng còn ngoài kho, chống cộng tồn hai lần khi có yêu cầu trùng/đồng thời và không khóa việc nhận hoàn hợp lệ của lô cũ ngay cả khi khách hàng đã nhận đủ hàng của đơn.

---

## `FEAT-14` — Đối soát và kết thúc đơn

Giải quyết dứt điểm các đơn hàng khách chưa nhận đủ sau khi giao thiếu hoặc thất bại thông qua hai quyết định nghiệp vụ rõ ràng của `COORDINATOR`: tiếp tục phân bổ giao bổ sung phần thiếu hợp lệ (`UC-24`) hoặc hoàn tất đối soát để đóng đơn giao thiếu (`UC-25`).

### `UC-24` — Đối soát và giao bổ sung

- **Mã:** `UC-24`
- **Tên:** Đối soát và giao bổ sung
- **Feature sở hữu:** `FEAT-14` — Đối soát và kết thúc đơn
- **Mục tiêu:** Cho phép `COORDINATOR` đối soát chính xác lượng hàng còn thiếu của đơn với khách hàng và phân bổ giao bổ sung phần thiếu hợp lệ mà không bao giờ vượt số lượng khách đặt, tái sử dụng trực tiếp chu trình kho và vận đơn hiện có.
- **Actor:** `COORDINATOR`
- **Điều kiện trước:** Đơn hàng đã `CONFIRMED`, chưa kết thúc (`DELIVERED` / `CLOSED_SHORT`), có kết quả giao thiếu hoặc thất bại làm khách hàng chưa nhận đủ số lượng đặt; `COORDINATOR` đã trao đổi và thống nhất với khách hàng về việc tiếp tục giao bổ sung.
- **Luồng chính:**
  1. `COORDINATOR` kiểm tra trên từng sản phẩm của đơn ba đại lượng đối soát:
     - `Số đã giao thành công`.
     - `Số còn thiếu = Số đặt - Số đã giao thành công`.
     - `Số đang được xử lý bổ sung` (gồm mọi lượng hàng đã cam kết để giao cho phần thiếu nhưng chưa có kết quả giao cuối cùng, từ giữ tồn, đang soạn, `READY`/chờ bàn giao đến `HANDED_OVER` đang giao; mỗi lô chỉ tính một lần duy nhất).
  2. Hệ thống xác định trần số lượng được phép phân bổ bổ sung theo công thức:
     - `Số có thể phân bổ bổ sung = Số còn thiếu - Số đang được xử lý bổ sung`.
     - *(Ví dụ: Khách đặt `10`, đã giao `6`, còn thiếu `4`, đang giao bổ sung `3` → chỉ được phân bổ bổ sung tối đa `1` sản phẩm).*
  3. Sau khi kho gốc đã thực nhận và đối soát đủ toàn bộ phần chưa giao của lần trước, `COORDINATOR` có thể tạo lô giao bổ sung tại chính kho đó. Hệ thống tái sử dụng trực tiếp chuỗi giữ tồn (`UC-16`) → soạn hàng `READY` (`UC-19`) → lập vận đơn (`UC-20`) → bàn giao trừ tồn (`UC-21`) → ghi kết quả giao (`UC-22`) và `AuditLog`.
- **Luồng thay thế và ngoại lệ:**
  - *Số lượng yêu cầu giao bổ sung vượt quá `Số có thể phân bổ bổ sung`, kho không đủ tồn khả dụng hợp lệ, đơn đã đóng hoặc nhiều `COORDINATOR` thao tác đồng thời làm tổng vượt số đặt:* Hệ thống từ chối và rollback toàn bộ.
  - *Khách hàng dừng nhận khi đã có lô bổ sung chưa bàn giao:* `COORDINATOR` hủy riêng lô bổ sung theo `UC-16`, rồi hoàn tất đối soát trước khi đóng giao thiếu tại `UC-25`.
- **Điều kiện sau:** Lô giao bổ sung hợp lệ được giữ tồn (`RESERVE`) và tạo nhiệm vụ kho theo đúng nhánh giao bổ sung của `UC-16`; tổng số đã giao cộng số đang xử lý không bao giờ vượt quá số lượng khách đặt.
- **BR liên quan:** `BR-06`, `BR-07`, `BR-09`, `BR-15`, `BR-16`, `BR-23`
- **AC liên quan:**
  - `AC-24.1`: Hệ thống tính chính xác trên từng sản phẩm `Số còn thiếu` và `Số có thể phân bổ bổ sung = Số còn thiếu - Số đang được xử lý bổ sung` (tính một lần cho mỗi lô đang giữ tồn, soạn hàng, chờ bàn giao hoặc đang giao).
  - `AC-24.2`: Chờ kho gốc nhận đủ hàng chưa giao từ lần trước. Điều phối viên dùng kho gốc còn đủ tồn khả dụng cho số lượng giao bù. Tái sử dụng quy trình giữ hàng, soạn, lập vận đơn và bàn giao.
  - `AC-24.3`: Hệ thống không tự động tạo lô bổ sung khi `COORDINATOR` chưa quyết định và từ chối mọi yêu cầu phân bổ bổ sung vượt quá số lượng khách đặt (kể cả khi nhiều `COORDINATOR` thao tác đồng thời) hoặc trên đơn đã đóng.

### `UC-25` — Đóng đơn giao thiếu

- **Mã:** `UC-25`
- **Tên:** Đóng đơn giao thiếu
- **Feature sở hữu:** `FEAT-14` — Đối soát và kết thúc đơn
- **Mục tiêu:** Cho phép `COORDINATOR` kết thúc chính thức đơn hàng ở kết quả `CLOSED_SHORT` sau khi đã thống nhất với khách hàng không giao bổ sung tiếp và đã hoàn tất toàn bộ đối soát hàng hóa cùng cam kết tồn giữ liên quan.
- **Actor:** `COORDINATOR`
- **Điều kiện trước:** Đơn hàng đã `CONFIRMED`, khách hàng chưa nhận đủ 100% số lượng đặt và đã thống nhất kết thúc đơn không tiếp tục giao bổ sung.
- **Luồng chính:**
  1. `COORDINATOR` rà soát số lượng đã giao thành công, số lượng còn thiếu của từng sản phẩm và trạng thái của mọi phân bổ, nhiệm vụ kho, vận đơn và hàng hoàn liên quan.
  2. `COORDINATOR` nhập lý do kết thúc. Với từng phần hàng mất, nhập `allocation_item_id`, số lượng, lý do và mã hoặc đường dẫn chứng cứ.
  3. Hệ thống kiểm tra toàn bộ điều kiện tiên quyết:
     - Đơn hàng thực sự còn thiếu (chưa giao đủ `DELIVERED`) và chưa bị hủy/đóng trước đó.
     - Không còn bất kỳ nhiệm vụ kho, lô phân bổ, cam kết tồn giữ (`reserved_quantity`) hoặc vận đơn nào của đơn đang xử lý dở dang chưa được giải quyết.
     - Mỗi lượng hàng ngoài kho đã được đối soát bằng hàng thực nhận tại `UC-23` hoặc khai báo mất đúng lô, dòng hàng và số lượng còn lại, kèm lý do cùng mã hoặc đường dẫn chứng cứ.
  4. `COORDINATOR` gọi `POST /api/reconciliation/orders/:id/close-short` với `reason` và danh sách `losses` nếu có. Trong cùng một giao dịch, hệ thống chuyển kết quả sang `CLOSED_SHORT` và ghi toàn bộ dữ liệu đối soát vào `AuditLog`; hàng mất không được cộng vào tồn kho.

| Trạng thái / Kết quả | Ý nghĩa nghiệp vụ |
| :--- | :--- |
| `CANCELLED` | Đơn hàng bị hủy toàn bộ trước khi có bất kỳ lô nào bàn giao thành công |
| `DELIVERED` | Khách hàng đã nhận đủ 100% số lượng đặt của mọi sản phẩm trong đơn |
| `CLOSED_SHORT` | Khách hàng chưa nhận đủ số lượng đặt nhưng đã đối soát xong và thống nhất kết thúc đơn |

- **Luồng thay thế và ngoại lệ:**
  - *Còn nhiệm vụ/phân bổ/vận đơn/cam kết tồn giữ đang mở, còn hàng ngoài kho chưa đối soát hoặc thiếu chứng cứ không thể thu hồi, hoặc đơn đã giao đủ `DELIVERED`:* Hệ thống từ chối đóng đơn giao thiếu; các cam kết tồn giữ còn tồn tại phải được giải quyết bằng nghiệp vụ liên quan trước khi đóng.
  - *Thao tác phân bổ hoặc giao bổ sung sau khi đơn đã `CLOSED_SHORT`:* Bị từ chối hoàn toàn.
- **Điều kiện sau:** Đơn hàng mang kết quả kết thúc `CLOSED_SHORT` bất biến kèm `AuditLog` đối soát; lệnh đóng đơn không tự động sửa số lượng đã giao và không tự động thay đổi tồn kho thực tế.
- **BR liên quan:** `BR-06`, `BR-09`, `BR-16`, `BR-22`, `BR-24`
- **AC liên quan:**
  - `AC-25.1`: Chỉ đóng giao thiếu khi có kết quả giao thiếu hoặc thất bại, khách dừng nhận và không còn việc đang xử lý. Mỗi phần chưa giao phải đã về kho hoặc được khai báo mất đúng lô, dòng hàng và số lượng còn lại, có lý do cùng mã hoặc liên kết chứng cứ. Không cộng hàng mất vào kho.
  - `AC-25.2`: Khi đủ điều kiện đóng giao thiếu, hệ thống chuyển kết quả thực hiện đơn sang `CLOSED_SHORT` (phân biệt rõ với `CANCELLED` và `DELIVERED`), lưu số lượng thiếu, lý do kết thúc và chứng cứ vào `AuditLog` mà không làm thay đổi số lượng đã giao hay tồn kho thực tế, đồng thời chặn mọi phân bổ/giao bổ sung tiếp theo cho đơn đó.
  - `AC-25.3`: Hệ thống phân biệt rõ trạng thái khách hàng đã nhận đủ hàng (`DELIVERED`) với việc hoàn tất đối soát các lô phát sinh trước đó, không khóa việc xác nhận thực nhận hàng hoàn hợp lệ chỉ vì khách hàng đã nhận đủ đơn.

---

## 3. Phần Mở rộng V2 Ngoài 25 Use Case Lõi (Read-only Overlay)

> **Lưu ý phạm vi & chống trùng mã:** Mục này mô tả tính năng bổ sung **V2** trên nhánh `main` dưới dạng overlay chỉ đọc (không tạo Sprint 4 và không tăng số lượng 25 UC chính thức `UC-01..UC-25` trong `DOC-01` §1.5). Các mã nguồn gốc từ [SPEC-006 §24-A](../specs/SPEC-006-exceptions-control.md#24-a-phạm-vi-alert-inbox-tích-hợp) (`UC-026-A`, `US-029-A`, `FR-040-A`, `AC-FR040-A-01`, `TC-101-A`) được bảo toàn nguyên vẹn. **Phân biệt mã Feature:** `SPEC-006:FEAT-013` là *Cảnh báo vận hành* trong hồ sơ Control cũ, **tách biệt hoàn toàn** với `FEAT-13` của Sprint 3 (*Quản lý hàng hoàn* / `UC-23`).

### `UC-026-A` — Xem hộp thư cảnh báo vận hành chỉ đọc (`Alert Inbox`)

- **Mã gốc bảo toàn:** `UC-026-A` · `US-029-A` · `FR-040-A` · `AC-FR040-A-01` · `TC-101-A` *(tham chiếu `SPEC-006 §24-A`, [DOC-07 `DELTA-ADD-01`](07-delta-spec-v2.md#delta-add-01-added--hộp-thư-cảnh-báo-vận-hành-chỉ-đọc-cho-điều-phối-viên-alert-inbox), lịch sử đặc tả: bổ sung theo nhánh sau V1)*.
- **Actor:** `COORDINATOR`.
- **Điều kiện trước:** `AlertInboxModule` được gắn trên `AppModule` (chỉ mở `GET /api/control/alerts` và chạy bộ đánh giá nền `AlertsService`); các controller ghi của `ControlModule` không được đăng ký.
- **Luồng chính:**
  1. Định kỳ theo chu kỳ cấu hình (`60s` mặc định, điều chỉnh qua `FULFILLOPS_ALERT_INTERVAL_MS`), `AlertsService` tự quét dữ liệu nguồn PostgreSQL theo 7 quy tắc (`ORDER_ALLOCATION_SHORTAGE`, `TASK_BLOCKED`, `TASK_OVERDUE`, `ORDER_DELIVERY_OVERDUE`, `TRIP_DEPARTURE_OVERDUE`, `DELIVERY_FAILED_OR_PARTIAL`, `TRANSPORT_DATA_MISSING`) để mở/cập nhật bản ghi `operational_alerts` hoặc tự chuyển sang `RESOLVED` (`AUTO_RESOLVED_RULE_NOT_DETECTED`) khi điều kiện cảnh báo không còn, ghi `audit_logs` với `actor_id = null`. Không tạo bảng thông báo riêng và không lưu trạng thái đã đọc theo từng tài khoản.
  2. `COORDINATOR` mở `/notifications` (hoặc gọi `GET /api/control/alerts`); giao diện mặc định lọc trạng thái `OPEN` (*Đang mở*), hiển thị danh sách phân trang (20 mục/trang), mức độ nghiêm trọng, mã thực thể, thời điểm cập nhật và bằng chứng (không chứa SĐT, giá bán hay phiên).
  3. `COORDINATOR` có thể chuyển bộ lọc trạng thái giữa *Đang mở* (`OPEN`), *Đang xử lý* (`ACKNOWLEDGED`), *Đã xử lý* (`RESOLVED`) và *Tất cả*, hoặc chuyển trang; màn hình tự làm mới mỗi 30 giây.
  4. **Phân biệt lọc *Đã xử lý* với quyền đánh dấu xử lý:** Lựa chọn lọc *Đã xử lý* (`RESOLVED`) chỉ cho phép **xem lại** các cảnh báo đã được bộ đánh giá nền tự đóng khi lỗi nguồn được giải quyết (hoặc bản ghi lịch sử), **không cung cấp quyền hay nút thao tác để điều phối viên đánh dấu xác nhận/đóng cảnh báo** trên màn hình.
- **Luồng thay thế và ngoại lệ:**
  - *Truy cập trực tiếp trái vai trò hoặc gọi route Control Plane cũ:* `WAREHOUSE_STAFF` và `ADMIN` gọi `GET /api/control/alerts` nhận `403 FORBIDDEN` và khi mở trực tiếp `/notifications` trên trình duyệt nhận màn hình `"GIỚI HẠN PHÂN QUYỀN"`; mọi route ghi/điều khiển của Control Plane cũ (`POST /api/control/alerts/evaluate`, `PATCH /api/control/alerts/:id`, `/api/control/recommendations*`, `/api/control/dashboard*`, `/api/control/returns*`) đều trả `404 Not Found`.
  - *Trạng thái rỗng:* Khi không có cảnh báo khớp bộ lọc, màn hình hiển thị `"Không có cảnh báo phù hợp."`.
  - *Lỗi khi đổi bộ lọc hoặc chuyển trang:* Màn hình xóa danh sách và tổng số của bộ lọc trước, hiển thị thông báo lỗi (`role="alert"`) và không hiện nhầm dữ liệu cũ.
  - *Phản hồi đến muộn:* Nếu phản hồi của bộ lọc/trang cũ trả về sau phản hồi của bộ lọc/trang mới (dù thành công hay lỗi 500), màn hình bỏ qua hoàn toàn phản hồi cũ.
  - *Tải chậm vượt chu kỳ làm mới 30 giây:* Phản hồi hợp lệ của cùng bộ lọc/trang vẫn hoàn tất và tắt trạng thái đang tải; nếu lượt tự làm mới nền trên cùng bộ lọc/trang bị lỗi tạm thời thì giữ nguyên dữ liệu đã tải thành công kèm cảnh báo lỗi nhẹ và tự xóa báo lỗi khi lượt sau thành công.
- **AC liên quan:**
  - `AC-FR040-A-01` *(chi tiết hóa trong `AC-V2-ADD01.1..01.3` tại `DOC-07`)*: `COORDINATOR` đọc và lọc chỉ đọc danh sách `OperationalAlert` theo trạng thái/phân trang, tự làm mới an toàn trước phản hồi muộn/lỗi đổi lọc/tải > 30s; `WAREHOUSE_STAFF` và `ADMIN` bị chặn `403` (API) & `"GIỚI HẠN PHÂN QUYỀN"` (UI); toàn bộ route Control Plane ghi/cũ trả `404`; không tạo bảng mới hay mutation thực thể nghiệp vụ.
- **Phân loại đầy đủ 7 quy tắc cảnh báo của `AlertsService` theo nghiệp vụ Sprint 3 và trạng thái khắc phục:**
  - *Đã khắc phục trên bản cải tiến V2 (đều có regression test RED trước sửa → GREEN sau sửa):*
    1. Thẻ lối tắt trên trang chủ (`frontend/src/app/App.tsx:95`) sửa thành `"Xem các cảnh báo vận hành mới (chỉ đọc)."` đúng nghiệp vụ chỉ đọc (`frontend/test/auth-ui.test.tsx`).
    2. `ORDER_DELIVERY_OVERDUE` (`alerts.service.ts`): bổ sung `o.closed_short_at IS NULL` và đối chiếu `order_outstanding` — đơn `CLOSED_SHORT`, `DELIVERED` hoặc `CANCELLED` không sinh cảnh báo mới và tự đóng cảnh báo `OPEN` cũ (`AUTO_RESOLVED_RULE_NOT_DETECTED` + `AuditLog(ALERT_AUTO_RESOLVED)`), trong khi đơn mở quá hạn thực vẫn cảnh báo `CRITICAL`.
    3. `DELIVERY_FAILED_OR_PARTIAL` (`alerts.service.ts`): bổ sung truy vấn trực tiếp bảng `carrier_shipments` (`status = 'RESULT_RECORDED'`) của Sprint 3 song song nhánh đọc `trips` lịch sử (`NFR-10`), đưa vào `AUTO_RESOLVE_RULES`; mở `HIGH` khi lô giao `PARTIAL`/`FAILED` (không mở khi `HANDED_OVER` chưa có kết quả hoặc giao `FULL`), giữ `OPEN` nếu còn hàng ngoài kho (`outside_warehouse_quantity > 0`, bảo vệ `AC-25.3`) hoặc đơn chưa giao đủ, và tự chuyển `RESOLVED` ngay khi đơn `CLOSED_SHORT` hoặc giao bù đủ `DELIVERED` với `outside_warehouse_quantity = 0`.
    4. `TRANSPORT_DATA_MISSING` (`alerts.service.ts`): bỏ điều kiện báo động giả `unit_weight_kg_snapshot IS NULL` (khối lượng là trường tùy chọn ở Sprint 3, không gắn tải trọng đội xe), chỉ giữ kiểm tra phòng thủ `BTRIM(o.delivery_address) = ''` trên lô đang mở (thực tế DB đã khóa bằng CHECK `orders_delivery_address_trimmed_check`); mọi cảnh báo tồn dư cũ từ khối lượng tùy chọn tự đóng sang `RESOLVED`.
  - *Bảng phân loại ranh giới nghiệp vụ cho cả 7 quy tắc trong `AlertRuleCode` (không xóa enum để giữ tương thích `NFR-10`):*

| Quy tắc (`AlertRuleCode`) | Phân loại phạm vi Sprint 3 | Hành vi với trạng thái kết thúc & tự giải quyết |
| :--- | :--- | :--- |
| `TASK_BLOCKED` | **Nghiệp vụ Sprint 3 hiện hành** (`UC-18`, `UC-19`, `UC-21`) | Chỉ mở trên đơn `CONFIRMED` chưa đóng thiếu, lô chưa hủy; tự đóng khi `resume`/hủy/bàn giao (`ISSUED`). |
| `TASK_OVERDUE` | **Nghiệp vụ Sprint 3 hiện hành** (`UC-18`, `UC-19`) | Quá 4 giờ từ `COALESCE(assigned_at, created_at)` trên đơn mở; tự đóng khi bàn giao (`ISSUED`) hoặc hủy (`CANCELLED`). |
| `ORDER_DELIVERY_OVERDUE` | **Nghiệp vụ Sprint 3 hiện hành** (`UC-13`, `UC-22`, `UC-25`) | Mở `CRITICAL` khi quá `expected_delivery_at` và còn dòng thiếu; tự đóng khi `DELIVERED`, `CANCELLED` hoặc `CLOSED_SHORT`. |
| `DELIVERY_FAILED_OR_PARTIAL` | **Nghiệp vụ Sprint 3 hiện hành** (`carrier_shipments` `UC-22..25`) + tương thích `trips` cũ | Mở `HIGH` khi lô có dòng giao thiếu/thất bại; tự đóng khi `CLOSED_SHORT` hoặc đơn `DELIVERED` và `outside_warehouse_quantity = 0`. |
| `TRANSPORT_DATA_MISSING` | **Phòng thủ dữ liệu vận chuyển Sprint 3** (bỏ kiểm khối lượng tùy chọn của đội xe cũ) | Không cảnh báo khi `unit_weight_kg` trống; chỉ giữ phòng thủ trống `delivery_address` trên lô đang mở; tự đóng cảnh báo tồn dư cũ. |
| `ORDER_ALLOCATION_SHORTAGE` | **Chỉ phục vụ dữ liệu lịch sử (`NFR-10`)** — đơn `CONFIRMED` trước Sprint 3 chưa phân bổ | Đơn mới Sprint 3 luôn giữ tồn nguyên tử khi xác nhận nên không phát sinh; tự đóng khi duyệt giữ hàng (`approve`), đủ tồn hoặc hủy đơn. |
| `TRIP_DEPARTURE_OVERDUE` | **Chỉ phục vụ dữ liệu lịch sử (`NFR-10`)** — bảng `trips` đội xe nội bộ cũ | Bảng `trips` rỗng trên DB Sprint 3 mới; **không chuyển đổi cưỡng ép sang `carrier_shipments`** vì quá hạn bàn giao vận đơn đối tác đã có `handover_overdue`/`?overdue=true` tại `UC-20` và khác thực thể `TRIP`. |
