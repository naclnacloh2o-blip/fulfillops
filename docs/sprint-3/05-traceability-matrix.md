# Ma trận Truy vết Yêu cầu (Traceability Matrix) — Điều phối thực hiện đơn hàng

- **Mã tài liệu:** `DOC-05`
- **Trạng thái áp dụng:** Bản đặc tả chuẩn hóa hiện hành (Mục tiêu hoàn thiện **Sprint 3** của lộ trình 03 Sprint)
- **Tài liệu đối chiếu:** [01-business-requirements.md](01-business-requirements.md), [02-functional-specification.md](02-functional-specification.md), [03-non-functional-requirements.md](03-non-functional-requirements.md), [04-test-cases.md](04-test-cases.md)
- **Mốc mã và bằng chứng:** ứng dụng `4a3e2c4`, commit lưu báo cáo/ảnh `22c02f8`, baseline Sprint 2 `535777a`, [báo cáo nghiệm thu](ket-qua-kiem-thu-tich-hop.md).

---

## 1. Truy vết Cấp Nghiệp vụ: `Business Problem (BP)` → `Business Objective (BO)` → `Feature`

Mỗi liên kết dưới đây phản ánh đúng quan hệ giải quyết vấn đề thực chất (không gán ép 1–1 và không gắn chéo các bài toán không liên quan):

| Mã BP | Bài toán nghiệp vụ | Mục tiêu nghiệp vụ (`BO`) hướng tới | Các Feature trực tiếp giải quyết |
| :--- | :--- | :--- | :--- |
| `BP-01` | Khó kiểm soát quyền hạn và trách nhiệm giữa các nhân viên | `BO-02`, `BO-08` | `FEAT-01`, `FEAT-02`, `FEAT-04`, `FEAT-05`, `FEAT-07`, `FEAT-10`, `FEAT-13` |
| `BP-02` | Thông tin sản phẩm, kho và đối tác thiếu đồng nhất, khó quản lý lịch sử thay đổi | `BO-01`, `BO-08` | `FEAT-03`, `FEAT-04`, `FEAT-05` |
| `BP-03` | Khó xác định chính xác lượng hàng còn trong kho và lượng hàng có thể cung cấp | `BO-03`, `BO-04`, `BO-08` | `FEAT-05`, `FEAT-08` |
| `BP-04` | Tiếp nhận và quản lý nhiều đơn hàng dễ phát sinh sai sót, trùng lặp và khó theo dõi | `BO-01`, `BO-07`, `BO-08` | `FEAT-06`, `FEAT-07` |
| `BP-05` | Khó lựa chọn kho phù hợp và bảo đảm đủ hàng cho đơn đã xác nhận | `BO-03`, `BO-04`, `BO-05` | `FEAT-07`, `FEAT-08`, `FEAT-09` |
| `BP-06` | Khó phân công nhân viên và theo dõi quá trình chuẩn bị hàng | `BO-02`, `BO-03`, `BO-05`, `BO-08` | `FEAT-10` |
| `BP-07` | Khó quản lý vận đơn và kiểm soát quá trình bàn giao hàng cho đối tác | `BO-03`, `BO-06`, `BO-08` | `FEAT-03`, `FEAT-11` |
| `BP-08` | Khó theo dõi kết quả giao hàng và xử lý các đơn giao thiếu, giao thất bại | `BO-03`, `BO-07`, `BO-08` | `FEAT-07`, `FEAT-09`, `FEAT-12`, `FEAT-13`, `FEAT-14` |

---

## 2. Truy vết Xuôi: `BP` → `BO` → `Feature` → `Use Case` → `BR` → `Acceptance Criteria` → `Test Case`

| Cụm | BP giải quyết | BO đạt được | Feature | Use Case | Business Rules (`BR`) | Acceptance Criteria (`AC`) | Test Cases (`TC`) |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | `BP-01` | `BO-02` | `FEAT-01` | `UC-01` — Xác thực và quản lý phiên đăng nhập | `BR-01` | `AC-01.1`, `AC-01.2`, `AC-01.3`, `AC-01.4` | `TC-001`, `TC-002`, `TC-003`, `TC-004` |
| **1** | `BP-01` | `BO-02` | `FEAT-01` | `UC-02` — Kiểm soát quyền truy cập | `BR-01`, `BR-02` | `AC-02.1`, `AC-02.2`, `AC-02.3` | `TC-005`, `TC-006`, `TC-007` |
| **1** | `BP-01` | `BO-02`, `BO-08` | `FEAT-02` | `UC-03` — Quản lý tài khoản và phân quyền nội bộ | `BR-01`, `BR-02`, `BR-03`, `BR-09` | `AC-03.1`, `AC-03.2`, `AC-03.3`, `AC-03.4` | `TC-008`, `TC-009`, `TC-010`, `TC-011` |
| **1** | `BP-02`, `BP-07` | `BO-01`, `BO-06`, `BO-08` | `FEAT-03` | `UC-04` — Quản lý danh mục đối tác vận chuyển | `BR-02`, `BR-04`, `BR-09` | `AC-04.1`, `AC-04.2`, `AC-04.3` | `TC-012`, `TC-013` |
| **2** | `BP-01`, `BP-02` | `BO-01`, `BO-02` | `FEAT-04` | `UC-05` — Tra cứu danh mục sản phẩm | `BR-02`, `BR-05`, `BR-06` | `AC-05.1`, `AC-05.2` | `TC-006`, `TC-014` |
| **2** | `BP-01`, `BP-02` | `BO-01`, `BO-02` | `FEAT-04` | `UC-06` — Tra cứu danh mục kho hàng | `BR-02`, `BR-05`, `BR-06` | `AC-06.1`, `AC-06.2` | `TC-007`, `TC-015` |
| **2** | `BP-02` | `BO-01`, `BO-08` | `FEAT-04` | `UC-07` — Quản lý danh mục sản phẩm và kho hàng | `BR-05`, `BR-06`, `BR-09` | `AC-07.1`, `AC-07.2`, `AC-07.3`, `AC-07.4` | `TC-016`, `TC-017`, `TC-018`, `TC-023`, `TC-049`, `TC-054` |
| **2** | `BP-01`, `BP-03` | `BO-02`, `BO-03` | `FEAT-05` | `UC-08` — Tra cứu tồn kho | `BR-02`, `BR-07` | `AC-08.1`, `AC-08.2` | `TC-007`, `TC-019` |
| **2** | `BP-02`, `BP-03` | `BO-03`, `BO-08` | `FEAT-05` | `UC-09` — Khởi tạo và điều chỉnh tồn kho | `BR-06`, `BR-07`, `BR-08`, `BR-09` | `AC-09.1`, `AC-09.2`, `AC-09.3`, `AC-09.4` | `TC-020`, `TC-021`, `TC-022`, `TC-023` |
| **2** | `BP-03` | `BO-03`, `BO-08` | `FEAT-05` | `UC-10` — Tra cứu lịch sử biến động tồn kho | `BR-02`, `BR-09` | `AC-10.1`, `AC-10.2` | `TC-024` |
| **3** | `BP-04` | `BO-01`, `BO-08` | `FEAT-06` | `UC-11` — Tạo đơn hàng thủ công | `BR-06`, `BR-09`, `BR-10` | `AC-11.1`, `AC-11.2`, `AC-11.3` | `TC-025`, `TC-026` |
| **3** | `BP-04` | `BO-01`, `BO-08` | `FEAT-06` | `UC-12` — Nhập đơn hàng từ CSV | `BR-06`, `BR-09`, `BR-10`, `BR-11` | `AC-12.1`, `AC-12.2` | `TC-027`, `TC-028` |
| **3** | `BP-01`, `BP-04`, `BP-08` | `BO-01`, `BO-02`, `BO-07`, `BO-08` | `FEAT-07` | `UC-13` — Tra cứu và theo dõi đơn hàng | `BR-02`, `BR-09`, `BR-23`, `BR-24` | `AC-13.1`, `AC-13.2` | `TC-006`, `TC-007`, `TC-029` |
| **3** | `BP-04`, `BP-05` | `BO-01`, `BO-05`, `BO-08` | `FEAT-07` | `UC-14` — Quản lý vòng đời đơn hàng | `BR-06`, `BR-09`, `BR-10`, `BR-13`, `BR-14`, `BR-16` | `AC-14.1`, `AC-14.2`, `AC-14.3`, `AC-14.4`, `AC-14.5` | `TC-030`, `TC-033`, `TC-034`, `TC-035`, `TC-038` |
| **3** | `BP-03`, `BP-05` | `BO-04` | `FEAT-08` | `UC-15` — Kiểm tra kho đủ hàng cho đơn | `BR-06`, `BR-07`, `BR-12` | `AC-15.1`, `AC-15.2`, `AC-15.3` | `TC-031`, `TC-032` |
| **4** | `BP-05`, `BP-08` | `BO-03`, `BO-05`, `BO-07`, `BO-08` | `FEAT-09` | `UC-16` — Phân bổ đơn hàng và giữ tồn | `BR-06`, `BR-07`, `BR-09`, `BR-12`, `BR-13`, `BR-15`, `BR-23` | `AC-16.1`, `AC-16.2`, `AC-16.3`, `AC-16.4` | `TC-033`, `TC-034`, `TC-036`, `TC-037`, `TC-050`, `TC-056` |
| **4** | `BP-06` | `BO-02`, `BO-05`, `BO-08` | `FEAT-10` | `UC-17` — Quản lý nhân sự theo kho | `BR-06`, `BR-09`, `BR-17` | `AC-17.1`, `AC-17.2` | `TC-039`, `TC-040` |
| **4** | `BP-06` | `BO-05`, `BO-08` | `FEAT-10` | `UC-18` — Điều phối nhiệm vụ kho | `BR-03`, `BR-09`, `BR-17` | `AC-18.1`, `AC-18.2`, `AC-18.3` | `TC-041`, `TC-042`, `TC-043` |
| **4** | `BP-01`, `BP-06` | `BO-02`, `BO-03`, `BO-05` | `FEAT-10` | `UC-19` — Soạn hàng và chuẩn bị bàn giao | `BR-02`, `BR-06`, `BR-18` | `AC-19.1`, `AC-19.2`, `AC-19.3` | `TC-043`, `TC-044` |
| **5** | `BP-07` | `BO-03`, `BO-06`, `BO-08` | `FEAT-11` | `UC-20` — Lập và quản lý vận đơn | `BR-04`, `BR-09`, `BR-19` | `AC-20.1`, `AC-20.2`, `AC-20.3`, `AC-20.4` | `TC-045`, `TC-046` |
| **5** | `BP-07` | `BO-03`, `BO-06`, `BO-08` | `FEAT-11` | `UC-21` — Xác nhận bàn giao đối tác | `BR-04`, `BR-06`, `BR-07`, `BR-09`, `BR-18`, `BR-20` | `AC-21.1`, `AC-21.2`, `AC-21.3`, `AC-21.4` | `TC-047`, `TC-048`, `TC-049`, `TC-050` |
| **5** | `BP-08` | `BO-07`, `BO-08` | `FEAT-12` | `UC-22` — Giả lập kết quả giao hàng | `BR-04`, `BR-09`, `BR-21` | `AC-22.1`, `AC-22.2`, `AC-22.3`, `AC-22.4` | `TC-051`, `TC-052`, `TC-053` |
| **6** | `BP-01`, `BP-08` | `BO-02`, `BO-03`, `BO-07`, `BO-08` | `FEAT-13` | `UC-23` — Xác nhận thực nhận hàng hoàn | `BR-02`, `BR-04`, `BR-06`, `BR-07`, `BR-09`, `BR-22` | `AC-23.1`, `AC-23.2`, `AC-23.3` | `TC-054`, `TC-055` |
| **6** | `BP-08` | `BO-03`, `BO-07`, `BO-08` | `FEAT-14` | `UC-24` — Đối soát và giao bổ sung | `BR-06`, `BR-07`, `BR-09`, `BR-15`, `BR-16`, `BR-23` | `AC-24.1`, `AC-24.2`, `AC-24.3` | `TC-056`, `TC-057` |
| **6** | `BP-08` | `BO-07`, `BO-08` | `FEAT-14` | `UC-25` — Đóng đơn giao thiếu | `BR-06`, `BR-09`, `BR-16`, `BR-22`, `BR-24` | `AC-25.1`, `AC-25.2`, `AC-25.3` | `TC-055`, `TC-058`, `TC-059` |

---

## 3. Truy vết Quy tắc Nghiệp vụ (`BR-01` .. `BR-24`) → `Feature` & `Use Case`

| Mã BR | Tên quy tắc tóm tắt | Feature điều chỉnh | Use Case áp dụng trực tiếp |
| :--- | :--- | :--- | :--- |
| `BR-01` | Phiên đăng nhập 8 giờ và bảo vệ truy cập | `FEAT-01`, `FEAT-02` | `UC-01`, `UC-02`, `UC-03` |
| `BR-02` | Kiểm soát RBAC và phạm vi dữ liệu/trường nhạy cảm tại Backend | `FEAT-01` .. `FEAT-05`, `FEAT-07`, `FEAT-10`, `FEAT-13` | `UC-02`, `UC-03`, `UC-04`, `UC-05`, `UC-06`, `UC-08`, `UC-10`, `UC-13`, `UC-19`, `UC-23` |
| `BR-03` | Quản trị tài khoản, bảo vệ `ADMIN` cuối và thu hồi phiên | `FEAT-02`, `FEAT-10` | `UC-03`, `UC-18` |
| `BR-04` | Danh mục và trạng thái hoạt động của Đối tác vận chuyển | `FEAT-03`, `FEAT-11`, `FEAT-12`, `FEAT-13` | `UC-04`, `UC-20`, `UC-21`, `UC-22`, `UC-23` |
| `BR-05` | Định danh, chỉnh sửa Danh mục và thay đổi đơn vị tính | `FEAT-04` | `UC-05`, `UC-06`, `UC-07` |
| `BR-06` | Quy tắc `INACTIVE` dùng chung cho Kho hàng và Sản phẩm | `FEAT-04` .. `FEAT-11`, `FEAT-13`, `FEAT-14` | `UC-05`, `UC-06`, `UC-07`, `UC-09`, `UC-11`, `UC-12`, `UC-14`, `UC-15`, `UC-16`, `UC-17`, `UC-19`, `UC-21`, `UC-23`, `UC-24`, `UC-25` |
| `BR-07` | Công thức Tồn khả dụng và phân biệt `KNOWN(0)` với `UNKNOWN` | `FEAT-05`, `FEAT-08`, `FEAT-09`, `FEAT-11`, `FEAT-13`, `FEAT-14` | `UC-08`, `UC-09`, `UC-15`, `UC-16`, `UC-21`, `UC-23`, `UC-24` |
| `BR-08` | Khởi tạo và điều chỉnh tồn kho thực tế (`INIT` / `ADJUST`) | `FEAT-05` | `UC-09` |
| `BR-09` | Tính bất biến của Lịch sử biến động tồn kho và Nhật ký kiểm toán | `FEAT-02` .. `FEAT-07`, `FEAT-09` .. `FEAT-14` | `UC-03`, `UC-04`, `UC-07`, `UC-09`, `UC-10`, `UC-11`, `UC-12`, `UC-13`, `UC-14`, `UC-16`, `UC-17`, `UC-18`, `UC-20`, `UC-21`, `UC-22`, `UC-23`, `UC-24`, `UC-25` |
| `BR-10` | Đơn hàng nháp (`DRAFT`), không lặp sản phẩm và Snapshot | `FEAT-06`, `FEAT-07` | `UC-11`, `UC-12`, `UC-14` |
| `BR-11` | Nhập đơn hàng CSV nguyên tử (All-or-Nothing) và gom dòng cùng mã đơn | `FEAT-06` | `UC-12` |
| `BR-12` | Đánh giá chỉ đọc các kho đáp ứng 100% đơn hàng | `FEAT-08`, `FEAT-09` | `UC-15`, `UC-16` |
| `BR-13` | Xác nhận đơn hàng đồng thời phân bổ một kho và giữ tồn | `FEAT-07`, `FEAT-09` | `UC-14`, `UC-16` |
| `BR-14` | Bảo vệ đơn hàng sau xác nhận và giới hạn sửa thông tin nhận hàng | `FEAT-07` | `UC-14` |
| `BR-15` | Phân bổ đơn hàng, phân bổ lại trước bàn giao và tái sử dụng giao bổ sung | `FEAT-09`, `FEAT-14` | `UC-16`, `UC-24` |
| `BR-16` | Hủy đơn hàng trước khi có hàng bàn giao thành công | `FEAT-07`, `FEAT-14` | `UC-14`, `UC-24`, `UC-25` |
| `BR-17` | Tách bạch Quản lý nhân sự theo kho và Điều phối nhiệm vụ kho | `FEAT-10` | `UC-17`, `UC-18` |
| `BR-18` | Soạn hàng tới mốc `READY` không trừ tồn thực tế | `FEAT-10`, `FEAT-11` | `UC-19`, `UC-21` |
| `BR-19` | Lập, điều chỉnh và hủy vận đơn trước bàn giao | `FEAT-11` | `UC-20` |
| `BR-20` | Bàn giao đủ 100% nguyên lô và trừ tồn thực tế (`DEDUCT`) | `FEAT-11` | `UC-21` |
| `BR-21` | Giả lập kết quả giao hàng theo dòng một lần duy nhất | `FEAT-12` | `UC-22` |
| `BR-22` | Thực nhận hàng hoàn vật lý tại kho gốc (`RETURN`) | `FEAT-13`, `FEAT-14` | `UC-23`, `UC-25` |
| `BR-23` | Công thức tiến độ và kiểm soát số lượng giao bổ sung | `FEAT-07`, `FEAT-09`, `FEAT-14` | `UC-13`, `UC-16`, `UC-24` |
| `BR-24` | Điều kiện đóng đơn giao thiếu (`CLOSED_SHORT`) | `FEAT-07`, `FEAT-14` | `UC-13`, `UC-25` |

---

## 4. Truy vết Yêu cầu Phi chức năng (`NFR-01` .. `NFR-12`) ↔ `Test Case`

| Mã NFR | Thuộc tính phi chức năng | Test Cases kiểm chứng (`TC`) |
| :--- | :--- | :--- |
| `NFR-01` | Bảo mật thông tin xác thực và bí mật | `TC-001`, `TC-002`, `TC-008` |
| `NFR-02` | Bảo vệ phiên đăng nhập, chống dò tài khoản và chống giả mạo yêu cầu | `TC-001`, `TC-002`, `TC-003`, `TC-004`, `TC-010` |
| `NFR-03` | Thực thi phân quyền và cô lập dữ liệu tại Backend | `TC-005`, `TC-006`, `TC-007`, `TC-055` |
| `NFR-04` | Tính nguyên tử và toàn vẹn giao dịch (All-or-Nothing) | `TC-020`, `TC-027`, `TC-028`, `TC-033`, `TC-034`, `TC-036`, `TC-037`, `TC-038`, `TC-049`, `TC-050` |
| `NFR-05` | Kiểm soát đồng thời và bảo toàn bất biến số lượng | `TC-009`, `TC-022`, `TC-034`, `TC-045`, `TC-050`, `TC-053`, `TC-055`, `TC-057` |
| `NFR-06` | Khả năng truy vết và tính bất biến của lịch sử | `TC-008`, `TC-010`, `TC-012`, `TC-017`, `TC-020`, `TC-024`, `TC-049`, `TC-059` |
| `NFR-07` | Hiệu năng xử lý trong quy mô dự án | `TC-060` |
| `NFR-08` | Giới hạn tài nguyên và kiểm soát đầu vào | `TC-025`, `TC-028`, `TC-060` |
| `NFR-09` | Nhất quán thời gian hệ thống | `TC-001`, `TC-024` |
| `NFR-10` | Bảo toàn dữ liệu lịch sử và an toàn khi nâng cấp | `TC-016`, `TC-060` |
| `NFR-11` | Khả năng chẩn đoán vận hành và an toàn môi trường kiểm thử | `TC-060` |
| `NFR-12` | Khả năng bảo trì và chất lượng bản dựng | `TC-051`, `TC-060` |

---

## 5. Truy vết Ngược: `Test Case` (`TC-001` .. `TC-060`) → `AC` / `NFR` → `UC` → `Feature`

| Mã TC | AC / NFR kiểm chứng | Use Case | Feature |
| :--- | :--- | :--- | :--- |
| `TC-001` | `AC-01.1`, `NFR-01`, `NFR-02`, `NFR-09` | `UC-01` | `FEAT-01` |
| `TC-002` | `AC-01.2`, `NFR-01`, `NFR-02` | `UC-01` | `FEAT-01` |
| `TC-003` | `AC-01.3`, `NFR-02` | `UC-01` | `FEAT-01` |
| `TC-004` | `AC-01.4`, `NFR-02` | `UC-01` | `FEAT-01` |
| `TC-005` | `AC-02.1`, `NFR-03` | `UC-02` | `FEAT-01` |
| `TC-006` | `AC-02.2`, `AC-05.2`, `AC-13.2`, `NFR-03` | `UC-02`, `UC-05`, `UC-13` | `FEAT-01`, `FEAT-04`, `FEAT-07` |
| `TC-007` | `AC-02.3`, `AC-06.2`, `AC-08.1`, `AC-13.2`, `NFR-03` | `UC-02`, `UC-06`, `UC-08`, `UC-13` | `FEAT-01`, `FEAT-04`, `FEAT-05`, `FEAT-07` |
| `TC-008` | `AC-03.1`, `NFR-01`, `NFR-06` | `UC-03` | `FEAT-02` |
| `TC-009` | `AC-03.2`, `NFR-05` | `UC-03` | `FEAT-02` |
| `TC-010` | `AC-03.3`, `NFR-02`, `NFR-06` | `UC-03` | `FEAT-02` |
| `TC-011` | `AC-03.4` | `UC-03` | `FEAT-02` |
| `TC-012` | `AC-04.1`, `NFR-06` | `UC-04` | `FEAT-03` |
| `TC-013` | `AC-04.2`, `AC-04.3` | `UC-04` | `FEAT-03` |
| `TC-014` | `AC-05.1`, `AC-05.2` | `UC-05` | `FEAT-04` |
| `TC-015` | `AC-06.1`, `AC-06.2` | `UC-06` | `FEAT-04` |
| `TC-016` | `AC-07.1`, `AC-07.2`, `NFR-10` | `UC-07` | `FEAT-04` |
| `TC-017` | `AC-07.3`, `NFR-06` | `UC-07` | `FEAT-04` |
| `TC-018` | `AC-07.4` | `UC-07` | `FEAT-04` |
| `TC-019` | `AC-08.1`, `AC-08.2` | `UC-08` | `FEAT-05` |
| `TC-020` | `AC-09.1`, `NFR-04`, `NFR-06` | `UC-09` | `FEAT-05` |
| `TC-021` | `AC-09.2` | `UC-09` | `FEAT-05` |
| `TC-022` | `AC-09.3`, `NFR-05` | `UC-09` | `FEAT-05` |
| `TC-023` | `AC-09.4`, `AC-07.4` | `UC-09`, `UC-07` | `FEAT-05`, `FEAT-04` |
| `TC-024` | `AC-10.1`, `AC-10.2`, `NFR-06`, `NFR-09` | `UC-10` | `FEAT-05` |
| `TC-025` | `AC-11.1`, `AC-11.2`, `NFR-08` | `UC-11` | `FEAT-06` |
| `TC-026` | `AC-11.3` | `UC-11` | `FEAT-06` |
| `TC-027` | `AC-12.1`, `NFR-04` | `UC-12` | `FEAT-06` |
| `TC-028` | `AC-12.2`, `NFR-04`, `NFR-08` | `UC-12` | `FEAT-06` |
| `TC-029` | `AC-13.1`, `AC-13.2` | `UC-13` | `FEAT-07` |
| `TC-030` | `AC-14.1` | `UC-14` | `FEAT-07` |
| `TC-031` | `AC-15.1`, `AC-15.2` | `UC-15` | `FEAT-08` |
| `TC-032` | `AC-15.3` | `UC-15` | `FEAT-08` |
| `TC-033` | `AC-14.2`, `AC-16.1`, `NFR-04` | `UC-14`, `UC-16` | `FEAT-07`, `FEAT-09` |
| `TC-034` | `AC-14.2`, `AC-16.2`, `NFR-04`, `NFR-05` | `UC-14`, `UC-16` | `FEAT-07`, `FEAT-09` |
| `TC-035` | `AC-14.3` | `UC-14` | `FEAT-07` |
| `TC-036` | `AC-16.3`, `NFR-04` | `UC-16` | `FEAT-09` |
| `TC-037` | `AC-16.4`, `NFR-04` | `UC-16` | `FEAT-09` |
| `TC-038` | `AC-14.4`, `AC-14.5`, `NFR-04` | `UC-14` | `FEAT-07` |
| `TC-039` | `AC-17.1` | `UC-17` | `FEAT-10` |
| `TC-040` | `AC-17.2` | `UC-17` | `FEAT-10` |
| `TC-041` | `AC-18.1` | `UC-18` | `FEAT-10` |
| `TC-042` | `AC-18.2` | `UC-18` | `FEAT-10` |
| `TC-043` | `AC-18.3`, `AC-19.2` | `UC-18`, `UC-19` | `FEAT-10` |
| `TC-044` | `AC-19.1`, `AC-19.3` | `UC-19` | `FEAT-10` |
| `TC-045` | `AC-20.1`, `AC-20.2`, `NFR-05` | `UC-20` | `FEAT-11` |
| `TC-046` | `AC-20.3`, `AC-20.4` | `UC-20` | `FEAT-11` |
| `TC-047` | `AC-21.1` | `UC-21` | `FEAT-11` |
| `TC-048` | `AC-21.2` | `UC-21` | `FEAT-11` |
| `TC-049` | `AC-21.3`, `AC-07.4`, `NFR-04`, `NFR-06` | `UC-21`, `UC-07` | `FEAT-11`, `FEAT-04` |
| `TC-050` | `AC-16.4`, `AC-21.4`, `NFR-04`, `NFR-05` | `UC-16`, `UC-21` | `FEAT-09`, `FEAT-11` |
| `TC-051` | `AC-22.1`, `NFR-12` | `UC-22` | `FEAT-12` |
| `TC-052` | `AC-22.2` | `UC-22` | `FEAT-12` |
| `TC-053` | `AC-22.3`, `AC-22.4`, `NFR-05` | `UC-22` | `FEAT-12` |
| `TC-054` | `AC-23.1`, `AC-23.2`, `AC-07.4` | `UC-23`, `UC-07` | `FEAT-13`, `FEAT-04` |
| `TC-055` | `AC-23.3`, `AC-25.3`, `NFR-03`, `NFR-05` | `UC-23`, `UC-25` | `FEAT-13`, `FEAT-14` |
| `TC-056` | `AC-24.1`, `AC-24.2` | `UC-24`, `UC-16` | `FEAT-14`, `FEAT-09` |
| `TC-057` | `AC-24.3`, `NFR-05` | `UC-24` | `FEAT-14` |
| `TC-058` | `AC-25.1` | `UC-25` | `FEAT-14` |
| `TC-059` | `AC-25.2`, `NFR-06` | `UC-25` | `FEAT-14` |
| `TC-060` | `NFR-07`, `NFR-08`, `NFR-10`, `NFR-11`, `NFR-12` | Kiểm thử kỹ thuật hệ thống | Hạ tầng & Bảo toàn dữ liệu |

---

## 6. Chuỗi truy vết PBI → UC → AC → mã nguồn → TC → bằng chứng

Mỗi AC được liệt kê đúng một lần trong bảng dưới. `PASS một phần` giữ nguyên các nhánh chưa được chạy hoặc còn phụ thuộc [quy tắc nghiệp vụ đã chốt](README.md#quy-tắc-xử-lý-đơn-hàng). Trạng thái từng TC chi tiết nằm tại [DOC-04 mục 4](04-test-cases.md#4-trạng-thái-thực-thi-theo-từng-tc-tại-mốc-4a3e2c4).

| PBI / UC | AC | Mã nguồn chính | TC và trạng thái bằng chứng |
| :--- | :--- | :--- | :--- |
| `PBI-01` · `UC-01` | `AC-01.1..01.4` | `modules/auth`, middleware phiên | `TC-001` PASS; `TC-002` chưa đối chiếu riêng; `TC-003` PASS; `TC-004` chưa đối chiếu riêng. |
| `PBI-01` · `UC-02` | `AC-02.1..02.3` | controller/projection theo vai trò trong auth, catalog, orders, inventory | `TC-005..007` PASS cho các nhánh Sprint 3 đã chạy. |
| `PBI-01` · `UC-03` | `AC-03.1..03.4` | `modules/admin/admin-users*` | `TC-008..011` PASS trên PostgreSQL mới. |
| `PBI-02` · `UC-04` | `AC-04.1..04.3` | `modules/admin/admin-carriers*`, transport | `TC-012`, `TC-013` PASS một phần; ma trận `inactive` chưa tách đủ. |
| `PBI-03` · `UC-05` | `AC-05.1`, `AC-05.2` | `modules/products` | `TC-006` PASS; `TC-014` PASS một phần. |
| `PBI-03` · `UC-06` | `AC-06.1`, `AC-06.2` | `modules/warehouses` | `TC-007` PASS; `TC-015` PASS một phần. |
| `PBI-03` · `UC-07` | `AC-07.1..07.4` | `modules/products`, `modules/warehouses` | `TC-016` chưa đối chiếu riêng; `TC-017`, `TC-018`, `TC-023`, `TC-049`, `TC-054` cung cấp bằng chứng từng phần. |
| `PBI-03` · `UC-08` | `AC-08.1`, `AC-08.2` | `modules/inventory` | `TC-007` PASS; `TC-019` PASS một phần. |
| `PBI-03` · `UC-09` | `AC-09.1..09.4` | `modules/inventory` | `TC-020`, `TC-023` PASS một phần; `TC-021`, `TC-022` chưa đối chiếu riêng ở báo cáo mục tiêu. |
| `PBI-03` · `UC-10` | `AC-10.1`, `AC-10.2` | `modules/inventory` và `InventoryMovement` | `TC-024` PASS một phần. |
| `PBI-04` · `UC-11` | `AC-11.1..11.3` | `modules/orders` | `TC-025`, `TC-026` PASS. |
| `PBI-04` · `UC-12` | `AC-12.1`, `AC-12.2` | `csv-import.parser`, `csv-order-import` | `TC-027`, `TC-028` PASS. |
| `PBI-04` · `UC-13` | `AC-13.1`, `AC-13.2` | `modules/orders`, reconciliation projection | `TC-006`, `TC-007`, `TC-029` PASS cho nhánh đã chạy. |
| `PBI-05` · `UC-14` | `AC-14.1`, `AC-14.2`, `AC-14.4`, `AC-14.5` | `modules/orders`, fulfillment hooks | `TC-030`, `TC-033`, `TC-034`, `TC-038` PASS. |
| `PBI-05` · `UC-14` | `AC-14.3` | `modules/orders`, `modules/transport` | [TC-035 đạt ngày 13/12 trên bản làm việc](ket-qua-kiem-thu-tich-hop.md). Khóa liên hệ từ lần bàn giao thành công đầu tiên. |
| `PBI-05` · `UC-15` | `AC-15.1` | order availability | `TC-031` PASS cho đủ/thiếu từng kho. |
| `PBI-05` · `UC-15` | `AC-15.2`, `AC-15.3` | order availability | `TC-031` PASS ngày 13/12, chọn kho thứ hai trong hai kho đủ hàng; `TC-032` PASS. |
| `PBI-05` · `UC-16` | `AC-16.1..16.3` | `reserve-order-allocation`, fulfillment | `TC-033`, `TC-034` PASS; `TC-036` PASS một phần cho phân bổ lại. |
| `PBI-05` · `UC-16` | `AC-16.4` | fulfillment phân bổ lại/hủy; API hủy lô bổ sung | `TC-037` PASS phần phân bổ lại; `TC-050` kiểm hủy riêng lô bù, hủy lặp và tranh chấp với bàn giao ngày 13/12, đạt. |
| `PBI-06` · `UC-17` | `AC-17.1`, `AC-17.2` | admin users, fulfillment staff assignment | `TC-039`, `TC-040` chưa đối chiếu riêng. |
| `PBI-06` · `UC-18` | `AC-18.1..18.3` | [`updateTask`](../../backend/src/modules/fulfillment/fulfillment.service.ts) · `PATCH /api/fulfillment/tasks/:id` · [Giao diện](../../frontend/src/features/fulfillment/FulfillmentPage.tsx) | [TC-042](../../backend/test/sprint3-fulfillment.integration.test.cjs) · [TC-041–043](../../backend/test/sprint3-task-lifecycle.integration.test.cjs) · [Kiểm thử giao diện](../../frontend/test/fulfillment-ui.test.tsx) · [Kết quả theo mốc](ket-qua-kiem-thu-tich-hop.md) |
| `PBI-06` · `UC-19` | `AC-19.1..19.3` | fulfillment task actions | `TC-043` chưa đối chiếu riêng; `TC-044` PASS. |
| `PBI-07` · `UC-20` | `AC-20.1`, `AC-20.2` | transport shipment service | `TC-045` PASS. |
| `PBI-07` · `UC-20` | `AC-20.3`, `AC-20.4` | transport shipment service | `TC-046` PASS một phần. |
| `PBI-07` · `UC-21` | `AC-21.1..21.4` | transport handover, inventory ledger | `TC-047..049` PASS; `TC-050` PASS một phần cho tranh chấp hiện hành. |
| `PBI-08` · `UC-22` | `AC-22.1..22.4` | `modules/reconciliation` | `TC-051..053` PASS. |
| `PBI-08` · `UC-23` | `AC-23.1..23.3` | reconciliation return receipt | `TC-054`, `TC-055` PASS. |
| `PBI-08` · `UC-24` | `AC-24.1..24.3` | reconciliation ceiling, fulfillment allocation | `TC-056`, `TC-057` PASS một phần; ngày 13/12 đã kiểm đạt điều kiện nhận đủ hàng hoàn tại kho gốc và tranh chấp lượng bù. |
| `PBI-08` · `UC-25` | `AC-25.1..25.3` | reconciliation close-short; `losses` trong `AuditLog` | `TC-055` PASS; `TC-058`, `TC-059` đã kiểm đối soát vật lý và bổ sung ca khai báo mất ngày 13/12, đạt trên các nhánh đã chạy. |

### Bằng chứng kỹ thuật và giới hạn kết luận

Bảng gồm các kết quả cũ và phần bổ sung được ghi ngày 13/12. [Báo cáo chạy lại](ket-qua-kiem-thu-tich-hop.md#kiểm-tra-bổ-sung-ngày-13122026) tách bản làm việc khỏi số liệu ngày 12/12 dưới đây.

- Backend unit `69/69`, Frontend API `4/4`, Frontend TS/React `29/29`, Sprint 3 HTTP/DB `22/22`, Admin integration `6/6`, check/lint/build và health mục tiêu đều đạt trên môi trường ghi trong báo cáo.
- `TC-060` đạt một phần với CSV 5.000 dòng `7,252 s`, đánh giá p95 `42,9 ms`, fixture nâng cấp và lô `ISSUED` cũ. Nghiệm thu trên bản sao DB đang vận hành và ngắt mạng ngoài ở cấp máy chưa được thực hiện.
- Bộ acceptance lịch sử `12` đạt, `38` lỗi dùng hợp đồng Sprint 1/2 đã nghỉ. Kết quả đó là bằng chứng cần lưu cho quản lý thay đổi, không thay thế bộ Sprint 3 và không được diễn giải thành 38 lỗi của đặc tả hiện hành.
