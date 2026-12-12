# Đặc tả — Điều phối thực hiện đơn hàng

Đọc [User Story](user-stories.md) và [ma trận truy vết](traceability-matrix.md) để tìm mã yêu cầu, tiêu chí nghiệm thu, ca kiểm thử và mã nguồn của từng phần.

| Phạm vi | Tài liệu |
| --- | --- |
| Sprint 1 · Tiếp nhận đơn | [SPEC-001 Xác thực và phân quyền](SPEC-001-authentication-rbac.md), [SPEC-002 Danh mục và tồn](SPEC-002-catalog-inventory.md), [SPEC-003 Đơn, CSV và kiểm tra đáp ứng](SPEC-003-orders-csv-availability.md), [ERD và hợp đồng API](../thiet-ke-du-lieu-api.md) |
| Sprint 2 · Thực hiện đơn và bàn giao | [SPEC-004 Phân bổ đa kho, giữ tồn và tác vụ kho](SPEC-004-warehouse-fulfillment.md), [vận đơn nháp và xác nhận bàn giao](tv8-uc033-034-carrier-handover.md) |
| Sprint 3 · Chuẩn hóa và hoàn thiện | [Phạm vi dự kiến và phân công](../phan-cong.md#sprint-3--chuẩn-hóa-và-hoàn-thiện) |

[Nghiệp vụ nền tảng](../business/business-context.md) · [Yêu cầu chức năng Sprint 1](../functional-requirements.md) · [Yêu cầu phi chức năng](../non-functional-requirements.md)

## Quy ước ID

| Thành phần | Dạng ID |
| --- | --- |
| Mục tiêu, vấn đề và quy tắc nghiệp vụ | `BO-01`, `BP-001`, `BR-001` |
| Use Case, Feature và yêu cầu | `UC-001`, `FEAT-001`, `FR-001`, `NFR-001` |
| User Story | `FEAT-001-US-01` ở Sprint 1, `US-019` từ Sprint 2 |
| Tiêu chí nghiệm thu và Test Case | `FEAT-001-US-01-AC-01` ở Sprint 1, `AC-FR019-01` từ Sprint 2 và `TC-001` cho Test Case |

## Tài liệu tham chiếu

Các tài liệu dưới đây ghi lại thiết kế và bằng chứng từ các phương án trước đây. Dùng [kế hoạch ba sprint](../phan-cong.md) để xác định phần phải bàn giao.

- [Thử nghiệm chuyến xe nội bộ](SPEC-005-transport.md), [API](SPEC-005-api-contract.md) và [kết quả kiểm thử](../testing/acceptance-report-sprint-3.md).
- [Thử nghiệm cảnh báo và điều hành](SPEC-006-exceptions-control.md), [API](SPEC-006-api-contract.md) và [kết quả kiểm thử](../testing/acceptance-report-sprint-4.md).
- [Phương án đối tác vận chuyển thử nghiệm](carrier-handoff.md) và [phân tích nghiệp vụ ban đầu](../business/business-product.md).
- [OpenSpec](../../openspec/changes/) lưu đề xuất, thiết kế, checklist và kịch bản thay đổi.
