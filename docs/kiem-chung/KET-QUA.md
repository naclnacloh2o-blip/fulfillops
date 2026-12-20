# Bằng chứng đối chiếu sau khi ghép PR #9

> [Bảng nhận việc](README.md) chia theo thứ tự A → B → C. Các mã trong minh chứng dùng để tra cứu dữ liệu của lần kiểm trước.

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

- A1 có hai phép đo cùng điều kiện. Ở lượt đầu giá trị đã bị thay trước lúc đọc. Lượt thứ hai chủ động giữ yêu cầu, chứng minh trước là `qa-user-entered`, sau là `dh-20261220-002`. Dùng lượt thứ hai khi trình bày.
- A3 và B1 có một phép kiểm mỗi việc. Bằng chứng còn gồm danh sách tham số, dữ liệu API và nội dung màn hình. Không kết luận chỉ từ hai tên query thử nghiệm hoặc một chuỗi giao diện.
- C1 có một phép đếm thiếu lý do trên sáu bản ghi. Hai lần cập nhật đều thuộc đơn đầu tiên.
- D1 có một phép nhập CSV mẫu. Đã chạy đối chứng riêng trên DB chỉ có dữ liệu seed.

A2, B2 được đối chiếu thêm với UI, API và mã nguồn. D2 và F6 được tái hiện riêng ngoài 204 phép. E1 thuộc bộ thử lỗi giả lập. Không cộng dồn thành số ca nghiệp vụ thất bại.

## Cách kiểm lại

1. Lấy mốc trên hoặc ghi lại SHA mới. Dùng DB thử mới riêng cho mỗi nhóm ca. [Workflow](https://github.com/naclnacloh2o-blip/fulfillops/blob/d8889feab624292869a56acdcfad4ab735f9bc15/.github/workflows/ci.yml#L11-L63) ghi thứ tự cài, build, migrate, seed, khởi động API và giao diện. Chạy kiểm thử admin trên DB mới trước khi tạo quản trị viên khác.
2. Chạy `npm run test:admin:integration --workspace=@fulfillops/backend`, sau đó `npm run test:release`. Test bổ sung của #9 dùng `node --test backend/test/alert-inbox.integration.test.cjs` với cùng cấu hình DB thử.
3. Theo liên kết cho từng việc trong [bảng nhận việc](README.md). Với hành vi bất đồng bộ xem [cách tái hiện](TAI-HIEN.md). Dùng dữ liệu sạch cho D1. Với C1 và E1, so trạng thái DB ở đúng thời điểm, lưu ảnh hoặc số liệu đã loại thông tin nhạy cảm.
4. Nhánh này chia sẻ trích đoạn, hướng dẫn và số liệu của lượt kiểm. Hai lệnh CI không chạy bộ 204 phép độc lập. Docker ngoại tuyến chưa được thử ở mốc này. Chưa kết luận đủ 60/60 TC.

## Minh họa F6

**Trước khi cho phản hồi OPEN về**, màn hình đang lọc “Đã xử lý” và có 0 dòng.

![Bộ lọc đã xử lý với danh sách trống](minh-chung/loc-truoc.png)

**Sau khi phản hồi OPEN cũ về**, cùng bộ lọc hiện 3 dòng đang mở.

![Bộ lọc đã xử lý hiển thị nhầm các cảnh báo đang mở](minh-chung/loc-sau.png)
