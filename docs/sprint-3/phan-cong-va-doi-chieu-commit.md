# Điều phối thực hiện đơn hàng — Phân công và đối chiếu commit Sprint 3

Tài liệu này là bảng bàn giao cho TV1. Nó đối chiếu trạng thái Git quan sát được với phạm vi mục tiêu của Sprint 3. Commit đã có trên `main` được xem là đầu vào cần review, không mặc nhiên là bằng chứng hoàn thiện Sprint 3.

Đọc cùng [yêu cầu nghiệp vụ](01-business-requirements.md), [đặc tả chức năng](02-functional-specification.md), [ca kiểm thử](04-test-cases.md) và [thiết kế mục tiêu](06-system-design.md). Các mã Use Case hiện hành là `UC-01` đến `UC-25`.

## Trạng thái commit chung

| Nhánh / commit | Nội dung quan sát được | Trạng thái đối chiếu |
| --- | --- | --- |
| `main` · [`63879ba`](https://github.com/naclnacloh2o-blip/fulfillops/commit/63879ba3328cea43f23911da79000f370717053c) | Mốc hiện hành sau khi tích hợp Sprint 2 và chuẩn hóa tài liệu. | Nền để lập kế hoạch Sprint 3. |
| `origin/feature/tv8-uc033-034-carrier-handover` · [`e85b726`](https://github.com/naclnacloh2o-blip/fulfillops/commit/e85b7261605a4d9dd83a43fb208ff1104c49ef8b) | Carrier shipment, migration, backend service/validation, giao diện và test theo đặc tả cũ `UC-033/034`, tương ứng một phần `UC-20/21` mục tiêu. | Đã có trên `main`. Cần đối chiếu với toàn bộ `UC-20`, `UC-21` và ranh giới trừ tồn trong `06-system-design.md`. |
| `origin/feature/tv7-staff-warehouse` · [`f04614e`](https://github.com/naclnacloh2o-blip/fulfillops/commit/f04614e014672ec2220c2a32260705f01f535099) | Bỏ gán kho cho nhân viên và ca kiểm thử liên quan. | Đã có trên `main`. Là nền của `UC-17`/`UC-18`, chưa chứng minh toàn bộ luồng `UC-19`/`UC-23`. |
| `origin/feature/tv6-phan-bo` · [`bb1fa0a`](https://github.com/naclnacloh2o-blip/fulfillops/commit/bb1fa0a25a2e7dc26f1392347427a84fbc222180) | Gợi ý phân bổ, kiểm tra thiếu hàng và test UI. | Đã có trên `main`. Thuộc phần Sprint 2, cần điều chỉnh theo giao dịch xác nhận–giữ tồn mục tiêu của `UC-14`/`UC-16`. |
| `origin/feature/tv3-catalog-inventory` · [`9e1320e`](https://github.com/naclnacloh2o-blip/fulfillops/commit/9e1320e9445b81ffbc4eac8ba70a4c0f61a54280) | Bổ sung dữ liệu seed catalog. | Đã có trên `main`, không còn diff chờ merge. |
| `origin/feature/tv4-orders-csv` · [`9d88d44`](https://github.com/naclnacloh2o-blip/fulfillops/commit/9d88d44e38c3b8d48e22873cd8f85492c1657d14) | Availability, cập nhật orders service và test. | Đã có trên `main`, không còn diff chờ merge. |
| `origin/feature/docker-dev` · [`cf4b4f2`](https://github.com/naclnacloh2o-blip/fulfillops/commit/cf4b4f263b3a922bda08d9214f761c0be2678eb8) | Docker và môi trường phát triển. | Đã có trên `main`, không phải phần nghiệp vụ Sprint 3. |
| `origin/codex/frontend-note` · [`a079c0a`](https://github.com/naclnacloh2o-blip/fulfillops/commit/a079c0a0a8ea71796b5890acdfa84847521f744f) | Một ghi chú frontend riêng. | Còn một commit ngoài `main`, không phải feature Sprint 3. |
| `origin/test-local` · [`f14e790`](https://github.com/naclnacloh2o-blip/fulfillops/commit/f14e7904f975d0c51c5f37dcb241d91883594854) | Nhánh lệch lịch sử, có scratch files và triển khai catalog/inventory thay thế. | Không dùng làm nguồn bàn giao Sprint 3. |

## Phân công bàn giao Sprint 3

| Thành viên | Use Case và đầu việc | Bàn giao bắt buộc | Test / phụ thuộc | Commit hiện có và trạng thái |
| --- | --- | --- | --- | --- |
| **TV1 — Nguyễn Minh Khôi** | Tích hợp, schema, migration, RBAC, quản trị tài khoản (UC-01–03) và quyết định giữa các phân hệ. | Chốt các quy tắc còn mở, cập nhật đặc tả trước khi ghép code, giữ ma trận truy vết và phê duyệt migration. | Chạy kiểm tra toàn workspace, review mọi giao dịch ảnh hưởng tồn. Phụ thuộc đầu ra của TV2–TV8. | `63879ba` trên `main`. Đang là đầu mối tích hợp, chưa phải bằng chứng Sprint 3 hoàn tất. |
| **TV2 — Nguyễn Duy Anh** | Giao diện chung, điều hướng theo vai trò và phạm vi dữ liệu kho. | Màn hình thể hiện đúng quyền `ADMIN`, `COORDINATOR`, `WAREHOUSE_STAFF`, trạng thái rỗng/lỗi/tải và các luồng Sprint 3. | UI test cho quyền, ẩn giá, lọc kho và các luồng `UC-14`, `UC-17`–`UC-25`. Phụ thuộc API đã chốt. | [PR #6](https://github.com/naclnacloh2o-blip/fulfillops/pull/6) · `57bc007` · `dyaz1011` triển khai sửa liên hệ sau xác nhận trên giao diện và API, kèm kiểm thử. Khi tích hợp, nhóm chuyển mốc khóa từ lúc lập vận đơn sang lần bàn giao thành công đầu tiên. |
| **TV3 — Vũ Đức Tùng** | `UC-04`, `UC-05`–`UC-10`: đối tác, catalog, kho, tồn, `INACTIVE` và lịch sử biến động. | Cập nhật API và quy tắc cảnh báo, không làm mất lịch sử; chuẩn bị seed/test data cho carrier và hàng hoàn. | Unit/integration test cho quyền, `INACTIVE`, version, `INIT`/`ADJUST`/`RETURN` và lịch sử. Phụ thuộc quyết định TV1 về schema. | `9e1320e` chỉ thêm catalog seed và đã có trên `main`. Phần Sprint 3 còn cần triển khai và bàn giao. |
| **TV4 — Hoàng Bình Ngọc Quý** | `UC-11`–`UC-15`: tiếp nhận đơn, snapshot, sửa trước mốc cam kết và đề xuất kho đủ. | Chốt hợp đồng xác nhận đơn, điều kiện sửa/hủy và giao dịch phối hợp `UC-14` với `UC-16`. | Test atomic confirm/reserve, snapshot, concurrency, availability và phân quyền. Phụ thuộc TV3 về tồn và TV6 về phân bổ. | `9d88d44` đã có availability của nền tảng. Phần Sprint 3 `UC-14`/`UC-15` cần commit mới. |
| **TV5 — Lương Tuấn Anh** | `UC-22`: Simulator và bằng chứng kiểm thử toàn hệ thống. | Simulator ghi kết quả theo từng dòng, hỗ trợ giao đủ/một phần/thất bại, idempotency và không cộng tồn giả. | Chạy test matrix, ghi commit, dữ liệu, kết quả và lỗi tái hiện. Phụ thuộc hợp đồng của TV8 và trạng thái hàng hoàn của TV7. | Chưa có branch feature Sprint 3 mới trong danh sách remote hiện tại. Cần lập bộ test/evidence theo `04-test-cases.md`. |
| **TV6 — Phan Trung Kiên** | `UC-16`, `UC-24`, `UC-25`: giữ tồn một kho, phân bổ lại, giao bổ sung và đóng đơn thiếu. | Tách đề xuất chỉ đọc khỏi hành động ghi, bảo đảm xác nhận–giữ tồn nguyên tử, giới hạn giao bổ sung và điều kiện đóng đơn. | Test transaction, contention, `RESERVE`/`RELEASE`, không vượt số đặt và không đóng khi còn phần chưa đối soát. | `bb1fa0a` đã có trên `main`, chủ yếu là Sprint 2 allocation draft. Cần bổ sung phần Sprint 3 theo đặc tả. |
| **TV7 — Trần Ngọc Giao** | `UC-17`–`UC-19`, `UC-23`: nhân sự, tác vụ, `READY`, sai lệch và nhận hàng hoàn. | READY không trừ tồn, task đúng kho/đúng người, sai lệch có lý do, hàng hoàn chỉ cộng khi kho xác nhận hàng tốt. | Integration/UI test cho state machine, warehouse scope, `BLOCKED`, idempotency và `RETURN`. Phụ thuộc allocation của TV6 và handover của TV8. | `f04614e` bổ sung bỏ gán kho. [PR #7](https://github.com/naclnacloh2o-blip/fulfillops/pull/7) · `93a3d45` của `giaotn` bổ sung chuyển giao nhiệm vụ (UC-18), giao diện, nhật ký và TC-042. |
| **TV8 — Trần Ngọc Tuấn** | `UC-20`/`UC-21`: vận đơn nháp, đổi/hủy trước bàn giao và bàn giao đủ từng dòng. | Bàn giao chỉ thành công khi khớp 100% từng dòng, chuyển trách nhiệm và `DEDUCT` đúng một lần tại `UC-21`. | Integration/UI test cho mismatch, idempotency, version, carrier inactive và inventory movement. Phụ thuộc READY của TV7 và allocation của TV6. | `e85b726` đã có trên `main` với carrier draft/handover. Cần đối chiếu lại với quy tắc mục tiêu và phần kết quả giao của TV5. |

## Thứ tự TV1 duyệt trước khi tích hợp

1. [Thiết kế mục tiêu](06-system-design.md), mục ranh giới Use Case và bảng khoảng cách mã nguồn.
2. [Yêu cầu nghiệp vụ](01-business-requirements.md), đặc biệt `BO`, `BP`, `BR` và các quy tắc tồn.
3. [Đặc tả chức năng](02-functional-specification.md), chốt các ghi chú còn mở trong `UC-14`, `UC-16`, `UC-20`, `UC-24` và `UC-25`.
4. [Ca kiểm thử](04-test-cases.md), giao mỗi nhóm ca cho owner trước khi nhận PR.
5. Đối chiếu commit của từng thành viên trong bảng trên, sau đó mới lập migration và ghép code theo thứ tự phụ thuộc.
