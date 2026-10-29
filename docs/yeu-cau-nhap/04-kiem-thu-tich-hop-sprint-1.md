# Sprint 1 — Nhóm D: Kiểm thử và tích hợp

## Nguồn kế hoạch

- 1.11 Kiểm thử luồng và chuẩn bị trình bày — TV5.
- TV1–TV4 phối hợp sửa lỗi và hoàn thiện các phần liên quan.

## Mục tiêu

Xác minh các phần của Nhóm A–C chạy cùng nhau trong một hệ thống và chuẩn bị bản có thể trình bày vào cuối Sprint 1.

## Kịch bản kiểm thử tối thiểu

1. Đăng nhập bằng tài khoản hợp lệ và không hợp lệ.
2. Tạo hoặc xem sản phẩm và kho theo quyền đã chốt.
3. Xem tồn kho của sản phẩm tại từng kho.
4. Tạo đơn thủ công hợp lệ và mở lại đơn.
5. Thử tạo đơn với dữ liệu thiếu, mã sản phẩm sai hoặc số lượng không hợp lệ.
6. Nhập file CSV đúng mẫu.
7. Nhập file CSV có cấu trúc hoặc dữ liệu sai.
8. Kiểm tra khả năng đáp ứng của một đơn bằng dữ liệu tồn kho mẫu.

Danh sách này là khung ban đầu. Kết quả mong đợi của từng trường hợp chỉ được ghi sau khi các điểm cần quyết định trong spec A–C đã được TV1 chốt.

## Cách ghi nhận lỗi

Mỗi lỗi cần có:

1. Bước tái hiện.
2. Kết quả mong đợi theo spec.
3. Kết quả thực tế.
4. Dữ liệu và môi trường kiểm thử.
5. Ảnh hoặc log liên quan khi cần.
6. Nhóm chịu trách nhiệm xử lý.

## Điều kiện sẵn sàng trình bày

1. Có một phiên bản mã nguồn xác định trên Git và hướng dẫn chạy được cập nhật.
2. Database có migration và dữ liệu mẫu chạy được trên môi trường mới.
3. Các kịch bản chính đã được chạy lại sau khi sửa lỗi.
4. Lỗi còn lại được ghi rõ mức ảnh hưởng; lỗi chặn luồng demo phải được xử lý trước.
5. Nhóm thống nhất người thao tác, dữ liệu demo và thứ tự trình bày.

## Trách nhiệm

1. TV5 chủ trì kịch bản, ghi lỗi và kiểm tra lại.
2. TV1 điều phối tích hợp, quyết định ưu tiên sửa và chốt bản trình bày.
3. TV2 sửa phần giao diện chung; TV3 sửa nhóm B; TV4 sửa nhóm C.
4. Người sửa lỗi phải mô tả cách kiểm tra trong Pull Request để TV5 chạy lại.
