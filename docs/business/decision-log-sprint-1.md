# Nhật ký Quyết định Nghiệp vụ Sprint 1

- **Document ID:** `BIZ-DEC-001`
- **Version:** `3.0`
- **Status:** Baseline Sprint 1
- **Decision date:** 2026-11-30

Tài liệu này ghi các quyết định dùng để đồng bộ SRS, Use Case, Specification, API, database, mã nguồn và Test Case. Mỗi quyết định chỉ áp dụng trong phạm vi ghi rõ. Khi một quyết định thay đổi, nhóm phải cập nhật các tài liệu và Test Case được liệt kê trong cột ảnh hưởng.

| ID | Quyết định và lý do | Phạm vi | Ảnh hưởng |
| :--- | :--- | :--- | :--- |
| `DEC-001` | Cho phép `COORDINATOR` sửa đơn `DRAFT` hoặc `CONFIRMED`; đơn `CANCELLED` là trạng thái kết thúc. Nhu cầu vận hành có thể thay đổi trước khi phân bổ ở Sprint 2; mỗi lần sửa phải tăng `version`, giữ snapshot dòng cũ và ghi AuditLog để kiểm soát thay đổi sau xác nhận. | Sprint 1 | `BR-007`, `UC-009`..`UC-011`, `FEAT-004`, `TC-021`..`TC-024`, `TC-035`, API Order |
| `DEC-002` | Availability dùng tồn thực tế `quantity`, phân biệt `UNKNOWN` với `0`, kết luận theo `SHORTAGE -> UNKNOWN -> ENOUGH`, chỉ đọc và không giữ/trừ hàng. `reserved_quantity` là cột chuẩn bị dữ liệu; công thức `quantity - reserved_quantity` chỉ bắt đầu khi Sprint 2 có Allocation được đặc tả và triển khai. | Sprint 1; ranh giới Sprint 2 | `BR-005`, `BR-010`, `UC-012`, `FEAT-006`, `TC-030`, `TC-031` |
| `DEC-003` | Mọi lần cập nhật Inventory đã tồn tại phải gửi `expected_version` bằng version vừa đọc. Lần tạo cặp mới nhận `expected_version` bỏ trống hoặc `0`. Sai version trả `409 CONCURRENT_UPDATE`. Quy tắc bắt buộc giúp ngăn ghi đè im lặng thay vì chỉ cung cấp version tùy chọn. | Sprint 1 | `BR-005`, `UC-005`, `FEAT-003`, API Inventory, `TC-013`..`TC-016`, `TC-033` |
| `DEC-004` | CSV chính thức có đúng 5 cột `order_code,recipient_name,delivery_address,product_code,quantity` tại `POST /api/order-imports/csv`. Lỗi validation và trùng mã trả tối đa 100 detail kèm `error_count_total`, `error_count_returned`, `has_more_errors`; dòng sai độ rộng trả `400 CSV_MALFORMED` có số dòng. Lỗi DB bất ngờ trả `500` và rollback toàn bộ. | Sprint 1 | `BR-011`, `UC-007`, `FEAT-005`, `TC-026`..`TC-029`, `TC-035` |
| `DEC-005` | Mỗi lần import trả `import_batch_id`; `COORDINATOR` có thể lọc `GET /api/orders?import_batch_id=...`. Giao diện chuyển tới danh sách đã lọc sau import. Mã lô phải dùng được sau response ban đầu để đáp ứng nhu cầu khoanh vùng sự cố. | Sprint 1 | `BP-003`, `UC-007`, `UC-008`, `FEAT-005`, API Order list, `TC-035`, `TC-037` |
| `DEC-006` | `COORDINATOR` được đọc lịch sử đơn qua `GET /api/orders/:id/audit` và lịch sử tồn qua `GET /api/warehouses/:warehouseId/inventory/:productId/movements`. Audit phải có actor và before/after đủ nhận ra trường thay đổi; thao tác chính rollback nếu không ghi được audit/ledger. | Sprint 1 | `BP-001`, `BP-006`, `BR-012`, `UC-005`, `UC-008`, `FEAT-003`, `FEAT-004`, `TC-034`, `TC-035` |
| `DEC-007` | Đơn trước migration chỉ được gán `source` khi có bằng chứng. `source` cũ không xác định lưu `NULL`; migration không suy đoán `MANUAL`. Số tồn cũ được bảo toàn và ghi một movement mở sổ `INIT` với actor `NULL`, reason kỹ thuật; seed mới cũng ghi `INIT`. | Nâng cấp dữ liệu Sprint 1 | Migration production-readiness, `BR-012`, `TC-034` |
| `DEC-008` | `recipient_phone` và `expected_delivery_at` là dữ liệu chuẩn bị cho giao vận/SLA ở Sprint 3–4 và không thuộc form, CSV hay API nghiệp vụ Sprint 1. Giữ nullable để migration sau không phá dữ liệu; không trình bày chúng là chức năng đã triển khai. | Ngoài Sprint 1 | Schema, SRS scope, `SPEC-003` |
| `DEC-009` | Login lưu `ip_address` từ direct peer và `user_agent` đã giới hạn độ dài, đồng thời tạo session và cập nhật `last_login_at` trong một transaction. `last_used_at` được giữ nullable và không cập nhật khi đọc vì phiên cố định 8 giờ không gia hạn. | Sprint 1 | `SPEC-001`, `UC-001`, Auth service, `TC-039` |
| `DEC-010` | `order_items` snapshot là căn cứ nghiệp vụ của tổng tiền. `item_type_count` và `order_total_vnd` là dữ liệu dẫn xuất được lưu và cập nhật trong cùng transaction; list đọc hai cột này, detail vẫn đọc snapshot để kiểm chứng. | Sprint 1 | `BR-009`, `BR-014`, `FEAT-004`, Order projection/list, `TC-017`, `TC-021`, `TC-032` |
| `DEC-011` | `COORDINATOR` detail nhận thêm `version`, `source`, `import_batch_id`, các actor và `cancel_reason`; projection hạn chế của kho/tài xế không đổi. PATCH nhận `expected_version` tùy chọn ở API cho tương thích, và UI luôn gửi version vừa đọc. | Sprint 1 | `BR-008`, `BR-012`, `UC-008`, `UC-009`, `TC-025`, `TC-035`, `TC-037` |
| `DEC-012` | NFR Sprint 1 dùng ngưỡng đo trên môi trường local test đã ghi phiên bản. Các ngưỡng là tiêu chí nghiệm thu cho dataset demo, không phải tuyên bố năng lực production. | Sprint 1 | `NFR-001`..`NFR-010`, `TC-038` |
| `DEC-013` | Mỗi kết nối ứng dụng đặt PostgreSQL session timezone thành `UTC`; API bảo toàn cùng instant. Không tự viết lại timestamp lịch sử khi không có bằng chứng về timezone nguồn. | Sprint 1 và dữ liệu nâng cấp | `NFR-013`, Auth/DB bootstrap, `TC-039` |
| `DEC-014` · QD-01 | Thay thế riêng quyền sửa đơn `CONFIRMED` của `DEC-001`: chỉ điện thoại người nhận và địa chỉ giao được sửa trước lần đầu tạo thành công vận đơn DRAFT đầu tiên (hoặc Trip nội bộ) chứa lô của đơn. Mốc không đảo ngược khi hủy vận đơn/Trip hoặc gỡ lô. Mã đơn, tên người nhận, hẹn giao, dòng, số lượng và giá snapshot giữ khóa. Lệnh sửa liên hệ và lập vận đơn/chuyến khóa cùng Order để xác định thứ tự; mỗi sửa thành công tăng version và audit. | Bản tích hợp Sprint 1–3 | `BR-007`, `AC-QD01-01`, `TC-103`, hồi quy `TC-035/040/058` |

## Tiêu chí thay thế quyết định

Một quyết định chỉ được thay thế khi có yêu cầu nghiệp vụ mới, mô tả tác động, Spec/AC mới và Test Case bảo vệ hành vi thay đổi. Không sửa code trước rồi đổi tài liệu để hợp thức hóa kết quả.
