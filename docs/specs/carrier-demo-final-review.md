# CR-001 · Bàn giao rà soát cuối đặc tả

**Bước 1.1 · Specified · Chờ duyệt SHA triển khai.** Phạm vi kiểm tra là bộ đặc tả CR-001 tại `721380eb66d00cf91a5d8cbe2f1df5d47af4cd03` và runtime tại `61b78a7455f938f8364987db683753fc153aad23`. [Mục lục](README.md#đề-xuất-sau-nghiệm-thu--đối-tác-giao-hàng-giả-lập).

## Những gì đổi từ 721380e

- Ghi nhận bốn phương án nghiệp vụ chủ dự án đã duyệt. Bổ sung bảo vệ Admin cuối, cách tiếp quản việc dang dở, và ranh giới giữa thao tác nghiệp vụ, điều khiển Simulator, tác vụ legacy.
- Thêm năng lực nhận lô theo ngày và reservation khi xác nhận phương án. Quy định hạn bàn giao của từng vận đơn và hạn giao đủ của đơn cùng các bộ lọc, Alert và lệnh gia hạn.
- Thêm số lượng và drill-down theo đơn, dòng, lô, mã và lần giao. Ghi rõ số giao thất bại lịch sử và số còn cần xử lý. Tách thực hoàn đủ/không đủ điều kiện, giới hạn giao lại và outcome đóng thiếu.
- Rà tám bề mặt từ Auth tới Control và lập bốn ma trận ranh giới, có code evidence, owner và contract test. `TRIP_REASSIGNMENT` cũ đã gọi TransportService. Vi phạm ghi trực tiếp còn ở các đường thay phân bổ, ghi phiếu/tồn nhận trả và tạo lô giao lại.
- Giữ ba Sprint chính thức, báo cáo nghiệm thu, ID và xuất xứ kết quả cũ. FR-050–056 và TC-103–132 giữ ID. Thêm FR-057–061, 20 AC và 20 Test Case; các ca mới chưa thực thi. [RTM và crosswalk](carrier-demo-traceability.md).

## Đánh giá theo 10 tiêu chí

| Tiêu chí | Bằng chứng và kết quả rà soát |
| --- | --- |
| 1. Business Analysis | BO-08/09 và BP-014/015 nối nhu cầu kho đa điểm với mốc chuyển giữ hàng và quản lý giao thiếu. Bảng tám module phân biệt Already Specified, Missing, Proposed và Out of Scope, có điều kiện và người xử lý. [Bối cảnh](../business/carrier-demo.md) · [Review hệ thống](../business/carrier-demo-system-review.md). |
| 2. Use Case | UC-031–037 giữ actor, trigger, điều kiện và luồng chuyển tiếp. UC-038–042 tách giữ slot, hạn, tra tiến độ, hàng hoàn và kết thúc thiếu. [SPEC-007](SPEC-007-carrier-demo.md) · [UC-038/039](carrier-demo-capacity-deadlines.md) · [UC-040–042](carrier-demo-quantities-recovery.md). |
| 3. User Story | US-036–047 liên kết mục tiêu và giá trị với Feature/UC/FR, từ quản trị có audit đến đối soát hàng hoàn. [Story index](user-stories.md). |
| 4. Feature và Functional Requirement | FEAT-016–021 và FR-050–061 có hành vi quan sát được. Ví dụ FR-057 có cạnh tranh slot cuối, FR-061 phân biệt kết thúc giao thiếu với DELIVERED. [RTM theo FR](carrier-demo-traceability.md). |
| 5. Overlap và Dependency | Bằng chứng trực tiếp từ RecommendationsService/ReturnsService và đường gọi Transport hợp lệ. Interface ràng buộc producer/consumer, quyền ghi và hậu điều kiện. TC-127/132 kiểm các nhánh còn được hỗ trợ. [Ma trận ranh giới](carrier-demo-boundaries.md). |
| 6. Decomposition | Order tiếp nhận, Fulfillment quản lượng/lô, Transport quản vận đơn/attempt, Inventory quản số dư và Control điều phối ngoại lệ. WBS C1.1–C1.18 ghi owner/reviewer Proposed, contract trước tích hợp, file dự kiến và DoD. [ERD/module](carrier-demo-design.md) · [WBS](../carrier-demo-wbs.md). |
| 7. Specification | Bảng chuyển trạng thái, mã lỗi, idempotency, RBAC, trường tìm/lọc/thứ tự và hậu điều kiện theo từng biên. FR-057/058 chốt nguồn giữ/hạn; FR-059–061 chốt tính theo dòng, chứng cứ và cấm ghi trùng. [Vòng đời](../business/carrier-demo.md) · [API](SPEC-007-api-contract.md). |
| 8. ID và Traceability | BO/BP/BR → UC/US → FEAT/FR/AC → thiết kế và đích code → TC/WBS/owner, có bảng truy ngược. Ví dụ BR-056 → UC-038/US-043 → FR-057/AC-FR057-03 → TC-135/C1.13. [RTM](carrier-demo-traceability.md). |
| 9. Test Case | 50 ca Planned, gồm quyền, PostgreSQL race/rollback, biên deadline, lời gọi owner, số lượng hai kho, lại nhiều vòng, đóng thiếu, upgrade và Chromium offline. [TC-103–132](../testing/test-cases-carrier-demo.md) · [TC-133–140](../testing/carrier-demo-capacity-deadlines-cases.md) · [TC-141–152](../testing/carrier-demo-quantities-recovery-cases.md). |
| 10. Implementation và Testing | Báo cáo Sprint có môi trường và revision lịch sử. CR-001 có code/test/migration Planned; bằng chứng nội dung và tính nhất quán tài liệu thuộc Bước 1.1. Bước 2 thu API, DB, audit, browser và release output theo đúng SHA. [Nghiệm thu Sprint 3](../testing/acceptance-report-sprint-3.md) · [Mở rộng ngoại lệ](../testing/acceptance-report-sprint-4.md) · [Gate D–F](../testing/test-cases-carrier-demo.md). |

## Kịch bản trình bày

1. Mở System Context và nêu đề bài: doanh nghiệp tiếp nhận, giữ hàng và xuất từ nhiều kho, đối tác giữ hàng từ bàn giao. So sánh bốn vai trò và phạm vi legacy. Chỉ Decision Log có đề xuất và xác nhận.
2. Mở đơn demo X10/Y4. Kiểm đáp ứng, phân A X6/Y4 và B X4, xác nhận giữ, phân công, soạn và xuất. Đối chiếu ledger DEDUCT. Cùng một đơn có hai lô và hai mã.
3. Cho xem đối tác có hai slot trong ngày N. Tạo nháp, xác nhận phương án giữ slot, thử đối tác hết chỗ và đọc lý do. Chỉ khi nhận nguyên lô mới chuyển custody và consume slot. Dùng nhánh sai số lượng để chỉ bằng chứng từ chối.
4. Chạy Simulator bằng điều khiển riêng: start hiển thị đang giao. Kết quả A giao X6/Y2 và B thất bại X4. Chỉ các dòng đã giao tăng delivered; đơn còn X4/Y2. Chỉ khác biệt giữa hạn bàn giao và hạn giao, và giữa quá hạn với thất bại.
5. Phát dự kiến hoàn rồi cho kho xác nhận Y2 và X3 + X1. Chỉ phần đủ điều kiện tăng tồn. Đọc lineage của lần giao lại, giữ/xuất và phát hai mã mới. Sau khi giao đủ, kết quả X10/Y4; đã xuất gross X14/Y6 và khách nhận X10/Y4. Dùng nhánh hỏng hoặc hết lượt để trình bày CLOSED_SHORT và ledger giữ đúng.
6. Mở trace và báo cáo: tìm một AC, TC và WBS theo hai chiều. Khi nghiệm thu Bước 2, trỏ tới đúng lần chạy, ảnh browser, HTTP/DB/audit và SHA.

## Câu hỏi phản biện

| Câu hỏi | Căn cứ trả lời |
| --- | --- |
| Tại sao một đơn có hai mã? Tạo mã đã chuyển giữ hàng chưa? | BR-050/051. Mỗi lô đã xuất có một vận đơn chưa hủy. Chỉ handover nhận nguyên lô mới chuyển custody. |
| Hai điều phối viên cùng chọn chỗ cuối thì sao? Có tự trả slot quá hạn không? | BR-056, TC-135/136. Snapshot đọc có thể cũ. Lệnh confirm serialize theo nguồn Carrier/ngày, kiểm lại rồi commit. Cần replan/cancel có lý do để giải phóng. |
| Có thể gia hạn mà không làm biến mất vi phạm đã xảy ra không? | BR-057, TC-138/139. Audit lưu hạn cũ/mới và mốc thực tế; cờ hiện tại dùng hạn có hiệu lực. |
| Phần lỗi mỗi lần giao có bị cộng vào số còn thiếu nhiều lần không? | BR-058, TC-141–144. Lịch sử gross theo sự kiện, số thiếu từ OrderItem trừ giao thực; lineage giới hạn dùng lại phần vật chất. |
| Tín hiệu hoàn hoặc một kiện bị hỏng có làm tăng tồn không? | BR-059 và TC-145–148. Phiếu vật lý tách đủ điều kiện và không đủ; chỉ lượng đủ ghi RETURN. Phần chưa về vẫn còn cần xử lý. |
| Hủy mã và tạo mã khác có lấy lại lượt giao lại không? | BR-060, TC-149/150. Lượt theo depth lineage tại issue và không gắn vào mã vận đơn. |
| Tại sao CLOSED_SHORT không ghi DELIVERED hay CANCELLED? | BR-060 và TC-151/152. Kết thúc xử lý nghiệp vụ có chứng cứ phần thiếu. Order.status và các dòng result vẫn giữ sự kiện thực tế. |
| Control phê duyệt thì ai ghi dữ liệu? Chứng minh có trùng quy tắc không? | Control giữ workflow và snapshot; owner thực thi trong cùng transaction theo bảng interface. TC-127 kiểm dispatch, stale và lỗi giữa chừng; TC-132 kiểm hồi quy. |
| Khóa người đang xử lý ảnh hưởng phiên và task ra sao? | BR-048, TC-103/106/107. Khóa phiên nguyên tử, giữ lịch sử; điều phối viên chuyển task đúng kho và yêu cầu kiểm lại trước xuất. |
| Làm sao chứng minh chạy khi đã ngắt Internet và còn đọc dữ liệu cũ? | TC-122/128/132. Chạy trên DB demo riêng, API nội bộ và Chromium cùng network capture; kiểm dữ liệu trước/sau migration và route drain đúng phạm vi. |

## Mức độ và điểm cần duyệt

| Mức | Điểm và xử lý |
| --- | --- |
| **Blocking trước Bước 2** | Duyệt SHA Spec này và DEC-CD-07–09. Chốt giữ slot khi confirm, hạn theo ngày Việt Nam và hạ limit từ ngày hiệu lực; hạn bàn giao và hạn giao tách nguồn; mặc định đề xuất 2 lần tái xuất theo dòng lineage, dải cấu hình 0–10 và điều kiện kết thúc giao thiếu. Nếu thay lựa chọn, cập nhật AC/migration/fixture liên quan trước khi code. |
| **Blocking để nghiệm thu Bước 2** | Race slot/phiên/lineage, bảo toàn số lượng khi hoàn và giao lại, ranh giới ghi của Control, DB trước/sau migration và Chromium offline phải có bằng chứng thực thi; ca chưa chạy ghi đúng mức. |
| **Non-blocking** | Các danh sách lịch sử hoặc nội bộ có contract chưa đồng đều về phân trang. Giữ đúng hành vi baseline ở phạm vi không bị ảnh hưởng; khóa hợp đồng mới và cung cấp test tại các màn đang đổi. Owner/reviewer chưa được nhóm xác nhận vẫn Proposed. |
| **Out of Scope** | Portal/API hãng thật, tối ưu tuyến, xe/nhân sự hãng, giá/COD, bàn giao một phần, bồi thường, phân hạng/cách ly chi tiết và mở lại CLOSED_SHORT. |

### Phạm vi Bước 2 khi SHA được duyệt

1. Migrate thêm dữ liệu quyền, Carrier, reservation theo ngày, shipment, event/attempt, hạn, phiếu hoàn phân loại, policy/lineage và disposition. Chạy DB trống và DB cũ, kiểm ID/FK/số dư và cutover.
2. Tích hợp Admin/Auth, Orders/Fulfillment/Warehouse/Inventory và Transport. Nối Control qua owner commands và đồng bộ UI theo quyền, lookup, overdue và trace.
3. Chạy unit/HTTP/PostgreSQL, regression release, migration, concurrency/rollback, OpenSpec strict và Chromium offline. Hoàn thành Gate D/E/F bằng RTM hai chiều, kết quả có SHA, hướng dẫn demo và bằng chứng reviewer/đóng góp thực tế.
