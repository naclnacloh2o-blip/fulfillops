# Requirements Traceability Matrix Sprint 4

- **Document ID:** `RTM-S4-001`
- **Version:** `1.1`
- **Status:** Đã triển khai và kiểm chứng trên PostgreSQL 16/17 và Chromium
- **Nguồn:** `business-product.md` → `SPEC-006` → `test-cases-sprint-4.md`

## 0. Bằng chứng hiện hành sau triển khai

Gate Sprint 3 đã đạt theo [acceptance-report-sprint-3.md](acceptance-report-sprint-3.md). Source/migration Sprint 4 nằm tại `backend/src/modules/control`, migration `20261201010000_sprint4_control`, `frontend/src/features/control` và các command Fulfillment/Transport được tái sử dụng. Targeted run trên PostgreSQL 16 ngày 30/11/2026 đạt **10/10 nhóm**, gồm scheduler, race ReturnReceipt khác key và hai approval recovery cạnh tranh. `TC-100` cũng đạt trên Chromium thật nối Vite → NestJS → PostgreSQL. Full Docker regression và kết quả chạy lại `TC-102` được chốt tại [acceptance-report-sprint-4.md](acceptance-report-sprint-4.md); không suy ra PASS từ việc test file tồn tại.

| Nhóm | AC / TC | Source và test thực tế | Trạng thái |
|---|---|---|---|
| Alert rules/lifecycle/scheduler | `AC-FR040-01..04`, `AC-FR041-01..02`; `TC-080..085`, `TC-101` | [AlertsService](../../backend/src/modules/control/alerts.service.ts), [alert/dashboard PostgreSQL test](../../backend/test/control-alerts-dashboard.integration.test.cjs) | `EXECUTED_PASS` |
| Ranking, replacement, trip reassignment | `AC-FR042-01..AC-FR045-02`; `TC-086..093` | [RecommendationsService](../../backend/src/modules/control/recommendations.service.ts), [recovery PostgreSQL test](../../backend/test/control-recovery.integration.test.cjs) | `EXECUTED_PASS` |
| Confirmed return và recovery | `AC-FR046-01..AC-FR047-01`; `TC-094..096` | [ReturnsService](../../backend/src/modules/control/returns.service.ts), [S4 migration](../../backend/prisma/migrations/20261201010000_sprint4_control/migration.sql), [recovery PostgreSQL test](../../backend/test/control-recovery.integration.test.cjs) | `EXECUTED_PASS` |
| Dashboard và metadata | `AC-FR048-01..02`, `AC-FR049-01`; `TC-097..099` | [DashboardService](../../backend/src/modules/control/dashboard.service.ts), [alert/dashboard PostgreSQL test](../../backend/test/control-alerts-dashboard.integration.test.cjs) | `EXECUTED_PASS` |
| UI tích hợp ba vai trò | `AC-FR048-03`; `TC-100` | [ControlPage](../../frontend/src/features/control/ControlPage.tsx), [Chromium script](../../scripts/test-sprint4-browser.py) | `EXECUTED_PASS` |
| Nâng cấp bảo toàn dữ liệu | `NFR-012`; `TC-102` | [migration test](../../backend/test/migration-upgrade.integration.test.cjs) | `IMPLEMENTED / EXECUTED_PASS` |

Các bảng sau giữ ID và mapping từ đặc tả ban đầu, kèm kết quả đã kiểm trên cả hai môi trường.

## 1. Quy ước trạng thái

| Trạng thái | Ý nghĩa |
|---|---|
| `SPECIFIED` | BP/UC/US/Feature/FR/AC/TC đã có nội dung và ID. |
| `IMPLEMENTED` | Có migration hoặc source đáp ứng, có thể truy xuất theo link. |
| `EXECUTED_PASS` | Assertion đã đạt trong môi trường đã ghi tại báo cáo nghiệm thu. |

Kết quả chạy thực tế và nguồn kiểm được nối ở hai chiều. Cổng Sprint 3 kết thúc trước khi bắt đầu mã Sprint 4.

## 2. Ma trận xuôi: Business Problem → Test

| BP | UC | Feature / User Story | FR / AC | TC | Thiết kế implementation SSOT | Trạng thái |
|---|---|---|---|---|---|---|
| `BP-011` | `UC-026` | `FEAT-013` / `US-029` | `FR-040` / `AC-FR040-01` | `TC-080`, `TC-081` | `AlertEvaluator` + rule catalog; Alert evidence đọc Task/Trip/Order/Delivery, không mutation source | Đã chạy PASS |
| `BP-011` | `UC-026` | `FEAT-013` / `US-029` | `FR-040` / `AC-FR040-02` | `TC-082` | Partial unique active alert + transactional upsert | Đã chạy PASS |
| `BP-011` | `UC-026` | `FEAT-013` / `US-029` | `FR-040` / `AC-FR040-03` | `TC-083` | Deadline evaluator dùng UTC instant, null không match | Đã chạy PASS |
| `BP-011` | `UC-026` | `FEAT-013` / `US-030` | `FR-041` / `AC-FR041-01` | `TC-084` | `AlertsController/Service` Coordinator-only, expected version, AuditLog | Đã chạy PASS |
| `BP-011` | `UC-026` | `FEAT-013` / `US-030` | `FR-041` / `AC-FR041-02` | `TC-085` | Alert occurrence history; resolve tách source workflow | Đã chạy PASS |
| `BP-012` | `UC-027` | `FEAT-014` / `US-031` | `FR-042` / `AC-FR042-01` | `TC-086` | `RecommendationEngine`, DB snapshot, canonical signature, no command dispatch khi generate | Đã chạy PASS |
| `BP-012` | `UC-027` | `FEAT-014` / `US-031` | `FR-042` / `AC-FR042-02` | `TC-087` | Allocation hard-gate + lexicographic rank theo `BR-041` | Đã chạy PASS |
| `BP-012` | `UC-027` | `FEAT-014` / `US-031` | `FR-043` / `AC-FR043-01` | `TC-088` | Trip hard-gate + lexicographic rank theo `BR-042` | Đã chạy PASS |
| `BP-012` | `UC-027` | `FEAT-014` / `US-031` | `FR-043` / `AC-FR043-02` | `TC-089` | `NO_FEASIBLE_OPTION` có constraint reasons, zero side effect | Đã chạy PASS |
| `BP-012` | `UC-028` | `FEAT-014` / `US-032` | `FR-044` / `AC-FR044-01` | `TC-090` | Lệnh applyAllocationReplacement trên RecommendationsService; release/reserve/task/movement/audit cùng transaction | Đã chạy PASS |
| `BP-012` | `UC-028` | `FEAT-014` / `US-032` | `FR-044` / `AC-FR044-02` | `TC-091` | Order→Allocation/Task→Inventory lock order; pre-issue/stale gate; rollback | Đã chạy PASS |
| `BP-012` | `UC-029` | `FEAT-014` / `US-033` | `FR-045` / `AC-FR045-01` | `TC-092` | Transport-owned reassign command; partial unique active membership; no inventory write | Đã chạy PASS |
| `BP-012` | `UC-029` | `FEAT-014` / `US-033` | `FR-045` / `AC-FR045-02` | `TC-093` | Pre-departure/stale/resource conflict gate, transaction lock | Đã chạy PASS |
| `BP-012` | `UC-030` | `FEAT-014` / `US-034` | `FR-046` / `AC-FR046-01` | `TC-094` | Return service scoped kho; InventoryMovement `RETURN`; physical receipt required | Đã chạy PASS |
| `BP-012` | `UC-030` | `FEAT-014` / `US-034` | `FR-046` / `AC-FR046-02` | `TC-095` | Outstanding formula, idempotency key, row locks, rollback | Đã chạy PASS |
| `BP-012` | `UC-030` | `FEAT-014` / `US-034` | `FR-047` / `AC-FR047-01` | `TC-096` | Recovery allocation lineage + returned-unused cap; dùng lại reserve/task/issue rules | Đã chạy PASS |
| `BP-013` | `UC-030` | `FEAT-015` / `US-035` | `FR-048` / `AC-FR048-01` | `TC-097` | Dashboard queries UTC `[from,to)`, numerator/denominator/value/unit, RBAC | Đã chạy PASS |
| `BP-013` | `UC-030` | `FEAT-015` / `US-035` | `FR-048` / `AC-FR048-02` | `TC-098` | Drill-down tới source IDs; không mutable KPI SSOT | Đã chạy PASS |
| `BP-013` | `UC-030` | `FEAT-015` / `US-035` | `FR-049` / `AC-FR049-01` | `TC-099` | Order manual validation/audit; CSV v1 compatibility; null/deadline projection/privacy | Đã chạy PASS |
| BP-011 | UC-026 | FEAT-013 / US-029 | FR-040 / AC-FR040-04 | TC-101 | [Scheduler thật](../../backend/test/control-alerts-dashboard.integration.test.cjs) | Đã chạy PASS |
| BP-013 | UC-030 | FEAT-015 / US-035 | FR-048 / AC-FR048-03 | TC-100 | [Chromium ba vai trò](../../scripts/test-sprint4-browser.py) | Đã chạy PASS |
| BP-013 | UC-030 | FEAT-015 / US-035 | NFR-012 / AC-FR049-01 | TC-102 | [Di trú giữ dữ liệu cũ](../../backend/test/migration-upgrade.integration.test.cjs) | Đã chạy PASS |

## 3. Ma trận ngược: Test → Nguồn yêu cầu

| TC | AC nguồn | Nhóm assertion bắt buộc | Kết quả thực thi |
|---|---|---|---|
| `TC-080` | `AC-FR040-01` | 7 rule, evidence, no PII, no source mutation | `EXECUTED_PASS` |
| `TC-081` | `AC-FR040-01` | False-positive/state/time boundary | `EXECUTED_PASS` |
| `TC-082` | `AC-FR040-02` | Parallel evaluator, active uniqueness, evidence refresh | `EXECUTED_PASS` |
| `TC-083` | `AC-FR040-03` | Null/UTC/offset boundary, no fabricated deadline | `EXECUTED_PASS` |
| `TC-084` | `AC-FR041-01` | RBAC, stale version, transitions, audit | `EXECUTED_PASS` |
| `TC-085` | `AC-FR041-02` | Resolve does not mutate source, recurrence history | `EXECUTED_PASS` |
| `TC-086` | `AC-FR042-01` | Reproducibility, no network, no side effect | `EXECUTED_PASS` |
| `TC-087` | `AC-FR042-02` | Allocation hard gates, rank tuple, tie-break | `EXECUTED_PASS` |
| `TC-088` | `AC-FR043-01` | Trip hard gates, rank tuple, tie-break | `EXECUTED_PASS` |
| `TC-089` | `AC-FR043-02` | No-option reasons and source unchanged | `EXECUTED_PASS` |
| `TC-090` | `AC-FR044-01` | Atomic release/replace/reserve, conservation, audit | `EXECUTED_PASS` |
| `TC-091` | `AC-FR044-02` | Stale/issued/race/fault rollback | `EXECUTED_PASS` |
| `TC-092` | `AC-FR045-01` | Atomic membership reassignment, no inventory write | `EXECUTED_PASS` |
| `TC-093` | `AC-FR045-02` | Post-departure/stale/start race | `EXECUTED_PASS` |
| `TC-094` | `AC-FR046-01` | Scope, physical receipt, RETURN movement | `EXECUTED_PASS` |
| `TC-095` | `AC-FR046-02` | Quantity boundary/idempotency/race/fault rollback | `EXECUTED_PASS` |
| `TC-096` | `AC-FR047-01` | Recovery lineage, cap, original immutability | `EXECUTED_PASS` |
| `TC-097` | `AC-FR048-01` | 8 metric formulas/window/zero/RBAC | `EXECUTED_PASS` |
| `TC-098` | `AC-FR048-02` | Drill-down/source reconciliation | `EXECUTED_PASS` |
| `TC-099` | `AC-FR049-01` | Manual metadata, CSV regression, privacy/completeness | `EXECUTED_PASS` |
| `TC-100` | `AC-FR048-03` | Chromium ba vai trò, xử lý ngoại lệ, recovery, ledger/KPI source | `EXECUTED_PASS` |
| `TC-101` | `AC-FR040-04` | Scheduler dùng server clock, system actor, không gọi manual evaluate | `EXECUTED_PASS` |
| `TC-102` | `NFR-012`, `AC-FR049-01` | Chuỗi migration giữ provenance/snapshot/số dư, không bịa dữ liệu | `EXECUTED_PASS` |

## 4. Coverage và orphan check

| Kiểm tra | Kết quả cuối |
|---|---|
| `BP-011..013` không có UC | Không; có `UC-026..030`. |
| `UC-026..030` không có User Story/Feature | Không; có `US-029..035`, `FEAT-013..015`. |
| `FR-040..049` không có AC | Không. |
| AC Sprint 4 không có TC | Không; AC chức năng và NFR migration ánh xạ tới `TC-080..102`. |
| TC không truy ngược AC | Không. |
| AC/TC có source implementation đã xác minh | Có cho `TC-080..102`; nguồn và kết quả ở mục 0 và báo cáo nghiệm thu. |
| Phụ thuộc Sprint 3 đã xác minh | Có; `acceptance-report-sprint-3.md` ghi TC-058..079, PostgreSQL và Chromium. |

## 5. Cách cập nhật sau triển khai

Chỉ thay trạng thái row khi có:

1. migration/model/constraint cụ thể;
2. controller/service/function cụ thể;
3. tên test/assertion cụ thể;
4. command và kết quả mới chạy;
5. DB hậu điều kiện và rollback/concurrency evidence.

Không đổi row thành PASS chỉ vì task được tick, file có tên tương ứng hoặc test suite trả exit 0 nhưng chưa assert AC.
