# Ma trận truy vết thay đổi đối tác giao hàng giả lập

- **Document ID:** `RTM-CARRIER-001`
- **Version:** `0.2`
- **Baseline:** `61b78a7455f938f8364987db683753fc153aad23`
- **Revision Spec kế thừa:** `721380eb66d00cf91a5d8cbe2f1df5d47af4cd03`
- **Trạng thái tại Bước 1.1:** yêu cầu mới `Specified`; code, migration, test tự động và kết quả `Planned`

RTM này mở rộng, không ghi đè [RTM Sprint 1–4](traceability-matrix.md). Bằng chứng nghiệm thu cũ tiếp tục trỏ tới revision cũ. Các đường dẫn code/test ở trạng thái Planned là vị trí dự kiến cho Bước 2, chưa chứng minh file hay hành vi đã tồn tại.

## 1. Business Objective → yêu cầu → thiết kế → kiểm thử

| Objective / Problem / Rule | UC | Feature / Story | FR / AC | Spec và thiết kế | Target triển khai dự kiến | TC | Trạng thái |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `BO-08`, `BP-014`, `BR-048` | `UC-031` | `FEAT-016` / `US-036` | `FR-050` / `AC-FR050-01..02` | [SPEC-007](SPEC-007-carrier-demo.md), [API](SPEC-007-api-contract.md), [design](carrier-demo-design.md) | `auth/admin` service/controller, User/Session, Admin UI, seed/migration | `TC-103..107` | Specified; implementation/test/result Planned |
| `BO-08`, `BP-014`, `BR-049` | `UC-032` | `FEAT-016` / `US-037` | `FR-051` / `AC-FR051-01..02` | SPEC-007/API/design | Carrier model, Admin carrier API/UI | `TC-108..110` | Specified; Planned |
| `BO-08`, `BP-014`, `BR-050` | `UC-033` | `FEAT-017` / `US-038` | `FR-052` / `AC-FR052-01..02` | SPEC-007/API/design | CarrierShipment create/list/update/cancel, Transport UI | `TC-111..114` | Specified; Planned |
| `BO-08`, `BP-014`, `BR-051` | `UC-034` | `FEAT-017` / `US-039` | `FR-053` / `AC-FR053-01..02` | SPEC-007/API/design | handover command, ShipmentEvent, custody projection/audit | `TC-115..117` | Specified; Planned |
| `BO-09`, `BP-015`, `BR-052` | `UC-035` | `FEAT-018` / `US-040` | `FR-054` / `AC-FR054-01..03` | SPEC-007/API/design | deterministic demo carrier service, event/result lines, Order fulfillment projection, UI | `TC-118..122` | Specified; Planned |
| `BO-09`, `BP-015`, `BR-053`, `BR-055` | `UC-036` | `FEAT-018` / `US-041` | `FR-055` / `AC-FR055-01..03` | SPEC-007/API/design | ReturnReceipt linkage, Fulfillment recovery, Control dispatch/alerts/dashboard | `TC-123..127` | Specified; Planned |
| `BO-09`, `BP-015`, `BR-054`, `BR-055` | `UC-037` | `FEAT-019` / `US-042` | `FR-056` / `AC-FR056-01..03` | SPEC-007/API/design/migration plan | additive migration, legacy adapters/guards, seed, offline demo and regression runners | `TC-128..132` | Specified; Planned |
| `BO-08`, `BP-014`, `BR-056` | `UC-038` | `FEAT-020` / `US-043` | `FR-057` / `AC-FR057-01..04` | [SPEC-007 và API](carrier-demo-capacity-deadlines.md) | Transport capacity/plan, Admin Carrier, Admin UI. [C1.13](../carrier-demo-wbs.md) · TV8 (Proposed) | [TC-133..136](../testing/carrier-demo-capacity-deadlines-cases.md) | Specified; Planned |
| `BO-08`, `BP-014`, `BR-057` | `UC-039` | `FEAT-020` / `US-044` | `FR-058` / `AC-FR058-01..04` | [SPEC-007 và API](carrier-demo-capacity-deadlines.md) | Transport handover date/deadline, Orders delivery deadline, Control alert reads. [C1.14](../carrier-demo-wbs.md) · TV8 và TV4 (Proposed) | [TC-137..140](../testing/carrier-demo-capacity-deadlines-cases.md) | Specified; Planned |
| `BO-09`, `BP-015`, `BR-058` | `UC-040` | `FEAT-021` / `US-045` | `FR-059` / `AC-FR059-01..04` | [SPEC-007 và API](carrier-demo-quantities-recovery.md) | Orders progress projector; Transport result and lineage readers. [C1.15](../carrier-demo-wbs.md) · TV4 (Proposed) | [TC-141..144](../testing/carrier-demo-quantities-recovery-cases.md) | Specified; Planned |
| `BO-09`, `BP-015`, `BR-059` | `UC-041` | `FEAT-021` / `US-046` | `FR-060` / `AC-FR060-01..04` | [SPEC-007 và API](carrier-demo-quantities-recovery.md) | Warehouse receipt, Inventory return movement, Transport expected-return signal. [C1.16](../carrier-demo-wbs.md) · TV7 (Proposed) | [TC-145..148](../testing/carrier-demo-quantities-recovery-cases.md) | Specified; Planned |
| `BO-09`, `BP-015`, `BR-060` | `UC-042` | `FEAT-021` / `US-047` | `FR-061` / `AC-FR061-01..04` | [SPEC-007 và API](carrier-demo-quantities-recovery.md) | Fulfillment retry lineage, Admin policy, Orders shortage closure, Control exception. [C1.17–C1.18](../carrier-demo-wbs.md) · TV6 và TV4 (Proposed) | [TC-149..152](../testing/carrier-demo-quantities-recovery-cases.md) | Specified; Planned |

## 2. AC → Test Case → bằng chứng cần thu

| AC | Test Case | Assertion bắt buộc | File test dự kiến | Kết quả |
| --- | --- | --- | --- | --- |
| `AC-FR050-01` | `TC-103..105` | bootstrap, last Admin, RBAC/list/projection, transaction/audit | `backend/test/admin-accounts.integration.test.cjs`, `frontend/test/admin-ui.test.tsx` | Planned; chưa chạy |
| `AC-FR050-02` | `TC-106..107` | session revocation race, task handoff, stale version, audit | `backend/test/admin-accounts.integration.test.cjs` | Planned |
| `AC-FR051-01` | `TC-108..109` | validation, filter/sort/page, unique/concurrency | `backend/test/carriers.integration.test.cjs` | Planned |
| `AC-FR051-02` | `TC-110` | accepting gate, history and handover race | `backend/test/carriers.integration.test.cjs`, `carrier-shipments.integration.test.cjs` | Planned |
| `AC-FR052-01` | `TC-111..113` | ISSUED gate, idempotency, one non-cancelled shipment, read compatibility | `backend/test/carrier-shipments.integration.test.cjs` | Planned |
| `AC-FR052-02` | `TC-114` | versioned change/cancel before handover; post-handover conflict | same | Planned |
| `AC-FR053-01` | `TC-115` | whole-lot custody/evidence; inventory unchanged | same | Planned |
| `AC-FR053-02` | `TC-116..117` | rejection/mismatch and concurrency/rollback | same | Planned |
| `AC-FR054-01` | `TC-118..120` | deterministic sequence, state machine, terminal batch completeness | `backend/test/demo-carrier.integration.test.cjs` | Planned |
| `AC-FR054-02` | `TC-121` | line quantity/conservation, multi-lot + legacy progress | `backend/test/carrier-results.integration.test.cjs` | Planned |
| `AC-FR054-03` | `TC-122` | source/requester split, label and offline browser | `backend/test/demo-carrier.integration.test.cjs`, `scripts/test-carrier-demo-browser.py` | Planned |
| `AC-FR055-01` | `TC-123..124` | return scope, physical quantity, idempotency/race/rollback | `backend/test/carrier-recovery.integration.test.cjs` | Planned |
| `AC-FR055-02` | `TC-125..126` | receipt lineage/cap, new Allocation/shipment and race | same | Planned |
| `AC-FR055-03` | `TC-127` | ownership dispatch, stale approve, alert/KPI lineage | `backend/test/carrier-control.integration.test.cjs` | Planned |
| `AC-FR056-01` | `TC-128` | legacy read/progress and upgrade reconciliation | `backend/test/carrier-migration-upgrade.integration.test.cjs` | Planned |
| `AC-FR056-02` | `TC-129..130` | DRAFT/READY cutover and IN_TRANSIT drain/exception | same + shipment integration | Planned |
| `AC-FR056-03` | `TC-131..132` | no new Trip, DRIVER scope, DB-new/upgrade regression, offline isolation | release runner + Chromium | Planned |
| `AC-FR057-01` | `TC-133` | Admin config, missing limit, independent flags, audit | `backend/test/carrier-capacity.integration.test.cjs` | Planned |
| `AC-FR057-02` | `TC-134` | Eligibility, no candidate and versioned confirmation | `backend/test/carrier-capacity.integration.test.cjs` | Planned |
| `AC-FR057-03` | `TC-135` | Last slot concurrency, one reservation, consume and date scope | `backend/test/carrier-capacity.integration.test.cjs` | Planned |
| `AC-FR057-04` | `TC-136` | Decrease with commitments, suspend, swap/cancel and atomic rollback | `backend/test/carrier-capacity.integration.test.cjs` | Planned |
| `AC-FR058-01` | `TC-137` | Handover date validation and auditable replan | `backend/test/carrier-deadlines.integration.test.cjs` | Planned |
| `AC-FR058-02` | `TC-138` | Overdue boundary, filter and alert with reservation unchanged | `backend/test/carrier-deadlines.integration.test.cjs` | Planned |
| `AC-FR058-03` | `TC-139` | Delivery deadline owner and audited write after allocation | `backend/test/carrier-deadlines.integration.test.cjs` | Planned |
| `AC-FR058-04` | `TC-140` | Two-warehouse partial overdue, extension and resolve | `backend/test/carrier-deadlines.integration.test.cjs` | Planned |
| `AC-FR059-01` | `TC-141` | Baseline allocated/issued, wait, handed over, in transit | `backend/test/carrier-progress.integration.test.cjs` | Planned |
| `AC-FR059-02` | `TC-142` | Mixed multi-warehouse quantities and failure history | `backend/test/carrier-progress.integration.test.cjs` | Planned |
| `AC-FR059-03` | `TC-143` | Lineage conservation across repeated returns and deliveries | `backend/test/carrier-progress.integration.test.cjs` | Planned |
| `AC-FR059-04` | `TC-144` | Role, filters, drill-down and legacy missing data | `backend/test/carrier-progress.integration.test.cjs` | Planned |
| `AC-FR060-01` | `TC-145` | Return-expected source only; no physical/stock mutation | `backend/test/carrier-returns.integration.test.cjs` | Planned |
| `AC-FR060-02` | `TC-146` | Warehouse confirms both quantities and ledger for eligible only | `backend/test/carrier-returns.integration.test.cjs` | Planned |
| `AC-FR060-03` | `TC-147` | Returning partly, duplicate/race and cap by outstanding | `backend/test/carrier-returns.integration.test.cjs` | Planned |
| `AC-FR060-04` | `TC-148` | Legacy receipt compatibility and custody/disposition reconciliation | `backend/test/carrier-returns.integration.test.cjs` | Planned |
| `AC-FR061-01` | `TC-149` | Retry policy snapshot, generation limit and issue count | `backend/test/carrier-retry-close.integration.test.cjs` | Planned |
| `AC-FR061-02` | `TC-150` | Concurrent split/retry and prevention of new-waybill bypass | `backend/test/carrier-retry-close.integration.test.cjs` | Planned |
| `AC-FR061-03` | `TC-151` | Exhausted retry alert and auditable unreturnable quantity | `backend/test/carrier-retry-close.integration.test.cjs` | Planned |
| `AC-FR061-04` | `TC-152` | CLOSED_SHORT with actual shortage, no bogus success and no inventory mutation | `backend/test/carrier-retry-close.integration.test.cjs` | Planned |

## 3. Truy vết ngược từ Test Case

| Test Case | AC / Rule | Nguồn expected result | Loại bằng chứng cần tạo |
| --- | --- | --- | --- |
| `TC-103..107` | `AC-FR050-01..02` / `BR-048` | SPEC-007 Admin/account/session | HTTP + PostgreSQL race + session/audit |
| `TC-108..110` | `AC-FR051-01..02` / `BR-049` | SPEC-007 carrier directory | API query + constraint + audit |
| `TC-111..114` | `AC-FR052-01..02` / `BR-050` | SPEC-007 shipment | HTTP + DB invariant/idempotency |
| `TC-115..117` | `AC-FR053-01..02` / `BR-051` | SPEC-007 handover/custody | DB transaction/race/rollback |
| `TC-118..122` | `AC-FR054-01..03` / `BR-052` | SPEC-007 demo/result/progress | reproducibility + DB + Chromium offline |
| `TC-123..127` | `AC-FR055-01..03` / `BR-053/055` | SPEC-007 return/retry/Control/KPI | PostgreSQL conservation + lineage |
| `TC-128..132` | `AC-FR056-01..03` / `BR-054/055` | migration/cutover/offline decision | empty/old DB + security/release regression |
| `TC-133..136` | `AC-FR057-01..04` / `BR-056` | [SPEC-007 bổ sung](carrier-demo-capacity-deadlines.md) · [C1.13](../carrier-demo-wbs.md) | [Expected result](../testing/carrier-demo-capacity-deadlines-cases.md) · API/DB/audit và Chromium khi liên quan |
| `TC-137..140` | `AC-FR058-01..04` / `BR-057` | [SPEC-007 bổ sung](carrier-demo-capacity-deadlines.md) · [C1.14](../carrier-demo-wbs.md) | [Expected result](../testing/carrier-demo-capacity-deadlines-cases.md) · API/DB/audit và Chromium khi liên quan |
| `TC-141..144` | `AC-FR059-01..04` / `BR-058` | [SPEC-007 bổ sung](carrier-demo-quantities-recovery.md) · [C1.15](../carrier-demo-wbs.md) | [Expected result](../testing/carrier-demo-quantities-recovery-cases.md) · API/DB/audit và Chromium khi liên quan |
| `TC-145..148` | `AC-FR060-01..04` / `BR-059` | [SPEC-007 bổ sung](carrier-demo-quantities-recovery.md) · [C1.16](../carrier-demo-wbs.md) | [Expected result](../testing/carrier-demo-quantities-recovery-cases.md) · API/DB/audit và Chromium khi liên quan |
| `TC-149..152` | `AC-FR061-01..04` / `BR-060` | [SPEC-007 bổ sung](carrier-demo-quantities-recovery.md) · [C1.17–C1.18](../carrier-demo-wbs.md) | [Expected result](../testing/carrier-demo-quantities-recovery-cases.md) · API/DB/audit và Chromium khi liên quan |

## 4. Crosswalk bản cũ → bản mới

| Hành vi/ID lịch sử | Quan hệ | ID mới | Quy tắc truy lịch sử |
| --- | --- | --- | --- |
| `UC-020`, `US-023`, `FR-030..031` — DriverProfile/Vehicle | `deprecated for new creation`, retained for history | `UC-032`, `FR-051` | Carrier là business entity; không chuyển Driver/Vehicle thành Carrier giả |
| `UC-021..023`, `US-024..026`, `FR-032..036` — Trip planning/start | `replaced for new flow` | `UC-033..034`, `FR-052..053` | Trip cũ vẫn đọc/drain; sau cutover không tạo Trip mới |
| `UC-024..025`, `US-027..028`, `FR-037..039` — result/progress | `superseded for carrier source`, shared aggregation | `UC-035`, `FR-054` | DeliveryAttempt/Line giữ lịch sử và provenance; aggregate đọc cả hai nguồn |
| `UC-029`, `US-033`, `FR-045` — Trip reassignment | `deprecated for new carrier shipment` | `UC-033/036`, `FR-052/055` | Trước handover đổi/cancel shipment; sau handover xử lý ngoại lệ |
| `UC-030`, `US-034`, `FR-046..047` — return/recovery | `extended` | `UC-036`, `FR-055` | Bổ sung liên kết attempt/shipment và receipt-line capacity, giữ nguyên inventory SSOT |
| `FR-040..049` — Control/alert/KPI | `related-to and extended` | `FR-055` | Control dispatch sang module sở hữu; nguồn mới không xóa nguồn legacy |
| Role `DRIVER` và global Order reads | `restricted/deprecated` | `FR-056` | chỉ assigned legacy Trip completion; không quyền carrier mới/global order list-detail |

### Phân loại thay đổi và hồi quy

| Nhóm | Dấu vết gốc | Thay đổi Bước 1.1 và cách kiểm |
| --- | --- | --- |
| Tiếp tục | FR-050/056, TC-103–107 và TC-128–132 | Quyền Admin và chuyển tiếp đã duyệt; chạy lại khóa phiên, phạm vi Driver, nâng cấp. |
| Mở rộng | FR-051–053, TC-108–117 | Đối tác cần cả hai cờ và năng lực. Tạo và plan confirm tách mốc, handover cần reservation. Ca cũ giữ ID, cập nhật fixture; TC-133–140 kiểm quy tắc mới. |
| Mở rộng | FR-054–055, TC-118–127 | Start và terminal là hai lần commit. Trace khép theo dòng. Receipt tách hai lượng thực nhận, cap retry và kết thúc thiếu có hợp đồng riêng. TC-141–152 bổ sung biên và rollback. |
| Hồi quy | SPEC-001–006 và TC lịch sử theo [RTM gốc](traceability-matrix.md) | Dùng dữ liệu đã phát hành cho hồi quy Catalog/Inventory/Orders/CSV/hold/issue. TC-127 kiểm owner dispatch cho allocation replacement, recovery và received-return, TC-132 kiểm cả DB cũ/mới. Quyền tạo Trip và quyền đọc Order toàn cục của DRIVER đổi tại cutover, phải test từ chối có chủ đích. |
| Chứng cứ | TC-103–152 | Tất cả ca CR-001 là Planned. Bước 2 gắn WBS, Owner thực hiện, reviewer, Issue/PR/commit, file code/test, kết quả theo SHA và lịch sử review. |

## 5. Revision, WBS và đóng góp

| Artifact | Owner/Reviewer đề xuất | Issue / PR / commit | Trạng thái |
| --- | --- | --- | --- |
| BA, decision, diagrams | TV1; review TV2/TV5/TV8 | Pending Review | Specified draft |
| SPEC-007 và API | TV1/TV8; review TV5/TV6/TV7 | Pending Review | Specified draft |
| Data/migration/auth/admin | TV1/TV2; review TV3/TV5 | Chưa có | Planned |
| Carrier/shipment/demo result | TV8; review TV1/TV5 | Chưa có | Planned |
| Return/recovery/Control | TV6/TV7/TV1; review TV5/TV8 | Chưa có | Planned |
| Test/reconciliation/demo | TV5 phối hợp toàn nhóm | Chưa có | Planned |

Phân công chi tiết nằm tại [WBS thay đổi](../carrier-demo-wbs.md). Việc soạn bộ đặc tả Bước 1 có AI hỗ trợ theo yêu cầu trong phiên làm việc. Chủ dự án đã xác nhận bốn phương án nghiệp vụ tại Bước 1.1. Phân công nhóm, các đề xuất chi tiết và SHA triển khai còn `Pending Review`. Không suy ra người triển khai, reviewer, tester, issue, PR hoặc kết quả khi chưa có bằng chứng.

## 6. Điều kiện cập nhật trạng thái

- `Implemented` chỉ khi code/migration tại SHA xác định khớp contract.
- `Tested` chỉ khi TC có test hoặc bước chạy thực sự trên cùng phạm vi.
- `Passed/Failed/Blocked` chỉ khi có command, môi trường, exit/result và hậu điều kiện.
- `Deprecated` chỉ áp dụng đường tạo mới đã có crosswalk; dữ liệu và API lịch sử vẫn phải đáp ứng SPEC-007.
- Bước 1 kết thúc ở `Specified`. Không sao chép PASS từ Sprint 3–4 sang mô hình carrier.
