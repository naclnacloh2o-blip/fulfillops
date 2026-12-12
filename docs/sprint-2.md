# Sprint 2 — Danh sách đối chiếu bàn giao

Mốc mã nguồn [sprint-2](https://github.com/naclnacloh2o-blip/fulfillops/tree/sprint-2) tại `535777a` ghi nhận luồng phân bổ, vận hành kho và bàn giao. Lộ trình [ba sprint](phan-cong.md) ghi các việc còn lại của Sprint 3.

## Kiểm tra phạm vi Sprint 2

- [x] Điều phối viên xem tồn khả dụng, chọn đơn và duyệt phương án phân bổ. Kiên bổ sung dự thảo gợi ý nhiều kho và hiển thị số lượng chưa đủ. [Đặc tả phân bổ](specs/SPEC-004-warehouse-fulfillment.md)
- [x] Điều phối viên quản lý phân công kho và tác vụ. Giao bổ sung bỏ gán kho, có kiểm soát khi còn tác vụ mở. Nhân viên kho soạn hàng, xử lý sai lệch và xuất hàng theo trạng thái tác vụ. [Ca kiểm thử kho](testing/test-cases-sprint-2.md)
- [x] Điều phối viên lập vận đơn nháp cho lô đã xuất. Tuấn bổ sung xác nhận bàn giao khi số lượng nhận khớp từng mặt hàng của lô. [Đặc tả và ca bàn giao](specs/tv8-uc033-034-carrier-handover.md)

## Đối chiếu hồ sơ dự án

| Đầu mục | Hiện có tại mốc Sprint 2 | Cần bổ sung hoặc xác nhận |
| --- | --- | --- |
| Product Vision, Product Backlog và Sprint Backlog | [Mục tiêu và bối cảnh](business/business-context.md), [danh mục User Story](specs/user-stories.md), [kế hoạch Sprint 1](sprint-1.md), phạm vi Sprint 2 ở trên và [phân công](phan-cong.md). | Tổng hợp trạng thái bàn giao theo từng backlog item để đối soát bản cuối. |
| User Story, yêu cầu và truy vết | [BO](business/business-context.md), [BP](business/business-problems.md), [BR nền tảng](business/business-rules.md), [BR phân bổ và kho](specs/SPEC-004-warehouse-fulfillment.md), [ma trận truy vết](specs/traceability-matrix.md). | Đồng bộ yêu cầu, ca và kết quả theo đặc tả Sprint 3 khi tích hợp. |
| Wireframe, UML, ERD và thiết kế | Có [giao diện chạy được](../README.md#luồng-demo), [sơ đồ kiến trúc](architecture-fulfillment.md), [ERD nền tảng](thiet-ke-du-lieu-api.md#3-erd-đã-duyệt) và [sơ đồ trình tự bàn giao](specs/tv8-uc033-034-carrier-handover.md). | Chốt bộ wireframe, sơ đồ và phần trình bày mẫu thiết kế khớp phạm vi cuối. |
| Test plan, ca thử, dữ liệu và minh chứng | [Kịch bản kiểm thử nền tảng](kiem-thu-sprint-1.md), [TC-040–048](testing/test-cases-sprint-2.md), [CSV mẫu](mau/order_import.csv) và [báo cáo kiểm thử](testing/acceptance-report-sprint-2.md). Bộ tích hợp kho đạt 5/5 trên PostgreSQL cô lập. | Chạy lại kịch bản Playwright Sprint 2 trên đúng mốc trước khi dùng kết quả trình duyệt làm minh chứng. |
| Mã nguồn, build, môi trường và demo | [Mốc mã nguồn](https://github.com/naclnacloh2o-blip/fulfillops/tree/sprint-2), [Docker Compose](../compose.yaml), hướng dẫn [khởi chạy](../README.md#bắt-đầu) và [demo](../README.md#luồng-demo). | Chốt địa chỉ demo và tài khoản môi trường nộp nếu dùng môi trường triển khai riêng. |
| Đóng góp, slide và video | [Phân công theo thành viên](phan-cong.md) và lịch sử Git. | Gắn PR, commit hoặc minh chứng theo từng thành viên. Chốt slide và video bản nộp. |
