# Bằng chứng đối chiếu sau khi ghép PR #9

[Nhận việc](README.md) · [Trích kết quả đã loại thông tin riêng](minh-chung/doi-chieu.json) · [Đếm trường nhật ký](minh-chung/audit.json) · [CI GitHub](https://github.com/naclnacloh2o-blip/fulfillops/actions/runs/50577253783)

Mốc mã nguồn [d8889fe](https://github.com/naclnacloh2o-blip/fulfillops/tree/d8889feab624292869a56acdcfad4ab735f9bc15) gồm main 550fe91 và đầu #9 84cea3d. Node 26.0.0, PostgreSQL 16.14 tách biệt, Vite và Chromium. Các kịch bản kết hợp API thật, truy vấn DB và thao tác trình duyệt. Chỉ một số bước chạy trực tiếp trên giao diện. Dữ liệu đều là dữ liệu thử.

| Bộ kiểm | Quan sát |
|---|---|
| Kiểu dữ liệu, lint, build | Đạt |
| Hai lệnh kiểm thử của CI | Admin HTTP 6, backend unit 80, frontend API 4, frontend TS/React 39, tích hợp Sprint 3 42. Tổng 171 đạt, 0 bỏ qua. |
| Bài API hộp cảnh báo #9 | 1 đạt khi gọi riêng ngoài 171 bài |
| Bộ độc lập trước đây | 198/204 đạt. Hai phép cùng thử mã đơn. Sáu lần không đạt không phải sáu lỗi khác nhau. |
| Sai quyền hoặc thiếu phiên | 153/153 phản hồi đúng kỳ vọng trên ma trận đã thử. Chưa bao quát mọi trường của từng phản hồi hợp lệ. |
| Gây lỗi có kiểm soát | Các test chọn theo hành vi phát hiện 6/7 biến thể. Riêng lỗi hàng hoàn hỗn hợp lọt cả bộ 171 bài. Kiểm tra độc lập cho 94 thay vì 93. |
| Hiệu năng tại máy thử | Nhập 5.000 dòng qua API mất 3,343 giây. Kiểm tra đáp ứng 12 kho × 24 dòng có p95 là 9,0 ms trên 30 lượt. |
| Demo áo | 100 ban đầu, giao thành công 10, hỏng 1, mất 1. Kết thúc 88 thực tế, 0 giữ, 88 khả dụng ở bước 17. Một đơn thử giao bù riêng sau đó dùng thêm 3 áo. |

## Cách hiểu sáu phép không đạt

- [Mã đơn](lam-ngay/02-ma-don.md) có hai phép đo cùng điều kiện. Ở lượt đầu giá trị đã bị thay trước lúc đọc. Lượt thứ hai chủ động giữ yêu cầu, chứng minh trước là `qa-user-entered`, sau là `dh-20261220-002`. Dùng lượt thứ hai khi trình bày.
- [Bộ lọc đơn](CAN-THONG-NHAT.md#loc-don) và [số đang giữ trong lịch sử tồn kho](CAN-THONG-NHAT.md#ton-dang-giu) có một phép kiểm mỗi việc. Bằng chứng còn gồm danh sách tham số, dữ liệu API và nội dung màn hình. Không kết luận chỉ từ hai tên query thử nghiệm hoặc một chuỗi giao diện.
- [Kiểm tra nhật ký](CAN-THONG-NHAT.md#ly-do) phát hiện sáu bản ghi thiếu lý do trong một lần đếm. Hai lần cập nhật đều thuộc đơn đầu tiên.
- [CSV mẫu](lam-ngay/01-csv-mau.md) có một lần nhập thất bại. Đã chạy đối chứng riêng trên DB chỉ có dữ liệu seed.

Nhóm đã đối chiếu thêm [tiến độ đơn hàng](CAN-THONG-NHAT.md#tien-do) và [bộ lọc lịch sử tồn kho](CAN-THONG-NHAT.md#loc-ton-kho) với giao diện, API và mã nguồn. [Lỗi lưu CSV](CAN-THONG-NHAT.md#loi-luu-csv) và [bộ lọc thông báo](lam-ngay/04-thong-bao.md) được tái hiện riêng ngoài 204 phép. [Hàng hoàn](lam-ngay/03-hang-hoan.md) thuộc bộ thử lỗi giả lập. Không cộng dồn thành số ca nghiệp vụ thất bại.

## Cách kiểm lại

1. Lấy mốc trên hoặc ghi lại SHA mới. Dùng DB thử mới riêng cho mỗi nhóm ca. [Workflow](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/.github/workflows/ci.yml#L11-L63) ghi thứ tự cài, build, migrate, seed, khởi động API và giao diện. Chạy kiểm thử admin trên DB mới trước khi tạo quản trị viên khác.
2. Chạy `npm run test:admin:integration --workspace=@fulfillops/backend`, sau đó `npm run test:release`. Test bổ sung của #9 dùng `node --test backend/test/alert-inbox.integration.test.cjs` với cùng cấu hình DB thử.
3. Theo liên kết cho từng việc trong [bảng nhận việc](README.md). Với hành vi bất đồng bộ xem [cách tái hiện](TAI-HIEN.md). Dùng dữ liệu sạch cho CSV mẫu. Với nhật ký và hàng hoàn, so trạng thái DB ở đúng thời điểm, lưu ảnh hoặc số liệu đã loại thông tin nhạy cảm.
4. Nhánh này chia sẻ trích đoạn, hướng dẫn và số liệu của lượt kiểm. Hai lệnh CI không chạy bộ 204 phép độc lập. Docker ngoại tuyến chưa được thử ở mốc này. Chưa kết luận đủ 60/60 TC.

## Minh họa lỗi bộ lọc thông báo

**Trước khi cho phản hồi OPEN về**, màn hình đang lọc “Đã xử lý” và có 0 dòng.

![Bộ lọc đã xử lý với danh sách trống](minh-chung/loc-truoc.png)

**Sau khi phản hồi OPEN cũ về**, cùng bộ lọc hiện 3 dòng đang mở.

![Bộ lọc đã xử lý hiển thị nhầm các cảnh báo đang mở](minh-chung/loc-sau.png)
