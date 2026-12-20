# Prompt nhận việc phần B

[Bảng nhận việc](README.md) · [Các bước tái hiện](CAN-THONG-NHAT.md) · [Kết quả kiểm](minh-chung/sau-pr16.json)

Nhánh `qa/doi-chieu-sprint-3` dùng để xem việc. Nếu đã có repo, lấy thông tin mới từ GitHub. Ví dụ dưới đây dùng `origin` trỏ đến `naclnacloh2o-blip/fulfillops`.

```bash
git status --short --branch
git fetch origin main qa/doi-chieu-sprint-3
git show origin/qa/doi-chieu-sprint-3:docs/kiem-chung/README.md
git show origin/qa/doi-chieu-sprint-3:docs/kiem-chung/CAN-THONG-NHAT.md
```

Việc chỉ cần đối chiếu thì gửi bảng đề xuất trước. Khi bắt đầu sửa, tạo nhánh từ `origin/main` mới nhất, ví dụ `git switch --no-track -c docs/doi-chieu-tc origin/main`. Giữ riêng thay đổi đang làm dở. Riêng lịch sử kho đã có [PR #11](https://github.com/naclnacloh2o-blip/fulfillops/pull/11), phối hợp với tác giả trước khi chỉnh sửa và tránh mở nhánh làm lại bộ lọc.

## Prompt dùng chung

```text
Tôi nhận <tên việc> trong phần B của FulfillOps Nhóm 14. Chỉ làm đúng mục đó.

1. Kiểm tra remote, trạng thái Git và phiên bản mới nhất. Đọc docs/kiem-chung/README.md và mục tương ứng trong CAN-THONG-NHAT.md bằng git show trên nhánh qa/doi-chieu-sprint-3. Mốc đối chứng là main a788df6. Riêng lịch sử kho xem thêm PR #11 tại 8942356 và kiểm lại nếu có commit mới.
2. Trước khi đọc code, ghi riêng yêu cầu, file và dòng, vai trò, dữ liệu đầu vào, thao tác, kết quả phải đạt. Khi tài liệu mâu thuẫn, chỉ ra hai chỗ và nêu ví dụ. Không tự đổi yêu cầu cho khớp code.
3. Đối chiếu test với điều kiện thực sự được kiểm. Tái hiện bằng dữ liệu thử riêng. Ghi rõ phần dùng trình duyệt, API thật, DB hay phản hồi giả lập. Kiểm cả tình huống sai và tác động ngoài ý muốn.
4. Nếu mục cần thống nhất, trả bảng câu hiện tại, căn cứ, phương án và cách kiểm lại để nhóm chốt. Không sửa file chung hay thay nghiệp vụ khi chưa chốt. Khi đã được giao sửa, dùng nhánh riêng từ main mới nhất hoặc phối hợp trên PR hiện có. Thay đổi tối thiểu, giữ nguyên mã TC và các sửa đổi của người khác.
5. Chạy cùng test trên bản trước và sau sửa. Báo tên việc, SHA, file, lệnh hoặc thao tác để bạn khác chạy lại, kỳ vọng, thực tế, ảnh hoặc log đã che dữ liệu riêng và phần chưa kiểm. Không tự commit, push, mở PR hoặc merge.
```

**Ví dụ báo kết quả**

> TC-037 · a788df6 · đổi kho sau bàn giao bị 409, tồn 90 và giữ 0 trước/sau, đúng một lần trừ kho. Đề xuất tách câu kỳ vọng trước và sau bàn giao. Kèm dòng tài liệu và kết quả truy vấn.
