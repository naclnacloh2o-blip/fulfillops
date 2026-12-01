# Danh mục Vấn đề Nghiệp vụ & Phân tích Quan hệ (Business Problems)

[BP-014/015 cho mô hình thuê ngoài](carrier-demo.md#bài-toán-mục-tiêu-và-nguồn-yêu-cầu).

- **Document ID:** `BIZ-PROB-001`
- **Version:** `3.0`
- **Status:** Baseline Sprint 1

## 1. Danh mục Business Problems (`BP-001` .. `BP-006`)

| ID | Tên vấn đề | Mô tả hiện trạng & tác hại nghiệp vụ | Mục tiêu liên quan |
| :--- | :--- | :--- | :--- |
| `BP-001` | **Dữ liệu tồn kho rời rạc, khó đối soát và không phân biệt `0` với chưa khai báo** | Khi tồn kho quản lý rời rạc hoặc ghi đè không có sổ cái và khóa phiên bản, hai người cập nhật song song làm mất dữ liệu (Lost Update), đồng thời hệ thống nhầm lẫn giữa "đã kiểm kê hết hàng (`0`)" với "chưa có dữ liệu tồn (`UNKNOWN`)", khiến điều phối viên không truy được nguyên nhân lệch kho. | `BO-01`, `BO-02`, `BO-04` |
| `BP-002` | **Đơn hàng thiếu kiểm soát tính hợp lệ, trùng mã/sản phẩm và sai lệch dữ liệu lịch sử khi danh mục đổi** | Nhập đơn thủ công hoặc Excel rời rạc dễ trùng mã đơn, lặp dòng SKU, dùng sản phẩm đã ngừng bán. Nếu đơn cũ tham chiếu trực tiếp giá hiện hành trong catalog, mỗi lần đổi giá/tên sản phẩm sẽ làm sai lệch tổng tiền và hóa đơn cũ. | `BO-01`, `BO-04` |
| `BP-003` | **Nhập đơn hàng loạt từ CSV dễ phát sinh dữ liệu hỏng một phần và không truy được theo lô** | Khi nhập hàng nghìn dòng đơn từ file CSV, nếu dữ liệu có dòng mâu thuẫn địa chỉ, thiếu SKU hoặc lỗi DB giữa chừng mà hệ thống vẫn lưu một phần thì điều phối viên không biết đơn nào đã vào, đơn nào chưa; và nếu tải nhầm file thì không có mã lô để khoanh vùng xử lý. | `BO-01`, `BO-04` |
| `BP-004` | **Khó đánh giá nhanh từng kho có đủ hàng đáp ứng toàn bộ đơn hay không** | Đơn gồm nhiều mặt hàng phân bố tại nhiều kho; điều phối viên và nhân viên kho phải tự dò thủ công từng SKU tại từng kho dẫn đến chậm trễ và bỏ sót các dòng chưa rõ tồn. | `BO-02` |
| `BP-005` | **Rò rỉ dữ liệu thương mại nhạy cảm và thiếu kiểm soát quyền ở tầng máy chủ** | Nếu chỉ ẩn nút trên giao diện mà không giới hạn projection dữ liệu và phân quyền ở backend, nhân viên kho hoặc tài xế có thể truy cập trực tiếp API để xem thông tin người nhận, địa chỉ giao, giá bán hoặc tự ý sửa tồn kho/đơn hàng. | `BO-03` |
| `BP-006` | **Thiếu khả năng truy vết người thực hiện, trạng thái đơn và xung đột đồng thời khi vận hành thật** | Khi nhiều người cùng xác nhận/sửa/hủy đơn đã `CONFIRMED`, không có khóa giao dịch và nhật ký `AuditLog` dẫn đến xác nhận kép, sửa đơn đã hủy, mất dấu ai sửa/hủy và tại sao hủy; đồng thời xóa cứng bản ghi làm gãy toàn vẹn lịch sử. | `BO-04`, `BO-05` |

## 2. Phân tích mối quan hệ giữa các Business Problems (Nguyên nhân – Hệ quả)

Các vấn đề trên **không độc lập** mà tạo thành chuỗi nhân–quả:

```mermaid
flowchart TD
    BP001["BP-001: Tồn kho không chính xác / thiếu đối soát"] --> BP004["BP-004: Đánh giá khả năng đáp ứng kho sai lệch"]
    BP002["BP-002: Dữ liệu đơn & snapshot thiếu chuẩn hóa"] --> BP004
    BP002 --> BP003["BP-003: Nhập CSV lỗi một phần / thiếu mã lô"]
    BP005["BP-005: Phân quyền & bảo vệ API yếu"] --> BP001
    BP005 --> BP006["BP-006: Thiếu truy vết & xung đột đồng thời"]
    BP006 --> BP001
    BP006 --> BP002
```

| Quan hệ | Bản chất | Hàm ý thiết kế hệ thống |
| :--- | :--- | :--- |
| `BP-005` → `BP-001`, `BP-006` | Thiếu xác thực/RBAC backend làm sai lệch tồn kho và không xác định được `actor_id` ghi nhận lịch sử. | Phải khóa `SPEC-001` (Auth/RBAC/CSRF) làm nền tảng toàn cục trước mọi API nghiệp vụ. |
| `BP-001` + `BP-002` → `BP-004` | Nếu dữ liệu sản phẩm/đơn không nhất quán và tồn kho trộn lẫn `0` với chưa khai báo, mọi kết quả kiểm tra đáp ứng đều vô nghĩa. | Giải quyết gốc bằng tách `UNKNOWN` vs `0` (`BR-005`), chụp snapshot (`BR-009`), và khóa đồng thời (`BR-013`). |
| `BP-002` ↔ `BP-003` | Nhập CSV bản chất dùng chung cùng quy tắc toàn vẹn với tạo đơn thủ công, chỉ bổ sung lớp đọc file, gom nhóm và nguyên tử theo lô. | Dùng chung validator/domain rules (`BR-002`, `BR-004`, `BR-009`, `BR-011`) và gắn `import_batch_id` thay vì viết hai bộ luật mâu thuẫn. |
| `BP-006` → `BP-001`, `BP-002` | Không có sổ cái `InventoryMovement`, `AuditLog` và `version` thì dù CRUD chạy đúng vẫn không sống được khi đối soát thực tế. | Bổ sung các trường `updated_by`, `confirmed_by`, `cancelled_by`, `cancel_reason`, `source`, `import_batch_id`, `version`, cùng bảng `inventory_movements` và `audit_logs` ngay ở tầng DB. |
