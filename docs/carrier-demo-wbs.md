# WBS, ownership và dependency — Thay đổi đối tác giao hàng giả lập

- **Change ID:** `CR-001`
- **Trạng thái:** `Proposed / Pending Review`
- **Nền runtime:** `61b78a7455f938f8364987db683753fc153aad23` · **Spec kế thừa:** `721380e`
- **Phạm vi tài liệu:** đề xuất phân công Bước 2; không thay bằng chứng phân công/đóng góp Sprint 1–4 tại [phân công hiện hành](phan-cong.md)

Mã TV1–TV8 kế thừa đúng thành viên hiện có. “Owner” dưới đây là người được **đề xuất** chịu trách nhiệm. Chỉ cập nhật thành “thực hiện/review/test” khi có Issue, PR, commit và kết quả thật.

## 1. WBS đề xuất

| WBS / Change | Feature, Story, FR/AC | Owner đề xuất | Phối hợp / reviewer đề xuất | Module/file dự kiến | Dependency phải khóa trước | TC / Definition of Done | Trạng thái và bằng chứng |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `C1.1 / CR-001-SPEC` | toàn bộ `FEAT-016..021`, `US-036..047`, `FR-050..061` | TV1 | TV2, TV5, TV6, TV7, TV8 review | `docs/business`, `docs/specs`, OpenSpec `doi-tac-giao-hang-gia-lap`, RTM | quyết định Admin, custody, result batch, legacy cutover | liên kết/ID/strict validation; một commit docs được duyệt | Specified draft; AI-assisted; review Pending |
| `C1.2 / CR-001-DATA` | `FR-051..056` | TV1 | TV3, TV6, TV7, TV8; TV5 test review | Prisma schema, migration, seed | data model + upgrade/cutover contract | `TC-109`, `TC-112`, `TC-117`, `TC-128..132`; DB mới/cũ đối soát | Planned |
| `C1.3 / CR-001-ADMIN` | `FEAT-016/US-036/FR-050` | TV1 backend, TV2 frontend | TV5 reviewer/tester | auth/admin API/service, User/Session, Admin UI | permission names, bootstrap, session revocation lock order | `TC-103..107`; API/UI/DB/audit cùng contract | Planned |
| `C1.4 / CR-001-DIRECTORY` | `FEAT-016/US-037/FR-051` | TV3 | TV1 API/schema review, TV2 UI, TV5 test | carrier API/service/validation/projection, Admin UI, seed | Carrier fields, search/sort/page và trạng thái theo BR-049/056 | `TC-108..110`; deterministic query + concurrency | Planned |
| `C1.5 / CR-001-SHIPMENT` | `FEAT-017/US-038/FR-052` | TV8 | TV1 reviewer, TV6 fulfillment contract, TV2 UI, TV5 test | transport shipment service/controller/validation/UI | Allocation ISSUED contract, unique non-cancelled shipment, idempotency | `TC-111..114`; no inventory mutation | Planned |
| `C1.6 / CR-001-HANDOVER` | `FEAT-017/US-039/FR-053` | TV8 | TV7 custody evidence, TV1 review, TV5 test | handover command/event/timeline/UI | full-lot fields, lock order, rejection contract | `TC-115..117`; transaction/race/rollback evidence | Planned |
| `C1.7 / CR-001-DEMO` | `FEAT-018/US-040/FR-054` | TV8 | TV4 Order projection, TV2 UI, TV1 review, TV5 test | demo carrier service, event/result/progress APIs and UI | provider-owned scenarios, source/requester, terminal batch | `TC-118..122`; deterministic + offline browser | Planned |
| `C1.8 / CR-001-RETURN` | `FEAT-018/US-041/FR-055`, `AC-FR055-01..02` | TV7 return, TV6 recovery | TV3 inventory, TV1 transaction review, TV5 test | ReturnReceipt link, inventory command, fulfillment recovery | outstanding formula, receipt-line capacity, lock order | `TC-123..126`; conservation/race/rollback | Planned |
| `C1.9 / CR-001-CONTROL` | `FEAT-018/US-041/FR-055`, `AC-FR055-03` | TV1 | TV6, TV7, TV8 providers; TV5 test | Control recommendation/alerts/dashboard adapters | owner command interfaces and version set | `TC-127`; no direct cross-module writes | Planned |
| `C1.10 / CR-001-LEGACY` | `FEAT-019/US-042/FR-056` | TV8 | TV1 auth/migration, TV4 Order projection, TV5 test | Trip/Driver guards/adapters, migration, cutover command | cutover instant, DRAFT/READY cancel, IN_TRANSIT exception permission | `TC-128..132` | Planned |
| `C1.11 / CR-001-QA` | mọi AC | TV5 | mọi owner sửa lỗi; TV1 release review | backend/frontend tests, Chromium, demo fixture, acceptance report | stable API/seed/migration and approved Spec SHA | `TC-103..152`; Gate D/E/F evidence by same revision | Planned |
| `C1.12 / CR-001-DEMO-HANDOFF` | `FR-054..056` | TV5 | TV1 presenter, TV2 UI, TV8 transport | README/demo guide, acceptance report, RTM result links | release candidate and offline environment | fixture chuẩn + phản biện + 10 tiêu chí; no unverified PASS | Planned |
| `C1.13 / CR-001-CAPACITY` | `UC-038 / US-043 / FEAT-020 / FR-057 / AC-FR057-01..04` | TV8 Transport | TV3 cấu hình, TV2 UI; TV1 review giao dịch, TV5 kiểm thử | `backend/src/modules/transport`, Admin Carrier service, Prisma, `frontend/src/features/transport` | đối tác/ngày và khóa reservation theo [SPEC-007](specs/carrier-demo-capacity-deadlines.md) | `TC-133..136`; đạt race slot cuối, rollback đổi plan và snapshot số còn | Planned |
| `C1.14 / CR-001-DEADLINES` | `UC-039 / US-044 / FEAT-020 / FR-058 / AC-FR058-01..04` | TV8 hạn bàn giao, TV4 hạn giao | TV1 Control/review, TV2 UI, TV5 test | `transport.service.ts`, `orders.service.ts`, `alerts.service.ts`; UI Orders/Transport | [Hai nguồn deadline, window/filter và event audit](specs/carrier-demo-capacity-deadlines.md) | `TC-137..140`; trước/bằng/sau deadline, audit và resolve đúng | Planned |
| `C1.15 / CR-001-PROGRESS` | `UC-040 / US-045 / FEAT-021 / FR-059 / AC-FR059-01..04` | TV4 | TV6 lineage, TV8 dữ liệu vận chuyển, TV2 UI; TV5 review test | `orders.projection.ts`, module Orders/Transport, UI truy lô | [Hợp đồng projector, trace và snapshot nhất quán](specs/carrier-demo-quantities-recovery.md) | `TC-141..144`; đối soát đủ cấp, phân biệt gross/net và legacy unknown | Planned |
| `C1.16 / CR-001-RETURN-CONDITION` | `UC-041 / US-046 / FEAT-021 / FR-060 / AC-FR060-01..04` | TV7 | TV3 Inventory, TV8 simulator; TV1 review, TV5 test | `control/returns.service.ts` làm adapter, Vận hành kho, `inventory.service.ts` | [Return expected, phiếu thực nhận và movement](specs/carrier-demo-quantities-recovery.md) | `TC-145..148`; không ghi nhầm tồn, scope, replay/rollback | Planned |
| `C1.17 / CR-001-RETRY-LIMIT` | `UC-042 / US-047 / FEAT-021 / FR-061 / AC-FR061-01..04` | TV6 | TV7 issue, TV1 Admin/Control; TV4 và TV5 review | `fulfillment.service.ts`, Admin policy, Prisma lineage, Control alert | [Policy snapshot, cap ở issue và lineage](specs/carrier-demo-quantities-recovery.md) | `TC-149..152`; tách nhánh không vượt cap, không tạo mã khác để né | Planned |
| `C1.18 / CR-001-SHORT-CLOSE` | `UC-042 / US-047 / FEAT-021 / FR-061 / AC-FR061-01..04` | TV4 | TV1 Control; TV6/TV7/TV8 đối soát và TV5 test | `orders.service.ts`, `orders.projection.ts`, adapter Control, UI tiến độ | [Evidence disposition và đóng thiếu](specs/carrier-demo-quantities-recovery.md) | `TC-149..152`; outcome, race và audit không đổi đơn/tồn/số giao | Planned |

## 2. Ma trận quyền sở hữu dữ liệu và quy tắc

Xem [ma trận giao diện và contract test](specs/carrier-demo-boundaries.md) theo nguồn ghi và module sử dụng. Các dòng WBS bổ sung ở mục 1 nối trực tiếp UC/US/FR/AC với owner, API, test và DoD.

| Dữ liệu/quy tắc | Module owner / nguồn chuẩn | Module được ghi | Bên đọc/gọi qua contract | Bất biến / TC |
| --- | --- | --- | --- | --- |
| Account, role, active, sessions | Auth/Admin / User + Session | Auth/Admin command; Coordinator route hiện hành quản lý phân công kho | mọi guard/API; UI qua session projection | đổi role/lock thu hồi session nguyên tử; không mất Admin cuối; `TC-103..107` |
| Carrier directory | Admin/Carrier / Carrier | Admin carrier command | Transport eligible query; Control/history read | not-accepting không nhận việc mới, history không xóa; `TC-108..110` |
| Ordered quantity | Orders / OrderItem | Orders command hiện hành | Fulfillment/Transport/Control read | carrier không sửa order line; `TC-121` |
| Allocated/issued quantity | Fulfillment / AllocationItem | Fulfillment command | Warehouse, Transport, Control | shipment tham chiếu nguyên Allocation ISSUED; `TC-111` |
| On-hand/reserved/movement | Inventory | Inventory command | Fulfillment/Warehouse/Control read | issue trừ một lần, receipt thực tế mới tăng; `TC-121`, `TC-123..126` |
| Warehouse task/issue | Warehouse/Fulfillment | owner command hiện hành | Transport eligibility read | chỉ ISSUED vào carrier flow; `TC-111` |
| Shipment, handover, event/result | Transport / CarrierShipment + append-only events/attempt lines | Transport/demo command | Orders projection, Control, Return read | một non-cancelled shipment/allocation; whole-lot handover; terminal batch đủ line; `TC-111..120` |
| Custody | Transport projection từ issue/handover/result/receipt | thay đổi qua owner commands | Control/UI read | không suy thất bại là đã về kho; `TC-115..117`, `TC-123` |
| Physical return | Warehouse/Control return / ReturnReceipt | scoped warehouse return command gọi Inventory | Fulfillment recovery, Control read | không vượt outstanding; idempotent; `TC-123..124` |
| Recovery quantity | Fulfillment / recovery Allocation + receipt-line provenance | Fulfillment command | Warehouse/Transport/Control | không vượt confirmed return chưa dùng; vận đơn mới; `TC-125..126` |
| Fulfillment progress | Orders query projection từ allocations/results | không có bảng progress mutable | API/UI/Control read | mọi OrderItem đủ mới delivered; legacy + carrier không double count; `TC-121` |
| Alert/recommendation/KPI | Control projection từ source modules | Control chỉ ghi alert/recommendation; dispatch command owner | Coordinator/UI | revalidate version, không trực tiếp sửa source; `TC-127` |
| Trip/Driver/Vehicle lịch sử | legacy Transport tables | chỉ legacy drain/cutover command | compatibility projection | không backfill giả; không tạo Trip mới; `TC-128..132` |

## 3. Dependency Matrix giữa module và thành viên

| Provider / owner | Consumer | Hợp đồng vào/ra cần thống nhất | Thứ tự tích hợp | Contract test |
| --- | --- | --- | --- | --- |
| TV1 Auth/Admin | TV2 UI, mọi backend guard | permission granularity; account projection; session revoke/error/version; Coordinator assignment route | Auth contract → backend → UI | `TC-103..107` |
| TV3 Carrier directory | TV8 Shipment, TV1 Control | eligible carrier query, accepting/version; historical read | model/migration → service → shipment | `TC-108..110` |
| TV4 Orders | TV6 Fulfillment, TV8 Transport | immutable ordered quantities, fulfillment projection DTO | projection contract trước UI/dashboard | `TC-121` |
| TV6 Fulfillment | TV7 Warehouse, TV8 Shipment | Allocation ISSUED snapshot; recovery lineage/cap | allocation contract → shipment/return | `TC-111`, `TC-125..126` |
| TV7 Warehouse/Return | TV3 Inventory, TV6 Recovery | receipt attempt/line/warehouse/quantity/idempotency | result → receipt → inventory → recovery | `TC-123..126` |
| TV8 Transport | TV4 Orders, TV1 Control, TV7 Return | shipment/event/result/custody DTO + owner commands | shipment/handover → demo result → consumers | `TC-111..127` |
| TV1 Control | TV6/TV7/TV8 owners | recommendation input versions; approve dispatch; alert/KPI source readers | owner commands hoàn tất trước approval | `TC-127` |
| TV1 migration/seed | TV5 QA | empty/upgrade setup, deterministic fixture, rollback/recovery instructions | migration first in isolated DB; full integration after | `TC-128..132` |
| TV2 frontend | TV5 browser QA | role-visible actions, demo labels, error/loading/empty states | API contracts stable → UI → Chromium | `TC-104`, `TC-108`, `TC-122` |

## 4. Giao điểm cần review chung

- `backend/prisma/schema.prisma` và migration do TV1 điều phối. TV3/TV6/TV7/TV8 gửi field/constraint qua một thiết kế chung, không tạo migration cạnh tranh.
- `backend/src/app.module.ts`, `frontend/src/app/App.tsx`, API client, seed và fixture là file tích hợp. Owner feature chuẩn bị thay đổi hẹp; TV1/TV2 ghép theo thứ tự ở Dependency Matrix.
- Orders ↔ Fulfillment thống nhất rằng `Order.status` giữ vòng đời tiếp nhận, còn progress là projection.
- Inventory ↔ Warehouse giữ Inventory/Movement làm SSOT. Transport không ghi tồn khi create/handover/result.
- Warehouse ↔ Transport chốt điểm custody tại handover commit và điểm trở lại kho tại confirmed receipt.
- Transport ↔ Control cung cấp read/command contract. Control không update bảng shipment/allocation/inventory trực tiếp.
- Auth ↔ Admin thực thi quyền ở guard/controller/service, đồng thời kiểm account active/session trong request. Ẩn nút UI không thay API enforcement.
- Mỗi PR ghi WBS, Spec/AC, migration/API impact, command/result và reviewer. Nhiều người sửa cùng file được giải quyết bằng owner tích hợp và review, không biến thành đồng sở hữu quy tắc.

## 5. DoD và bằng chứng đóng góp

Một WBS implementation chỉ Done khi có Spec SHA được duyệt, Issue/PR/commit, code review bởi người khác, target tests và hậu kiểm DB/API/UI phù hợp, cùng RTM cập nhật. Migration chỉ Done khi DB trống và DB upgrade đạt. Demo chỉ Done khi chạy offline trên database/account riêng và không gọi hãng thật.

| Thuộc tính đóng góp | Giá trị hiện tại |
| --- | --- |
| Người được đề xuất giao việc | bảng `C1.1..C1.18` |
| Người thực hiện / reviewer / tester | Chưa có bằng chứng; `Pending Review` |
| Issue / PR / commit triển khai | Chưa có |
| Kết quả test Bước 2 | Chưa chạy |
| AI hỗ trợ | Có hỗ trợ soạn nháp đặc tả Bước 1 trong phiên này; cần con người đọc, hiểu, sửa và duyệt |

Không dùng tên owner đề xuất để suy ra đóng góp đã diễn ra. Bằng chứng lịch sử TV1–TV8 ở Sprint trước tiếp tục nằm trong tài liệu và commit cũ.
