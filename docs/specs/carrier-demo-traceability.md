# RTM · CR-001 v0.3

**v0.3 · Nghiệm thu kỹ thuật.** Phạm vi duyệt tại `0608932`, bản Bước 2 tại `ef94fb76eb35a39b7ac821f6e47fea9ca6db2a08`. Mã, migration và kiểm thử lượt hoàn thiện BR-062 tại `86b6daf12e3a881bee256cdb25a1db698994a7a8`; ca bổ sung tại `691f827ccc99d0c3e178caf69d5abc1d0d40a106`; kiểm kết quả trước ghi tại `42922c4d65be9076e780eaac5ee9dfa2247ca9f8`. [Báo cáo](../testing/carrier-demo-acceptance.md) · [RTM các Sprint](traceability-matrix.md) · [WBS](../carrier-demo-wbs.md).

## 1. Yêu cầu → đặc tả → đích code và test

| BO / BP / BR | Use Case → Story → Feature/FR | SPEC và API | Code backend | WBS / owner theo kế hoạch | TC |
| --- | --- | --- | --- | --- | --- |
| BO-08 / BP-014 / BR-048 | UC-031 → US-036 → FEAT-016 / FR-050 · Tài khoản và phạm vi vai trò | [SPEC](SPEC-007-carrier-demo.md) / [API](SPEC-007-api-contract.md) | `backend/src/modules/auth`, `backend/src/modules/admin` | C1.2 / TV1 | `TC-103..107` |
| BO-08 / BP-014 / BR-049 | UC-032 → US-037 → FEAT-016 / FR-051 · Carrier active | [SPEC](SPEC-007-carrier-demo.md) / [API](SPEC-007-api-contract.md) | `backend/src/modules/admin`, `backend/src/modules/transport` | C1.3 / TV3 | `TC-108..110` |
| BO-08 / BP-014 / BR-050/056 | UC-033 → US-038 → FEAT-017 / FR-052 · Một mã và giữ chỗ | [SPEC](SPEC-007-carrier-demo.md) / [API](SPEC-007-api-contract.md) | `backend/src/modules/transport` | C1.4 / TV8 | `TC-111..114` |
| BO-08 / BP-014 / BR-051 | UC-034 → US-039 → FEAT-017 / FR-053 · Bàn giao nguyên lô | [SPEC](SPEC-007-carrier-demo.md) / [API](SPEC-007-api-contract.md) | `backend/src/modules/transport` | C1.4 / TV8 | `TC-115..117` |
| BO-09 / BP-015 / BR-052/058 | UC-035 → US-040 → FEAT-018 / FR-054 · Kết quả local, tiến độ | [SPEC](SPEC-007-carrier-demo.md) / [API](SPEC-007-api-contract.md) | `backend/src/modules/transport`, `backend/src/modules/orders` | C1.4 / TV8, C1.5 / TV4 | `TC-118..122` |
| BO-09 / BP-015 / BR-053/055/062 | UC-036 → US-041 → FEAT-018 / FR-055 · Thực nhận và xử lý ngoại lệ | [SPEC](SPEC-007-carrier-demo.md) / [API](SPEC-007-api-contract.md) | `backend/src/modules/control`, `backend/src/modules/fulfillment`, `backend/src/modules/inventory` | C1.4 / TV8, C1.6 / TV7, C1.7 / TV6, C1.8 / TV1 | `TC-123..127, TC-153..155` |
| BO-09 / BP-015 / BR-054 | UC-037 → US-042 → FEAT-019 / FR-056 · Preflight và legacy đọc | [SPEC](SPEC-007-carrier-demo.md) / [API](SPEC-007-api-contract.md) | `backend/prisma`, `backend/src/modules/auth`, `backend/src/modules/transport` | C1.9 / TV1 | `TC-128..132` |
| BO-08 / BP-014 / BR-056 | UC-038 → US-043 → FEAT-020 / FR-057 · Cap theo ngày | [SPEC](carrier-demo-capacity-deadlines.md) / [API](SPEC-007-api-contract.md) | `backend/src/modules/admin`, `backend/src/modules/transport` | C1.3 / TV3, C1.4 / TV8 | `TC-133..136` |
| BO-08 / BP-014 / BR-057 | UC-039 → US-044 → FEAT-020 / FR-058 · Hạn bàn giao/giao đủ | [SPEC](carrier-demo-capacity-deadlines.md) / [API](SPEC-007-api-contract.md) | `backend/src/modules/transport`, `backend/src/modules/orders` | C1.4 / TV8, C1.5 / TV4 | `TC-137..140` |
| BO-09 / BP-015 / BR-058 | UC-040 → US-045 → FEAT-021 / FR-059 · Tiến độ theo dòng | [SPEC](carrier-demo-quantities-recovery.md) / [API](SPEC-007-api-contract.md) | `backend/src/modules/orders` | C1.5 / TV4 | `TC-141..144` |
| BO-09 / BP-015 / BR-059 | UC-041 → US-046 → FEAT-021 / FR-060 · Thực nhận theo hai loại | [SPEC](carrier-demo-quantities-recovery.md) / [API](SPEC-007-api-contract.md) | nghiệp vụ kho trong Fulfillment, `backend/src/modules/inventory`, `backend/src/modules/transport` | C1.6 / TV7 | `TC-145..148` |
| BO-09 / BP-015 / BR-060 | UC-042 → US-047 → FEAT-021 / FR-061 · Giới hạn và đóng thiếu | [SPEC](carrier-demo-quantities-recovery.md) / [API](SPEC-007-api-contract.md) | `backend/src/modules/fulfillment`, `backend/src/modules/orders` | C1.7 / TV6, C1.5 / TV4 | `TC-149..152` |


## 2. AC ↔ Test Case

Đạt nghĩa là hậu điều kiện chính đã được xác minh trên database và fixture thử, bằng HTTP, PostgreSQL, Chromium hoặc kiểm tra hàm trực tiếp như ghi ở mục 3. Từng phần có nghĩa là vẫn còn biến thể chưa chạy. Lượt này rà lại 17 AC từng phần. Tính cả 3 AC mới, 40/40 đạt hậu điều kiện chính trên bộ thử. Việc kiểm nội bộ dùng unit test tại hàm được gọi trước khi ghi, ghép với kiểm rollback qua HTTP. Việc chuyển DB đích được theo dõi riêng trong báo cáo.

| AC | TC | Điều cần chứng minh và tài liệu Test Case | Trạng thái |
| --- | --- | --- | --- |
| `AC-FR050-01` | `TC-103..105` | [Bootstrap và Admin cuối, Tra và quản tài khoản, Validation và cạnh tranh tài khoản](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR050-02` | `TC-106..107` | [Khóa, mở khóa và thu hồi phiên, Tiếp quản công việc trong kho](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR051-01` | `TC-108..109` | [Danh mục đối tác, Ràng buộc Carrier](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR051-02` | `TC-110` | [Ngừng hoạt động không phá lịch sử](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR052-01` | `TC-111..113` | [Tạo cho lô đã xuất, Tạo cạnh tranh và idempotency, Tra mã và lịch sử](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR052-02` | `TC-114` | [Đổi hoặc hủy nháp](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR053-01` | `TC-115` | [Nhận đủ nguyên lô](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR053-02` | `TC-116..117` | [Ghi nhận sai lệch, Bàn giao cạnh tranh](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR054-01` | `TC-118..120` | [Kịch bản local xác định, Replay và chuyển trạng thái kết quả, Kết quả toàn bộ dòng](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR054-02` | `TC-121` | [Đơn hai kho và tồn](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR054-03` | `TC-122` | [Demo offline và nguồn dữ liệu](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR055-01` | `TC-123..124` | [Nhận trả và quyền ghi tồn, Nhận trả idempotency và race](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR055-02` | `TC-125..126` | [Giao lại từ lượng thực trả, Cạnh tranh duyệt giao lại](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR055-03` | `TC-127` | [Cảnh báo đọc và owner command](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR055-04` | `TC-153` | [Yêu cầu thu hồi, hủy nháp, tranh handover và replay](../testing/carrier-demo-quantities-recovery-cases.md#tc-153--thu-hồi-trước-bàn-giao) | Đạt (DB thử) |
| `AC-FR055-05` | `TC-154` | [Quyền kho, thực nhận và đối soát vật lý](../testing/carrier-demo-quantities-recovery-cases.md#tc-154--đối-soát-vật-lý-của-kho-gốc) | Đạt (DB thử) |
| `AC-FR055-06` | `TC-155` | [Phân bổ lại, giữ lượt và đóng thiếu](../testing/carrier-demo-quantities-recovery-cases.md#tc-155--tiếp-tục-đơn-hoặc-đóng-thiếu-sau-thu-hồi) | Đạt (DB thử) |
| `AC-FR056-01` | `TC-128` | [Nâng cấp giữ dữ liệu](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR056-02` | `TC-129..130` | [Preflight chuyến chưa đi, Preflight chuyến đang đi và phần ngoài kho](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR056-03` | `TC-131..132` | [DB sạch và quyền sau chuyển, Hồi quy và demo sau chuyển](../testing/test-cases-carrier-demo.md) | Đạt (DB thử) |
| `AC-FR057-01` | `TC-133` | [Cấu hình giới hạn rõ ràng](../testing/carrier-demo-capacity-deadlines-cases.md) | Đạt (DB thử) |
| `AC-FR057-02` | `TC-134` | [Tìm Carrier và tạo nháp giữ chỗ](../testing/carrier-demo-capacity-deadlines-cases.md) | Đạt (DB thử) |
| `AC-FR057-03` | `TC-135` | [Tranh chỗ cuối](../testing/carrier-demo-capacity-deadlines-cases.md) | Đạt (DB thử) |
| `AC-FR057-04` | `TC-136` | [Chuyển chỗ, hủy và giảm giới hạn](../testing/carrier-demo-capacity-deadlines-cases.md) | Đạt (DB thử) |
| `AC-FR058-01` | `TC-137` | [Kiểm hạn và audit](../testing/carrier-demo-capacity-deadlines-cases.md) | Đạt (DB thử) |
| `AC-FR058-02` | `TC-138` | [Biên quá hạn bàn giao](../testing/carrier-demo-capacity-deadlines-cases.md) | Đạt (DB thử) |
| `AC-FR058-03` | `TC-139` | [Chỉnh hạn giao đủ](../testing/carrier-demo-capacity-deadlines-cases.md) | Đạt (DB thử) |
| `AC-FR058-04` | `TC-140` | [Quá hạn khi giao thiếu](../testing/carrier-demo-capacity-deadlines-cases.md) | Đạt (DB thử) |
| `AC-FR059-01` | `TC-141` | [Tiến độ hai kho](../testing/carrier-demo-quantities-recovery-cases.md) | Đạt (DB thử) |
| `AC-FR059-02` | `TC-142` | [Không cộng lặp khi giao lại](../testing/carrier-demo-quantities-recovery-cases.md) | Đạt (DB thử) |
| `AC-FR059-03` | `TC-143` | [Lỗi lịch sử và phần cần xử lý](../testing/carrier-demo-quantities-recovery-cases.md) | Đạt (DB thử) |
| `AC-FR059-04` | `TC-144` | [Đọc lịch sử và dữ liệu sai](../testing/carrier-demo-quantities-recovery-cases.md) | Đạt (DB thử) |
| `AC-FR060-01` | `TC-145` | [Dự kiến hoàn không phải thực nhận](../testing/carrier-demo-quantities-recovery-cases.md) | Đạt (DB thử) |
| `AC-FR060-02` | `TC-146` | [Thực nhận hai loại](../testing/carrier-demo-quantities-recovery-cases.md) | Đạt (DB thử) |
| `AC-FR060-03` | `TC-147` | [Nhận trả một phần và race](../testing/carrier-demo-quantities-recovery-cases.md) | Đạt (DB thử) |
| `AC-FR060-04` | `TC-148` | [Chứng cứ hàng không nhập hoặc không thu hồi](../testing/carrier-demo-quantities-recovery-cases.md) | Đạt (DB thử) |
| `AC-FR061-01` | `TC-149` | [Cấu hình giới hạn và mốc đếm](../testing/carrier-demo-quantities-recovery-cases.md) | Đạt (DB thử) |
| `AC-FR061-02` | `TC-150` | [Giới hạn theo gốc và cạnh tranh](../testing/carrier-demo-quantities-recovery-cases.md) | Đạt (DB thử) |
| `AC-FR061-03` | `TC-151` | [Từ chối đóng khi dữ liệu chưa khép](../testing/carrier-demo-quantities-recovery-cases.md) | Đạt (DB thử) |
| `AC-FR061-04` | `TC-152` | [Đóng thiếu và ghi bằng chứng](../testing/carrier-demo-quantities-recovery-cases.md) | Đạt (DB thử) |

## 3. Mã, kiểm thử và bằng chứng lượt cuối

| AC / TC | Mã và bài kiểm thử | Kết quả thực tế |
| --- | --- | --- |
| FR-050 · TC-103–107 | [Admin/Auth](../../backend/src/modules/admin), [bootstrap](../../backend/prisma/bootstrap-admin.cjs), [handoff kho](../../backend/src/modules/fulfillment/fulfillment.service.ts), [hardening](../../backend/test/carrier-hardening.acceptance.cjs), [HTTP](../../backend/test/carrier-flow.acceptance.cjs) | Seed bootstrap thành công và chạy lại giữ nguyên tài khoản. Hai Admin tranh hạ vai trò có đúng một commit. Khóa, mở lại, đổi role và handoff đúng kho được chạy qua HTTP. Bootstrap lần đầu và chạy lặp trên schema nâng cấp giữ nguyên tài khoản legacy. |
| FR-051–053/057 · TC-108–117, TC-133–136 | [Transport](../../backend/src/modules/transport/carrier.service.ts), [hardening](../../backend/test/carrier-hardening.acceptance.cjs), [HTTP](../../backend/test/carrier-flow.acceptance.cjs) | Danh mục, version race, tranh chỗ 201/409, replay, lọc vận đơn, tắt Carrier chặn bàn giao, nháp chuyển/hủy, giảm cap và giữ kết quả cũ. API từ chối cấp vận đơn hoặc thu hồi cho lô đã dispatch trong fixture có chuyến và kết quả legacy. |
| FR-054 · TC-118–122 | [Transport](../../backend/src/modules/transport/carrier.service.ts), [HTTP](../../backend/test/carrier-flow.acceptance.cjs), [finalization](../../backend/test/carrier-finalization.acceptance.cjs), [kiểm output](../../backend/test/carrier-transport.test.cjs), [Chromium](../../scripts/smoke-carrier-browser.py) | FULL, FAILED, PARTIAL, DEMO_SPLIT_A, actor/nguồn, payload ngoài hợp đồng, rollback fixture khác và lỗi audit, đơn hai kho tới X10/Y4. TC-119 chạy hai lệnh kết quả cạnh tranh cho 201/409. TC-120 kiểm hàm được gọi trước lúc ghi với thiếu/trùng dòng, sai lượng và thiếu lý do. Kiểm HTTP xác nhận rollback khi audit lỗi. Chromium chạy giới hạn ở loopback. |
| FR-055/060/061 · TC-123–127, TC-145–152 | [Warehouse](../../backend/src/modules/fulfillment/warehouse-returns.service.ts), [Inventory](../../backend/src/modules/inventory/inventory-return.ts), [giao lại](../../backend/src/modules/fulfillment/carrier-recovery.service.ts), [đóng thiếu](../../backend/src/modules/orders/carrier-orders.service.ts), [HTTP](../../backend/test/carrier-flow.acceptance.cjs), [finalization](../../backend/test/carrier-finalization.acceptance.cjs) | Luồng nguồn giao thiếu/hoàn/giao lại và race đã qua. Cap 0 chặn một task READY đã duyệt ở cap mặc định, tồn và lượt giữ nguyên. Projection phân biệt đủ, thiếu và chưa rõ tồn. List/detail API giữ số dư khi đọc và các lệnh sai tiền điều kiện bị từ chối. |
| BR-062 / FR-055 · TC-153–155 | [Yêu cầu](../../backend/src/modules/transport/carrier.service.ts), [phiếu](../../backend/src/modules/fulfillment/warehouse-returns.service.ts), [tiến độ](../../backend/src/modules/orders/carrier-progress.ts), [test thu hồi](../../backend/test/carrier-recall.acceptance.cjs) | Quyền kho, replay, tranh handover/receipt, hàng hỏng/mất có chứng cứ, movement +2 đúng một lần trong fixture. Còn phần chưa đối soát thì chặn đóng thiếu. Lô gốc phân bổ lại được, lô con giữ hai lượt đã xuất kể cả đổi mã/thu hồi. |
| FR-056 · TC-128–132 | [Carrier migration](../../backend/prisma/migrations/20261201160000_carrier_demo/migration.sql), [recall migration](../../backend/prisma/migrations/20261201214000_pre_handover_recall/migration.sql), [preflight](../../backend/src/database/carrier-preflight.ts), [upgrade test](../../backend/test/carrier-cutover.acceptance.cjs), [finalization](../../backend/test/carrier-finalization.acceptance.cjs) | DB sạch và nâng cấp fixture giữ lịch sử. Phát hiện chuyến mở và lượng chưa đối soát. DB thử chặn writer cũ, giữ GET lịch sử và chặn DRIVER đăng nhập. Local-view có 0 chuyến mở và 0 dòng chưa đối soát. DB đích chưa được chỉ định. |
| FR-058 · TC-137–140 | [Transport](../../backend/src/modules/transport/carrier.service.ts), [Orders](../../backend/src/modules/orders/carrier-orders.service.ts), [HTTP](../../backend/test/carrier-flow.acceptance.cjs), [finalization](../../backend/test/carrier-finalization.acceptance.cjs) | Deadline bằng thời điểm đọc chưa quá hạn, trễ 1 ms thì có cờ. Deadline đơn có version và audit. Hạn vận đơn phải trước hạn giao đủ. Payload thiếu offset bị từ chối, dời ngày chuyển đúng chỗ, có audit before/after, reason và version. |
| FR-059 · TC-141–144 | [Projection Orders](../../backend/src/modules/orders/carrier-progress.ts), [HTTP](../../backend/test/carrier-flow.acceptance.cjs), [finalization](../../backend/test/carrier-finalization.acceptance.cjs), [Chromium](../../scripts/smoke-carrier-browser.py) | X6/Y2 → X10/Y4. Lỗi giảm theo thực nhận. Projection giữ source legacy null và phát hiện số giao vượt đơn. API đọc đúng chuyến legacy đã có kết quả và source null. Kiểm trực tiếp projection báo lỗi nếu dữ liệu giao vượt số đặt. |

## 4. Crosswalk và hồi quy

| ID/nguồn trước điều chỉnh | Áp dụng v0.3 |
| --- | --- |
| FR-050 / 051 | KEEP quản trị và danh mục. Bỏ cờ nhận việc thứ hai; active cùng hạn mức xác định khả năng chọn. |
| FR-052 / 053 / 057 | SIMPLIFY chỗ được tính trực tiếp từ DRAFT; TC-111–117/133–136 thay kiểm bảng/lệnh giữ riêng bằng count, race và đổi/hủy. |
| FR-054 / 059 | SIMPLIFY result một bước, đọc qua Orders. TC-118–122/141–144 giữ số lượng, scope và replay; hoãn trace riêng và KPI thêm. |
| FR-055 / 058 / 060 / 061 | SIMPLIFY nghiệp vụ hoàn, giao lại, thời hạn và kết thúc thiếu. TC-123–127/137–140/145–152 giữ bất biến. DEFER đề xuất Carrier, scheduler, snapshot, ghi chia phiếu và thực thể mất/hỏng. |
| FR-056 | LEGACY xe, tài xế, Trip, kết quả và audit. TC-128–132 chuyển từ kiểm hai writer sang preflight/read-only; vẫn kiểm nâng cấp và số dư. |
| SPEC-001–004, các TC Sprint liên quan | KEEP vòng đời nhận đơn, CSV, phân bổ, giữ/soạn/xuất và quyền theo baseline. Hồi quy đạt trên DB riêng với cùng migration ở chế độ legacy. |
| SPEC-005; SPEC-006 và nhãn Sprint 4 lịch sử | Xe/tài xế/chuyến là LEGACY, dữ liệu không xóa. Giữ chứng cứ nghiệm thu; đề xuất điều phối nâng cao và KPI Carrier là DEFER. Chỉ thay điểm ghi cần cho luồng mới. |

Chi tiết [KEEP/SIMPLIFY/DEFER/LEGACY](carrier-demo-final-review.md). Kết quả của ba Sprint và phần mở rộng được giữ theo revision cũ. SHA và kết quả thực thi ghi ở mục 3. WBS phản ánh phân công dự kiến. Chưa có review độc lập của thành viên nhóm được xác nhận.
