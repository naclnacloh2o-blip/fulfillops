# Cách làm việc với hệ thống Điều phối thực hiện đơn hàng

## Bắt đầu

1. Đọc [README](../README.md) và chạy khung chung bằng Docker hoặc phương án Node/PostgreSQL local.
2. Mở [phân công](phan-cong.md) để xác định feature, đầu vào, đầu ra, phụ thuộc và tiêu chí hoàn thành.
3. Đọc [nghiệp vụ](nghiep-vu-sprint-1.md), [thiết kế dữ liệu/API](thiet-ke-du-lieu-api.md), [kiểm thử](kiem-thu-sprint-1.md) và OpenSpec liên quan.
4. Đối chiếu code hiện có trước khi sửa. Tài liệu mô tả mục tiêu không có nghĩa feature đã được triển khai.

Frontend, backend, Prisma và database thuộc cùng một hệ thống. Clone toàn bộ repository nhưng chỉ sửa các file cần cho task. Không tạo React app, NestJS server, `package.json`, API client, Prisma schema hoặc database riêng cho feature.

## Git và Pull Request

Trước khi bắt đầu task, bảo đảm các thay đổi đang làm dở đã được xử lý an toàn. Cập nhật `main`, rồi tạo branch có tên mô tả công việc:

```bash
git switch main
git pull --ff-only origin main
git switch -c feature/ten-cong-viec
```

Branch chỉ là một nhánh lịch sử của cùng repository; nó không tạo ứng dụng hay database mới. Một feature có thể cần nhiều PR nhỏ, và một PR có thể chứa phần frontend/backend/database gắn chặt với cùng thay đổi. Chia PR theo khả năng review và tích hợp, không ép quan hệ feature–branch–PR luôn là 1–1.

Feature frontend đặt tại `frontend/src/features/`; module backend đặt tại `backend/src/modules/`. Khi nhiều người cần sửa `AppModule`, shell/routing, Prisma schema hoặc file chung, trao đổi trước, cập nhật branch từ `main` và để TV1 điều phối thứ tự merge. Không tự đổi API/schema để giải conflict.

Khi hoàn thành phần được giao:

```bash
git status
git add duong-dan-file
git commit -m "Mô tả thay đổi"
git push -u origin feature/ten-cong-viec
```

Tạo Pull Request vào `main` và ghi:

- mục đích, WBS và OpenSpec liên quan;
- phần frontend/backend/database đã thay đổi;
- cách chạy và bằng chứng kiểm tra;
- ảnh hưởng tới API, schema, migration hoặc file chung;
- phần còn thiếu, giới hạn hoặc phụ thuộc chưa tích hợp.

Một thành viên khác review; TV1 review các thay đổi phần chung và quyết định thứ tự tích hợp. Khi có conflict, trao đổi với người liên quan, sửa nội dung và chạy kiểm tra lại. Hiện repository chưa có bằng chứng CI hoặc branch protection tự động chặn, nên review/merge là quy ước nhóm phải chủ động thực hiện.

## OpenSpec và thay đổi contract

OpenSpec mô tả hành vi quan sát được, acceptance scenarios, thiết kế tích hợp và task của feature. Thành viên triển khai theo change được giao trong `openspec/changes/`; không sửa spec chỉ để làm cho code hiện tại có vẻ đúng.

Nếu phát hiện nghiệp vụ, quyền, API, schema hoặc tiêu chí còn thiếu/sai, báo TV1 và những người phụ thuộc. Quyết định được cập nhật vào tài liệu chính thức và OpenSpec trước hoặc trong cùng PR phù hợp; các consumer liên quan phải review. Không âm thầm thay đổi contract trong code.

## Chạy và kiểm tra

- Dùng hướng dẫn Docker trong [README](../README.md) để giảm khác biệt giữa Mac và Windows. Docker là môi trường phát triển, không phải production.
- Chạy `npm run check` và `npm run build` trước PR. Đây mới là typecheck/build; chưa thay thế kiểm thử nghiệp vụ.
- Dùng dữ liệu hư cấu. Mock có thể giúp làm song song, nhưng chỉ được coi là tích hợp khi frontend gọi API thật, backend kiểm tra quyền/validation và PostgreSQL dùng migration chung.
- Không chạy reset, xóa volume hoặc lệnh làm mất dữ liệu nếu chưa xác định rõ đây là database local có thể xóa.

## Sử dụng AI

Cung cấp cho AI OpenSpec, tài liệu chính thức, code hiện có, phạm vi file được sửa và tiêu chí kiểm tra. Yêu cầu AI mở rộng khung chung, không tự tạo project/database hoặc tự đổi contract.

Người tạo PR chịu trách nhiệm đọc, hiểu và kiểm tra toàn bộ code do AI hỗ trợ. Không đưa mật khẩu, token, cookie, secret, `.env` thật hoặc dữ liệu cá nhân vào prompt, code, seed, CSV mẫu hay Git. Nếu AI phát hiện mâu thuẫn, dừng phần phụ thuộc và báo TV1; không coi câu trả lời của AI là quyết định dự án.
