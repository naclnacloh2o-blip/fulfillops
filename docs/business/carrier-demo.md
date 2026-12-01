# Mô hình nghiệp vụ bàn giao cho đối tác vận chuyển giả lập

**Trạng thái** CR-001 v0.2. Chủ dự án xác nhận bốn phương án nghiệp vụ ở Bước 1.1. Chi tiết cấu hình và SHA triển khai chờ duyệt. Áp dụng cho bản đồ án sau nghiệm thu Sprint 3 và phần mở rộng ngoại lệ. [Mục lục](../specs/README.md) · [Decision Log và thiết kế](../specs/carrier-demo-design.md) · [Bản đồ tác động](carrier-demo-impact-audit.md).

## Bài toán, mục tiêu và nguồn yêu cầu

FulfillOps phục vụ doanh nghiệp phân phối có nhiều kho. Một đơn có thể cần hàng từ nhiều kho. Doanh nghiệp cần biết phần hàng đã giữ, đã xuất, đang do ai giữ và khách thực nhận bao nhiêu để đối soát và giao lại. Khi thuê ngoài, doanh nghiệp quản lý đơn, tồn, chuẩn bị hàng, chọn đối tác, bàn giao và đối soát. Đối tác tổ chức xe, tài xế và lịch của mình, chịu trách nhiệm giữ hàng từ khi nhận đến khi giao hoặc trả. Mô hình demo dùng dữ liệu mẫu và một dịch vụ nội bộ để mô phỏng việc trao đổi ở ranh giới này.

| ID | Vấn đề và giá trị | Dấu hiệu đạt trong bản demo |
| --- | --- | --- |
| BP-014 → BO-08 | Điều phối xe/tài xế nội bộ gắn bước xuất với nguồn lực thuộc hãng thuê ngoài. Doanh nghiệp cần hồ sơ bàn giao đúng đơn vị, đúng lô và có người xác nhận. | Một đơn chia hai kho truy được hai lô và hai mã. Biết ai giữ từng lô khi bàn giao thành công hoặc khi đối tác từ chối. |
| BP-015 → BO-09 | Sai quyền, giao thiếu và nhập trả nhầm có thể làm lệch số giao, tồn và trách nhiệm giữ hàng. Cần quản trị quyền, chứng cứ kết quả và đối soát số lượng. | Thu hồi phiên đúng thời điểm. Một ca giao thiếu và một ca thất bại truy được từ kết quả đến lượng thực trả và lô giao lại, với tồn và audit kiểm tra được khi demo offline. |

Yêu cầu từ chủ dự án gồm quản trị nội bộ, chọn đối tác, vận đơn theo lô đã xuất, bàn giao nguyên lô, kết quả từng dòng, đối soát trả/giao lại, demo offline và giữ hồ sơ nghiệm thu. Chủ dự án xác nhận quản trị và thu hồi phiên, bàn giao nguyên lô, mô phỏng local và chuyển tiếp Trip. Bước 1.1 bổ sung yêu cầu về năng lực ngày, hai hạn, giới hạn giao lại và kết thúc giao thiếu. Việc chọn giá trị và cơ chế thực hiện xem tại [Decision Log](../specs/carrier-demo-design.md#decision-log). Bằng chứng thực thi phiên bản hiện có ở [nghiệm thu Sprint 3](../testing/acceptance-report-sprint-3.md) và [nghiệm thu phần mở rộng ngoại lệ](../testing/acceptance-report-sprint-4.md).

## Bên liên quan, tác nhân, vai trò và đối tượng dữ liệu

| Khái niệm | Áp dụng |
| --- | --- |
| Stakeholder | Người hoặc tổ chức chịu ảnh hưởng, ví dụ khách nhận, ban quản lý, nhà cung cấp và đối tác. Khách nhận và nhân viên đối tác chưa có giao diện đăng nhập trong bản này. |
| Actor | Người hoặc hệ thống trực tiếp tương tác, gồm quản trị viên, điều phối viên, nhân viên kho, dịch vụ giả lập và bộ đánh giá cảnh báo. Tài xế nội bộ là actor có phạm vi giới hạn trong giai đoạn chuyển tiếp. |
| Role | Tập quyền gắn với tài khoản nội bộ. Auth đọc role, trạng thái tài khoản và phiên. API kiểm tra quyền, service kiểm tra phạm vi tài nguyên, trạng thái và điều kiện nghiệp vụ. |
| Đơn vị vận chuyển | Thực thể danh mục có mã, tên, trạng thái nhận việc và lịch sử vận đơn. Dịch vụ giả lập là actor hệ thống phát sự kiện cho đơn vị đã chọn, có nguồn ghi riêng. |

| Tác nhân | Công việc và giá trị | Ranh giới trách nhiệm |
| --- | --- | --- |
| ADMIN | Quản trị tài khoản, khóa, đổi vai trò và quản trị danh mục, trạng thái và năng lực đối tác. Audit truy được người cấp hoặc thu hồi quyền. | Hai quyền API quản trị tài khoản và đối tác được khai báo riêng và cấp cho ADMIN. Quyền đơn, tồn, phân bổ, trả hàng và ngoại lệ theo vai trò nghiệp vụ. |
| COORDINATOR | Giữ quyền điều phối hiện có, đọc các đối tác nhận việc, lập vận đơn, xác nhận bàn giao, kích hoạt kịch bản và phê duyệt thay đổi/giao lại. | Chọn đối tác có năng lực, giữ slot, theo dõi và xử lý quá hạn. Điều phối viên khác có quyền tiếp quản các hồ sơ chung khi người trước nghỉ việc. Kho có trách nhiệm xác nhận số vật lý trả. |
| WAREHOUSE_STAFF | Soạn, báo sai lệch, xuất theo task. Xác nhận hàng thực trả đúng kho gốc trong phạm vi được phép. | Soạn/xuất yêu cầu task phù hợp người được giao. Nhận trả yêu cầu nhân viên đang hoạt động đúng kho, đối chiếu lần giao, lượng thực nhận đủ và không đủ điều kiện nhập tồn. |
| Dịch vụ giả lập và bộ đánh giá ngoại lệ | Dịch vụ phát mã và sự kiện bắt đầu giao, kết quả hoặc dự kiến hoàn theo kịch bản nội bộ. Phiếu thực nhận do kho lập. Bộ đánh giá tạo Alert và gợi ý từ dữ liệu nghiệp vụ. | Người kích hoạt và nguồn sự kiện là hai thông tin khác nhau. Điều phối viên phê duyệt ngoại lệ. |
| DRIVER chuyển tiếp | Hoàn tất chuyến đang giao đã gán và tra chuyến theo phạm vi lịch sử được phép. | Phiên cũ chịu quy tắc Auth. Quyền đọc đơn toàn cục thu hồi tại cutover. |

## Quy tắc nghiệp vụ

| ID | Quy tắc đề xuất | Lý do, giới hạn và điểm phê duyệt |
| --- | --- | --- |
| BR-048 | Người vận hành local bootstrap Admin đầu bằng thông tin demo riêng. Khóa hoặc đổi quyền thu hồi phiên trong cùng giao dịch. Điều phối viên gán kho qua quy trình Fulfillment. Giữ tối thiểu một Admin hoạt động. Tài khoản đã dùng được lưu cùng audit, gồm role trước/sau và actor. | Khi nhân viên kho bị khóa, điều phối viên chuyển task đang mở có lý do, phiên bản và xác nhận lại từ ASSIGNED, giữ lượng đã giữ. Đổi khỏi vai trò kho yêu cầu chuyển hết task chưa kết thúc trước. Điều phối viên kế nhiệm tiếp quản hồ sơ chung theo quyền hiện hành. |
| BR-049 | Mã đối tác duy nhất. Điều phối viên chọn đối tác đang hoạt động, được phép nhận lô và còn năng lực ngày dự kiến. Ngưng nhận chặn tạo mới, đổi tới và bàn giao mới. Lô đã nhận và lịch sử tiếp tục xử lý. | Khi lô còn tại điểm xuất, đổi đối tác hoặc hủy vận đơn nháp. Khi đối tác giữ lô, tiếp tục kết quả/trả hàng theo bằng chứng. Bản đầu chưa có tải, lịch, số kiện hay mức dịch vụ của hãng. |
| BR-050 | Một vận đơn liên kết một Allocation ISSUED và một đối tác. Mỗi Allocation có tối đa một vận đơn chưa hủy cả vòng đời. Mã DEMO-... duy nhất. Tạo lặp theo key/payload, đổi hoặc hủy chỉ từ DRAFT có version. | Tạo vận đơn giữ nguyên tồn và custody. Tra được bản nháp đã hủy. Lô có thể nhận mã mới nếu đủ điều kiện. Chuyến cũ còn giữ claim chặn vận đơn mới. |
| BR-051 | Bàn giao chuyển cả lô sau đối chiếu tất cả dòng. Ghi thời điểm, người xác nhận, bên nhận, số lượng theo dòng, nguồn mô phỏng và tham chiếu xác nhận. Thiếu/thừa/từ chối lưu lượt từ chối kèm lý do. | Lô vẫn chờ ở điểm xuất khi từ chối. Điều phối viên xác minh với kho, đối tác hoặc đổi vận đơn nháp. Sau bàn giao, xử lý theo ngoại lệ và hàng thực trả. |
| BR-052 | Mỗi vận đơn có một batch cuối, đúng một kết quả cho từng dòng. FULL bằng lượng còn có thể giao, PARTIAL từ 1 đến nhỏ hơn lượng đó, FAILED bằng 0. PARTIAL/FAILED cần lý do. Lưu nguồn DEMO_SERVICE, actor nội bộ, kịch bản/version và thời điểm. | Batch bất biến, replay cùng khóa/payload nhận kết quả cũ, cạnh tranh chỉ một batch hợp lệ. Tiến độ lấy số giao thực qua lô gốc/giao lại, tính một lần cho mỗi dòng kết quả ở cả hai chế độ. |
| BR-053 | Tồn trừ lúc xuất. Tín hiệu vận chuyển và thay đối tác giữ nguyên tồn. Chỉ phiếu nhận trả đủ điều kiện ở kho gốc làm tăng on-hand thực nhận, có movement và audit. Dòng phiếu truy đến dòng kết quả và phần hàng gốc. Dùng lượng phiếu chưa cấp để tạo lô giao lại, giữ/soạn/xuất lại và phát mã riêng. | Bảo toàn số lượng khi trả thiếu, ghi trùng, đồng thời hoặc giao lại nhiều vòng. Kho xác nhận lượng vật lý, điều phối viên duyệt giao lại. |
| BR-054 | Giữ dữ liệu xe/tài xế/chuyến/phân bổ/kết quả/audit. Sau cutover, hủy chuyến nháp/sẵn sàng khi đã đối soát hàng ở kho. Chuyến đang giao hoàn tất bằng quyền tài xế gán hoặc điều phối viên ghi chứng cứ chuyển tiếp bằng danh tính mình. | Chặn tạo chuyến nội bộ mới. Giải phóng claim trước bàn giao bằng lệnh có audit. Giữ nguồn sự kiện và trường chưa có dữ liệu của lịch sử. |
| BR-055 | Control đọc dữ liệu nguồn, sinh cảnh báo và đề xuất. Khi duyệt, gọi nghiệp vụ sở hữu để kiểm tra lại. KPI đọc dữ liệu nguồn theo khoảng thời gian và phân biệt nội bộ cũ với giả lập. Demo chạy mạng nội bộ trên DB/tài khoản demo và kịch bản có version. | Duyệt thủ công và rollback giao dịch khi stale/lỗi. Các mở rộng cần quyết định gồm cổng hãng, API/webhook thật, GPS, tối ưu tuyến, xe hãng, cước, thanh toán, COD, hợp đồng và bồi thường. |

## Sơ đồ ngữ cảnh và Use Case

```mermaid
flowchart LR
  A[Quản trị viên] -->|Tài khoản, đối tác| F[FulfillOps]
  C[Điều phối viên] -->|Đơn, phân bổ, vận đơn, ngoại lệ| F
  W[Nhân viên kho] -->|Soạn, xuất, nhận trả| F
  L[Tài xế chuyển tiếp] -->|Chuyến cũ được gán| F
  H[Đơn vị vận chuyển] -. hiện diện dưới dạng danh mục .- F
  subgraph Local [Ranh giới vận hành nội bộ]
    F
    S[Dịch vụ giả lập]
    F <-->|Mã DEMO, bắt đầu, kết quả và dự kiến hoàn| S
  end
  F -->|Theo dõi để đối soát| M[Doanh nghiệp phân phối]
  H -. trách nhiệm giao hàng mô phỏng .-> K[Khách nhận]
```

```mermaid
flowchart LR
  A[Quản trị viên]
  C[Điều phối viên]
  W[Nhân viên kho]
  S[Dịch vụ giả lập]
  L[Tài xế cũ được gán]
  subgraph Base [Tiếp nhận và vận hành kho]
    B([Xác thực, nhận đơn, tồn và kho theo baseline])
  end
  subgraph Admin [Quản trị]
    U31([UC-031 Tài khoản])
    U32([UC-032 Danh mục đối tác])
  end
  subgraph Transport [Bàn giao và giao hàng]
    U33([UC-033 Lập và tra vận đơn])
    U34([UC-034 Xác nhận bàn giao])
    U35([UC-035 Điều khiển mô phỏng])
    U38([UC-038 Chọn đối tác và giữ năng lực])
    U39([UC-039 Hạn và quá hạn])
    U40([UC-040 Tiến độ và đối soát])
  end
  subgraph Exceptions [Ngoại lệ và chuyển tiếp]
    U36([UC-036 Nhận trả, phê duyệt và giao lại])
    U37([UC-037 Chuyển tiếp và lịch sử])
    U41([UC-041 Xác nhận hoàn])
    U42([UC-042 Giao lại hoặc kết thúc giao thiếu])
  end
  A --> U31
  A --> U32
  C --> B
  W --> B
  C --> U33
  C --> U34
  C --> U35
  S --> U35
  A --> U38
  C --> U38
  C --> U39
  C --> U40
  C --> U42
  W --> U41
  C --> U36
  W --> U36
  L --> U37
  C --> U37
  U38 -. dùng danh mục .-> U32
  U34 -. cần slot đã giữ .-> U38
  U40 -. đọc kết quả .-> U35
  U42 -. dùng lượng hoàn đủ điều kiện .-> U41
  U33 -. cần xuất kho .-> B
  U34 -. cần vận đơn nháp .-> U33
  U35 -. cần đã bàn giao .-> U34
  U36 -. tra lần giao .-> U35
  U36 -. dùng kho và phân bổ .-> B
```

Các nhóm quản trị (UC-031–032), bàn giao (UC-033–034), kết quả/ngoại lệ (UC-035–036) và chuyển tiếp (UC-037) có luồng tại [SPEC-007](../specs/SPEC-007-carrier-demo.md). UC-038–039 ở [năng lực và hạn](../specs/carrier-demo-capacity-deadlines.md), UC-040–042 ở [tiến độ, hàng hoàn và giao lại](../specs/carrier-demo-quantities-recovery.md). Đọc [Use Case nền](../use-cases/use-case-catalog.md), [SPEC-003](../specs/SPEC-003-orders-csv-availability.md) và [SPEC-004](../specs/SPEC-004-warehouse-fulfillment.md) cho các điểm nối trước khi xuất.

## Luồng theo trách nhiệm

```mermaid
flowchart LR
  subgraph C[Điều phối viên]
    C1[Tiếp nhận, kiểm tra, xác nhận, chia kho] --> C2[Giữ hàng và phân công]
    C3[Chọn ngày, hạn và đối tác cho lô ISSUED] --> C30[Xác nhận phương án và giữ slot]
    C30 --> C4{Thực nhận đủ nguyên lô?}
    C4 -->|Sai lệch hoặc từ chối| C5[Chờ bàn giao và xử lý sai lệch]
    C5 --> C4
    C4 -->|Đủ| C6[Xác nhận bàn giao nguyên lô]
    C6 --> C61[Kích hoạt mô phỏng]
    C9[Đối soát và kết thúc giao thiếu nếu đủ điều kiện]
    C7[Duyệt giao lại từ phiếu nhận] --> C2
    C8[Đối soát tiến độ theo dòng đơn]
  end
  subgraph W[Kho]
    W1[Soạn, kiểm đếm, xuất]
    W2[Đối chiếu hàng và xác nhận thực trả]
  end
  subgraph S[Dịch vụ giả lập]
    S1[Phát sự kiện bắt đầu giao] --> S2{Kết quả theo dòng}
    S2 -->|Giao thiếu hoặc thất bại| S3[Phát tín hiệu dự kiến hoàn]
  end
  C2 --> W1 --> C3
  C61 --> S1
  S2 -->|Giao đủ| C8
  S3 --> W2
  W2 -->|Đủ điều kiện, còn lượt| C7
  W2 -->|Cần xử lý mất/hỏng hoặc hết lượt| C9
  C9 --> C8
```

### Fixture dùng chung

Đơn X = 10 và Y = 4. Kho A đáp ứng X = 6, Y = 4. Kho B đáp ứng X = 4. Đặt tồn đầu theo đúng lượng nếu cần nhìn delta trực tiếp. Đối tác của ca chính có 2 slot/ngày theo fixture; hai lô đầu dùng ngày N và các lô giao lại dùng ngày N+1. Ngày và giờ giả lập được chọn bằng đồng hồ test. Tên, mã và địa chỉ đều là dữ liệu mẫu. Sau xuất, hàng ở điểm xuất ngoài tồn bán tới khi bàn giao hợp lệ.

| Bước / trigger | Actor, quyền và tiền điều kiện | Nguồn, thay đổi và hậu điều kiện | Bên giữ hàng / bước tới |
| --- | --- | --- | --- |
| 1. Có yêu cầu mua | Điều phối viên tạo/xác nhận đơn hợp lệ; có thể nhập CSV v1 rồi xác nhận | Order/OrderItem chụp snapshot X10/Y4. Availability chỉ đọc; xác nhận đưa Order sang CONFIRMED | Hàng ở kho, chọn kế hoạch |
| 2. Duyệt chia kho | Điều phối viên, đơn đã xác nhận, A/B đủ tồn khả dụng | Tạo lô A X6/Y4 và B X4 cùng hai task. Tăng reserved đúng lượng, on-hand giữ nguyên | Kho A/B, giao người phụ trách |
| 3. Soạn và xuất | Nhân viên được giao đúng kho. Sai lệch chuyển BLOCKED để điều phối xử lý; READY mới xuất | On-hand và reserved giảm A X6/Y4, B X4 với DEDUCT cho từng dòng. Lô và task ISSUED | Điểm xuất doanh nghiệp, chọn đối tác |
| 4. Tạo vận đơn và giữ năng lực | Điều phối viên, hai lô đã xuất, đối tác hợp lệ, ngày và hạn dự kiến | Hai mã DEMO-... ở DRAFT. Xác nhận từng phương án giữ hai slot ngày N. Tồn giữ nguyên | Điểm xuất, đối chiếu thực giao |
| 5. Bàn giao | Điều phối viên xác nhận đối tác nhận đủ toàn bộ dòng | Ghi chứng cứ, HANDED_OVER và tiêu thụ slot. Sai lệch ghi lượt từ chối, giữ DRAFT. Tồn giữ nguyên | Đối tác sau lần xác nhận thành công, chờ bắt đầu giao |
| 6. Ghi kết quả | Điều phối viên kích hoạt kịch bản, dịch vụ nội bộ sinh sự kiện | Đọc IN_TRANSIT sau lệnh bắt đầu và trước lệnh ghi batch cuối. A giao đủ X6, giao một phần Y2/4. B thất bại X0/4. Đơn nhận X6/Y2, còn X4/Y2. Tồn giữ nguyên | Khách giữ X6/Y2; đối tác giữ phần chưa giao, đối chiếu trả |
| 7. Dự kiến hoàn và hàng thực trả | Tín hiệu dự kiến từ Simulator. Nhân viên kho gốc xác nhận vật lý | A xác nhận Y2; B nhận X3 rồi X1 trên hai phiếu. Ca chính đều đủ điều kiện. On-hand tăng theo phiếu, reserved giữ nguyên. Sau phiếu X3 còn X1 ngoài kho | Kho giữ phần thực nhận, đối tác giữ phần còn thiếu tới phiếu sau |
| 8. Duyệt giao lại | Điều phối viên, có lượng phiếu chưa dùng và tồn khả dụng | Duyệt lô con A Y2 và B X4 từ X3+X1. Ghi tiêu thụ dòng phiếu, giữ hàng, tạo task. Kho soạn/xuất; điều phối lập mã và bàn giao mới | Kho giữ tới issue, điểm xuất giữ tới handover, đối tác giữ tới giao |
| 9. Đối soát | Điều phối viên, cả lô con chạy giao đủ | Tiến độ X10/Y4, DELIVERED; Order vẫn CONFIRMED. Audit, movement, attempt và phiếu truy ngược theo lô. Nếu tồn đầu đúng fixture, cuối về 0 on-hand và 0 reserved tại các cặp tương ứng | Khách giữ X10/Y4. Dashboard đọc lại dữ liệu nguồn |

### Vòng đời

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> CONFIRMED: xác nhận đơn
  DRAFT --> CANCELLED: hủy đơn
  CONFIRMED --> CANCELLED: hủy trước xuất theo SPEC-004
```

[Order lifecycle và giới hạn sửa](../specs/SPEC-003-orders-csv-availability.md).

```mermaid
stateDiagram-v2
  state "Allocation" as Lot {
    [*] --> HELD: duyệt giữ hàng
    HELD --> LotIssued: xuất thành công
    HELD --> LotCancelled: hủy cùng lệnh giải phóng giữ
    state "ISSUED" as LotIssued
    state "CANCELLED" as LotCancelled
  }
  state "WarehouseTask" as Task {
    [*] --> PENDING
    PENDING --> ASSIGNED: phân công
    ASSIGNED --> IN_PROGRESS: người được gán bắt đầu
    IN_PROGRESS --> READY: soạn xong
    IN_PROGRESS --> BLOCKED: báo sai lệch
    READY --> BLOCKED: phát hiện sai lệch
    BLOCKED --> ASSIGNED: điều phối xử lý
    IN_PROGRESS --> ASSIGNED: chuyển người sau khóa
    READY --> ASSIGNED: chuyển người sau khóa
    READY --> TaskIssued: xuất hàng
    PENDING --> TaskCancelled
    ASSIGNED --> TaskCancelled
    IN_PROGRESS --> TaskCancelled
    READY --> TaskCancelled
    BLOCKED --> TaskCancelled
    state "ISSUED" as TaskIssued
    state "CANCELLED" as TaskCancelled
  }
```

Allocation và task cùng sang ISSUED trong một transaction. Đây là điểm nối sang tạo vận đơn. [Trạng thái, quyền và điều kiện hủy/issue theo SPEC-004](../specs/SPEC-004-warehouse-fulfillment.md).

```mermaid
stateDiagram-v2
  [*] --> DRAFT: Lô ISSUED và tạo hợp lệ
  DRAFT --> DRAFT: giữ hoặc đổi slot, ghi từ chối, gia hạn đúng quyền
  DRAFT --> CANCELLED: hủy với lý do
  DRAFT --> HANDED_OVER: đối tác nhận nguyên lô và tiêu thụ slot
  HANDED_OVER --> IN_TRANSIT: sự kiện demo bắt đầu giao
  IN_TRANSIT --> RESULT_RECORDED: một batch kết quả cuối
  RESULT_RECORDED --> [*]
  CANCELLED --> [*]
```

```mermaid
stateDiagram-v2
  OPEN --> ACKNOWLEDGED: điều phối xác nhận
  OPEN --> RESOLVED: quy tắc hoặc xử lý có lý do
  ACKNOWLEDGED --> RESOLVED: kết thúc xử lý có audit
  READY --> APPROVED: command sở hữu thành công
  READY --> STALE: dữ liệu nguồn thay đổi
  READY --> REJECTED: điều phối từ chối
```

### Điều kiện chuyển trạng thái

| Vòng đời và bước | Điều kiện, actor hoặc nguồn | Tác động dữ liệu | Chuyển đổi bị cấm |
| --- | --- | --- | --- |
| Order DRAFT → CONFIRMED hoặc CANCELLED | Điều phối viên, data/version hợp lệ | Lưu audit. Nếu hủy đơn đã giữ nhưng chưa xuất: giải phóng reservation nguyên tử | Hủy Order qua lệnh tiếp nhận sau khi có lô đã xuất |
| Allocation HELD → ISSUED; task READY → ISSUED | Task đúng kho/người đang hoạt động, đủ hàng, và lô giao lại vẫn còn trong giới hạn | Ledger DEDUCT, trạng thái và audit cùng transaction | Xuất lặp, bỏ qua READY, vượt số lượt giao lại |
| Shipment DRAFT → DRAFT có xác nhận phương án | Điều phối viên, cùng version, đối tác/ngày đủ năng lực | Giữ hoặc đổi slot nguyên tử cùng audit | Giữ trùng hoặc vượt hạn mức |
| DRAFT → HANDED_OVER hoặc CANCELLED | Điều phối viên, nhận đủ/slot đúng ngày để bàn giao, hoặc lý do hủy | Consume hoặc release slot, ghi event. Chỉ bàn giao thành công chuyển bên giữ | Bàn giao một phần, đổi đối tác/hủy sau nhận |
| HANDED_OVER → IN_TRANSIT → RESULT_RECORDED | Hai lệnh mô phỏng có Coordinator kích hoạt. Provider nội bộ sinh timeline/batch | Commit start trước. Result append-only, ghi đủ nguồn, không ghi tồn | Kết quả trước start, nhiều batch cuối, tự chỉnh kết quả đã ghi |
| Dự kiến hoàn → thực nhận đã phân loại → lô giao lại | Simulator chỉ báo dự kiến. Kho xác nhận thực nhận. Điều phối viên duyệt lô con từ lượng đủ điều kiện | Ghi phiếu/audit hai loại thực nhận. Phần đủ điều kiện mới tạo RETURN. Giao lại giữ, soạn, xuất rồi tạo mã khác | Tín hiệu làm tăng tồn, ghi thiếu là đã về, giữ vượt phiếu hoặc dùng hàng không đủ điều kiện |
| Ngoại lệ OPEN → ACKNOWLEDGED/RESOLVED; đề xuất READY → APPROVED/REJECTED/STALE | Evaluator hoặc điều phối viên theo quy tắc. Approve kiểm lại qua nghiệp vụ sở hữu | Trạng thái/audit ngoại lệ độc lập. Lệnh owner mới được ghi nghiệp vụ | Phê duyệt bằng dữ liệu cũ, đóng Alert để tự sửa tồn/custody |
| Outcome đang mở → DELIVERED hoặc CLOSED_SHORT | DELIVERED tính khi đủ từng dòng. Điều phối viên ghi CLOSED_SHORT khi điều kiện BR-060 đủ | Audit và lượng thiếu riêng. Order.status giữ vòng đời tiếp nhận | Ghi DELIVERED khi còn thiếu, dùng đóng thiếu như lệnh hủy hoặc điều chỉnh tồn |

Alert mở ở OPEN. Đề xuất ban đầu ở READY hoặc NO_FEASIBLE_OPTION. Hai vòng đời theo [SPEC-006](../specs/SPEC-006-exceptions-control.md). Kho tạo phiếu khi thực nhận, lô giao lại đi qua vòng đời SPEC-004. Đóng Alert có lý do và giữ chứng cứ, tiến độ tiếp tục bám số thực tế.

## Đối soát và xử lý biên

Với mỗi chu kỳ lô đã xuất, số đã xuất được đối chiếu với lượng đã giao, lượng đã về kho theo hai loại, lượng còn ngoài kho và lượng đã được định đoạt mất/không thể thu hồi có chứng cứ. Phải lần theo lineage khi ghép các chu kỳ để không đếm lại hàng đã giao, đã hoàn hoặc đang giữ. Returnable = issued − delivered − already_returned khi đủ điều kiện nhận trả. Phần còn dùng được để giao lại bằng lượng phiếu đã xác nhận trừ lượng đã cấp cho lô con còn hiệu lực. Hủy lô con trước xuất giải phóng reservation và phần phiếu đã cấp cùng giao dịch. Sau issue, phần phiếu đã dùng được giữ làm lineage. Lần trả tiếp theo phát sinh trên lô con nếu chính lô đó giao không đủ.

Tính tiến độ mỗi OrderItem bằng tổng đã giao qua lô gốc và lô con, lấy kết quả hợp lệ của cả chuyến cũ và vận đơn demo. Phiếu trả và tái xuất dùng để đối chiếu vật lý. Một đơn có thể đồng thời có lô đang giao, lô chờ bàn giao và lô còn hàng chưa trả. API tiến độ trả chi tiết/flags cùng enum ưu tiên tương thích. Điều kiện hủy đơn vẫn theo SPEC-004. [Hợp đồng đọc](../specs/SPEC-007-api-contract.md).

| Tình huống | Hiện trạng có thể đối chiếu | Hành vi đề xuất, người xử lý và giới hạn |
| --- | --- | --- |
| Quá hạn | ORDER_DELIVERY_OVERDUE dùng hạn Order. Chuyến cũ có trễ khởi hành. | Điều phối xử lý theo hạn giao Order và hạn bàn giao từng vận đơn. Quá hạn là cờ dẫn xuất, có hạn cũ/mới trong audit khi gia hạn. Chưa dùng SLA hay lịch xe hãng. |
| Bàn giao thiếu/thừa/từ chối | Chuyến cũ ghi start, chưa có xác nhận thực nhận từng dòng. | Lưu lý do/số thực kiểm. Kho và điều phối đối chiếu nguồn. Custody vẫn thuộc doanh nghiệp. |
| Hàng trả thiếu hoặc chưa đủ điều kiện nhập tồn | Phiếu cũ xác nhận lượng thực trả theo lô. Chưa có phân loại chất lượng kho. | Kho ghi cả hai lượng thực nhận, kèm lý do cho phần không đủ điều kiện. Chỉ lượng đủ điều kiện vào tồn. Điều phối đối soát phần chưa thể xác nhận. Quy trình nhập tồn cách ly cần thiết kế riêng. |
| Mất, hỏng, tranh chấp hoặc kết quả sai | Có lý do giao/ngoại lệ và audit. Chưa có đóng thiếu/bồi thường. | Điều phối lưu lý do, bằng chứng và theo dõi phần ngoài tồn. Hoàn tất batch vẫn có thể thiếu. Sửa kết quả cuối, bồi thường và phân loại chất lượng cần quyết định riêng. |
| Đơn không thể giao đủ | Tiến độ dựa trên số giao theo các lô. | Hiển thị số thiếu và lý do. Điều phối viên có thể ghi CLOSED_SHORT sau khi đối soát theo BR-060. Không biến phần thiếu thành số giao thành công. |
| Đối tác hoặc tài khoản ngưng hoạt động khi còn việc | Kiểm tra tài khoản hoạt động và nguồn lực rải theo module. | Thu hồi phiên, chuyển việc có audit. Đối tác ngưng nhận vẫn liên quan hàng đã bàn giao, tiếp tục kết quả và trả hàng theo quyền. |
