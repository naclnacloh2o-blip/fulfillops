# Đặc tả hệ thống điều phối đơn hàng, kho và giao nhận

Mở [32 User Story](user-stories.md) để tìm nhu cầu theo vai trò và theo Sprint. Mở [ma trận truy vết yêu cầu](traceability-matrix.md) để xem tiêu chí nghiệm thu, Test Case, mã nguồn và kết quả kiểm thử tương ứng.

## Đặc tả theo Sprint

| Sprint | Tài liệu |
| --- | --- |
| 1 · Tiếp nhận đơn | [SPEC-001 Xác thực và phân quyền](SPEC-001-authentication-rbac.md), [SPEC-002 Danh mục và tồn kho](SPEC-002-catalog-inventory.md), [SPEC-003 Đơn hàng, CSV và kiểm tra đáp ứng](SPEC-003-orders-csv-availability.md), [hợp đồng dữ liệu/API Sprint 1](../thiet-ke-du-lieu-api.md) |
| 2 · Vận hành kho | [SPEC-004 Phân bổ đa kho, giữ tồn và tác vụ kho](SPEC-004-warehouse-fulfillment.md) |
| 3 · Vận chuyển | [SPEC-005 Chuyến và kết quả giao](SPEC-005-transport.md), [hợp đồng API](SPEC-005-api-contract.md) |
| 4 · Xử lý ngoại lệ | [SPEC-006 Cảnh báo, điều phối lại và KPI](SPEC-006-exceptions-control.md), [hợp đồng API](SPEC-006-api-contract.md) |

[Phân tích nghiệp vụ](../business/business-product.md) giải thích bài toán và giá trị xuyên Sprint. [Quy tắc Sprint 1](../business/business-rules.md), [Use Case Sprint 1](../use-cases/use-case-catalog.md) và [yêu cầu chức năng Sprint 1](../functional-requirements.md) mô tả nền tảng. Từ Sprint 2, Use Case, FR và tiêu chí nghiệm thu nằm trong SPEC của Sprint tương ứng. Xem thêm [yêu cầu phi chức năng](../non-functional-requirements.md) và [kiến trúc](../architecture-fulfillment.md).

## Quy ước ID

| Thành phần | Dạng ID |
| --- | --- |
| Mục tiêu, vấn đề và quy tắc nghiệp vụ | `BO-01`, `BP-001`, `BR-001` |
| Use Case, Feature và yêu cầu | `UC-001`, `FEAT-001`, `FR-001`, `NFR-001` |
| User Story | `FEAT-001-US-01` ở Sprint 1, `US-019` từ Sprint 2 |
| Tiêu chí nghiệm thu và Test Case | `FEAT-001-US-01-AC-01` ở Sprint 1, `AC-FR019-01` từ Sprint 2 và `TC-001` cho Test Case |

Bộ SPEC tại thư mục này mô tả hành vi hiện hành. [OpenSpec](../../openspec/changes/) lưu đề xuất, thiết kế, checklist và các kịch bản thay đổi. Khi sửa hành vi, cập nhật đúng SPEC và đối chiếu ID trong ma trận.
