# Sprint 3 – Carrier giả lập

> Phương án phân công và đối tác đã thử nghiệm. Phân công hiện hành ghi tại [kế hoạch ba sprint](../phan-cong.md).

Mục tiêu là theo dõi từng lô đã xuất từ lúc tạo vận đơn đến khi bàn giao, giao xong hoặc đối soát hàng trả. Lấy `main` làm nền tích hợp. [Bản Carrier chạy được](https://github.com/naclnacloh2o-blip/fulfillops/tree/refactor/carrier-demo) và [đặc tả tham khảo](https://github.com/naclnacloh2o-blip/fulfillops/blob/refactor/carrier-demo/docs/specs/SPEC-007-carrier-demo.md) dùng để tra luồng.

| Người | Use case tự triển khai | Ca phải chạy được | Đầu ra cho checklist |
| --- | --- | --- | --- |
| TV1 · Nguyễn Minh Khôi | UC-031 · Quản lý tài khoản và phân quyền | Tạo Admin đầu tiên, cấp và tra tài khoản, khóa/mở hoặc đổi vai trò. Khóa hoặc đổi vai trò làm phiên cũ hết quyền. Hệ thống từ chối khóa hoặc hạ quyền Admin hoạt động cuối cùng. | Ma trận quyền và kết quả kiểm thử TC-103–107. |
| TV3 · Vũ Đức Tùng | UC-032 · Quản lý danh mục đối tác | Tạo và sửa đối tác, đặt giới hạn theo ngày, ngừng hoạt động. Đối tác đã tắt không nhận lô mới. | Bổ sung phần đối tác vào ERD theo schema đã chốt. |
| TV8 · Trần Ngọc Tuấn | UC-033/034 · Tạo vận đơn nháp và bàn giao | Lô đã xuất có tối đa một nháp hợp lệ. Quy tắc đã chốt cho UC-034 là chỉ xác nhận bàn giao khi số lượng thực nhận của từng dòng khớp phiếu xuất. Có chênh lệch thì vận đơn vẫn là nháp và lô còn ở điểm xuất. | Vẽ một sơ đồ trình tự cho luồng tạo nháp và bàn giao. |
| TV5 · Lương Tuấn Anh | UC-035 · Ghi kết quả giao giả lập | Tạo kết quả đủ, một phần hoặc thất bại theo từng dòng sau bàn giao. Gửi lại cùng yêu cầu trả kết quả cũ. | Ghi dữ liệu mẫu và kết quả chạy ba ca giao đủ, giao một phần và giao thất bại. |
| TV7 · Trần Ngọc Giao | UC-041 · Xác nhận thực nhận hàng hoàn | Kho gốc đối soát số đã nhận. Chỉ lượng đủ điều kiện cộng tồn, mỗi lượng được ghi đúng một lần. | Chụp màn hình phiếu nhận hàng hoàn kèm số tồn trước và sau. |
| TV6 · Phan Trung Kiên | UC-042 · Giao lại hoặc đóng đơn thiếu | Duyệt lô giao lại từ lượng đủ điều kiện. Lượt chỉ tính khi xuất. Đóng thiếu cần đối soát và chứng cứ. | Bổ sung dòng truy vết UC-042 → tiêu chí nghiệm thu → ca kiểm thử. |

TV1 chốt quy tắc và tích hợp. Thành viên đề xuất các trường dữ liệu họ cần để TV1 gom thay đổi schema và migration chung. TV2 phụ trách giao diện dùng chung. TV4 bàn giao CSV và phối hợp phần tiến độ đơn.

**Ranh giới UC-031/032.** Khôi phụ trách tài khoản, vai trò và phiên. Tùng dùng quyền Admin do UC-031 cung cấp để quản lý đối tác, trạng thái và hạn mức. Điều phối viên phụ trách gán kho và chuyển nhiệm vụ cho nhân viên cùng kho khi cần. [Tiêu chí UC-031](https://github.com/naclnacloh2o-blip/fulfillops/blob/76a3fa0d76eae70b0ed35e4d8af28c07f2bbcffb/docs/specs/SPEC-007-carrier-demo.md#L64-L69)

## Làm song song

- Tùng bắt đầu phần danh mục, form và test riêng với phiên Admin giả lập trong test. Khi ghép thật, backend chỉ cho phiên `ADMIN` gọi `/api/admin/carriers`. Có thể ghép vai trò và kiểm quyền trước khi màn quản lý tài khoản hoàn tất. [Ma trận quyền API](https://github.com/naclnacloh2o-blip/fulfillops/blob/76a3fa0d76eae70b0ed35e4d8af28c07f2bbcffb/docs/specs/SPEC-007-api-contract.md#L24-L34)
- Tuấn thử với lô đã xuất và một đối tác còn chỗ. Tuấn Anh thử với một vận đơn đã bàn giao và các dòng hàng thực nhận.
- Giao thử với kết quả giao thiếu hoặc thất bại và số lượng còn ngoài kho. Kiên thử với phiếu thực nhận đủ điều kiện và đơn còn thiếu. Quý dùng kết quả giao theo dòng để đối chiếu số đã giao và còn thiếu.

## Các use case rà chung

| Use case | Đầu mối rà và việc cần chốt |
| --- | --- |
| UC-036 · Ngoại lệ | Tuấn và Giao rà riêng nhánh **thu hồi trước bàn giao**. Tuấn phụ trách yêu cầu, Giao phụ trách xác nhận ở kho. Khôi chốt nhánh này có vào bản nộp hay không. |
| UC-037 · Chuyển dữ liệu cũ | Khôi xác định có cần nâng cấp DB cũ. Buổi thử chung dùng DB demo riêng, tạo mới. |
| UC-038 · Sức chứa đối tác | Tùng phụ trách cấu hình hạn mức, Tuấn phụ trách giữ và trả chỗ theo vận đơn. Cùng rà một ca tạo nháp, hủy nháp và tranh chỗ cuối theo quy tắc tham khảo. |
| UC-039 · Hai thời hạn | Tuấn rà hạn bàn giao, Quý rà hạn giao đủ của đơn. Khôi xác nhận quy tắc cho ca trễ giờ trong cùng ngày. |
| UC-040 · Tiến độ đơn | Quý rà cách tính đã giao và còn thiếu theo từng dòng. Tuấn Anh cung cấp dữ liệu kết quả cho ca đơn hai kho. |
| UC-042 · Đóng thiếu | Kiên rà luồng, Quý phối hợp phần Orders ghi kết quả. Khôi chốt chứng cứ đủ để kết thúc đơn có hàng không thể thu hồi. |

Các mục cần Khôi chốt vẫn mở. Người phụ trách rà tiêu chí và làm phần có quy tắc rõ từ bây giờ. [Ma trận Use Case và Test Case](https://github.com/naclnacloh2o-blip/fulfillops/blob/refactor/carrier-demo/docs/specs/carrier-demo-traceability.md#L7-L20)

## Trước khi code

1. Rà từng use case được giao theo tác nhân, điều kiện bắt đầu, luồng chính, ngoại lệ và kết quả cuối. Nếu vướng logic, ghi một tình huống cụ thể cùng câu hỏi để TV1 chốt.
2. Đề xuất tiêu chí nghiệm thu theo mẫu **Cho trước → Khi → Thì**. Có ít nhất một ca thành công và một ca lỗi hoặc bị chặn cho mỗi use case. Phần **Thì** cần nêu kết quả có thể kiểm tra.

## Khi bàn giao

Mở nhánh từ `main`, tự triển khai, viết test theo tiêu chí đã chốt và mở PR. Trong PR ghi mã use case, kết quả chạy thực tế và link đầu ra trong cột checklist để tổng hợp đóng góp.

Dùng dữ liệu thử ở đầu vào của use case để bắt đầu song song. Ghép theo thứ tự quyền Admin → danh mục → vận đơn và bàn giao → kết quả → thực nhận → giao lại hoặc đóng thiếu.
