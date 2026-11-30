# Yêu cầu Phi chức năng Sprint 1

- **Document ID:** `NFR-CATALOG-S1-001`
- **Version:** `3.0`
- **Status:** Canonical

Các ngưỡng dưới đây là **mục tiêu kiểm chứng cục bộ cho đồ án**, không phải tuyên bố SLA production. Kết quả chỉ được công nhận khi có môi trường, lệnh và log chạy thực tế trong báo cáo kiểm thử.

| ID | Thuộc tính | Tiêu chí đo được | Cách kiểm chứng |
|---|---|---|---|
| `NFR-001` | Bảo mật bí mật | Không response/log nào chứa password, raw session token, cookie, CSRF secret hoặc DB password | Test negative + rà log trong test run |
| `NFR-002` | Chống enumeration/timing | Login sai user và sai password cùng `401 INVALID_CREDENTIALS`; cả hai đi qua phép `scrypt` tương đương | Integration test và kiểm tra nhánh code |
| `NFR-003` | Session/CSRF | Token chỉ lưu SHA-256; session cookie `HttpOnly`, CSRF cookie cố ý đọc được bởi client; cả hai `SameSite=Lax`, `Path=/`; production dùng tiền tố `__Host-` và cờ `Secure`; chữ ký so sánh constant-time | Integration/config test |
| `NFR-004` | Toàn vẹn giao dịch | Mọi mutation nhiều bảng và CSV import là all-or-nothing; lỗi không để lại order/item/audit/movement mồ côi | Integration test và hậu điều kiện DB |
| `NFR-005` | Đồng thời | Ghi tồn stale version và sửa đơn stale version trả `409 CONCURRENT_UPDATE`; chỉ một mutation thắng | Hai transaction/client độc lập + kiểm tra DB |
| `NFR-006` | Hiệu năng demo | Trên PostgreSQL 16 cục bộ, warm run: import CSV 5.000 logical records hoàn tất ≤ 30 giây; availability p95 ≤ 5 giây trên fixture đại diện qua 30 request tuần tự | Ghi phép đo hiệu năng riêng trong output của TC-038, kèm fixture và môi trường |
| `NFR-007` | Giới hạn tài nguyên | CSV tối đa 5 MiB/5.000 logical records; lỗi validation/duplicate trả tối đa 100 mục và `has_more_errors` chính xác | Boundary/integration test |
| `NFR-008` | Khả dụng chẩn đoán | Health trả trong ≤ 1 giây khi DB dùng được. DB không truy cập được trả `503 DATABASE_UNAVAILABLE` trong ≤ 4 giây với cấu hình timeout local, không lộ secret | Integration test với DB healthy/unavailable |
| `NFR-009` | Khả năng truy vết | 100% AC Sprint 1 có ít nhất một TC; mỗi TC chỉ rõ AC và implementation; mutation nghiệp vụ có actor/audit hoặc movement theo contract | Kiểm tra RTM hai chiều + DB assertions |
| `NFR-010` | Chất lượng build | OpenSpec strict validation, backend typecheck/lint/test/build và frontend lint/test/build đều exit code 0 trên phiên bản mã nguồn báo cáo | CI/local verification log |
| `NFR-011` | Khả năng dùng | UI mutation hiển thị lỗi trường/nghiệp vụ; CSV cho tải/chọn file, hiển thị tối đa 100 lỗi và điều hướng tới batch vừa tạo | Frontend component/E2E test |
| `NFR-012` | Di trú an toàn | Migration additive, idempotent trong chuỗi migration; không bịa nguồn/actor; số dư cũ không movement được mở sổ, số dư seed mới dùng `INIT` | Migration test trên DB fixture legacy + truy vấn hậu điều kiện |
| `NFR-013` | Nhất quán thời gian | Kết nối ứng dụng đặt PostgreSQL session timezone `UTC`; timestamp DB/API bảo toàn cùng instant; phiên hết hạn đúng 8 giờ | So sánh epoch DB với ISO API trong integration test; không tự viết lại dữ liệu lịch sử |

## Điều kiện công nhận

- Đạt ngưỡng chức năng không tự động chứng minh đạt NFR; phải có phép đo hoặc assertion đúng loại.
- Kết quả benchmark phụ thuộc môi trường và phải ghi commit, Node/PostgreSQL, cấu hình máy, lệnh, số lần chạy.
- Nếu môi trường không cho chạy một phép đo, trạng thái là `UNVERIFIED`, không suy ra `PASS` từ code hay tài liệu.


## Mở rộng Sprint 2–4

| ID | Thuộc tính | Điều kiện đo | Bằng chứng |
| --- | --- | --- | --- |
| NFR-014 | Tính nguyên tử khi cạnh tranh | Trên PostgreSQL với hai kết nối thật, hai lệnh tranh một số dư, một lô hoặc một tài nguyên chỉ một lệnh có thể thay đổi dữ liệu. Lỗi ở ghi ledger/result giữ số dư và dữ liệu nguồn trước lệnh | TC-041/042/044/048/067/075/091/095 |
| NFR-015 | Tính tái lập của gợi ý | Cùng tập dữ liệu và input sinh cùng candidate/rank/component/tie-break qua hai lần chạy. Không phụ thuộc dịch vụ ngoài | TC-086/087/088 |
| NFR-016 | Đối soát dashboard | Mọi metric có cửa sổ UTC nửa mở và nguồn xem lại. Tỷ lệ mẫu số 0 biểu diễn null | TC-097/098 |
