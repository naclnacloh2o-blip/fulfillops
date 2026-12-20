# Prompt cho người nhận việc

Thay `<tên việc>` bằng tên đã nhắn trong nhóm. Nếu chia đôi phần Thông báo, ghi rõ “Thông báo – bộ lọc” hoặc “Thông báo – CI”.

| Việc ở [phần A](README.md) | Tên nhánh gợi ý | Phần cần xem |
|---|---|---|
| [CSV mẫu](lam-ngay/01-csv-mau.md) | `fix/csv-mau` | `docs/mau/order_import.csv` và danh mục trong `backend/prisma/seed-catalog.ts`. Thử lại bằng file lấy từ README. |
| [Mã đơn](lam-ngay/02-ma-don.md) | `fix/ma-don` | `OrdersPage.tsx` và `frontend/test/order-workflow-ui.test.tsx`. Cho gợi ý về muộn sau khi nhập. |
| [Hàng hoàn](lam-ngay/03-hang-hoan.md) | `test/hang-hoan` | `backend/test/reconciliation.integration.test.cjs`. Thêm test TC-054, giữ nguyên nghiệp vụ. |
| [Thông báo](lam-ngay/04-thong-bao.md) | `fix/thong-bao` | `NotificationsPage.tsx`, `frontend/test/notifications-ui.test.tsx` và [bài kiểm tra quyền API](lam-ngay/04-thong-bao.md#quyen-api). Nếu có người thứ hai phụ trách riêng CI, dùng `test/quyen-thong-bao` cho phần đó. |

```text
Tôi nhận <tên việc> của FulfillOps Nhóm 14. Chỉ xử lý phần tôi nhận.

Tìm remote của naclnacloh2o-blip/fulfillops. Lấy main và qa/doi-chieu-sprint-3. Đọc bảng qua git show <remote>/qa/doi-chieu-sprint-3:docs/kiem-chung/README.md. Theo liên kết đúng tên việc, chỉ đọc mục tương ứng và bằng chứng liên quan trong KET-QUA.md. Mốc đã kiểm là d8889fe. Nếu main đã đổi, kiểm lại trên phiên bản mới nhất.

1. Đọc yêu cầu trước khi xem cách cài đặt. Ghi file và dòng, vai trò, dữ liệu đầu vào, thao tác và kết quả phải đạt. Dùng tài liệu Sprint 3 và quyết định đã chốt. Riêng thông báo dùng SPEC-006 mục 24-A và TC-101-A. Ghi rõ mâu thuẫn để hỏi Khôi nếu có.
2. Kiểm tra git status. Nếu cần sửa, tạo nhánh cá nhân từ main mới nhất bằng git switch --no-track -c <tên-nhánh> <remote>/main. Dùng lại nhánh của mình nếu đã có. Tách bản làm việc nếu đang có thay đổi dở. Không lấy nhánh giao việc làm gốc, không ghi đè việc người khác.
3. Dùng DB thử riêng và dữ liệu giả. Tái hiện trước khi sửa. Với lỗi giao diện, kiểm trên trình duyệt và viết test chủ động điều khiển thứ tự phản hồi. Với CSV, thử cả mã hợp lệ và mã lạ trên dữ liệu sạch. Với hàng hoàn, chứng minh test mới phát hiện bản cố ý cộng sai trên bản sao riêng. Với CI, chứng minh bài kiểm tra thực sự được gọi.
4. Sửa tối thiểu, chạy lại cùng ca và một ca liên quan. Nếu bản hiện tại đã đúng và test đã bao phủ, chỉ gửi bằng chứng. Cập nhật hướng dẫn liên quan nếu cần. Không sửa đặc tả cho khớp code, không làm yếu test, thêm thư viện hay mở tính năng mới. Không tự commit, push, mở PR hoặc merge.
5. Trả lại tên việc, nhánh và SHA nền, file thay đổi, nguồn yêu cầu, cách dựng dữ liệu, lệnh hoặc thao tác để một bạn khác chạy lại, kỳ vọng, thực tế trước/sau, ảnh hoặc log và điều chưa kiểm. Nêu rõ dùng dữ liệu giả lập, API thật hay trình duyệt. Che bí mật và dữ liệu cá nhân.
```

**Ví dụ nhắn nhóm sau khi đã kiểm** — “CSV mẫu · [SHA] · DB mới đã seed, nhập file từ README · trước 422, sau 201 với 2 đơn nháp, 3 dòng, giữ 0 · [link bằng chứng] · [chỗ vướng nếu có]”.

Với phần B, chỉ làm bước đã được nhóm thống nhất. Khi rà tài liệu, gửi đề xuất và căn cứ trước khi sửa file chung. Với lịch sử tồn kho, kiểm tra [PR #11](https://github.com/naclnacloh2o-blip/fulfillops/pull/11) và phối hợp với tác giả. Phần C dùng cùng một phiên bản đã ghép để kiểm lại.
