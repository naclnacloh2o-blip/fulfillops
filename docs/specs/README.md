# Đặc tả hệ thống điều phối đơn hàng, kho và giao nhận

Mở [danh mục User Story](user-stories.md) để tìm nhu cầu theo vai trò, Sprint và thay đổi sau nghiệm thu. Mở [ma trận truy vết yêu cầu](traceability-matrix.md) để xem tiêu chí nghiệm thu, Test Case, mã nguồn và kết quả kiểm thử tương ứng.

## Đề xuất sau nghiệm thu · đối tác giao hàng giả lập

CR-001 v0.3 thu gọn còn năm nhóm nghiệp vụ. [Phạm vi, quyết định chờ duyệt và đề cương báo cáo](carrier-demo-final-review.md).

| Cần tra | Nguồn |
| --- | --- |
| Bối cảnh, tác nhân, luồng hai kho | [Nghiệp vụ](../business/carrier-demo.md), [SPEC-007](SPEC-007-carrier-demo.md) |
| API, năng lực và hai hạn, tiến độ và giao lại | [API](SPEC-007-api-contract.md), [FR-057/058](carrier-demo-capacity-deadlines.md), [FR-059–061](carrier-demo-quantities-recovery.md) |
| Ranh giới, dữ liệu và chuyển đổi | [Thiết kế và Decision Log](carrier-demo-design.md), [Overlap và Dependency](carrier-demo-boundaries.md), [WBS TV1–TV8](../carrier-demo-wbs.md) |
| Truy vết và Test Case | [RTM 37 AC / 50 TC](carrier-demo-traceability.md), [ca và Gate D–F](../testing/test-cases-carrier-demo.md), [TC-133–140](../testing/carrier-demo-capacity-deadlines-cases.md), [TC-141–152](../testing/carrier-demo-quantities-recovery-cases.md) |
| Bằng chứng rà soát nền | [Audit](../business/carrier-demo-impact-audit.md), [review v0.2](../business/carrier-demo-system-review.md) |

Nền so sánh của v0.3 là `d1d7d72`. Kiểm tài liệu gồm OpenSpec strict, liên kết nội bộ và truy vết AC/TC. Code, migration và kết quả CR-001 vẫn Planned. Triển khai chờ xác nhận phạm vi và SHA.

## Đặc tả của các phiên bản đã nghiệm thu

Ba Sprint chính thức gồm tiếp nhận đơn, vận hành kho và vận chuyển nội bộ. Ngoại lệ là phần mở rộng sau Sprint 3. Hồ sơ mở rộng giữ nhãn Sprint 4 theo phiên bản đã công bố.

| Sprint | Tài liệu |
| --- | --- |
| 1 · Tiếp nhận đơn | [SPEC-001 Xác thực và phân quyền](SPEC-001-authentication-rbac.md), [SPEC-002 Danh mục và tồn kho](SPEC-002-catalog-inventory.md), [SPEC-003 Đơn hàng, CSV và kiểm tra đáp ứng](SPEC-003-orders-csv-availability.md), [hợp đồng dữ liệu/API Sprint 1](../thiet-ke-du-lieu-api.md) |
| 2 · Vận hành kho | [SPEC-004 Phân bổ đa kho, giữ tồn và tác vụ kho](SPEC-004-warehouse-fulfillment.md) |
| 3 · Vận chuyển | [SPEC-005 Chuyến và kết quả giao](SPEC-005-transport.md), [hợp đồng API](SPEC-005-api-contract.md) |
| Mở rộng sau Sprint 3 · Xử lý ngoại lệ | [SPEC-006 Cảnh báo, điều phối lại và KPI](SPEC-006-exceptions-control.md), [hợp đồng API](SPEC-006-api-contract.md) |

[Phân tích nghiệp vụ](../business/business-product.md) giải thích bài toán và giá trị xuyên Sprint. [Quy tắc Sprint 1](../business/business-rules.md), [Use Case Sprint 1](../use-cases/use-case-catalog.md) và [yêu cầu chức năng Sprint 1](../functional-requirements.md) mô tả nền tảng. Từ Sprint 2, Use Case, FR và tiêu chí nghiệm thu nằm trong SPEC của Sprint tương ứng. Xem thêm [yêu cầu phi chức năng](../non-functional-requirements.md) và [kiến trúc](../architecture-fulfillment.md).

## Quy ước ID

| Thành phần | Dạng ID |
| --- | --- |
| Mục tiêu, vấn đề và quy tắc nghiệp vụ | `BO-01`, `BP-001`, `BR-001` |
| Use Case, Feature và yêu cầu | `UC-001`, `FEAT-001`, `FR-001`, `NFR-001` |
| User Story | `FEAT-001-US-01` ở Sprint 1, `US-019` từ Sprint 2 |
| Tiêu chí nghiệm thu và Test Case | `FEAT-001-US-01-AC-01` ở Sprint 1, `AC-FR019-01` từ Sprint 2 và `TC-001` cho Test Case |

SPEC-001–006 mô tả baseline. SPEC-007 có ID mới và crosswalk, dùng cho hành vi đề xuất của CR-001. [OpenSpec](../../openspec/changes/) lưu đề xuất, thiết kế, checklist và các kịch bản thay đổi. Khi sửa hành vi, cập nhật đúng SPEC và đối chiếu ID trong ma trận.
