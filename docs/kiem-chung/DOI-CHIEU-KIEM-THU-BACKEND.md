# Đối chiếu kiểm thử Backend (`unit`, `auth`, `sprint3`)

## 1. Môi trường thực thi
- **Hệ điều hành:** macOS (MacBook Pro M1)
- **Node.js:** v22.23.5
- **Cơ sở dữ liệu:** PostgreSQL qua Docker Compose (`fulfillops_test`, cổng `5432`)
- **Backend:** NestJS chạy local trỏ vào `fulfillops_test` (cổng `3000`)

## 2. Tổng hợp kết quả chạy thực tế
| Suite | Lệnh thực thi | Kết quả | Thời gian | Bằng chứng log |
| :--- | :--- | :---: | :---: | :--- |
| Unit Test (11 file) | `npm run test:unit` | **80 / 80 PASS** | 922 ms | [unit-test-log.txt](minh-chung/unit-test-log.txt) |
| Auth Integration | `npm run test:auth:integration` | **3 / 3 PASS** | 1.30 s | [auth-integration-log.txt](minh-chung/auth-integration-log.txt) |
| Sprint 3 Integration | `npm run test:sprint3` | **42 / 42 PASS** | 22.28 s | [sprint3-integration-log.txt](minh-chung/sprint3-integration-log.txt) |

**Tổng cộng:** `125 / 125 PASS` (`0 fail`, `0 skipped`).

## 3. Cách tái hiện
1. Đảm bảo container `postgres` đang chạy và database `fulfillops_test` đã migrate + seed (`npm run prisma:migrate:deploy && npm run prisma:seed`).
2. Tạm dừng container `backend`, chạy bản build local trỏ `DATABASE_URL` vào `fulfillops_test`.
3. Chạy các lệnh test với biến môi trường `AUTH_TEST_BASE_URL=http://127.0.0.1:3000`, `AUTH_TEST_DATABASE_URL`, và `FULFILLOPS_TEST_ALLOW_WRITES=yes`.
