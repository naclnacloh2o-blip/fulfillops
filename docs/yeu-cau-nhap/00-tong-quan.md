# Đặc tả tổng quan FulfillOps

## Mục đích

FulfillOps hỗ trợ doanh nghiệp phân phối hàng hóa có nhiều kho và nguồn lực giao vận. Hệ thống giúp người dùng tiếp nhận đơn, theo dõi hàng trong từng kho, đề xuất phương án xử lý và giám sát tiến độ.

Hệ thống hoạt động độc lập trong phạm vi đồ án. Người điều phối nhập và xác nhận đơn; các phương án do hệ thống đề xuất phải được con người phê duyệt.

## Người sử dụng

1. Người điều phối.
2. Nhân viên kho.
3. Tài xế.

Trong Sprint 1, luồng chính tập trung vào người điều phối và các chức năng nền tảng.

## Phạm vi theo kế hoạch Agile

1. Sprint 1 — 28/10/2026 đến 10/11/2026: nền tảng, tài khoản, sản phẩm, kho, tồn kho, đơn hàng, nhập CSV, kiểm tra khả năng đáp ứng và kiểm thử luồng.
2. Sprint 2 — 11/11/2026 đến 24/11/2026: phân bổ nhiều kho, giữ hàng, nhân viên kho và nhiệm vụ kho.
3. Sprint 3: tài xế, xe và chuyến giao; sẽ tinh chỉnh sau Sprint 2.
4. Sprint 4: giám sát, cảnh báo và điều phối lại; sẽ tinh chỉnh sau Sprint 3.

Chi tiết trong thư mục này tập trung vào Sprint 1. Việc thay đổi phạm vi phải được TV1 ghi nhận trong kế hoạch Agile và spec liên quan.

## Cách các nhóm liên kết

1. Nhóm A tạo nền tảng chung: quy tắc, dữ liệu, API, giao diện và tài khoản.
2. Nhóm B quản lý sản phẩm, kho và tồn kho. Nhóm này cung cấp mã sản phẩm, mã kho và số lượng tồn cho Nhóm C.
3. Nhóm C quản lý đơn hàng, nhập CSV và kiểm tra khả năng đáp ứng bằng dữ liệu của Nhóm B.
4. Nhóm D kiểm thử kịch bản chạy xuyên qua giao diện, API và database; lỗi được trả lại đúng nhóm phụ trách để sửa.

Tất cả nhóm làm trên một hệ thống, dùng một mô hình dữ liệu, một hợp đồng API và cùng repository. Nhóm chức năng không tạo ứng dụng hoặc database riêng.

## Nguyên tắc kỹ thuật chung

1. Frontend chỉ sử dụng dữ liệu qua API đã thống nhất; không tự định nghĩa một phiên bản dữ liệu khác.
2. Backend chịu trách nhiệm kiểm tra quyền, dữ liệu đầu vào và quy tắc nghiệp vụ.
3. Một database dùng chung chứa nhiều bảng liên kết; mỗi thay đổi cấu trúc phải có migration và được TV1 review.
4. `product_id`, `warehouse_id`, `order_id` và các mã dùng chung phải có cùng ý nghĩa ở mọi module.
5. Spec ghi yêu cầu và tiêu chí nghiệm thu; API contract và ERD ghi thiết kế kỹ thuật. Khi một phần thay đổi, các tài liệu liên quan phải được cập nhật trong cùng Pull Request hoặc trước khi merge.

## Điều kiện hoàn thành chung

Một đầu việc chỉ được coi là hoàn thành khi:

1. Kết quả đáp ứng tiêu chí trong spec đã được nhóm chốt.
2. Mã đã được đưa lên branch, tạo Pull Request và có người khác review.
3. Không đưa mật khẩu, token hoặc file môi trường thật lên Git.
4. Có hướng dẫn hoặc dữ liệu đủ để người khác chạy và kiểm tra.
5. Phần liên quan đã được tích hợp với hệ thống chung và TV5 có thể chạy lại kịch bản.

## Điểm cần chốt trong buổi họp đầu tiên

1. Công nghệ frontend, backend và database.
2. Trường dữ liệu bắt buộc của sản phẩm, kho, tồn kho và đơn hàng.
3. Ba vai trò có quyền làm gì trong Sprint 1.
4. Trạng thái ban đầu và vòng đời tối thiểu của đơn hàng.
5. Quy tắc kiểm tra khả năng đáp ứng: chỉ hiển thị hay chặn thao tác nào.
6. Mẫu CSV, cách báo lỗi và cách xử lý khi một số dòng không hợp lệ.
7. Kịch bản demo cuối Sprint 1.

Các mục trên chưa được suy diễn thành yêu cầu. Sau cuộc họp, TV1 cập nhật quyết định vào spec tương ứng.
