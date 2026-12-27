# Ma trận Truy vết Yêu cầu (Traceability Matrix) — Điều phối thực hiện đơn hàng

- **Mã tài liệu:** `DOC-05`
- **Trạng thái áp dụng:** Bản đặc tả chuẩn hóa hiện hành (Mục tiêu hoàn thiện **Sprint 3** của lộ trình 03 Sprint)
- **Tài liệu đối chiếu:** [01-business-requirements.md](01-business-requirements.md), [02-functional-specification.md](02-functional-specification.md), [03-non-functional-requirements.md](03-non-functional-requirements.md), [04-test-cases.md](04-test-cases.md), [07-delta-spec-v2.md](07-delta-spec-v2.md)
- **Mốc mã và bằng chứng:** bản cải tiến trên nhánh `main` (kế thừa mốc nộp gốc `sprint-3`, đã tích hợp bổ sung các bản vá kiểm thử/truy vết sau nộp), baseline Sprint 2 `535777a`, [báo cáo nghiệm thu tích hợp](ket-qua-kiem-thu-tich-hop.md).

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
| `NFR-03` | Thực thi phân quyền và cô lập dữ liệu tại Backend | `TC-005`, `TC-006`, `TC-007`, `TC-055` *(V2: `TC-101-A`, `TC-V2-04`)* |
| `NFR-04` | Tính nguyên tử và toàn vẹn giao dịch (All-or-Nothing) | `TC-020`, `TC-027`, `TC-028`, `TC-033`, `TC-034`, `TC-035`, `TC-036`, `TC-037`, `TC-038`, `TC-049`, `TC-050` *(V2: `TC-V2-03`)* |
| `NFR-05` | Kiểm soát đồng thời và bảo toàn bất biến số lượng | `TC-009`, `TC-022`, `TC-034`, `TC-035`, `TC-045`, `TC-050`, `TC-053`, `TC-055`, `TC-057` *(V2: `TC-V2-03`)* |
| `NFR-06` | Khả năng truy vết và tính bất biến của lịch sử | `TC-008`, `TC-010`, `TC-012`, `TC-017`, `TC-020`, `TC-024`, `TC-049`, `TC-059` *(V2: `TC-101-A`)* |
| `NFR-07` | Hiệu năng xử lý trong quy mô dự án | `TC-060` |
| `NFR-08` | Giới hạn tài nguyên và kiểm soát đầu vào | `TC-025`, `TC-028`, `TC-060` |
| `NFR-09` | Nhất quán thời gian hệ thống | `TC-001`, `TC-024` *(V2: `TC-V2-02`)* |
| `NFR-10` | Bảo toàn dữ liệu lịch sử và an toàn khi nâng cấp | `TC-016`, `TC-060` *(V2: `TC-V2-03`, `TC-V2-04`)* |
| `NFR-11` | Khả năng chẩn đoán vận hành và an toàn môi trường kiểm thử | `TC-060` |
| `NFR-12` | Khả năng bảo trì và chất lượng bản dựng *(và giao diện Sáng/Tối tại DOC-03 §2.1)* | `TC-051`, `TC-060` *(V2: `TC-V2-01`)* |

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
| `TC-035` | `AC-14.3`, `NFR-04`, `NFR-05` | `UC-14` | `FEAT-07` |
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

Mỗi cụm PBI và Use Case đối chiếu trực tiếp với mã nguồn trong `backend/src/` và kết quả kiểm thử trên bản tích hợp cuối nhánh `sprint-3` (xem bảng tổng hợp tại [DOC-04 mục 4](04-test-cases.md#4-tổng-hợp-kết-quả-thực-thi-bản-tích-hợp-cuối-sprint-3) và [Báo cáo nghiệm thu tích hợp](ket-qua-kiem-thu-tich-hop.md)).

| PBI / UC | AC | Mã nguồn chính | TC và trạng thái nghiệm thu |
| :--- | :--- | :--- | :--- |
| `PBI-01` · `UC-01..03` | `AC-01.1..03.4` | `modules/auth`, `modules/admin/admin-users*` | `TC-001`–`TC-011`: **11/11 PASS** (`admin-users-http.cjs`, `auth-api.integration.test.cjs`, `sprint3-orders.integration.test.cjs`). |
| `PBI-02` · `UC-04` | `AC-04.1..04.3` | `modules/admin/admin-carriers*`, `modules/transport` | `TC-012`, `TC-013`: **2/2 PASS** (`sprint3-catalog-inventory-http.cjs`, `sprint3-inactive-lifecycle.integration.test.cjs`). |
| `PBI-03` · `UC-05..10` | `AC-05.1..10.2` | `modules/products`, `modules/warehouses`, `modules/inventory` | `TC-014`–`TC-024`: **11/11 PASS** (`catalog.test.cjs`, `inventory.test.cjs`, `sprint3-catalog-inventory-http.cjs`, `sprint3-inactive-lifecycle.integration.test.cjs`). Với `TC-024`, đối chiếu thêm [bộ lọc, số dư và thử lại trên giao diện với API giả lập](../../frontend/test/catalog-inventory-ui.test.tsx) và [số dư, quyền đọc và tính bất biến qua HTTP](../../backend/test/sprint3-catalog-extra.integration.test.cjs). |
| `PBI-04` · `UC-11..13` | `AC-11.1..13.2` | `modules/orders`, `orders/csv-order-import` | `TC-025`–`TC-029`: **5/5 PASS** (`sprint3-orders.integration.test.cjs`, `sprint3-csv-http.integration.test.cjs`). |
| `PBI-05` · `UC-14..16` | `AC-14.1..16.4` | `modules/orders`, `modules/fulfillment/reserve-order-allocation`, `modules/transport` | `TC-030`–`TC-038`: **9/9 PASS** (bao gồm `TC-035` sửa liên hệ `QD-01` từ PR #6 `667aa0b`). |
| `PBI-06` · `UC-17..19` | `AC-17.1..19.3` | `modules/fulfillment` (`updateTask`, `PATCH /api/fulfillment/tasks/:id`), `FulfillmentPage.tsx` | `TC-039`–`TC-044`: **6/6 PASS** (bao gồm `TC-042` chuyển giao nhiệm vụ có lý do từ PR #7 `938e474` và `sprint3-task-lifecycle.integration.test.cjs`). |
| `PBI-07` · `UC-20..21` | `AC-20.1..21.4` | `modules/transport/carrier-shipment`, `InventoryMovement` | `TC-045`–`TC-050`: **6/6 PASS** (`carrier-shipment.test.cjs`, `sprint3-handover*.integration.test.cjs`, `reconciliation.integration.test.cjs`). |
| `PBI-08` · `UC-22..25` | `AC-22.1..25.3` | `modules/reconciliation`, `modules/fulfillment` | `TC-051`–`TC-059`: **9/9 PASS** (`reconciliation.test.cjs`, `reconciliation.integration.test.cjs`, `reconciliation-ui.test.tsx`). |

### Bằng chứng kỹ thuật và giới hạn kết luận

- Toàn bộ **59/59 ca kiểm thử nghiệp vụ lõi (`TC-001`–`TC-059`) đạt 100% (`PASS`)**; bộ kiểm thử tự động trên bản cải tiến V2 đạt **214/214 PASS** (`6` Admin HTTP, `81` Backend Unit, `4` Frontend API, `65` Frontend TS/React, `58` Sprint 3 HTTP/PostgreSQL — tách rõ `203` bài phạm vi Sprint 3/V2 hiện hành và `11` bài lịch sử giữ nguyên trong `test:release` gồm `4` `transport-ui.test.tsx`, `4` `control-ui.test.tsx`, `3` `control-ranking.test.cjs`) cùng `check`, `lint`, `build` và `git diff --check`.
- `TC-060` (phi chức năng tổng hợp `NFR-07/08/10/11/12`) đạt **PASS một phần**: đã kiểm chứng `check`/`lint`/`build`, `/api/health/database` (`200` và `503` khi dừng DB thật), CSV `5.000` dòng (`1,99–7,25 s`), đánh giá `p95` (`8,5–42,9 ms`) và nâng cấp 9 migration trên fixture; còn giới hạn ở việc chưa rút mạng cấp hệ điều hành và chưa chạy trên bản sao DB vận hành thực.
- Tập lệnh acceptance lịch sử của Sprint 1–2 kiểm tra hợp đồng cũ (chia đơn đa kho, tài xế `DRIVER`, trừ tồn ở bước `issue`) nên chỉ lưu làm bằng chứng quản lý thay đổi, không thay thế bộ kiểm thử Sprint 3.

---

## 7. Truy vết Bổ sung Bản Cải tiến V2

Bảng dưới đây nối đầy đủ 10 Delta của [DOC-07](07-delta-spec-v2.md) và 05 trọng tâm rà soát (Hộp thông báo, Sáng/Tối, Gợi ý mã đơn, Giữ hàng đơn lịch sử, API chuyến cũ) tới yêu cầu, `AC`, `TC`, mã nguồn và phân tách rõ **bằng chứng giả lập (unit/JSDOM)** với **bằng chứng chạy thật (HTTP + PostgreSQL + Chrome)**.

> **Chống trùng mã Feature:** `SPEC-006:FEAT-013` (Cảnh báo vận hành) tách biệt hoàn toàn với `FEAT-13` của Sprint 3 (Quản lý hàng hoàn / `UC-23`); các mã gốc `UC-026-A`, `US-029-A`, `FR-040-A`, `AC-FR040-A-01`, `TC-101-A` được bảo toàn nguyên vẹn.

| Mã Delta / Trọng tâm | Phân loại phạm vi | Yêu cầu / UC / NFR / BR | AC | TC (`DOC-04`) | Mã nguồn chính | Bằng chứng kiểm chứng (tách giả lập vs thật) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `DELTA-ADD-01` · Hộp thông báo | Overlay V2 chỉ đọc *(ngoài 25 UC lõi; cần cô xác nhận)* | `UC-026-A` · `US-029-A` · `FR-040-A` · `SPEC-006:FEAT-013` (≠ `FEAT-13`) · `BR-02`, `BR-09` · `NFR-03`, `NFR-06` | `AC-FR040-A-01` (`AC-V2-ADD01.1..01.3`) | `TC-101-A` | `alert-inbox.module.ts`, `alert-inbox.controller.ts`, `alerts.service.ts`, `NotificationsPage.tsx`, `App.tsx` | *UI giả lập:* `notifications-ui.test.tsx` (`8/8`), `auth-ui.test.tsx` (`+1` regression mô tả chỉ đọc). *API/DB/Chrome thật:* `alert-inbox.integration.test.cjs` (`4/4`, gồm regression RED→GREEN cho `ORDER_DELIVERY_OVERDUE` khi `CLOSED_SHORT`/`DELIVERED`/`CANCELLED`, `DELIVERY_FAILED_OR_PARTIAL` bám `carrier_shipments` và tự đóng khi `CLOSED_SHORT`/giao bù đủ, `TRANSPORT_DATA_MISSING` không báo động giả thiếu khối lượng tùy chọn và tự đóng cảnh báo cũ) + chạy cô lập `FULFILLOPS_ALERT_INTERVAL_MS=1500` & Chrome thật. |
| `DELTA-ADD-02` · Sáng / Tối | Bổ trợ UX V2 *(không tạo UC nghiệp vụ)* | `DOC-03 §2.1` · `NFR-12` | `AC-V2-ADD02.1..02.3` | `TC-V2-01` | `theme.ts`, `main.tsx`, `App.tsx`, `styles.css` | *UI JSDOM:* `auth-ui.test.tsx` (`4/4` ca `dark mode|Storage`). *Chrome thật:* OS dark/light, lưu reload + login/logout, tiêm `SecurityError` chặn `localStorage`, ảnh `giao-dien-kho-ton.png`. |
| `DELTA-MOD-01` · Lý do sửa & `AuditLog` | Sửa lỗi lệch `NFR-06` | `UC-14`, `UC-21`, `UC-23` · `BR-09` · `NFR-06` | `AC-14.3`, `AC-21.3`, `AC-23.2`, `AC-V2-MOD01.1..01.3` | `TC-035`, `TC-049`, `TC-054` | `orders.validation.ts`, `orders.service.ts`, `carrier-shipment.service.ts`, `reconciliation.service.ts` | *API/DB thật:* `sprint3-handover-legacy.integration.test.cjs` (`B14 NFR-06`), `reconciliation.integration.test.cjs` (`RETURN_RECEIPT_CONFIRMED`), kiểm trực tiếp bảng `audit_logs` sau Chrome E2E. |
| `DELTA-MOD-02` · Lọc đơn tiến độ & hạn giao VN | Chuẩn hóa `UC-13` | `UC-13` · `BR-02`, `BR-23`, `BR-24` · `NFR-09` | `AC-13.1`, `AC-13.2`, `AC-V2-MOD02.1..02.3` | `TC-029` | `fulfillment-status.ts`, `orders.service.ts`, `orders.validation.ts`, `transport.service.ts`, `OrdersPage.tsx` | *UI giả lập:* `order-workflow-ui.test.tsx` (gồm regression RED→GREEN sửa mô tả chỉ đọc `WAREHOUSE_STAFF` tại `OrdersPage.tsx:450` khớp `AC-13.2`). *API/DB thật:* `reconciliation.integration.test.cjs` (`B14 TC-029` + `/audit` `400`). |
| `DELTA-MOD-03` · Lọc lịch sử tồn kho | Mở rộng `UC-10` | `UC-10` · `BR-02`, `BR-09` · `NFR-06`, `NFR-09` | `AC-10.1`, `AC-10.2`, `AC-V2-MOD03.1..03.2` | `TC-024` | `inventory.controller.ts`, `inventory.service.ts`, `CatalogInventoryPage.tsx` | *UI giả lập:* `catalog-inventory-ui.test.tsx`. *API/DB thật:* `sprint3-catalog-extra.integration.test.cjs`. |
| `DELTA-MOD-04` · Củng cố `reserveOrderAllocation` | Phòng thủ sâu `UC-16/24` | `UC-16`, `UC-24` · `BR-07`, `BR-12`, `BR-13` · `NFR-04`, `NFR-05` | `AC-16.1`, `AC-16.2`, `AC-24.2`, `AC-V2-MOD04.1..04.2` | `TC-033`, `TC-034`, `TC-056` | `reserve-order-allocation.ts` | *Unit:* `reserve-order-allocation.test.cjs` (`4/4`). *API/DB thật:* `sprint3-orders.integration.test.cjs` (`TC-031..034`). |
| `DELTA-MOD-05` · Gợi ý mã đơn & CSV lỗi lưu | Cải thiện `UC-11` & `UC-12` | `UC-11`, `UC-12` · `BR-10`, `BR-11` · `NFR-01`, `NFR-04`, `NFR-09` | `AC-11.1`, `AC-12.1`, `AC-12.2`, `AC-V2-MOD05.1..05.3` | `TC-025`, `TC-027`, `TC-028`, `TC-V2-02` | `orders.controller.ts`, `orders.service.ts`, `OrdersPage.tsx`, `docs/mau/order_import.csv` | *Unit:* `orders.test.cjs` (`suggestCode` `999→1000→1001`). *UI giả lập:* `order-workflow-ui.test.tsx` (`5` ca race/lỗi). *API/DB/Chrome thật:* `sprint3-orders.integration.test.cjs` (`TC-V2-02` trong `test:sprint3`), `sprint3-handover-legacy.integration.test.cjs` (`B14 TC-028`) và Chrome thật giữ mã `dh-chrome-manual-p9` khi trễ `500ms`. |
| `DELTA-MOD-06` · Sửa mâu thuẫn `Origin`/`CSRF`, `TC-037`, hoàn hỗn hợp | Chuẩn hóa tài liệu & tăng test | `UC-01`, `UC-16`, `UC-23` · `BR-01`, `BR-15`, `BR-22` · `NFR-02` | `AC-01.4`, `AC-16.4`, `AC-23.2`, `AC-V2-MOD06.1..06.2` | `TC-004`, `TC-037`, `TC-054` | `sprint3-session.integration.test.cjs`, `sprint3-handover-legacy.integration.test.cjs`, `reconciliation.integration.test.cjs` | *API/DB thật:* `B14 TC-004`, `B14 TC-037`, `TC-054` hỗn hợp + phép thử làm sai Mutant M1 (`94 !== 93`). |
| `DELTA-REM-01` · Bỏ `daily_lot_limit` | Dọn tàn dư lệch `BR-04` | `UC-04`, `UC-20` · `BR-04` | `AC-04.1`, `AC-V2-REM01.1` | `TC-012` | `carrier-shipment.service.ts`, `carrier-shipment-api.ts` | *Unit/UI:* `admin-carriers.test.cjs`, `carrier-handover-ui.test.tsx`. *API thật:* `sprint3-catalog-inventory-http.cjs` + kiểm trực tiếp `GET /api/carrier-demo/carriers/eligible`. |
| `DELTA-REM-02` · Dọn rác & `openspec/` | Làm sạch kho bàn giao | `NFR-12` | `AC-V2-REM02.1` | `TC-060` | `README.md`, `ket-qua-kiem-thu-tich-hop.md`, `doi-chieu-b.md` | Kiểm tra cây thư mục, `check/lint/build`, `214/214 PASS` tự chứa trên V2. |
| Giữ hàng đơn lịch sử (`UC-16` tương thích) | Tương thích dữ liệu nâng cấp (`NFR-10`) | `UC-16` (nhánh ngoại lệ tương thích) · `BR-12`, `BR-13` · `NFR-04`, `NFR-05`, `NFR-10` | `AC-16.1`, `AC-16.2` | `TC-V2-03` | `fulfillment.controller.ts` (`POST /fulfillment/orders/:id/approve`), `fulfillment.service.ts`, `FulfillmentPage.tsx` (`L386–404`) | *UI giả lập:* `fulfillment-ui.test.tsx` (`TC-032/033`). *API/DB/Chrome thật:* `sprint3-fulfillment.integration.test.cjs` (`TC-V2-03` trong `test:sprint3`: duyệt 1 kho `HELD`/`PENDING`/`RESERVE`/`ALLOCATION_RESERVED`, chặn đủ `6/6` lỗi gồm `403`, `SINGLE_WAREHOUSE_REQUIRED`, `ORDER_ALREADY_ALLOCATED`) + Chrome thật trên `/fulfillment`. |
| API `/api/transport/trips*` | Tương thích lịch sử chỉ đọc *(không có màn hình)* | `DOC-01 §1.5.1/§1.6` · `NFR-03`, `NFR-10` | `NFR-03`, `NFR-10` | `TC-V2-04` | `transport.controller.ts` (`GET /transport/trips`, `GET /transport/trips/:id`), `transport.service.ts` | *API/DB/Chrome thật:* chạy cô lập (`COORDINATOR` `200`, `STAFF`/`ADMIN` `403`, `4` route đội xe ghi `404`, Chrome `/transport` gọi `0` lần `/api/transport/trips*`). |

---

## 8. Truy vết Ngược Toàn Hệ thống (`App.tsx` Routes, `AppModule` Controllers & Tệp Lưu Lịch sử)

Bảng dưới đây dò ngược toàn bộ tuyến đang mở ở giao diện (`frontend/src/app/App.tsx`), toàn bộ controller đang gắn trong `backend/src/app.module.ts`, và các tệp cũ còn nằm trong repo nhưng **không được gắn route** (file còn trong repo không chứng minh tính năng đang chạy):

| Thành phần (Route / Controller / Tệp) | Vai trò được phép | Phân loại | Yêu cầu & Căn cứ nghiệm thu |
| :--- | :--- | :--- | :--- |
| `/` (Tổng quan) + `GET /api/health`, `/api/health/database` (`HealthController`) + nút Sáng/Tối | 3 vai trò (`health` công khai) | **Đang dùng chính thức** *(+ UX Sáng/Tối V2)* | `UC-01`, `NFR-11`, `DOC-03 §2.1` (`TC-060`, `TC-V2-01`). |
| `/admin/users` → `AdminPage` · `AdminUsersController` (`/api/admin/users*`) | `ADMIN` | **Đang dùng chính thức** | `UC-03` (`TC-008..011`). |
| `/admin/carriers` → `PartnerAdminPage` · `AdminCarriersController` (`/api/admin/carriers*`) | `ADMIN` | **Đang dùng chính thức** | `UC-04` (`TC-012..013`). |
| `/products`, `/inventory` → `CatalogInventoryPage` · `ProductsController`, `WarehousesController`, `InventoryController` | `COORDINATOR`, `WAREHOUSE_STAFF` (theo phạm vi) | **Đang dùng chính thức** | `UC-05..10` (`TC-014..024`). |
| `/orders`, `/imports` → `OrdersPage`, `OrderCsvImportPage` · `OrdersController` (gồm `suggest-code`), `OrderImportsController` | `COORDINATOR`, `WAREHOUSE_STAFF` (chỉ đọc theo kho) | **Đang dùng chính thức** | `UC-11..15` (`TC-025..038`, `TC-V2-02`). |
| `/fulfillment` → `FulfillmentPage` · `FulfillmentController` (`/staff*`, `GET /`, `PATCH /tasks/:id`) | `COORDINATOR`, `WAREHOUSE_STAFF` | **Đang dùng chính thức** | `UC-16..19` (`TC-039..044`). |
| `/fulfillment` thẻ *"Giữ hàng cho đơn lịch sử"* · `POST /api/fulfillment/orders/:id/approve` | `COORDINATOR` | **Tương thích lịch sử** *(dữ liệu nâng cấp trước Sprint 3)* | `UC-16` nhánh tương thích, `NFR-10` (`TC-V2-03`). |
| `/transport` → `CarrierHandoverPanel` · `CarrierShipmentController` (`/api/carrier-demo/*`) & `GET /api/transport/orders/:id/progress` | `COORDINATOR` *(progress: + `WAREHOUSE_STAFF`)* | **Đang dùng chính thức** | `UC-13`, `UC-20..21` (`TC-029`, `TC-045..050`). |
| `GET /api/transport/trips`, `GET /api/transport/trips/:id` (`TransportController`) — *không có màn hình* | `COORDINATOR` | **Tương thích lịch sử chỉ đọc** *(không tạo chuyến mới)* | `DOC-01 §1.5.1`, `NFR-10` (`TC-V2-04`). |
| `/control` → `ReconciliationPage` · `ReconciliationController` (`/api/reconciliation/*`) | `COORDINATOR`, `WAREHOUSE_STAFF` (nhận hoàn đúng kho) | **Đang dùng chính thức** | `UC-22..25` (`TC-051..059`). |
| `/notifications` → `NotificationsPage` · `AlertInboxController` (`GET /api/control/alerts`) & `AlertsService` | `COORDINATOR` (chỉ đọc) | **Overlay V2 chỉ đọc** *(ngoài 25 UC lõi, chờ cô xác nhận)* | `UC-026-A`, `SPEC-006 §24-A` (`TC-101-A`). |
| `ControlModule` (`AlertsController`, `DashboardController`, `RecommendationsController`, `ReturnsController`), các hàm ghi trong `TransportService`, `ControlPage.tsx`, `TransportPage.tsx` | Không áp dụng *(không gắn trong `AppModule` / `App.tsx`)* | **Ngoài phạm vi (tệp lưu lịch sử chưa xóa, mọi route ghi trả `404`)** | `DOC-01 §1.6` (`TC-101-A`, `TC-V2-04`). |
