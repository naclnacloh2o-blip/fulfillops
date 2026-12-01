# Ma trận truy vết thay đổi đối tác giao hàng giả lập

- **Document ID:** `RTM-CARRIER-001`
- **Version:** `0.1`
- **Baseline:** `61b78a7455f938f8364987db683753fc153aad23`
- **Trạng thái tại Bước 1:** yêu cầu mới `Specified`; code, migration, test tự động và kết quả `Planned`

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

## 5. Revision, WBS và đóng góp

| Artifact | Owner/Reviewer đề xuất | Issue / PR / commit | Trạng thái |
| --- | --- | --- | --- |
| BA, decision, diagrams | TV1; review TV2/TV5/TV8 | Pending Review | Specified draft |
| SPEC-007 và API | TV1/TV8; review TV5/TV6/TV7 | Pending Review | Specified draft |
| Data/migration/auth/admin | TV1/TV2; review TV3/TV5 | Chưa có | Planned |
| Carrier/shipment/demo result | TV8; review TV1/TV5 | Chưa có | Planned |
| Return/recovery/Control | TV6/TV7/TV1; review TV5/TV8 | Chưa có | Planned |
| Test/reconciliation/demo | TV5 phối hợp toàn nhóm | Chưa có | Planned |

Phân công chi tiết nằm tại [WBS thay đổi](../carrier-demo-wbs.md). Việc soạn bộ đặc tả Bước 1 có AI hỗ trợ theo yêu cầu trong phiên làm việc, nhưng toàn bộ quyết định, review và phê duyệt đang `Pending Review`. Không suy ra người triển khai, reviewer, tester, issue, PR hoặc kết quả khi chưa có bằng chứng.

## 6. Điều kiện cập nhật trạng thái

- `Implemented` chỉ khi code/migration tại SHA xác định khớp contract.
- `Tested` chỉ khi TC có test hoặc bước chạy thực sự trên cùng phạm vi.
- `Passed/Failed/Blocked` chỉ khi có command, môi trường, exit/result và hậu điều kiện.
- `Deprecated` chỉ áp dụng đường tạo mới đã có crosswalk; dữ liệu và API lịch sử vẫn phải đáp ứng SPEC-007.
- Bước 1 kết thúc ở `Specified`. Không sao chép PASS từ Sprint 3–4 sang mô hình carrier.
