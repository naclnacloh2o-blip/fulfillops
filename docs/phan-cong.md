# Kế hoạch ba sprint và phân công Nhóm 14

## Sprint 1 — Nền tảng và tiếp nhận đơn

TV1 và TV2 thiết kế hệ thống, thiết lập môi trường, làm xác thực và giao diện chung. TV3 làm danh mục, kho, tồn và dữ liệu mẫu. TV4 làm đơn hàng, CSV và kiểm tra đáp ứng. TV5 chuẩn bị và chạy kiểm thử nền tảng. [Kế hoạch Sprint 1](sprint-1.md) · [Kết quả Sprint 1](testing/acceptance-report-sprint-1.md)

## Sprint 2 — Thực hiện đơn và bàn giao

| Thành viên | Đầu việc ở mốc Sprint 2 |
| --- | --- |
| **TV1 — Nguyễn Minh Khôi** | Điều phối tích hợp, rà các thay đổi dùng chung và chốt mốc Sprint 2. |
| **TV2 — Nguyễn Duy Anh** | Phối hợp giao diện và luồng theo vai trò. |
| **TV3 — Vũ Đức Tùng** | Cung cấp danh mục và tồn kho làm đầu vào cho phân bổ. |
| **TV4 — Hoàng Bình Ngọc Quý** | Cung cấp luồng đơn hàng, CSV và dữ liệu kiểm tra đáp ứng. |
| **TV5 — Lương Tuấn Anh** | Chuẩn bị dữ liệu, ca kiểm thử và đối chiếu báo cáo chạy theo commit. |
| **TV6 — Phan Trung Kiên** | Gợi ý dự thảo phân bổ đa kho theo tồn khả dụng và báo lượng chưa đủ. |
| **TV7 — Trần Ngọc Giao** | Quản lý nhân viên và tác vụ kho. Bổ sung bỏ gán kho khi nhân viên đã hết tác vụ mở. |
| **TV8 — Trần Ngọc Tuấn** | Lập vận đơn nháp từ lô đã xuất và xác nhận bàn giao đủ từng mặt hàng. |

Tag [`sprint-2`](https://github.com/naclnacloh2o-blip/fulfillops/tree/sprint-2) tại `535777a` chứa phần TV6 và TV7 cùng vận đơn/bàn giao của TV8 đã vào qua PR #1. [Checklist và minh chứng Sprint 2](sprint-2.md)

## Sprint 3 — Chuẩn hóa và hoàn thiện

| Thành viên | Phạm vi phụ trách trong Sprint 3 |
| --- | --- |
| **TV1** | Tài khoản, phân quyền ba vai trò và ghép hệ thống. |
| **TV2** | Điều hướng theo vai trò, hiển thị đúng phạm vi kho và ghép giao diện. |
| **TV3** | Danh mục đối tác, sản phẩm, kho và sổ tồn. |
| **TV4** | Tiếp nhận đơn, theo dõi từng mặt hàng và đề xuất kho đủ toàn bộ đơn. |
| **TV5** | Giả lập kết quả giao đủ, giao một phần và giao thất bại. Chuẩn bị kiểm thử tích hợp. |
| **TV6** | Gắn xác nhận đơn với giữ đủ hàng tại một kho. Xử lý giao bổ sung hoặc đóng đơn thiếu. |
| **TV7** | Phân công và xử lý sai lệch kho, soạn tới mốc sẵn sàng, xác nhận thực nhận hàng hoàn. |
| **TV8** | Chuẩn hóa vận đơn và bàn giao. Chuyển thời điểm trừ tồn thực tế sang xác nhận bàn giao đủ. |

Đối chiếu chi tiết kết quả tích hợp theo lịch sử Git và kết quả chạy kiểm thử xem tại [Phân công & sổ đối chiếu commit Sprint 3](sprint-3/phan-cong-va-doi-chieu-commit.md) và [Báo cáo nghiệm thu tích hợp Sprint 3](sprint-3/ket-qua-kiem-thu-tich-hop.md).
