# Thiết kế FulfillOps

[Thiết kế hệ thống](../06-system-design.md) · [Đặc tả chức năng](../02-functional-specification.md) · [Hồ sơ Sprint 3](../README.md)

Bộ thiết kế gồm 28 sơ đồ, một ảnh tra cứu quyền của 25 ca sử dụng và 12 ảnh giao diện. Chọn tên hình để xem bản PNG hoặc chọn SVG để mở bản vector.

## Kiến trúc và triển khai

| Hình | Bản vector |
|---|---|
| [Thành phần hệ thống](kien-truc/01-thanh-phan.png) | [SVG](kien-truc/01-thanh-phan.svg) |
| [Triển khai Docker](kien-truc/02-trien-khai.png) | [SVG](kien-truc/02-trien-khai.svg) |

## Ca sử dụng

| Hình | Bản vector |
|---|---|
| [Tổng quan ba vai trò](use-case/00.png) | [SVG](use-case/00.svg) |
| [Tài khoản và đối tác](use-case/01.png) | [SVG](use-case/01.svg) |
| [Danh mục và tồn kho](use-case/02.png) | [SVG](use-case/02.svg) |
| [Tiếp nhận và theo dõi đơn](use-case/03.png) | [SVG](use-case/03.svg) |
| [Phân bổ và tác vụ kho](use-case/04.png) | [SVG](use-case/04.svg) |
| [Vận đơn và bàn giao](use-case/05.png) | [SVG](use-case/05.svg) |
| [Hàng hoàn và giao thiếu](use-case/06.png) | [SVG](use-case/06.svg) |
| [Bản tra cứu quyền của 25 UC](use-case/tra-cuu-25-uc.png) | — |

## Hoạt động

| Hình | Bản vector |
|---|---|
| [Luồng thực hiện đơn hàng](activity/00.png) | [SVG](activity/00.svg) |
| [Xác nhận đơn và giữ hàng](activity/01.png) | [SVG](activity/01.svg) |
| [Soạn hàng và bàn giao](activity/02.png) | [SVG](activity/02.svg) |
| [Đối soát và xử lý giao thiếu](activity/03.png) | [SVG](activity/03.svg) |

## Sơ đồ lớp

| Hình | Bản vector |
|---|---|
| [Lớp phân tích tổng quan](class/00-tong-quan.png) | [SVG](class/00-tong-quan.svg) |
| [Xác nhận đơn](class/01-xac-nhan.png) | [SVG](class/01-xac-nhan.svg) |
| [Bàn giao](class/02-ban-giao.png) | [SVG](class/02-ban-giao.svg) |
| [Đối soát](class/03-doi-soat.png) | [SVG](class/03-doi-soat.svg) |

## Trình tự

| Hình | Bản vector |
|---|---|
| [Xác nhận đơn và giữ tồn](sequence/01-xac-nhan.png) | [SVG](sequence/01-xac-nhan.svg) |
| [Bàn giao vận đơn](sequence/02-ban-giao.png) | [SVG](sequence/02-ban-giao.svg) |
| [Nhận và phân loại hàng hoàn](sequence/03-nhan-hoan.png) | [SVG](sequence/03-nhan-hoan.svg) |
| [Giao bù hoặc đóng thiếu](sequence/04-giao-bu-dong-thieu.png) | [SVG](sequence/04-giao-bu-dong-thieu.svg) |

## Trạng thái

| Hình | Bản vector |
|---|---|
| [Trạng thái nhiệm vụ kho](trang-thai/nhiem-vu-kho.png) | [SVG](trang-thai/nhiem-vu-kho.svg) |

## Thực thể và quan hệ

| Hình | Bản vector |
|---|---|
| [Dữ liệu nghiệp vụ tổng quan](erd/00-tong-quan.png) | [SVG](erd/00-tong-quan.svg) |
| [Đơn hàng và phân bổ](erd/01-don-hang.png) | [SVG](erd/01-don-hang.svg) |
| [Tồn kho và biến động](erd/02-ton-kho.png) | [SVG](erd/02-ton-kho.svg) |
| [Vận chuyển và kết quả giao](erd/03-van-chuyen.png) | [SVG](erd/03-van-chuyen.svg) |
| [Nhận hàng hoàn](erd/04-nhan-hoan.png) | [SVG](erd/04-nhan-hoan.svg) |
| [Nhân sự kho](erd/05-nhan-su-kho.png) | [SVG](erd/05-nhan-su-kho.svg) |

## Giao diện

| Hình | Bản vector |
|---|---|
| [Quản lý đối tác](giao-dien/admin14.png) | — |
| [Danh sách đơn hàng](giao-dien/coordinator01.png) | — |
| [Nhiệm vụ của nhân viên kho](giao-dien/warehouse01.png) | — |
| [Kiểm tra kho đủ hàng](giao-dien/kiem-tra-kho.png) | — |
| [Soạn hàng](giao-dien/soan-ao.png) | — |
| [Sẵn sàng bàn giao](giao-dien/sprint-3-ready.png) | — |
| [Ghi kết quả giao](giao-dien/giao-7.png) | — |
| [Nhận hàng hoàn bị hỏng](giao-dien/hoan-hong.png) | — |
| [Đối soát đơn đóng thiếu](giao-dien/doi-soat-c.png) | — |
| [Chi tiết nhận hoàn](giao-dien/doi-soat-d.png) | — |
| [Tạo lô giao bù](giao-dien/giao-bu.png) | — |
| [Kết thúc đơn giao thiếu](giao-dien/sprint-3-closed-short.png) | — |
