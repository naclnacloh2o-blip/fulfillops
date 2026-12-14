# Bộ Test Case Sprint 1 và kiểm thử nâng cấp — Điều phối thực hiện đơn hàng

- **Document ID:** `TEST-S1-001`
- **Version:** `3.0`
- **Status:** Active

Các Test Case `TC-001`–`TC-039` nối AC đến test tự động, kịch bản trình duyệt hoặc phép đo có thể chạy lại. Riêng TC-038 kiểm các NFR kỹ thuật. Ma trận truy vết và báo cáo lần chạy ghi phạm vi bằng chứng.

## 1. Nhóm `SPEC-001` — Xác thực, Phiên & Phân quyền (`FEAT-001`)

| Test ID | AC tham chiếu | Loại Case | Đầu vào / Kịch bản | Kết quả mong đợi | Nguồn kiểm thử tự động |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-001` | `FEAT-001-US-01-AC-01` | Positive | Login `username = " COORDINATOR01 "` + mật khẩu đúng + Origin hợp lệ | `200 OK`, tạo session `SHA-256(token)` hạn 8 giờ, đặt `HttpOnly` + CSRF cookie, cập nhật `last_login_at` | `backend/test/auth-api.integration.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-002` | `FEAT-001-US-01-AC-02` | Negative | Login với user không tồn tại / sai mật khẩu / user `active = false` | Cùng mã `401 INVALID_CREDENTIALS` & thông báo chung; không tạo session | `backend/test/release-acceptance.integration.test.cjs` |
| `TC-003` | `FEAT-001-US-01-AC-03` | Positive | Login 2 trình duyệt A, B; logout A rồi gọi `/me` bằng cả A và B | Logout A trả `204`, A gọi lại nhận `401`, B vẫn nhận `200 OK` | `backend/test/auth-api.integration.test.cjs` |
| `TC-004` | `FEAT-001-US-02-AC-01` | Security | Chưa login gọi `/api/products`; `DRIVER` gọi `/api/products`; `WAREHOUSE_STAFF` gọi `PUT /inventory` | Lần lượt nhận `401`, `403`, `403`; DB không đổi | `backend/test/sprint1-http.integration.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-005` | `FEAT-001-US-02-AC-02` | Security | Request ghi thiếu `X-CSRF-Token`, sai token phiên khác, hoặc sai `Origin` | Trả `403 CSRF_INVALID` / `403 ORIGIN_FORBIDDEN` (`400` cho login sai Origin) | `backend/test/auth-security.test.cjs` |
| `TC-006` | `FEAT-001-US-02-AC-03` | Edge | Đổi `AUTH_CSRF_SECRET` khi session còn hạn -> gọi `GET /api/auth/me` | `200 OK` và cấp lại CSRF cookie mới hợp lệ | `backend/test/auth-security.test.cjs` |

## 2. Nhóm `SPEC-002` — Danh mục Sản phẩm, Kho & Tồn kho (`FEAT-002`, `FEAT-003`)

| Test ID | AC tham chiếu | Loại Case | Đầu vào / Kịch bản | Kết quả mong đợi | Nguồn kiểm thử tự động |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-007` | `FEAT-002-US-01-AC-01` | Positive | Tạo SP mã `" SP-01 "`, giá `"0"`, `unit_weight_kg: null`; sau đó tạo lại `"sp-01"` | Lần 1 `201` lưu `"sp-01"`, giá `"0"`, weight `null`; lần 2 `409 PRODUCT_CODE_DUPLICATE` | `backend/test/catalog.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-008` | `FEAT-002-US-01-AC-02` | Boundary | Giá `"-1"` hoặc `"10.5"`, đơn vị `"kg"`, weight `0` hoặc `100000.001` hoặc `1.2345` | Đều trả `422 VALIDATION_FAILED`, không ghi DB | `backend/test/catalog.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-009` | `FEAT-002-US-01-AC-03` | Positive | `PATCH /api/products/:id` `{ active: false }`; kiểm tra DB `CHECK`/FK | Cập nhật `active = false`, đọc lại vẫn có; không có API `DELETE`, DB `ON DELETE RESTRICT` | `backend/test/database.integration.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-010` | `FEAT-002-US-02-AC-01` | Negative | Tạo kho `address = "   "` hoặc dài 501 ký tự, hoặc trùng `warehouse_code` | Trả `422 VALIDATION_FAILED` / `409 WAREHOUSE_CODE_DUPLICATE` | `backend/test/catalog.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-011` | `FEAT-002-US-02-AC-02`, `FEAT-002-US-03-AC-01` | Security | `WAREHOUSE_STAFF` và `DRIVER` gọi `GET /api/products`, `GET /api/warehouses` | `WAREHOUSE_STAFF` -> `200`; `DRIVER` -> `403 FORBIDDEN` | `backend/test/sprint1-http.integration.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-012` | `FEAT-003-US-01-AC-01` | Positive | Lọc `inventory?product_code=` cho SP có tồn `0` và SP chưa có dòng tồn | Tồn `0` -> `inventory_status: "KNOWN"`, `quantity: 0`; chưa có -> `inventory_status: "UNKNOWN"`, `items: []` | `backend/test/inventory.test.cjs` |
| `TC-013` | `FEAT-003-US-02-AC-01` | Positive | `PUT /inventory` đổi tồn `10 -> 25` kèm `reason = "Nhập bổ sung"` | `quantity = 25`, `version = 2`, `updated_by = actorId`; sinh dòng `inventory_movements` (`before=10, delta=15, after=25`) | `backend/test/inventory.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-014` | `FEAT-003-US-02-AC-02` | Concurrency | Tồn hiện có `version = 2`; gửi `PUT /inventory` với `expected_version = 1` hoặc bỏ version | Trả `409 CONCURRENT_UPDATE`, không ghi đè, không sinh `inventory_movements` | `backend/test/inventory.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-015` | `FEAT-003-US-02-AC-03` | Concurrency | Transaction song song chuyển Product/Warehouse sang `active = false` đúng lúc `setInventory` chờ khóa | `setInventory` đọc lại sau khóa và từ chối `422 PRODUCT_INACTIVE` / `WAREHOUSE_INACTIVE` | `backend/test/inventory-concurrency.integration.test.cjs` |
| `TC-016` | `FEAT-003-US-02-AC-01` | Boundary | Gửi tồn `quantity = -1`, `1.5`, `"0"`, hoặc trường lạ `extra: true` | Trả `422 VALIDATION_FAILED`, giữ nguyên tồn cũ | `backend/test/inventory.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |

## 3. Nhóm `SPEC-003` — Đơn hàng, CSV & Khả năng Đáp ứng (`FEAT-004`, `FEAT-005`, `FEAT-006`)

| Test ID | AC tham chiếu | Loại Case | Đầu vào / Kịch bản | Kết quả mong đợi | Nguồn kiểm thử tự động |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `TC-017` | `FEAT-004-US-01-AC-01` | Positive | `POST /api/orders` hợp lệ gồm 2 SP `active` | Tạo đơn `DRAFT`, `source = MANUAL`, `item_type_count = 2`, `order_total_vnd` chính xác `BigInt`, chụp 5 cột snapshot, ghi `audit_logs` | `backend/test/orders.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-018` | `FEAT-004-US-01-AC-02` | Negative | Tạo đơn có 2 dòng cùng `product_id` (khác hoa/thường), hoặc mã đơn trùng, hoặc SP `inactive` | Trả `422 DUPLICATE_ORDER_PRODUCT` / `409 ORDER_CODE_DUPLICATE` / `422 PRODUCT_INACTIVE` | `backend/test/orders.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-019` | `FEAT-004-US-01-AC-02` | Concurrency | Product chuyển `inactive` đúng lúc `createOrder` chờ khóa `FOR SHARE` | `createOrder` chờ xong đọc thấy `active = false` -> trả `422 PRODUCT_INACTIVE`, không tạo đơn | `backend/test/orders-product-concurrency.integration.test.cjs` |
| `TC-020` | `FEAT-004-US-01-AC-03` | Boundary | Đã có `dh-YYYYMMDD-999` và `dh-YYYYMMDD-1000` -> gọi `suggest-code` | Trả đúng `dh-YYYYMMDD-1001` theo giá trị số học | `backend/test/orders.test.cjs` |
| `TC-021` | `FEAT-004-US-02-AC-01` | Positive | Catalog đổi giá `6000 -> 99000`; `PATCH` đơn `CONFIRMED` tăng qty P1 `10 -> 20` và thêm P2 | Giữ `CONFIRMED`, dòng P1 **giữ nguyên `id`** và giá snapshot `"6000"`, P2 nhận `"45000"`, cập nhật `updated_by`/`version`, ghi `audit_logs` | `backend/test/orders.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-022` | `FEAT-004-US-02-AC-02` | Negative | `PATCH` tăng qty dòng P1 (`inactive`), hoặc thêm P3 (`inactive`) mới vào đơn | Trả `422 PRODUCT_INACTIVE`; giảm qty P1 thì cho phép | `backend/test/orders.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-023` | `FEAT-004-US-02-AC-03` | Concurrency | 2 request `POST /confirm` đồng thời lên cùng 1 đơn `DRAFT` | Chính xác 1 request `200` (đặt `confirmed_by`/`confirmed_at` + `audit_logs`) và 1 request `409` | `backend/test/sprint1-http.integration.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-024` | `FEAT-004-US-02-AC-03` | Negative | `POST /cancel` kèm `reason` -> sau đó gọi `PATCH` / `confirm` / `cancel` lại | Hủy thành công lưu `cancelled_by` + `cancel_reason` + `audit_logs`; mọi thao tác sửa/chuyển tiếp theo trả `409 ORDER_STATE_CONFLICT` | `backend/test/orders.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-025` | `FEAT-004-US-03-AC-01` | Security | `WAREHOUSE_STAFF` và `DRIVER` gọi `GET /api/orders` và `GET /api/orders/:id` | Chỉ nhận projection tối thiểu; hoàn toàn không có `recipient_name`, `delivery_address`, giá, `order_total_vnd` | `backend/test/orders.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-026` | `FEAT-005-US-01-AC-01` | Positive | CSV UTF-8 có BOM, đảo thứ tự cột, địa chỉ quoted có `\r\n`, 2 dòng cùng `order_code` | Parse thành 1 đơn 2 dòng, ghi nguyên tử với `source = CSV_IMPORT` và cùng 1 `import_batch_id` + `audit_logs` | `backend/test/orders.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-027` | `FEAT-005-US-01-AC-01` | Boundary | Import CSV 5.000 logical records hợp lệ | Khóa catalog `FOR SHARE` 1 lần, ghi 5.000 đơn `DRAFT` có cùng `import_batch_id` trong 1 transaction | `backend/test/orders.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-028` | `FEAT-005-US-01-AC-02` | Negative | CSV thiếu/thừa cột, lệch địa chỉ cùng đơn, trùng cặp order–product, SKU sai, > 100 lỗi | Không mở transaction ghi (`0` đơn), trả tối đa 100 lỗi có `row`/`field`/`reason` + `has_more_errors`, không lộ tên/địa chỉ | `backend/test/orders.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-029` | `FEAT-005-US-01-AC-02` | Reliability | Trigger lỗi DB PostgreSQL ở đơn thứ 2 trong file CSV 2 đơn hợp lệ | HTTP 500 cho lỗi ghi không dự kiến. Transaction rollback sạch toàn bộ, cả hai đơn vắng mặt trong DB (`count = 0`) | `backend/test/sprint1-http.integration.cjs` |
| `TC-030` | `FEAT-006-US-01-AC-01` | Positive | Kho active có 1 dòng `SHORTAGE` + 1 dòng `UNKNOWN`; có thêm 1 kho `inactive` | Chỉ trả kho active; kết luận kho `SHORTAGE`, vẫn liệt kê dòng `UNKNOWN` (`available = null`), `reservation_created = false`, không giảm tồn | `backend/test/orders.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-031` | `FEAT-006-US-01-AC-02` | Security/Edge | `WAREHOUSE_STAFF` check availability đơn `CANCELLED`; `DRIVER` check availability | `WAREHOUSE_STAFF` nhận `200` tham khảo không đổi trạng thái đơn; `DRIVER` nhận `403 FORBIDDEN` | `backend/test/orders.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |
| `TC-032` | `FEAT-004-US-01-AC-01`, `FEAT-004-US-03-AC-02` | Boundary | Tính tổng tiền đơn với đơn giá `BIGINT` lớn vượt giới hạn `Number.MAX_SAFE_INTEGER` | Tính bằng `BigInt` chính xác tuyệt đối, trả chuỗi thập phân không làm tròn | `backend/test/orders.test.cjs`, `backend/test/release-acceptance.integration.test.cjs` |

## 4. Nghiệm thu tích hợp sau audit

| Test ID | AC tham chiếu | Kịch bản | Hậu điều kiện bắt buộc | Test thực thi |
| --- | --- | --- | --- | --- |
| `TC-033` | `FEAT-003-US-02-AC-02`, `FEAT-003-US-02-AC-04` | Tạo tồn chưa có dòng; hai lần PUT đồng thời đều gửi version đã đọc; thử lại với version cũ hoặc thiếu version | Một lần ghi thành công, version tăng đúng một lần; đúng một ADJUST được thêm. Tranh chấp khởi tạo cũng chỉ có một INIT | `backend/test/release-acceptance.integration.test.cjs` |
| `TC-034` | `FEAT-003-US-03-AC-01`, `FEAT-003-US-03-AC-02` | Đọc sổ cái theo cặp kho–sản phẩm, thử vai trò hạn chế và gây lỗi ghi movement trên DB thử | Ledger đúng actor, số dư trước/sau; rollback tồn và version khi ghi ledger thất bại; migration kiểm riêng provenance và số dư mở sổ | `backend/test/release-acceptance.integration.test.cjs`, `backend/test/migration-upgrade.integration.test.cjs` |
| `TC-035` | `FEAT-004-US-02-AC-04`, `FEAT-004-US-03-AC-02`, `FEAT-004-US-04-AC-01`, `FEAT-005-US-01-AC-03` | Tra đúng đơn theo batch, mở lịch sử, sửa địa chỉ, thử stale PATCH và hủy có lý do | Batch tách biệt; nhật ký có nguồn, tác nhân, trường thay đổi; stale PATCH giữ nguyên dữ liệu và số log; vai trò hạn chế nhận 403 | `backend/test/release-acceptance.integration.test.cjs` |
| `TC-036` | `FEAT-002-US-01-AC-03`, `FEAT-002-US-03-AC-01`, `FEAT-003-US-02-AC-02`, `FEAT-003-US-02-AC-04`, `FEAT-002-US-02-AC-01`, `FEAT-003-US-01-AC-01`, `FEAT-003-US-03-AC-01` | Điều phối thao tác trên UI catalog/tồn, vai trò kho chỉ xem | Form dùng API thật ở lượt browser, dữ liệu tồn 0 và UNKNOWN phân biệt, version và lỗi được phản hồi lên UI | `frontend/test/catalog-inventory-ui.test.tsx`, `scripts/test-sprint1-browser.py` |
| `TC-037` | `FEAT-004-US-02-AC-03`, `FEAT-004-US-04-AC-01`, `FEAT-005-US-01-AC-03` | UI nhập CSV → xem lô → chi tiết đơn → hủy có lý do → lịch sử | Mã lô trùng response, lịch sử hiển thị lý do hủy và dữ liệu nhận đúng quyền | `frontend/test/order-workflow-ui.test.tsx`, `scripts/test-sprint1-browser.py` |
| `TC-038` | `FEAT-001-US-03-AC-01`, NFR và môi trường Sprint 1 | Generate, lint/check/build, OpenSpec strict, migration + seed, runner, browser, đo CSV 5.000 dòng và availability | Kết quả theo phiên bản, môi trường và số mẫu; ghi rõ ngưỡng, trường hợp chưa xác minh | `backend/test/release-acceptance.integration.test.cjs`, `backend/test/auth-security.test.cjs`, `scripts/test-sprint1-browser.py` |
| `TC-039` | `FEAT-001-US-01-AC-04` | Login chuẩn hóa username với User-Agent, query session bằng hash và kiểm người dùng | Phiên đúng 8 giờ, last_login_at cập nhật cùng transaction, metadata hợp lệ, không có token/metadata trong JSON | `backend/test/release-acceptance.integration.test.cjs` |

Khi chạy bộ nghiệm thu phải dùng database PostgreSQL riêng và chỉ mở API test trên loopback. Theo dõi bằng từng assertion nghiệp vụ và kết quả truy vấn DB. Xem [kết quả nghiệm thu](acceptance-report-sprint-1.md) cho lần chạy đã định danh.
