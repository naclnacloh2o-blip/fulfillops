# Prompt cho người nhận việc

Thay `<mã>` bằng phần mình đã nhận, ví dụ `A1` hoặc `B1, B2`. Nếu dùng bản sao không truy cập được nhánh tài liệu, dán thêm nội dung của mục tương ứng bên dưới prompt.

```text
Tôi nhận <mã> của FulfillOps Nhóm 14. Chỉ làm các việc đã nhận. Tạm dừng phát triển tính năng mới.

Tìm remote của naclnacloh2o-blip/fulfillops. Lấy main và qa/doi-chieu-sprint-3. Đọc bằng git show <remote>/qa/doi-chieu-sprint-3:docs/kiem-chung/README.md và file A.md đến G.md tương ứng chữ cái đầu của mã đã nhận, cùng KET-QUA.md. Không nhập nhánh tài liệu vào code. Đối chứng cũ là d8889feab624292869a56acdcfad4ab735f9bc15. Nếu main đã đổi, so phần liên quan và tái hiện trên SHA mới.

Kiểm tra git status. Tạo một nhánh cá nhân từ main mới nhất bằng git switch --no-track -c fix/<ten>-<ma> <remote>/main, tự điền tên, mã và remote. Nếu đã có nhánh đúng việc, dùng lại sau khi xác minh. Nếu có thay đổi dở dang ở nhánh khác, làm trên bản sao tách biệt. Không ghi đè việc người khác. Riêng B2 kiểm tra PR #11 trước, chỉ tác giả tiếp tục nhánh đó. Nếu không phải tác giả, gửi nhận xét và test cho người đang làm thay vì tạo bản triển khai song song.

Đầu tiên ghi căn cứ tài liệu Sprint 3 và các QD đã chốt. Với thông báo #9, dùng SPEC-006 mục 24-A và TC-101-A. Viết trước điều kiện, vai trò, dữ liệu, hành động và kết quả kỳ vọng cho ca hợp lệ và ca bị từ chối. Tách chỗ tài liệu mâu thuẫn để nhóm chốt. Không tự thay đổi yêu cầu theo code.

Dùng DB kiểm thử tách biệt, dữ liệu giả. Chứng minh sai lệch trên bản chưa sửa bằng test, ảnh, request/response hoặc dữ liệu trước/sau tùy nghiệp vụ. Nếu trình bày lỗi UI phải kiểm trên trình duyệt. Kiểm cả tác động ngoài ý muốn, tồn, log hoặc phiên liên quan. Không đưa bí mật, dữ liệu thật hay log thô vào Git.

Nếu có lỗi đã xác nhận, viết hoặc dùng test tái hiện thất bại đúng nguyên nhân, sửa tối thiểu, chạy lại ca đó và hồi quy. Nếu phần mềm đã đúng thì nộp bằng chứng. Nếu thiếu test thì bổ sung test có assertion rõ và xác nhận nó được runner gọi. Nếu chỉ có mâu thuẫn tài liệu, đề xuất câu sửa và dẫn căn cứ. Không tự đổi nghiệp vụ, làm yếu test, thêm thư viện hay thiết kế lại hệ thống. Không tự commit, push, mở PR hoặc merge.

Cuối cùng gửi tôi mã việc, SHA nền và diff, nguồn yêu cầu theo file/dòng, cách dựng dữ liệu sạch, lệnh hoặc thao tác chạy lại, kỳ vọng, thực tế trước/sau, đường dẫn bằng chứng, file thay đổi và giới hạn. Ghi rõ mock, API thật hay trình duyệt. Đưa hướng dẫn 60 giây để một bạn khác tự kiểm lại. Không xác nhận thay người chưa kiểm.
```

## Mẫu gửi nhóm

```text
Mã việc / người nhận / nhánh / SHA đã chạy
Căn cứ trong tài liệu và kết quả phải đạt
Chuẩn bị dữ liệu và cách tái hiện
Quan sát trước sửa → sau sửa
Test nào bắt được sai lệch và test nào đã chạy qua CI
Ảnh hoặc log đã che dữ liệu nhạy cảm
Người kiểm tra chéo và kết quả thực tế nếu có
Còn vướng / cần nhóm quyết định
```
