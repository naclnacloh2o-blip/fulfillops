# Hướng dẫn làm việc với hệ thống Điều phối thực hiện đơn hàng

- Bắt đầu ở [mục lục đặc tả](docs/specs/README.md). Tìm đúng [User Story](docs/specs/user-stories.md), sau đó đọc SPEC, quy tắc và hợp đồng API của phần cần sửa.
- Tra [ma trận truy vết](docs/specs/traceability-matrix.md) theo ID Story hoặc tiêu chí nghiệm thu để xác định mã nguồn, ca kiểm thử và bằng chứng liên quan. Xem [phân công thực tế của nhóm](docs/phan-cong.md) khi cần phối hợp.
- Với thay đổi hành vi, cập nhật yêu cầu và tiêu chí nghiệm thu liên quan trước khi sửa code. Giữ ID cũ để truy vết. Ghi kết quả chạy thực tế ở tài liệu kiểm thử.
- Dùng các lệnh kiểm tra ở [README](README.md#kiểm-tra-trước-khi-tạo-pull-request). Kiểm thử có ghi dữ liệu sử dụng PostgreSQL test riêng.
