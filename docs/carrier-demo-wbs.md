# WBS, ownership và dependency — Thay đổi đối tác giao hàng giả lập

- **Change ID:** `CR-001`
- **Trạng thái:** `Implemented / Technical evidence, Pending team review`
- **Baseline runtime:** `61b78a7` · **Spec trước điều chỉnh:** `d1d7d72`
- **Phạm vi:** phân công dự kiến cho Bước 2 và hoàn thiện v0.3; giữ bằng chứng đóng góp Sprint 1–4 tại [phân công hiện hành](phan-cong.md)

Mã TV1–TV8 kế thừa đúng thành viên hiện có. Mỗi gói có **một owner chính**; người phối hợp chỉ review contract hoặc cung cấp dữ liệu. Chỉ đổi trạng thái thành thực hiện/review/test khi có Issue, PR, commit và kết quả thật.

## 1. WBS Core và trạng thái kỹ thuật

| WBS / Change | Phạm vi truy vết | Owner chính đề xuất | Reviewer/phối hợp | Module/file dự kiến | Dependency khóa trước | TC / Definition of Done | Trạng thái kỹ thuật |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `C1.1 / CR-001-SPEC` | `FEAT-016..021`, `US-036..047`, `FR-050..061` | TV1 | TV2, TV5, TV6, TV7, TV8 | docs, OpenSpec, RTM | chốt mô hình tối giản và crosswalk legacy/deferred | đủ liên kết BO→BR→UC→US→FR/AC→TC; strict validate | Đã duyệt phạm vi và BR-062 |
| `C1.2 / CR-001-IDENTITY` | `FR-050` | TV1 | TV2, TV5 | Auth/Admin API, session, Admin UI | ba role hoạt động; bootstrap; revoke session | `TC-103..107`; API/UI/DB/audit cùng contract | Đã triển khai, xem RTM |
| `C1.3 / CR-001-CARRIER` | `FR-051`, cấu hình `FR-057` | TV3 | TV1, TV2, TV5 | Carrier schema/service/Admin UI | `active`, `daily_lot_limit`, optimistic version | `TC-108..110`, `TC-133`; không có cờ nhận việc thứ hai | Đã triển khai, xem RTM |
| `C1.4 / CR-001-TRANSPORT` | `FR-052..054`, slot/deadline `FR-057..058` | TV8 | TV1, TV2, TV4, TV5 | Shipment/handover/simulator, Transport UI | Allocation ISSUED; khóa Carrier và đếm theo ngày; `handover_due_at`; yêu cầu thu hồi chưa bàn giao | `TC-111..120`, `TC-134..138`; DRAFT tự giữ slot, patch/cancel nguyên tử, một result command, `TC-153` yêu cầu thu hồi | Đã triển khai, xem RTM |
| `C1.5 / CR-001-ORDER` | `FR-059`, delivery deadline và `CLOSED_SHORT` của `FR-058/061` | TV4 | TV1, TV2, TV5, TV6 | Orders query/command, Order UI | projection theo OrderItem; owner audit | `TC-121`, `TC-139..144`, `TC-151..152`; không bảng progress/loss riêng | Đã triển khai, xem RTM |
| `C1.6 / CR-001-RETURN` | `FR-055`, `FR-060` | TV7 | TV3, TV5, TV8 | Warehouse receipt + Inventory command | return signal; eligible/ineligible; lock outstanding | `TC-123..124`, `TC-145..148`, `TC-154`; phiếu hoàn/thu hồi chỉ tăng tồn phần đủ điều kiện | Đã triển khai, xem RTM |
| `C1.7 / CR-001-RECOVERY` | retry của `FR-055/061` | TV6 | TV4, TV5, TV7 | Fulfillment recovery Allocation | direct root, issued attempt number, cấu hình chung mặc định 2 | `TC-125..126`, `TC-149..150`, `TC-155`; giữ lượt lô con thu hồi, phân bổ lại phần lô gốc đã đối soát | Đã triển khai, xem RTM |
| `C1.8 / CR-001-CONTROL` | `AC-FR055-03` và đọc ngoại lệ | TV1 | TV4, TV5, TV6, TV7, TV8 | Control reader/dispatcher | owner command của module nguồn | `TC-127`; đọc shortage/late/failed và dispatch, không recommendation/KPI mới | Đã triển khai, xem RTM |
| `C1.9 / CR-001-MIGRATION` | `FR-056` | TV1 | TV4, TV5, TV8 | migration/seed/readiness preflight, legacy adapters | reconciliation Trip mở trước enablement | `TC-128..132`; DB mới/cũ, legacy read-only, ba role hoạt động | Đã triển khai, xem RTM |
| `C1.10 / CR-001-QA-HANDOFF` | mọi AC | TV5 | mọi owner | tests, Chromium, fixture, demo guide, acceptance/RTM | Spec SHA và API/seed/migration ổn định | `TC-103..155`; Gate D/E/F có evidence thật | Đã triển khai, xem RTM |

Các ý tưởng cũ về reservation row/confirm-plan/replan, scheduler, KPI riêng, recommendation workflow, universal drill-down, policy snapshot, receipt-usage/deep lineage và loss entity là **Deferred**, không tạo WBS triển khai trong CR-001. Driver/Vehicle/Trip chỉ là **Legacy read-only** sau readiness preflight; không tạo role hoặc màn hình Driver cho mô hình hoạt động.

## 2. Ma trận quyền sở hữu dữ liệu và quy tắc

| Dữ liệu/quy tắc | Owner / nguồn chuẩn | Bên ghi | Bên đọc/gọi | Bất biến / TC |
| --- | --- | --- | --- | --- |
| User, role, active, session | Auth/Admin | Auth/Admin command | mọi guard/API | chỉ `ADMIN`, `COORDINATOR`, `WAREHOUSE_STAFF` hoạt động; revoke nguyên tử; `TC-103..107` |
| Carrier | Carrier/Admin | Admin carrier command | Transport eligibility | `active` + `daily_lot_limit`; history không xóa; `TC-108..110`, `TC-133` |
| Ordered quantity | Orders / OrderItem | Orders hiện hành | Fulfillment/Transport/Control | carrier không sửa order line; `TC-121`, `TC-141..144` |
| Allocation/issue | Fulfillment | Fulfillment hiện hành | Warehouse, Transport | chỉ nguyên Allocation `ISSUED` vào flow; `TC-111` |
| Inventory/Movement | Inventory | Inventory command | Warehouse/Fulfillment/Control | issue trừ một lần; failure/signal không tăng tồn; `TC-121`, `TC-123..124`, `TC-145..148` |
| Shipment/slot/deadline | Transport / chính CarrierShipment | Transport command | Orders/Control/Return | DRAFT tự giữ một slot Carrier-ngày từ `handover_due_at`; patch chuyển, cancel nhả; `TC-111..117`, `TC-134..138` |
| Result giả lập | Transport / result lines | một demo command nội bộ | Orders/Return/Control | `HANDED_OVER → RESULT_RECORDED`; batch đủ line hoặc rollback; `TC-118..120` |
| Yêu cầu thu hồi | Transport / mốc yêu cầu trên Allocation | Transport command phối hợp hủy DRAFT | Warehouse/Orders/Fulfillment | Một hướng custody khi tranh handover; không tạo kết quả giao, `TC-153` |
| Return receipt | Warehouse | scoped Warehouse command gọi Inventory | Fulfillment/Control | đủ/không đủ điều kiện và thiếu/mất có chứng cứ; khóa lượng còn đối soát; chỉ eligible tạo RETURN movement; `TC-123..124`, `TC-145..148` |
| Recovery | Fulfillment / Allocation con | Fulfillment command | Warehouse/Transport/Orders | direct root + issued attempt; tổng held/issued con không vượt eligible receipts; `TC-125..126`, `TC-149..150` |
| Item progress / close short | Orders projection + Order command | chỉ owner close command ghi audit | UI/Control | không bảng progress/loss riêng; evidence có phần bất khả thu hồi; `TC-121`, `TC-141..144`, `TC-151..152` |
| Exception control | Control read model | Control chỉ dispatch owner command | Coordinator/UI | đọc shortage/late/failed, không ghi chéo source; `TC-127` |
| Driver/Vehicle/Trip lịch sử | legacy tables | không ghi sau enablement | compatibility projection | preflight chặn khi còn Trip mở; `TC-128..132` |

## 3. Dependency Matrix

| Provider / owner | Consumer | Contract tối thiểu | Thứ tự tích hợp | Contract test |
| --- | --- | --- | --- | --- |
| TV1 Auth/Admin | TV2 UI, backend guards | ba role, account projection, revoke/error/version | auth contract → API → UI | `TC-103..107` |
| TV3 Carrier | TV8 Transport | `active`, limit/ngày, version | schema → service → shipment | `TC-108..110`, `TC-133..136` |
| TV6 Fulfillment | TV7 Warehouse, TV8 Transport | Allocation ISSUED; root/item recovery balance | allocation contract → shipment/return | `TC-111`, `TC-125..126`, `TC-149..150` |
| TV8 Transport | TV4 Orders, TV7 Return, TV1 Control | shipment/result/deadline DTO; return signal | shipment → handover/result → consumers | `TC-111..122`, `TC-134..145` |
| TV7 Warehouse | TV3 Inventory, TV6 Recovery | phiếu hoàn/thu hồi và idempotency | signal/result → receipt → inventory/recovery | `TC-123..126`, `TC-145..148` |
| TV4 Orders | TV1 Control, TV2 UI | item progress, deadline/short-close projection | result/recovery contract → projection/UI | `TC-121`, `TC-139..144`, `TC-151..152` |
| TV1 Control | TV4/TV6/TV7/TV8 | exception read + owner dispatch | owner commands trước integration | `TC-127` |
| TV1 migration | TV5 QA | readiness preflight + reconciliation evidence | migration trên DB sao chép → reconcile → enable | `TC-128..132` |

## 4. Giao điểm cần review chung

- TV1 điều phối schema/migration; owner feature cung cấp field/constraint, không tạo migration cạnh tranh.
- TV8 và TV3 thống nhất một transaction khóa Carrier và đếm theo ngày khi tạo/patch/cancel DRAFT; không có bảng hay API reservation riêng.
- TV4 giữ `Order.status` cho vòng đời đơn, còn progress được suy ra theo OrderItem.
- TV7 chỉ gọi Inventory sau xác nhận vật lý; return signal/result không tạo movement.
- TV6 tính balance recovery theo root/item từ receipt eligible trừ Allocation recovery đã `HELD/ISSUED`; không cần receipt-usage join.
- Control không update shipment/allocation/inventory/order trực tiếp; close-short là owner command của Orders.
- Mỗi PR ghi WBS, AC, migration/API impact, command/result và reviewer; owner chính tích hợp file dùng chung.

## 5. DoD và bằng chứng đóng góp

Một WBS chỉ Done khi có Spec SHA được duyệt, Issue/PR/commit, review bởi người khác, target tests và hậu kiểm DB/API/UI phù hợp, RTM cập nhật. Migration phải chứng minh DB trống và DB upgrade; enablement chỉ sau preflight/reconciliation. Demo phải chạy offline và không gọi hãng thật.

| Thuộc tính | Giá trị hiện tại |
| --- | --- |
| Người được đề xuất giao việc | `C1.1..C1.10` |
| Người thực hiện / reviewer / tester | Chưa có bằng chứng; `Pending Review` |
| Issue / PR / commit triển khai | Commit và test dẫn tại [RTM v0.3](specs/carrier-demo-traceability.md). Chưa có Issue/PR hoặc review thành viên được xác nhận. |
| Kết quả test Bước 2 | [Báo cáo kỹ thuật và nghiệm thu](testing/carrier-demo-acceptance.md) |
| AI hỗ trợ | Có hỗ trợ soạn nháp; con người phải đọc, hiểu, sửa và duyệt |

Không dùng owner đề xuất để suy ra đóng góp đã diễn ra. Bằng chứng TV1–TV8 của Sprint trước tiếp tục nằm trong tài liệu và commit cũ.
