# Cách làm việc với FulfillOps

## Bắt đầu

Đọc [README](../README.md) để chạy một frontend và một backend chung. Trước mỗi task, đọc OpenSpec của feature được giao; quy tắc còn thiếu phải hỏi TV1, không tự quyết định.

## Git và Pull Request

Trước khi bắt đầu task, bảo đảm không có thay đổi đang làm dở và tạo một branch từ `main` mới nhất:

```bash
git switch main
git pull --ff-only origin main
git switch -c feature/ten-cong-viec
```

Làm trong ứng dụng hiện có. Feature frontend đặt tại `frontend/src/features/`; module backend đặt tại `backend/src/modules/`. Không tạo thêm app, server, database hay API client riêng.

Khi hoàn thành phần được giao:

```bash
git status
git add duong-dan-file
git commit -m "Mô tả thay đổi"
git push -u origin feature/ten-cong-viec
```

Tạo Pull Request vào `main`, ghi việc đã làm, cách kiểm tra và ảnh hưởng tới API/database. Một thành viên khác review; TV1 review thay đổi phần chung. Khi có conflict, trao đổi với người liên quan, sửa nội dung, chạy kiểm tra lại rồi push.

## Sử dụng AI

Cung cấp OpenSpec của task, code hiện có và phạm vi được phép sửa. Yêu cầu AI dùng khung chung và báo các điểm chưa rõ. Người tạo PR phải đọc, hiểu và kiểm tra code; không đưa mật khẩu, token, `.env` thật hoặc dữ liệu cá nhân vào prompt hay Git.
