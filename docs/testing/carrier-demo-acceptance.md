# Nghiệm thu hoàn thiện CR-001 v0.3

- **Phạm vi đã duyệt** `0608932e740ac1b87600a956cf698be2ef9a408b`
- **Bàn giao Bước 2** `ef94fb76eb35a39b7ac821f6e47fea9ca6db2a08`
- **Mã và migration thu hồi** `86b6daf12e3a881bee256cdb25a1db698994a7a8`
- **Kiểm thử bổ sung** `691f827ccc99d0c3e178caf69d5abc1d0d40a106`
- **Kiểm kết quả mô phỏng trước khi ghi** `42922c4d65be9076e780eaac5ee9dfa2247ca9f8`
- **Nhánh** `refactor/carrier-demo`

| Tiêu chí | Kết quả và điểm tra cứu |
| --- | --- |
| 1. Bối cảnh, vấn đề, mục tiêu | Theo dõi từng lô của đơn nhiều kho, từ đã xuất đến bàn giao hoặc thu hồi. [Bối cảnh](../business/carrier-demo.md). |
| 2. Phạm vi và quyền | Năm nhóm nghiệp vụ, ba vai trò và Simulator local. Quyền điều phối, kho gốc và Admin được kiểm qua HTTP. [Spec](../specs/SPEC-007-carrier-demo.md). |
| 3. Luồng và vòng đời | Đơn hai kho `qa-f94df428-o0` đi từ X6/Y2 đến X10/Y4. Lô chưa bàn giao có thể thu hồi và đối soát từng dòng. |
| 4. Quy tắc nghiệp vụ | DRAFT giữ chỗ. Hủy nháp trả chỗ. Warehouse ghi phiếu và chỉ lượng đủ điều kiện tăng tồn. Lượt đã xuất giữ nguyên khi thu hồi. |
| 5. Use Case và phân rã | UC-033 tạo vận đơn, UC-034 bàn giao và UC-036 xử lý ngoại lệ theo BR-062. [API](../specs/SPEC-007-api-contract.md). |
| 6. Phân công | Giữ owner theo WBS. Chưa có review độc lập hoặc bằng chứng đóng góp của thành viên cho lượt hoàn thiện. [WBS](../carrier-demo-wbs.md). |
| 7. Overlap và dependency | Transport chốt yêu cầu, Warehouse đối soát và gọi Inventory, Orders tính tiến độ. Fulfillment dùng lệnh phân bổ có sẵn để thay lô gốc. [Ranh giới](../specs/carrier-demo-boundaries.md). |
| 8. Ví dụ đặc tả | Tranh handover và thu hồi cùng lô cho đúng một lệnh thành công. Kho xác nhận lại cùng key chỉ nhận kết quả phiếu cũ. |
| 9. Truy vết | BR-062 → FR-055 → AC-FR055-04–06 → C1.4/C1.6/C1.7 → TC-153–155 → API, PostgreSQL và Chromium. [RTM và biến thể còn thiếu](../specs/carrier-demo-traceability.md). |
| 10. Nghiệm thu và demo | 34/34 kiểm thử Carrier đạt. Hồi quy và Chromium chạy trên database riêng. Database đích chuyển đổi chưa được xác định. [Chạy lại](carrier-demo-runbook.md). |

## Phụ lục bằng chứng

- **Carrier.** `npm run test:carrier --workspace=@fulfillops/backend`. 12 unit test và 22 ca nghiệp vụ/kiểm tra tích hợp đạt, không có ca skip. Bao gồm các ca baseline, cạnh tranh Admin/Carrier, deadline ngay biên, hạ cap từ mặc định xuống 0 trước xuất, tra lịch sử đã dispatch, và TC-153–155. Phiếu thu hồi một phần ghi 2 đủ điều kiện, 1 hỏng, 1 thiếu. Ledger chỉ tăng đúng 2 một lần. Phần còn lại phải đối soát trước khi phân bổ thay lô gốc hoặc đóng thiếu. Lô con đã xuất vẫn tính lượt sau đổi mã và thu hồi.
- **Hồi quy.** `npm run test:release` qua trên DB riêng mới với cả hai migration. 47 unit test và 36 integration test backend, kịch bản HTTP Sprint 1 và 28 test frontend đều đạt.
- **Chromium offline.** Smoke chặn request ngoài loopback. Kiểm tiến độ X10/Y4, bàn giao, ghi FAILED, nhận trả, duyệt và xuất lô con. Điều phối yêu cầu thu hồi lô con, kho xác nhận thiếu kèm chứng cứ, lượt đã dùng còn nguyên. Màn Admin sửa cap. Gán kho và các thao tác task xuất trong smoke dùng API cục bộ. [Mã smoke](../../scripts/smoke-carrier-browser.py).
- **Build và dữ liệu.** Build, typecheck, lint, Compose config và diff kiểm tra qua. Hai migration áp dụng được trên DB sạch và fixture upgrade có lịch sử. Giữ ID, quan hệ, mức tồn, kết quả, audit và phiếu legacy. [Migration Carrier](../../backend/prisma/migrations/20261201160000_carrier_demo/migration.sql) · [Migration thu hồi](../../backend/prisma/migrations/20261201214000_pre_handover_recall/migration.sql).

## Mức nghiệm thu

RTM ghi 40/40 AC đạt hậu điều kiện chính trên bộ thử. TC-120 kiểm trực tiếp dữ liệu mô phỏng thiếu dòng, sai lượng hoặc thiếu lý do qua hàm được gọi trước khi lưu. Kiểm HTTP xác nhận rollback lỗi audit. Ca TC-119 về tranh ghi kết quả chạy lại riêng trên cùng bản API, một request trả 201 và request còn lại trả 409, cơ sở dữ liệu chỉ có một attempt.

## Database đích

- **Đã khôi phục kết nối local.** Container PostgreSQL cổng 5432 đã dừng. Sau khi khởi động lại, DB `fulfillops` phản hồi và chưa có bảng nghiệp vụ. Container local-view chạy ở cổng 55527, DB `fulfillops_demo` có schema legacy và 0 đơn. Preflight chỉ đọc trên DB này trả 0 chuyến mở, 0 dòng chưa đối soát và 0 lô giao lại legacy chưa khép.
- **Chuyển đổi đích còn chờ.** Checkout chưa có cấu hình xác nhận DB nào là đích. Hai volume cũ được giữ. Migration và flag Carrier chỉ dùng trên DB demo riêng ở cổng 55439. [Cách khởi động và preflight](carrier-demo-runbook.md#database-đích-và-chuyển-đổi-một-lần).
