# Mục lục Tài liệu Đặc tả FulfillOps (Single Source of Truth)

Thư mục `docs/` là **nguồn sự thật duy nhất (Single Source of Truth — SSOT)** cho phân tích nghiệp vụ, đặc tả chức năng (Specification), thiết kế dữ liệu/API, kiểm thử và truy vết yêu cầu của dự án **FulfillOps** theo phương pháp **Spec-Driven Development (SDD)**.

> Quy tắc làm việc bắt buộc: Mọi thay đổi nghiệp vụ, dữ liệu, API hoặc kiểm thử phải cập nhật tài liệu đặc tả liên quan và bảng truy vết [traceability-matrix.md](traceability-matrix.md) trước hoặc cùng commit với mã nguồn.

## 1. Tài liệu theo quy trình phát triển

| Tầng | Đường dẫn | Nội dung |
| :--- | :--- | :--- |
| **Business Analysis** | [business/business-context.md](business/business-context.md) | Bối cảnh doanh nghiệp, mục tiêu (`BO`), stakeholder, actor, quy trình và ràng buộc |
| **Business Analysis** | [business/business-problems.md](business/business-problems.md) | Danh mục vấn đề nghiệp vụ (Sprint 1, `BP-001`..`BP-006`) và phân tích quan hệ nhân–quả |
| **Business Rules (SSOT)** | [business/business-rules.md](business/business-rules.md) | Toàn bộ quy tắc nghiệp vụ dùng chung (`BR-001`..`BR-014`) định nghĩa tại 1 nơi duy nhất |
| **Business Decisions** | [business/decision-log-sprint-1.md](business/decision-log-sprint-1.md) | Quyết định v3, căn cứ, phạm vi và ảnh hưởng |
| **Overlap Analysis** | [business/overlap-analysis.md](business/overlap-analysis.md) | Phân tích chồng chéo, phụ thuộc, mâu thuẫn đã chốt và dữ liệu dùng chung giữa các Use Case |
| **Use Cases** | [use-cases/use-case-catalog.md](use-cases/use-case-catalog.md) | Baseline Sprint 1 (`UC-001`..`UC-012`): Actor, Goal, Trigger, Pre/Main/Alt/Exception/Post |
| **Functional Requirements** | [functional-requirements.md](functional-requirements.md) | Baseline Sprint 1 `FR-001`..`FR-018`, nguồn nghiệp vụ và ranh giới module |
| **Non-functional Requirements** | [non-functional-requirements.md](non-functional-requirements.md) | `NFR-001`..`NFR-016` có ngưỡng và cách đo |
| **Specifications** | [specs/SPEC-001-authentication-rbac.md](specs/SPEC-001-authentication-rbac.md) | Đặc tả `FEAT-001` (Xác thực, phiên 8 giờ, CSRF/Origin, RBAC & Projection) |
| **Specifications** | [specs/SPEC-002-catalog-inventory.md](specs/SPEC-002-catalog-inventory.md) | Đặc tả `FEAT-002` (Sản phẩm, Kho) & `FEAT-003` (Tồn kho, Optimistic Lock, Sổ cái `InventoryMovement`) |
| **Specifications** | [specs/SPEC-003-orders-csv-availability.md](specs/SPEC-003-orders-csv-availability.md) | Đặc tả `FEAT-004` (Đơn hàng, Snapshot, Audit), `FEAT-005` (Nhập CSV nguyên tử), `FEAT-006` (Kiểm tra đáp ứng) |
| **Business Analysis** | [Nghiệp vụ cấp sản phẩm](business/business-product.md) | Quy trình, catalog, quan hệ và quyết định xuyên Sprint |
| **Sprint 2** | [SPEC-004](specs/SPEC-004-warehouse-fulfillment.md) | Phân bổ đa kho, giữ tồn, tác vụ kho và hủy |
| **Sprint 3** | [SPEC-005](specs/SPEC-005-transport.md), [API](specs/SPEC-005-api-contract.md) | Xe, tài xế, chuyến và kết quả giao |
| **Sprint 4** | [SPEC-006](specs/SPEC-006-exceptions-control.md), [API](specs/SPEC-006-api-contract.md) | Ngoại lệ, gợi ý, điều phối lại, nhận hàng trả và KPI |
| **Nghiệm thu Sprint 2** | [TC-040–048](testing/test-cases-sprint-2.md), [kết quả](testing/acceptance-report-sprint-2.md) | Kiểm thử nghiệp vụ trên PostgreSQL và Chromium |
| **Nghiệm thu Sprint 3** | [TC-058–079](testing/test-cases-sprint-3.md), [kết quả](testing/acceptance-report-sprint-3.md) | Kiểm thử tải, lịch, giao và tiến độ đơn |
| **Nghiệm thu Sprint 4** | [TC-080–102](testing/test-cases-sprint-4.md), [RTM](testing/traceability-sprint-4.md), [kết quả](testing/acceptance-report-sprint-4.md) | Kiểm thử ngoại lệ, điều phối, hàng trả, dashboard và di trú |
| **Bàn giao** | [Audit tích hợp](ban-giao-sprint-1-4.md), [kịch bản demo](demo-sprint-1-4.md) | Kết luận, lệnh chạy và bằng chứng cho bốn Sprint |
| **Kiến trúc** | [architecture-fulfillment.md](architecture-fulfillment.md) | Mô hình và quyết định xuyên các Sprint |
| **Technical Contract** | [thiet-ke-du-lieu-api.md](thiet-ke-du-lieu-api.md) | ERD chi tiết, từ điển dữ liệu, API contract và bảo mật kỹ thuật |
| **Testing** | [testing/test-cases-sprint-1.md](testing/test-cases-sprint-1.md) | Bộ Test Case chi tiết (`TC-001`..`TC-039`) ánh xạ trực tiếp sang `AC` và bài test tự động |
| **Traceability & Impact** | [traceability-matrix.md](traceability-matrix.md) | Ma trận truy vết 2 chiều (`BP -> UC -> FEAT -> US -> AC -> SPEC -> TC -> Code`) & hướng dẫn Impact Analysis |

## 2. Quy ước đặt ID phân cấp

| Thành phần | Tiền tố | Ví dụ |
| :--- | :--- | :--- |
| Business Objective | `BO` | `BO-01` |
| Business Problem | `BP` | `BP-001` |
| Business Rule | `BR` | `BR-001` |
| Use Case | `UC` | `UC-001` |
| Epic | `EPIC` | `EPIC-001` |
| Feature | `FEAT` | `FEAT-001` |
| User Story | `US` | `FEAT-001-US-01`, `US-019` |
| Acceptance Criteria | `AC` | `FEAT-001-US-01-AC-01`, `AC-FR019-01` |
| Specification | `SPEC` | `SPEC-001` |
| Non-Functional Requirement | `NFR` | `NFR-001` |
| Functional Requirement | `FR` | `FR-001` |
| Test Case | `TC` | `TC-001` |

Từ Sprint 2, UC/Story/Feature/FR/AC được định nghĩa tại SPEC-004–006. Business catalog cấp sản phẩm và RTM dẫn tới ID chính thức. Các tài liệu S1 ghi nhận baseline trước khi có giữ tồn, vận chuyển và nhận hàng trả.

## 3. Tài liệu vận hành nhóm & OpenSpec

- Nghiệp vụ tóm tắt Sprint 1: [nghiep-vu-sprint-1.md](nghiep-vu-sprint-1.md)
- Điều phối & phân công: [sprint-1.md](sprint-1.md), [phan-cong.md](phan-cong.md), [huong-dan-nhom.md](huong-dan-nhom.md)
- Kiểm thử tổng hợp: [kiem-thu-sprint-1.md](kiem-thu-sprint-1.md)
- Bằng chứng và tái audit 10 tiêu chí: [acceptance-report-sprint-1.md](testing/acceptance-report-sprint-1.md)
- Delta changes của OpenSpec: `../openspec/changes/`
