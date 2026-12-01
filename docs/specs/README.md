# Đặc tả hệ thống điều phối đơn hàng, kho và giao nhận

Mở [danh mục User Story](user-stories.md) để tìm nhu cầu theo vai trò, Sprint và thay đổi sau nghiệm thu. Mở [ma trận truy vết yêu cầu](traceability-matrix.md) để xem tiêu chí nghiệm thu, Test Case, mã nguồn và kết quả kiểm thử tương ứng.

## Đề xuất sau nghiệm thu · đối tác giao hàng giả lập

CR-001 v0.2 ở **Bước 1.1 · Specified**. Bốn quyết định nghiệp vụ đã được chủ dự án xác nhận. Các phương án chi tiết và SHA triển khai đang chờ duyệt. [Bàn giao rà soát cuối](carrier-demo-final-review.md).

| Nội dung review | Tài liệu |
| --- | --- |
| Gate A · hệ thống, chức năng, quyền và tìm kiếm | [Rà soát toàn hệ thống](../business/carrier-demo-system-review.md), [audit và bản đồ tác động](../business/carrier-demo-impact-audit.md) |
| Gate B · mục tiêu, actor, quy tắc, sơ đồ và fixture hai kho | [Nghiệp vụ đối tác giả lập](../business/carrier-demo.md) |
| Gate C · Use Case, Story, FR, AC và hợp đồng | [SPEC-007](SPEC-007-carrier-demo.md), [API/response](SPEC-007-api-contract.md), [OpenSpec CR-001](../../openspec/changes/doi-tac-giao-hang-gia-lap/proposal.md) |
| Gate C · ERD, quyết định, dependency, nâng cấp và chuyển tiếp | [Thiết kế và Decision Log](carrier-demo-design.md), [WBS TV1–TV8](../carrier-demo-wbs.md) |
| Gate C · truy vết và kiểm thử | [RTM và crosswalk](carrier-demo-traceability.md), [Test Case và Gate D–F](../testing/test-cases-carrier-demo.md) |
| Bước 1.1 · năng lực, hai thời hạn, số lượng, hoàn và giới hạn giao lại | [UC-038–039 / FR-057–058](carrier-demo-capacity-deadlines.md), [UC-040–042 / FR-059–061](carrier-demo-quantities-recovery.md) |
| Bước 1.1 · ownership, overlap, dependency, interface và contract test | [Ma trận ranh giới](carrier-demo-boundaries.md) |
| Bước 1.1 · nghiệm thu và trình bày | [10 tiêu chí, kịch bản và phản biện](carrier-demo-final-review.md), [TC-133–140](../testing/carrier-demo-capacity-deadlines-cases.md), [TC-141–152](../testing/carrier-demo-quantities-recovery-cases.md) |

## Kiểm tra và revision

Bước 1 tại `721380e` đã đối chiếu baseline và remote main tại `61b78a7455f938f8364987db683753fc153aad23`. OpenSpec 1.15.0 strict đạt 9/9 change. Kiểm tra liên kết nội bộ và truy vết hai chiều giữa SPEC, RTM và danh mục 17 AC / 30 Test Case đã đạt. Bước 1.1 mở rộng đến 37 AC và 50 TC. Code, migration, seed và các ca chạy của CR-001 có trạng thái Planned. SHA bàn giao là commit tài liệu trên nhánh `refactor/carrier-demo`.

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
