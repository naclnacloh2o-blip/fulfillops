# Ownership, Overlap, Dependency và Interface Contract cho CR-001

- **Document ID:** `DES-BOUNDARY-CR001`
- **Baseline:** `721380eb66d00cf91a5d8cbe2f1df5d47af4cd03`
- **Trạng thái:** Proposed, chờ duyệt Final Specification Review

Tài liệu này phân biệt **ownership** với **dependency**. Một module sở hữu nguồn dữ liệu và bất biến ghi. Module khác được đọc projection hoặc gọi command đã công bố. Overlap nghiệp vụ chỉ tồn tại khi nhiều module tự kiểm và tự ghi cùng một bất biến. Việc nhiều thành viên sửa chung file là vấn đề tích hợp Git, không tự tạo overlap nghiệp vụ.

[Rà soát toàn hệ thống](../business/carrier-demo-system-review.md) cung cấp bối cảnh. [Thiết kế CR-001](carrier-demo-design.md), [SPEC-007](SPEC-007-carrier-demo.md), [WBS](../carrier-demo-wbs.md) và [RTM](carrier-demo-traceability.md) cung cấp thiết kế, phân công và truy vết.

## 1. Ownership Matrix

| Nguồn dữ liệu / quy tắc | Module sở hữu | Quyền ghi | Consumer hợp lệ | Bất biến / AC chứng minh |
| --- | --- | --- | --- | --- |
| User, role, active, Session | Auth/Admin | Admin command; Auth tạo/revoke Session | Mọi module qua guard và actor context | Last active Admin, revoke phiên, không cấp DRIVER mới sau cutover; `FR-050`. |
| Product, Warehouse | Catalog | Coordinator theo baseline | Orders, Inventory, Fulfillment | Code duy nhất, inactive giữ lịch sử; `SPEC-002`. |
| Order, OrderItem, `Order.status`, deadline giao | Orders | Coordinator; deadline command có audit | Fulfillment, Transport, Control | Snapshot và lifecycle; delivery progress không ghi Order.status; `SPEC-003`, `FR-058/059`. |
| Inventory, InventoryMovement | Inventory | Inventory command; adjustment Coordinator theo quyền | Orders availability, Fulfillment, Warehouse return | On-hand/reserved/ledger nguyên tử; result/handover không ghi tồn; `SPEC-002/004`, `FR-060`. |
| Allocation, AllocationItem, WarehouseTask, recovery lineage | Fulfillment | Fulfillment command | Transport eligibility, Control snapshot, Orders progress | Full coverage, hold/release/issue, receipt consumption, retry depth; `SPEC-004`, `FR-060/061`. |
| Carrier catalog, daily capacity policy | Admin/Carrier Catalog | Admin command | Transport plan, Control explanation | Active/accepting/capacity/version, không tự giảm dưới committed; `FR-051/057`. |
| Capacity reservation, CarrierShipment, ShipmentEvent, custody | Transport | Transport command | Orders progress, Control alert/KPI | Một shipment chưa hủy/lô, capacity atomic, whole-lot handover; `FR-052/053/057/058`. |
| DeliveryAttempt/ResultLine | Transport | Legacy drain hoặc simulator command | Progress, Return eligibility, Control KPI | Append-only, one parent source, all-line terminal batch; `FR-054/059`. |
| ReturnReceipt và disposition vật lý | Warehouse Operations | Staff scoped command phối hợp Inventory | Fulfillment recovery, Control, progress | Thực nhận, good/bad disposition, không tăng tồn phần ineligible; `FR-060`. |
| Alert, Recommendation, decision workflow | Control | Scheduler/Coordinator | UI/dashboard; owner modules nhận command request | Generate không side effect; approve revalidate và dispatch; `SPEC-006`, `FR-055/057..061`. |
| Close-short decision record | Orders | Orders command được Control chuyển tiếp sau khi kiểm lại nguồn | Orders projector, Control dashboard/audit | Không active custody/work, per-line shortage, không ghi `Order.status`, delivered hoặc tồn; `FR-061`. |

## 2. Overlap Matrix

| Phát hiện | Bằng chứng baseline | Vì sao là overlap | Phương án loại bỏ | Hồi quy bắt buộc |
| --- | --- | --- | --- | --- |
| Control thay kế hoạch Allocation và ghi Task/Inventory | `backend/src/modules/control/recommendations.service.ts:872-1050`, đặc biệt update/create ở `985-1011` | Control đang sở hữu lại reserve/release/task invariants của Fulfillment/Inventory. | Control giữ Recommendation/approval. Nó gọi `Fulfillment.replacePlan(command, tx)`; Fulfillment gọi Inventory owner trong cùng transaction và trả result projection. | `TC-090..091` cùng contract test owner-dispatch mới; tổng AllocationItem, reserved, movement, audit và rollback. |
| Control tạo recovery Allocation và ghi tồn | `recommendations.service.ts:1066-1218` | Recovery quantity, receipt consumption và inventory bị kiểm/ghi tại orchestration layer. | `Fulfillment.createRecoveryFromReceipts`; Inventory chỉ ghi qua reserve/return command. Control chuyển candidate + expected versions. | `TC-096`, `TC-125..152` theo Final Review; race receipt consumption, retry cap, close-short. |
| Control nhận trả và cập nhật Inventory | `backend/src/modules/control/returns.service.ts:122-288`, create receipt ở `229`, inventory/movement ở `268-276` | Endpoint Control tự làm Warehouse/Inventory transaction. | Route có thể giữ để tương thích, nhưng controller dispatch `WarehouseReturns.confirm`; service này gọi Inventory command và ghi Receipt/disposition atomically. | `TC-094..095`, `FR-060` cases good/bad, retry/idempotency/rollback. |
| Control khởi phát thay Trip membership | [Audit hiệu đính](../business/carrier-demo-impact-audit.md) giữ nguồn phát hiện. Runtime baseline dispatch qua `RecommendationsService` tại `recommendations.service.ts:241-260`, còn mutation `Trip/TripAllocation` nằm trong `transport.service.ts:1037-1106`. | Candidate generation và approval phụ thuộc Transport, nhưng runtime hiện hành không còn là direct table write từ Control. Đây là dependency hợp lệ cần giữ, không phải lý do chuyển writer về Control. | Trước cutover tiếp tục gọi owner command `Transport.replanFromControl/transferTripFromControl`. Sau cutover command bị chặn. Carrier change/capacity cũng thuộc Transport owner. | `TC-092..093` trước cutover; `FR-056/057` sau cutover. |
| Orders/Transport cùng tính progress | Baseline Order/Transport projections đọc result theo cách riêng | Hai công thức có thể lệch hoặc double count recovery lineage. | Một `DeliveryProgressReader` read-only dưới domain contract, dùng cùng SQL/query builder cho Order detail, carrier progress và Control KPI. Không sở hữu write. | `FR-059`, `TC-141..144` và legacy/carrier mixed fixture. |
| Auth/Admin và Fulfillment cùng thay warehouse scope | Baseline `PATCH /fulfillment/staff/:id`; Admin mới quản role | Role và warehouse assignment có thể cạnh tranh. | Admin quản role/active/session. Coordinator giữ warehouse assignment. Hai command khóa User/version; Admin role-change recheck active task/scope. | `FR-050`, `TC-103..107`. |

### Quy tắc với luồng legacy và deprecated

- Các writer legacy còn được phép **trước cutover** phải đi qua owner command tương ứng và giữ test `SPEC-005/006`.
- Sau cutover, create/update/ready/start/reassign Trip bị chặn. Không refactor để duy trì một luồng tạo mới đã deprecated.
- DRAFT/READY cancellation và IN_TRANSIT drain là các command Transport giới hạn bởi `FR-056`.
- Control vẫn được đọc dữ liệu legacy để Alert/KPI. Nó không được ghi Trip/Allocation/Inventory trực tiếp trong đường còn hoạt động.

## 3. Dependency Matrix

| Producer → Consumer | Đầu vào / đầu ra hợp đồng | Thứ tự tích hợp | Failure semantics | Contract Test |
| --- | --- | --- | --- | --- |
| Auth/Admin → mọi module | `ActorContext {user_id,role,active,session_id}`; permission và warehouse scope | Auth/Admin trước API feature | revoked/inactive → 401; sai role/scope → 403, không gọi owner | `TC-103..107`, auth release tests. |
| Catalog → Orders/Inventory/Fulfillment | Product/Warehouse active + version/snapshot | Catalog baseline trước feature | inactive/missing → domain error, không tạo row phụ thuộc | `TC-007..016`, `TC-017..031`. |
| Orders → Fulfillment | Confirmed Order + immutable item demand | Orders trước allocation | state/version sai → rollback toàn plan | `TC-040..048`, `TC-090..091`. |
| Inventory ↔ Fulfillment | availability/read; reserve/release/issue/return commands | Inventory command trước Fulfillment orchestration | lock/version/insufficient → full rollback | `TC-040..048`, `TC-094..096`, `TC-145..148`. |
| Fulfillment → Transport | Eligible Allocation ISSUED + items/warehouse/order | Fulfillment issue trước shipment | not issued/legacy claimed/retry cap → 409 | `TC-111..114`, `TC-149..152`. |
| Carrier Catalog → Transport | Carrier active/accepting/capacity policy/version | Directory + capacity before plan | no eligible/cap reached → reasoned no-option | `TC-108..110`, `TC-133..136`. |
| Transport → Orders/Control | Shipment/event/attempt/result projection | Transport before progress/alerts | malformed provider output → rollback, no partial event | `TC-118..122`, `TC-137..144`. |
| Warehouse Returns → Inventory/Fulfillment | Receipt + disposition + per-line eligible quantity | Return confirm before recovery | wrong scope/exceeds outstanding/idempotency conflict → no movement/usage | `TC-123..126`, `TC-145..148`. |
| Control → owner modules | Approved candidate, expected versions, actor/reason | Owner APIs ready before Control approve | stale/no longer feasible → Recommendation STALE or domain conflict, entity source unchanged | `TC-127`, legacy `TC-090..096`, new `TC-133..152`. |
| Owner modules → Control | Result projection + source IDs for audit/KPI | Owner commit and Control decision same transaction boundary | audit/decision failure rolls back approval and owner mutation | Contract fault-injection in each approve group. |

## 4. Interface/API Contract Matrix

| Interface | Owner | Caller | Contract bắt buộc | API hiện hữu/đề xuất |
| --- | --- | --- | --- | --- |
| Account lifecycle | Auth/Admin | Admin UI | expected version, last-admin, task/drain preconditions, revoke sessions, audit | `GET/POST/PATCH /api/admin/users`; `FR-050`. |
| Warehouse assignment | Fulfillment | Coordinator UI | active Warehouse Staff, no active task when changing scope, audit | `PATCH /api/fulfillment/staff/:id`; baseline + `FR-050`. |
| Replace allocation plan | Fulfillment | Control approve | whole active plan, pre-issue, full coverage, inventory locks, movement/audit | Internal owner command behind existing recommendation approve. |
| Confirm physical return | Warehouse Returns + Inventory | Warehouse Staff API | attempt/allocation/warehouse scope, disposition, idempotency, on-hand only for eligible | Compatible `/api/control/returns`, semantics `FR-060`. |
| Create recovery | Fulfillment | Control/Coordinator | receipt usage, retry depth, reservation/task, no shipment auto-create | `/api/control/carrier-retries` or owner command; `FR-055/061`. |
| Carrier capacity policy | Carrier Catalog | Admin | active/accepting, daily limit/version/timezone; cannot undercut committed | Admin Carrier API extension; `FR-057`. |
| Confirm handover plan | Transport | Coordinator | planned date, capacity reservation, handover/delivery deadlines, atomic swap | Carrier shipment plan endpoint; `FR-057/058`. |
| Shipment lifecycle | Transport | Coordinator / simulator adapter | one active claim, whole-lot custody, idempotent events/results | `/api/carrier-demo/shipments/*`; `FR-052..054`. |
| Progress read | Orders projector | Coordinator UI, Orders, Control | same formulas at order/item/allocation/shipment/attempt, no double count | `/api/carrier-demo/orders/:id/progress`; `FR-059`. |
| Evaluate alerts | Control | Scheduler/demo Coordinator | deterministic evaluation instant, source IDs, active uniqueness | `/api/control/alerts/evaluate`, scheduler; `SPEC-006`, `FR-058..061`. |
| Apply recommendation | Control dispatch + owner | Coordinator | lock recommendation, revalidate owner data, owner mutation, audit/result | `/api/control/*recommendations/:id/approve`; `FR-055/057..061`. |
| Close short | Orders | Coordinator qua Control | Revalidate Transport/Fulfillment/Warehouse owner data, không active custody/work, per-line unresolved shortage và reason, audit. Chỉ ghi decision record | Proposed close-short command; `FR-061`. |

Mỗi API public vẫn kiểm role ở controller/guard. Owner service kiểm state, scope, version, quantity và lock trong transaction. Internal interface không được nhận dữ liệu đã “tin cậy” từ Control nếu có thể đọc lại từ nguồn chuẩn.

## 5. Contract Test Matrix

Hợp đồng API hiện hành nằm tại [SPEC-005 API](SPEC-005-api-contract.md), [SPEC-006 API](SPEC-006-api-contract.md) và [SPEC-007 API](SPEC-007-api-contract.md). Test dự kiến được nối tới [TC-103–132](../testing/test-cases-carrier-demo.md), [TC-133–140](../testing/carrier-demo-capacity-deadlines-cases.md) và [TC-141–152](../testing/carrier-demo-quantities-recovery-cases.md). Các liên kết này mô tả test cần có, không phải kết quả `Passed`.

| Contract | Test dương | Test biên/lỗi/cạnh tranh | Hậu điều kiện bắt buộc |
| --- | --- | --- | --- |
| Auth/Admin → feature | role hợp lệ gọi đúng API | revoked session, last Admin, task/drain race | Không mutation nếu quyền hết trước commit; audit actor đúng. |
| Orders → Fulfillment | Confirmed Order full allocation | DRAFT/CANCELLED, stale, thiếu tổng, hai approval | Allocation tổng đúng nhu cầu hoặc không có thay đổi. |
| Fulfillment ↔ Inventory | reserve/issue/return hợp lệ | insufficient, below reserved, fault sau movement, hai connection | Balance + ledger + task/allocation cùng commit/rollback. |
| Fulfillment → Transport | Allocation ISSUED eligible | chưa issue, legacy dispatch, retry exhausted, claim race | Tối đa một shipment chưa hủy; không đổi inventory. |
| Catalog capacity → Transport | còn slot plan/handover | đạt limit, swap carrier/date, hạ limit, hai Coordinator | committed count không vượt limit; release/swap nguyên tử. `TC-133..136`. |
| Deadline → Control | overdue derived đúng mốc/timezone | equality boundary, extension race, null deadline | Alert đúng rule, không đổi business state. `TC-137..140`. |
| Transport → Progress | two-warehouse partial/failed/recovery | replay, mixed legacy, nested recovery | Per-line delivered không vượt ordered, gross/current rõ, không double count. `TC-141..144`. |
| Return → Inventory/Recovery | good return và recovery hợp lệ | ineligible disposition, duplicate, partial physical return, consumption race | Chỉ eligible tăng on-hand; lineage/custody cân bằng. `TC-145..148`. |
| Retry/close-short | retry dưới cap và close hợp lệ | cap exceeded, active custody/work, sibling bypass | Không vượt retry policy; close không sửa delivered/tồn. `TC-149..152`. |
| Control → owner | approve candidate còn hiệu lực | owner version đổi, fault giữa owner/audit, approve đồng thời | Source entity + recommendation + audit nhất quán; không direct table mutation từ Control. |

## 6. Decomposition và phân công

| WBS đề xuất | Owner | Hợp đồng phải đọc | Reviewer / consumer | DoD tối thiểu |
| --- | --- | --- | --- | --- |
| Admin/Auth | TV1 + TV2 | `FR-050`, account lifecycle interface | TV5, mọi feature owner | Role/session tests và UI/API cùng projection. |
| Carrier catalog/capacity | TV3 + TV1 | `FR-051/057`, Transport capacity interface | TV8, TV5 | Race/limit/history và no-option reason. |
| Shipment/handover/deadline | TV8 | `FR-052..054/057/058` | TV1, TV2, TV5, TV7 | State/custody/capacity/deadline transaction tests. |
| Progress/Orders projection | TV4 + TV8 | `FR-059`, shared reader | TV1 Control, TV5 | Same fixture gives same totals across APIs. |
| Return/disposition/recovery | TV7 + TV6 + TV3 | `FR-060/061`, Inventory/Fulfillment interfaces | TV1, TV5, TV8 | Physical conservation, lineage, retry cap. |
| Control orchestration | TV1 | Owner commands, `SPEC-006`, `FR-055/057..061` | TV6/7/8 and TV5 | Không còn direct cross-module writes trên active paths. |
| QA/integration | TV5 | RTM, all AC/TC and release contract | All owners | DB/API/browser evidence on same SHA, no synthetic PASS. |

Phân công trên là `Proposed`. Bằng chứng thực hiện chỉ được ghi khi có Issue, PR, commit, reviewer và kết quả test thật. [WBS chính](../carrier-demo-wbs.md) là nguồn tổng hợp và phải được cập nhật khi Final Review chốt ID.

## 7. Điều kiện chấp nhận ranh giới ở Bước 2

1. Control chỉ ghi workflow và audit của Control trong các đường còn hoạt động. Transport, Fulfillment, Warehouse/Inventory và Orders thực hiện command trên nguồn mình sở hữu.
2. Các đường legacy còn hoạt động trước cutover dùng owner command và giữ regression. Sau cutover, deprecated writer bị chặn theo `FR-056`.
3. Cùng một progress reader phục vụ Order/Carrier/Control hoặc có contract test chứng minh công thức hoàn toàn tương đương.
4. Mỗi owner command có kiểm thử permission, happy path, validation, stale version, concurrent requests, fault rollback, audit và idempotency khi áp dụng.
5. RTM nối WBS → owner → UC/US → FR/AC → interface → test → kết quả thực thi; trạng thái vẫn `Planned` đến khi có bằng chứng.
