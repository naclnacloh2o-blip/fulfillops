# CR-001 v0.3 · Phạm vi thu gọn và đề cương báo cáo

**Specified · Chờ xác nhận.** Kế thừa `d1d7d729517d9263739ffba112427f3b483dcc04`. Lượt này sửa tài liệu. [Mục lục](README.md) · [SPEC-007](SPEC-007-carrier-demo.md) · [RTM](carrier-demo-traceability.md).

## Phạm vi sau điều chỉnh

FulfillOps tổ chức năm nhóm: **quản trị hệ thống**, **quản lý đơn**, **kho và phân bổ**, **bàn giao đối tác**, **kiểm soát và ngoại lệ**. Kịch bản xuyên suốt là tiếp nhận đơn → phân bổ hai kho → giữ/soạn/xuất → tạo mã DEMO và bàn giao nguyên lô → ghi kết quả → thực nhận trả, giao lại hoặc đóng thiếu. [Bối cảnh, tác nhân, luồng và vòng đời](../business/carrier-demo.md).

## KEEP, SIMPLIFY, DEFER, LEGACY

| Loại | Trước → sau và lợi ích | Tác động SPEC/AC, API và dữ liệu | WBS và Test Case |
| --- | --- | --- | --- |
| KEEP | Tiếp nhận thủ công/CSV, tra đơn, sản phẩm/kho/tồn, chia kho/giữ/soạn/xuất. Dùng chung nền đã nghiệm thu. | SPEC-001–004, dữ liệu và API nền. Bổ sung filter thời gian đơn và đọc tiến độ trong phạm vi FR-058/059. | TV3/4/6/7 giữ ranh giới, TC-121/132 và ca hồi quy Sprint 1/2. |
| KEEP | Ba vai trò cố định, quản tài khoản, khóa/mở khóa và thu hồi phiên. | FR-050, hai AC cũ. API Admin và User/Session có audit; Admin đầu local và bảo vệ Admin cuối. | C1.2, TC-103–107. |
| SIMPLIFY | Hai cờ Carrier, bảng slot và confirm/replan → một cờ active, DRAFT giữ chỗ; PATCH chuyển chỗ hoặc hủy trả chỗ. | FR-051–053/057, một nguồn count CarrierShipment + hạn quy về ngày Việt Nam. Giữ race check và khóa Carrier. | C1.3–4, TC-108–117/133–136. |
| SIMPLIFY | Hai lần commit start/result và nhiều projection → một lần ghi kết quả sau bàn giao, một projection Orders. | FR-054/059. Bỏ route start và bộ trace riêng. Giữ số giao/thiếu/lỗi theo dòng, links và dữ liệu nguồn. | C1.4–5, TC-118–122/141–144. |
| SIMPLIFY | Hạn và evaluator riêng → cờ tính khi đọc. Giữ hạn riêng của vận đơn và của đơn, audit lần đổi. | FR-058. API đọc lọc theo hạn và quá hạn; command Orders đổi hạn. Không cần ghi bảng cảnh báo mới. | C1.4–5/8, TC-127/137–140. |
| SIMPLIFY | Snapshot/chia phiếu/cây lineage và hồ sơ mất riêng → một liên kết lô gốc, số lần tái xuất, phiếu thực nhận hai loại và CLOSED_SHORT có audit. | FR-055/060/061, giữ route receipt và owner command, kết quả thật bất biến. Không tăng tồn khi thất bại hoặc có tín hiệu hoàn. | C1.5–8, TC-123–127/145–152. |
| DEFER | Đề xuất/xếp hạng Carrier, tối ưu tuyến, phí, GPS, thông báo, scheduler mới, KPI/trace nâng cao và tích hợp hãng thật. | Giữ xuất xứ trong Spec v0.2 hoặc hồ sơ cũ. Không có API, schema, WBS triển khai hoặc ca nghiệm thu cho các chức năng đã hoãn trong v0.3. | Giữ TC/AC hiện hành để chứng minh chức năng còn hiệu lực, repoint ca có giả định cũ. |
| LEGACY | Hai đường vận hành sau cutover → đối soát bằng bản cũ trước chuyển, sau đó chỉ đọc Trip/Vehicle/Driver và giữ báo cáo. | FR-056. Giữ ID, bảng cũ, kết quả, tồn và audit. Không có marker/runtime legacy writer mới. | C1.9, TC-128–132. PostgreSQL local không phản hồi, chưa xác minh được DB đích có chuyến mở. |

V0.3 giữ **37 AC và 50 Test Case**, gồm các ca quyền, cạnh tranh chỗ cuối, rollback, chuyển đổi DB, bảo toàn tồn và demo offline. Điều chỉnh expected result ở các ca thuộc hành vi đã thu gọn. [Chi tiết thay đổi ID và hồi quy](carrier-demo-traceability.md).

## Quyết định cần xác nhận

- DRAFT giữ chỗ ngay khi tạo, tính ngày từ hạn bàn giao theo giờ Việt Nam. Hủy/đổi nháp giải phóng hoặc chuyển chỗ. Sang ngày khác phải sửa hạn; ca demo dùng Carrier có giới hạn 2, kiểm tranh chỗ dùng 1.
- Dùng một cấu hình chung mặc định **2 lần giao lại**, đếm ở mốc xuất lô con. Xử lý hàng không thể thu hồi ghi chứng cứ cùng CLOSED_SHORT. Hàng đang giữ hoặc việc đang thực hiện phải được đối soát trước.
- Đồng ý điều kiện chuyển đổi một lần. Khi có DB đích, kiểm DRAFT/READY/IN_TRANSIT và lượng legacy còn ngoài kho. Nếu có, hoàn thành đối soát bằng bản hiện hành trước khi bật bản mới cho DB đó. [Decision Log và kiểm kê](carrier-demo-design.md#nâng-cấp-và-chuyển-tiếp).

## Bước 2 tối giản

1. TV1/TV3 chốt preflight và migration cộng thêm, giữ quyền, dữ liệu lịch sử, Admin và Carrier. Thử DB sạch và DB nâng cấp trước khi bật.
2. TV6/TV7/TV8 giữ mốc ISSUED, nối tạo mã kiêm giữ chỗ, bàn giao nguyên lô, kết quả local và phiếu thực nhận. TV4/TV2 nối tiến độ, thời hạn và UI. Giao lại/đóng thiếu gọi đúng module sở hữu.
3. TV5 chạy một luồng hai kho, nhánh kết thúc thiếu, API/DB cạnh tranh, hồi quy và Chromium offline. Gắn kết quả thực thi với SHA, AC, Test Case và WBS. [WBS TV1–TV8](../carrier-demo-wbs.md).

## Đề cương báo cáo ngắn

1. **Bối cảnh, vấn đề, mục tiêu.** Một đơn có thể lấy hàng từ nhiều kho, cần truy được lô đã bàn giao và kết quả.
2. **Phạm vi và quyền.** Năm nhóm, ba vai trò và simulator nội bộ; dùng sơ đồ ngữ cảnh.
3. **Luồng tổng thể và vòng đời.** Từ đơn xác nhận đến lô xuất và vận đơn, theo hai kho của cùng fixture.
4. **Quy tắc tiêu biểu.** Tạo mã giữ chỗ, bàn giao chuyển trách nhiệm, thực nhận trả mới có thể tăng tồn.
5. **Use Case và phân rã.** Mở UC-033, UC-034 và UC-036 để giải thích ba mốc chính.
6. **Phân công.** Nêu một owner cho mỗi gói và bằng chứng thực tế có thể tra theo [WBS](../carrier-demo-wbs.md).
7. **Overlap và dependency.** Chỉ Warehouse gọi Inventory khi xác nhận trả. Control điều phối qua owner. [Ma trận tích hợp](carrier-demo-boundaries.md).
8. **Ví dụ đặc tả.** Hai điều phối viên cùng tạo lô cho chỗ cuối. Carrier lock → kiểm count → đúng một commit. [FR-057](carrier-demo-capacity-deadlines.md).
9. **Ví dụ truy vết.** BP-014 → UC-038/US-043 → FR-057/AC-FR057-03 → Transport C1.4 → TC-135. Bước 2 gắn file, commit và kết quả chạy thật.
10. **Nghiệm thu và demo.** Cho xem tiến độ X6/Y2 rồi X10/Y4, hoặc nhánh CLOSED_SHORT. Chỉ trình bày PASS CR-001 khi có bằng chứng cùng SHA.

Hồ sơ nghiệm thu ba Sprint và phần mở rộng giữ nguyên. Các kết quả triển khai CR-001 vẫn là Planned.
