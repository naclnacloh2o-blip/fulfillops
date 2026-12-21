# Đối chiếu Kiểm thử CSV Edge Cases, RBAC, CSRF & Frontend

## 1. Frontend Unit/UI Tests
- Lệnh: `npm run test --workspace=@fulfillops/frontend`
- Kết quả: **55 / 56 PASS**, `0 fail`, `1 skip` (`2640.03 ms`)
- Log: `docs/kiem-chung/minh-chung/frontend-test-log.txt`
- Test skipped: `React DOM kết nối Vite → NestJS → PostgreSQL với ba role` (yêu cầu backend live).

## 2. Ma trận Phân quyền (RBAC) & Bảo vệ CSRF
- Login (`POST /api/auth/login` với `Origin: http://localhost:5173`): `coordinator01`, `warehouse01`, `driver01` đều trả `HTTP 200`.
- `GET /api/orders`:
  - Chưa đăng nhập (`anon`): `HTTP 401` (`AUTHENTICATION_REQUIRED`)
  - `coordinator01`, `warehouse01`, `driver01`: `HTTP 200`
- `GET /api/admin/users`: `HTTP 404` cho cả `anon` và 3 role thường.
- `POST /api/order-imports/csv`:
  - Thiếu/sai `Origin`: `HTTP 400` (`ORIGIN_FORBIDDEN`)
  - Chưa đăng nhập: `HTTP 401` (`AUTHENTICATION_REQUIRED`)
  - Thiếu `X-CSRF-Token`: `HTTP 403` (`CSRF_INVALID`)
- Log: `docs/kiem-chung/minh-chung/csv-rbac-check-log.txt`

## 3. CSV Import Edge Cases (`POST /api/order-imports/csv`)
- Đã kiểm thử với session cookie + `Origin: http://localhost:5173` + `X-CSRF-Token` (`fulfillops_csrf`).
- Bộ file mẫu: `docs/kiem-chung/csv-test-cases/`
- Log kết quả thực tế: `docs/kiem-chung/minh-chung/csv-edge-cases-log.txt`
  - `01-empty.csv`: `HTTP 422` (`MISSING_HEADER`)
  - `02-header-only.csv`: `HTTP 422` (`EMPTY_DATA_RECORDS`)
  - `03-missing-columns.csv`: `HTTP 422` (`MISSING_COLUMN` x3)
  - `04-invalid-values-and-duplicates.csv`: `HTTP 422` (`ORDER_RECIPIENT_MISMATCH`, `ORDER_ADDRESS_MISMATCH`, `PRODUCT_NOT_FOUND`, ...)

## 4. Ghi chú / Phát hiện QA (Finding)
- **Lệch phiên bản `recipient_phone`:** `backend/src/modules/orders/csv-import.parser.ts` ở source local có `OPTIONAL_CSV_HEADERS = ["recipient_phone"]`, nhưng server đang chạy ở `http://127.0.0.1:3000` trả `HTTP 422 UNEXPECTED_COLUMN` khi có cột `recipient_phone`. Đề xuất rebuild/restart container backend để đồng bộ trước khi test hồi quy thêm.
