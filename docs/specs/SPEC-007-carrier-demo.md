# SPEC-007 · Đối tác giao hàng giả lập

**CR-001 v0.3.** Phạm vi thu gọn được duyệt tại `0608932`. Lượt hoàn thiện bổ sung quy tắc đã duyệt cho lô xuất kho chưa bàn giao. [API](SPEC-007-api-contract.md) · [RTM](carrier-demo-traceability.md).

## 1. Mục tiêu và phạm vi

Bàn giao phần hàng đã xuất cho đối tác, lưu mã vận đơn và cập nhật kết quả để điều phối viên xem đã giao, còn thiếu và giao thất bại. FulfillOps quản lý đơn và kho đa điểm. Đối tác nhận trách nhiệm giữ hàng sau khi xác nhận nhận nguyên lô. Dịch vụ nội bộ giả lập việc nhận, giao và hoàn hàng.

| Nhóm | Phạm vi |
| --- | --- |
| Quản trị | Ba vai trò cố định. Cấp tài khoản, đổi vai trò, khóa/mở khóa, danh mục Carrier. |
| Đơn hàng | Kế thừa tiếp nhận thủ công/CSV, xác nhận, tra cứu theo từ khóa, trạng thái và thời gian. Tính tiến độ theo dòng, lưu hạn giao đủ của đơn. |
| Kho và phân bổ | Kế thừa sản phẩm, kho, tồn, phân bổ, giữ hàng, soạn và xuất. Kho xác nhận thực nhận hàng trả và thu hồi hàng chưa bàn giao. |
| Bàn giao | Chọn Carrier đang hoạt động còn chỗ theo ngày, tạo mã DEMO cho lô đã xuất, bàn giao nguyên lô, cờ quá hạn bàn giao, kết quả theo dòng. |
| Ngoại lệ | Hiển thị thiếu hàng, quá hạn và giao thiếu/thất bại. Thực nhận trả, thu hồi trước bàn giao, giao lại có giới hạn và kết thúc thiếu có chứng cứ. |

[Business Context, actor và luồng tổng thể](../business/carrier-demo.md). [SPEC-001–004](README.md#đặc-tả-của-các-phiên-bản-đã-nghiệm-thu) tiếp tục là nguồn nghiệp vụ nền. [SPEC-005/006 và hồ sơ Sprint](README.md#đặc-tả-của-các-phiên-bản-đã-nghiệm-thu) truy được theo bản nghiệm thu. Công việc mới về xe/tài xế, GPS, tuyến, phí, hãng thật, xếp hạng/gợi ý đối tác, scheduler thông báo, KPI nâng cao và phân quyền động nằm ngoài đợt này.

## 2. Tác nhân và phạm vi quyền

| Tác nhân | Quyền và trách nhiệm |
| --- | --- |
| ADMIN | Tạo/sửa, khóa/mở khóa, đổi vai trò User và quản Carrier. Không tự có quyền điều chỉnh nghiệp vụ. Admin đầu tạo bằng lệnh local, kiểm tối thiểu một Admin active. |
| COORDINATOR | Giữ quyền điều phối đơn, tồn, phân công và kho theo SPEC nền. Chọn Carrier/đổi hoặc hủy nháp, xác nhận bàn giao, kích hoạt simulator, yêu cầu thu hồi lô chưa bàn giao, xử lý giao thiếu, duyệt giao lại hoặc đóng thiếu. |
| WAREHOUSE_STAFF | Thao tác task theo kho/người được gán. Xác nhận thực nhận đúng kho và phân loại đủ/không đủ điều kiện nhập tồn và đối soát phần không thu hồi được. |
| Simulator | Service trong monolith, tạo mã và sinh kết quả demo cố định. Kết quả có nguồn DEMO_SERVICE, timestamp và người kích hoạt. Chứng cứ nhận hàng mô phỏng vẫn đi qua quyền bàn giao của Coordinator. |
| Người vận hành triển khai | Kiểm kê dữ liệu Trip trước khi bật bản mới. Nếu có chuyến mở, giải quyết qua nghiệp vụ hiện tại trước khi chuyển. |

`DRIVER` giữ giá trị lịch sử. Sau khi bật bản mới, không cấp vai trò này, chặn phiên/đăng nhập DRIVER trên hệ thống mới và giữ dữ liệu được đọc qua quyền Coordinator. Các quyền API được kiểm ở server. Admin không thay chức năng gán kho của Coordinator.

## 3. Quy tắc và vòng đời

| ID | Quy tắc và hậu điều kiện |
| --- | --- |
| BR-048 | Role cố định. Thao tác quản trị dùng audit, cập nhật cạnh tranh được phát hiện. Khóa/đổi quyền thu hồi phiên trong cùng giao dịch. Mở khóa cần đăng nhập mới. Admin cuối không được khóa hoặc hạ quyền, kể cả hai thao tác tranh nhau. Nếu staff còn làm task, khóa vẫn hiệu lực, Coordinator chuyển giao đúng kho có lý do và giữ lượng đã giữ. Đổi role khỏi staff cần xử lý task đang dở trước. |
| BR-049/056 | Carrier có code duy nhất, một cờ active và giới hạn số lô/ngày do Admin nhập. DRAFT giữ một chỗ ngay khi tạo. Tính ngày theo hạn bàn giao quy đổi sang giờ Việt Nam. Hủy nháp trả chỗ. Bàn giao giữ chỗ đã dùng trong ngày đó, kể cả khi giao lỗi. [Hợp đồng năng lực](carrier-demo-capacity-deadlines.md). |
| BR-050 | Một Allocation ISSUED có tối đa một CarrierShipment chưa hủy. Transport cấp mã DEMO duy nhất và lưu ID nguồn. Chỉ nháp được đổi Carrier/ngày hoặc hủy, dữ liệu lịch sử giữ nguyên. Đổi chỗ cạnh tranh được kiểm lại trong transaction. Không đưa lô đã khởi hành ở Trip cũ sang vận đơn mới. |
| BR-051 | Chỉ Coordinator xác nhận nhận nguyên lô. Lượng nhận phải bằng mọi dòng đã xuất, đối tác còn hoạt động và ngày bàn giao đúng kế hoạch. Sai lệch ghi lý do/lượng kiểm đếm, giữ DRAFT và hàng ở điểm xuất. Chỉ bàn giao thành công chuyển trách nhiệm giữ hàng. |
| BR-052/058 | Khi đã bàn giao, Coordinator có thể ghi một kết quả qua Simulator, đủ dòng FULL/PARTIAL/FAILED. Ghi theo nguồn và actor. Replay trả cùng kết quả, kết quả đã ghi bất biến. Số khách đã nhận cộng một lần theo dòng đơn qua các lô; còn thiếu bằng đặt trừ đã giao. [Cách tính và hiển thị](carrier-demo-quantities-recovery.md). |
| BR-053/059/060 | Kho ghi hàng thực trả theo hai loại; chỉ hàng đủ điều kiện tạo RETURN. Giao lại qua lô con liên kết trực tiếp về lô gốc, tối đa số lượt cấu hình, mặc định 2. Khi không thể hoàn tất, Coordinator ghi CLOSED_SHORT sau đối soát. Không sửa trạng thái tiếp nhận, số đã giao hay số dư bằng lệnh kết thúc thiếu. |
| BR-062 | Lô ISSUED chưa chuyển trách nhiệm giữ hàng có thể đổi Carrier/hạn theo quy tắc nháp, hoặc Coordinator yêu cầu thu hồi. Thu hồi hủy nháp đang giữ chỗ nếu có, chặn tạo/bàn giao lại cùng lô và không ghi kết quả Carrier. Kho gốc xác nhận từng dòng thực nhận hoặc thiếu/mất có chứng cứ. Chỉ lượng đủ điều kiện tạo RETURN, mỗi đơn vị đối soát đúng một lần. Lịch sử xuất kho và lượt đã tiêu thụ được giữ. [Chi tiết](carrier-demo-quantities-recovery.md#br-062--thu-hồi-trước-bàn-giao). |
| BR-054 | Đọc lịch sử Trip/Vehicle/Driver và giữ ID. DB đích chỉ chuyển đổi khi không có Trip mở hoặc hàng ngoài kho cũ chưa đối soát. Dùng bản nghiệp vụ cũ để hoàn tất trước khi chuyển, có log vận hành. [Điều kiện nâng cấp](carrier-demo-design.md#nâng-cấp-và-chuyển-tiếp). |
| BR-055/057 | Hai hạn lưu ở nguồn sở hữu. Cờ quá hạn đọc trực tiếp từ hạn và trạng thái. Control chỉ đọc và chuyển yêu cầu tới command của module sở hữu. Khi lỗi, rollback các thay đổi dở. [Ranh giới và phụ thuộc](carrier-demo-boundaries.md). |

`DRAFT → HANDED_OVER → RESULT_RECORDED`, hoặc `DRAFT → CANCELLED`. `HANDED_OVER` là đang giao khi chưa có kết quả. Không có bước bắt đầu giao riêng. Từ chối bàn giao không đổi trạng thái. Phiếu thực nhận dùng cho hàng hoàn sau giao thiếu và phần thu hồi trước bàn giao. Mốc xuất trừ tồn; tạo mã, bàn giao và kết quả không đổi tồn. [Sơ đồ và điều kiện chuyển](../business/carrier-demo.md).

## 4. Use Case, Story và Functional Requirement

Bảng gộp mục đích, trigger, điều kiện, luồng chính/thay thế và hậu điều kiện. Các trường lỗi, số lượng, hợp đồng rõ ở API và hai phần chi tiết liên kết bên dưới.

| Use Case · Story · FR | Khởi phát và điều kiện | Hành vi, ngoại lệ và hậu điều kiện | Quy tắc |
| --- | --- | --- | --- |
| `UC-031 / US-036 / FEAT-016 / FR-050` · Admin muốn quản lý quyền để chỉ người có trách nhiệm thao tác | Có yêu cầu cấp, đổi hoặc khóa/mở khóa. ADMIN active hoặc lệnh bootstrap hợp lệ | Tạo/tra/cập nhật role cố định. Phiên cũ bị thu hồi khi khóa/đổi role. Bảo vệ Admin cuối và chuyển giao task. Lỗi version hoặc hết quyền giữ nguyên dữ liệu. | BR-048 |
| `UC-032 / US-037 / FEAT-016 / FR-051` · Admin muốn duy trì danh mục Carrier | ADMIN active, code hợp lệ | Tạo/tra/sửa tên, cờ active và giới hạn ngày. Ngừng hoạt động loại khỏi lựa chọn mới. Giữ lịch sử lô đã nhận. | BR-049/056 |
| `UC-033 / US-038 / FEAT-017 / FR-052` · Điều phối viên muốn có mã cho lô chuẩn bị giao | Allocation ISSUED, chưa dispatch legacy và chưa có shipment hợp lệ | Chọn Carrier/ngày đủ chỗ, tạo DRAFT và giữ chỗ. Conflict giữ nguyên. Đổi Carrier/ngày hoặc hủy trước bàn giao có audit. | BR-050/056 |
| `UC-034 / US-039 / FEAT-017 / FR-053` · Điều phối viên xác nhận trách nhiệm giữ hàng | DRAFT, đúng ngày/Carrier, đủ nguyên lô | Ghi nhận bên nhận, thời điểm, dòng hàng và nhãn demo. Sai lệch giữ DRAFT, ghi chứng cứ sửa trước bàn giao. | BR-051 |
| `UC-035 / US-040 / FEAT-018 / FR-054` · Điều phối viên muốn theo dõi kết quả offline | Đã bàn giao, chưa ghi kết quả | Kích hoạt một kịch bản local. Sinh kết quả từng dòng, ghi audit/nguồn và cập nhật tiến độ. Lỗi không để state/kết quả dở. | BR-052/058 |
| `UC-036 / US-041 / FEAT-018 / FR-055` · Kho và điều phối muốn xử lý giao không đủ có kiểm soát | Có lỗi giao/thiếu và hàng thực trả nếu nhận được | Kho xác nhận thực nhận, Coordinator yêu cầu thu hồi lô chưa bàn giao, tiếp tục xử lý đơn hoặc đóng thiếu sau đối soát. Control gọi owner và hiển thị ngoại lệ. | BR-053/055/059/060 |
| `UC-037 / US-042 / FEAT-019 / FR-056` · Nhóm vận hành muốn giữ chứng cứ bản cũ | Chuẩn bị DB đích và kiểm kê chuyến mở | Chuyến cũ chưa kết thúc thì hoãn chuyển và đối soát bằng đường hiện hành. Sau chuyển chỉ đọc lịch sử, dùng luồng Carrier mới. | BR-062 | Lô ISSUED chưa chuyển trách nhiệm giữ hàng có thể đổi Carrier/hạn theo quy tắc nháp, hoặc Coordinator yêu cầu thu hồi. Thu hồi hủy nháp đang giữ chỗ nếu có, chặn tạo/bàn giao lại cùng lô và không ghi kết quả Carrier. Kho gốc xác nhận từng dòng thực nhận hoặc thiếu/mất có chứng cứ. Chỉ lượng đủ điều kiện tạo RETURN, mỗi đơn vị đối soát đúng một lần. Lịch sử xuất kho và lượt đã tiêu thụ được giữ. [Chi tiết](carrier-demo-quantities-recovery.md#br-062--thu-hồi-trước-bàn-giao). |
| BR-054 |

[UC-038/039, US-043/044, FEAT-020, FR-057/058](carrier-demo-capacity-deadlines.md) quy định năng lực và hạn. [UC-040–042, US-045–047, FEAT-021, FR-059–061](carrier-demo-quantities-recovery.md) quy định số lượng, hàng hoàn và giao lại. Đây là hai phần chi tiết của SPEC-007, không lặp lại công thức tại đây.

## 5. Tiêu chí nghiệm thu lõi

| AC | Điều kiện và thao tác | Kết quả kỳ vọng | TC |
| --- | --- | --- | --- |
| `AC-FR050-01` | Bootstrap DB sạch/DB cũ và Admin tạo/sửa/tra tài khoản; hai Admin tranh khóa/hạ quyền | Có đúng Admin đầu, role cố định, list đúng quyền. Không mất Admin active cuối, không cấp DRIVER mới. | `TC-103..TC-105` |
| `AC-FR050-02` | Admin khóa/mở hoặc đổi role trong khi staff còn task hay phiên cũ còn hạn | Phiên cũ hết quyền. Coordinator bàn giao task đúng kho, ghi audit và giữ reservation. Mở khóa đăng nhập mới; lỗi không ghi dở. | `TC-106..TC-107` |
| `AC-FR051-01` | Admin tạo/sửa và tìm lọc Carrier | Code duy nhất, theo trạng thái active, phân trang đúng, audit và dữ liệu hạn mức rõ. | `TC-108..TC-109` |
| `AC-FR051-02` | Admin tắt Carrier cạnh tranh với hành động bàn giao | Nếu tắt trước, handover bị chặn. Hàng đã bàn giao vẫn xử lý được và giữ lịch sử. | `TC-110` |
| `AC-FR052-01` | Tạo trên lô ISSUED, retry và hai request cạnh tranh | Một nháp hợp lệ và một chỗ theo Carrier/ngày. Key trùng đúng payload trả cũ. Lô sai điều kiện bị chặn. | `TC-111..TC-113` |
| `AC-FR052-02` | Đổi Carrier/ngày hoặc hủy DRAFT với lý do | Di chuyển/giải phóng chỗ nguyên tử. Sau bàn giao không đổi Carrier/hủy, giữ lịch sử. | `TC-114` |
| `AC-FR053-01` | Coordinator xác nhận đủ nguyên lô và ngày hợp lệ | HANDED_OVER, chuyển trách nhiệm giữ hàng, có chứng cứ, tồn giữ nguyên. | `TC-115` |
| `AC-FR053-02` | Kiểm đếm sai hoặc tắt Carrier cạnh tranh | Không chuyển trách nhiệm, tồn giữ nguyên. Sai lệch chủ động được ghi nhận có lý do. | `TC-116..TC-117` |
| `AC-FR054-01` | Coordinator chọn kịch bản local cho lô đã bàn giao, retry/race/fixture sai | Đúng một kết quả phân dòng, đủ nguồn và audit. Sai số lượng hoặc trạng thái rollback. | `TC-118..TC-120` |
| `AC-FR054-02` | Đơn X10/Y4, kho A giao X6/Y2, kho B giao thất bại X4, sau đó giao lại đủ | Báo còn X4/Y2 sau lần đầu; cuối X10/Y4 mới DELIVERED; không cộng lặp hay đổi Order.status. | `TC-121` |
| `AC-FR054-03` | Chạy demo tách Internet | Nguồn mô phỏng, actor và nhãn rõ; dự kiến hoàn không tạo receipt/tồn. | `TC-122` |
| `AC-FR055-01` | Staff đúng/sai kho nhận trả trên phần chưa giao, có retry/race | Chỉ lượng đủ điều kiện tăng tồn một lần. Sai quyền hoặc vượt outstanding rollback. | `TC-123..TC-124` |
| `AC-FR055-02` | Duyệt giao lại từ lượng đủ điều kiện, có cạnh tranh một root | Chỉ lô hợp lệ qua giữ/soạn/xuất và vận đơn mới. Giới hạn theo root, không nhân lượng. | `TC-125..TC-126` |
| `AC-FR055-03` | Điều phối xem thiếu/quá hạn/thất bại rồi thực hiện thao tác tương ứng | Control không ghi thẳng dữ liệu của owner. Lỗi/thiếu điều kiện giữ nguyên dữ liệu và ngoại lệ còn hiển thị. | `TC-127` |
| `AC-FR055-04` | Yêu cầu thu hồi lô đã xuất nhưng chưa bàn giao, có hoặc chưa có nháp | Hủy nháp và trả chỗ trong cùng giao dịch, không ghi tồn/kết quả/lượt. Handover cạnh tranh chỉ có một hướng thành công. | `TC-153` |
| `AC-FR055-05` | Kho gốc ghi lượng đủ điều kiện, hư hỏng và thiếu/mất. Thử sai quyền, replay và vượt lượng. | Có phiếu/chứng cứ, chỉ lượng đủ điều kiện tăng tồn một lần. Phần chưa đối soát tiếp tục chặn đóng thiếu. | `TC-154` |
| `AC-FR055-06` | Đối soát đủ lô gốc hoặc lô đã tái xuất, rồi tiếp tục xử lý hoặc đóng thiếu | Giữ lịch sử phát sinh và lượt đã dùng. Cho phép phân bổ lại phần lô gốc đã thu hồi hoặc tiếp tục giao lại theo cap. | `TC-155` |
| `AC-FR056-01` | Áp dụng bản mới lên DB cũ, xem lịch sử | Giữ ID, FK, số dư, audit và kết quả, dùng null nếu thiếu dữ liệu. | `TC-128` |
| `AC-FR056-02` | Kiểm kê phát hiện DRAFT/READY/IN_TRANSIT hoặc hàng cũ chưa đối soát | Hoãn bật bản mới. Đối soát bằng luồng hiện tại, kiểm lại số lượng và trạng thái trước chuyển. | `TC-129..TC-130` |
| `AC-FR056-03` | DB sạch/DB nâng cấp đủ điều kiện, chạy hồi quy và Browser offline | Ba role vận hành, DRIVER và writer Trip bị chặn; lịch sử đọc đúng quyền; demo qua hết luồng cốt lõi. | `TC-131..TC-132` |

## 6. Nghiệm thu

Dùng cùng fixture hai kho tại [quy trình](../business/carrier-demo.md) từ tiếp nhận đến bàn giao, giao thiếu/thất bại, hàng hoàn và giao lại. Thêm nhánh không thể giao đủ để kiểm CLOSED_SHORT. [Danh mục ca và Gate D–F](../testing/test-cases-carrier-demo.md) giữ nguyên nguồn gốc ID. Ghi kết quả thực thi theo SHA code, API/DB/audit và Chromium, rồi mới cập nhật trạng thái.
