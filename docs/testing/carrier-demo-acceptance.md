# Nghiệm thu triển khai CR-001 v0.3

- **Spec đã duyệt** `0608932e740ac1b87600a956cf698be2ef9a408b`
- **Mã nguồn và test** `c13e9f76a803d46e8b33a7fb067f667ee9acdda4` và `5858108b4ab90bb0467799b097f8744a3bafaa83` trên `refactor/carrier-demo`
- **Migration** [20261201160000_carrier_demo](../../backend/prisma/migrations/20261201160000_carrier_demo/migration.sql).

| Tiêu chí | Kết quả và điểm tra cứu |
| --- | --- |
| 1. Bối cảnh, vấn đề, mục tiêu | Theo dõi kết quả từng lô của đơn nhiều kho và lượng còn phải xử lý. [Bối cảnh](../business/carrier-demo.md). |
| 2. Phạm vi và quyền | Năm nhóm nghiệp vụ, ba vai trò vận hành và Simulator local. RBAC được kiểm qua HTTP. [Spec](../specs/SPEC-007-carrier-demo.md). |
| 3. Luồng và vòng đời | Đơn hai kho `qa-3c27a69a-o0` đi từ X6/Y2 đến X10/Y4 sau thực nhận và xuất lô con. |
| 4. Quy tắc nghiệp vụ | DRAFT giữ chỗ ngay. Bàn giao nguyên lô. Chỉ thực nhận đủ điều kiện tăng tồn. Hai lượt được tiêu thụ khi xuất. |
| 5. Use Case và phân rã | UC-033 tạo vận đơn, UC-034 bàn giao, UC-036 xử lý ngoại lệ. [API](../specs/SPEC-007-api-contract.md). |
| 6. Phân công | Giữ owner module theo WBS C1.2–C1.9. SHA ghi nguồn triển khai, chưa có review độc lập của thành viên nhóm được xác nhận. [WBS](../carrier-demo-wbs.md). |
| 7. Overlap và dependency | Fulfillment ghi phiếu, Inventory ghi movement, Orders tính tiến độ. Control gọi command của module sở hữu. [Ranh giới](../specs/carrier-demo-boundaries.md). |
| 8. Ví dụ đặc tả | Hai yêu cầu tranh chỗ cuối cho kết quả 201 và 409. Hủy và chuyển nháp cập nhật lại chỗ còn. |
| 9. Truy vết | AC-FR057-03 → TC-135 → Transport C1.4 → hàm kiểm capacity và bài kiểm thử HTTP/PostgreSQL. [RTM và độ phủ](../specs/carrier-demo-traceability.md). |
| 10. Nghiệm thu và demo | 18 test Carrier và bộ hồi quy qua. Chromium chặn mọi request ngoài loopback và chạy đến xuất lô giao lại. PostgreSQL đích chưa được xác minh. [Chạy lại](carrier-demo-runbook.md). |

## Phụ lục bằng chứng

- PostgreSQL 16.14 tại cổng 55439. Migration qua trên database rỗng và trên schema có dữ liệu chuyến, kết quả, phiếu và tồn legacy. Preflight của fixture thấy DRAFT, READY, IN_TRANSIT và 1 đơn vị chưa đối soát sau khi hoàn tất chuyến. Khi nhập chứng cứ thực nhận vào fixture, preflight đạt và migration giữ nguyên giá trị lịch sử so sánh. Demo rỗng có 0 chuyến mở, 0 dòng chưa đối soát. Bản API Carrier từ chối mở cổng trên DB hồi quy có 8 chuyến mở và 6 dòng chưa đối soát. Trên DB demo, GET lịch sử trả 200 và ghi Trip, Vehicle, recommendation trả `409 LEGACY_READ_ONLY`. Các con số này thuộc DB thử.
- `npm run test:carrier --workspace=@fulfillops/backend` đạt 11 kiểm thử đơn vị và 7 kiểm thử HTTP hoặc PostgreSQL. Kiểm thử fault injection ở audit xác nhận kết quả ghi lỗi giữ HANDED_OVER, chưa có DeliveryAttempt, và retry cùng khóa commit được sau khi bỏ lỗi.
- Chromium kiểm tra chi tiết đơn đã giao X10/Y4, sau đó tạo `DEMO-20261201-E87F19D61BED`, bàn giao, ghi FAILED từ `DEMO_SERVICE`, phát dự kiến hoàn, xác nhận hàng trả bằng tài khoản kho và xuất lô giao lại. Smoke dùng API cục bộ cho thao tác gán kho và xử lý task xuất ở cuối, dùng giao diện cho vận đơn, thực nhận, duyệt giao lại, tra tài khoản và đổi giới hạn Carrier. [Mã smoke](../../scripts/smoke-carrier-browser.py).
- `npm run test:release` qua trên database hồi quy mới, gồm 47 unit test backend, 36 integration test backend, kịch bản HTTP Sprint 1 và 28 test frontend. Lượt chạy lại trên DB QA đã tích lũy vướng giả định trang đầu sản phẩm của kịch bản Sprint 1. Lượt cuối dùng database thử mới và giữ dữ liệu các lượt trước.
- Các kiểm tra build, typecheck, lint, Compose config và diff whitespace đạt. Các Test Case ghép tình huống trong cùng một test thực thi. Trạng thái **Từng phần** trong RTM dùng cho AC còn biến thể cần chạy riêng.

## Điều kiện bàn giao

- Cổng PostgreSQL 5432 và socket cục bộ chưa phản hồi. Docker daemon chưa có socket và checkout chưa có URI trỏ đến database đích. Số chuyến mở và số lượng chưa đối soát của DB đích vẫn chưa xác minh. [Thao tác kiểm tra và chuyển đổi](carrier-demo-runbook.md#database-đích-và-chuyển-đổi-một-lần).
- **Cần xác nhận nghiệp vụ nếu phát sinh lô đã xuất nhưng không thể bàn giao.** v0.3 yêu cầu xử lý vật lý qua luồng hiện có trước khi đóng thiếu. Luồng hiện có chỉ giải phóng giữ hàng trước khi xuất, còn hủy vận đơn nháp chỉ giải phóng chỗ Carrier. Lô đó tiếp tục chờ bàn giao và chặn đóng thiếu. Nhóm cần xác nhận chứng từ và nghiệp vụ để xử lý tình huống này.
