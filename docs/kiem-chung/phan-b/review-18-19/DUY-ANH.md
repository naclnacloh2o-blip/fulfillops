# Duy Anh · Sửa tiếp PR #19

Hãy trực tiếp xử lý nhận xét của PR #19 trong repo https://github.com/naclnacloh2o-blip/fulfillops. Tôi là người phụ trách nhánh `fix/hoan-tat-phan-b`. Giữ nguyên các commit gốc, chỉ thêm commit mới do chính tôi thực hiện và kiểm tra trên máy của tôi. Không mạo danh, không đổi Git identity, không dùng --author, amend, squash, rebase hoặc force push. Không mở PR mới, tự merge PR hay đẩy lên nhánh đích.

## Lấy đúng phiên bản

Kiểm tra URL fetch và mọi URL push của origin đều thuộc repo trên, SSH hoặc HTTPS. Kiểm tra GitHub đang dùng tài khoản `dyaz1011`, tên và email Git thuộc người làm. Nếu không xác minh được thì chỉ kiểm tra và chuẩn bị thay đổi cục bộ, dừng trước commit hoặc push. Xác nhận [PR #19](https://github.com/naclnacloh2o-blip/fulfillops/pull/19) vẫn mở đúng head `fix/hoan-tat-phan-b` và base `main`. Dùng bản sao sạch riêng, giữ nguyên việc dở. Chạy trong Bash ở gốc repo. Dừng khi lệnh kiểm tra thất bại.

```bash
set -euo pipefail
branch=fix/hoan-tat-phan-b
base=main
old=c41352f0570a16e32d027117ae214463591d52d6
git fetch origin "refs/heads/$branch:refs/remotes/origin/$branch" "refs/heads/$base:refs/remotes/origin/$base"
git fetch origin refs/heads/qa/doi-chieu-sprint-3:refs/remotes/origin/qa/doi-chieu-sprint-3
start=$(git rev-parse "origin/$branch")
git merge-base --is-ancestor "$old" "$start"
work=$(mktemp -d)
git worktree add --detach "$work/pr" "$start"
mkdir "$work/kit"
git archive origin/qa/doi-chieu-sprint-3:docs/kiem-chung/phan-b/review-18-19 | tar -xf - -C "$work/kit"
cd "$work/pr"
git switch -c "review-19-$(basename "$work")"
git log --oneline "$old..HEAD"
```

Đọc `$work/kit/README.md` và `minh-chung.txt`. Nếu có commit mới hơn mốc trên thì kiểm tra lại và bỏ qua việc đã xong. Nhánh local tạm chỉ để cách ly thay đổi. Đầu ra duy nhất là nhánh GitHub cũ của PR #19.

## Việc cần sửa

1. Kiên đã ghép #17. Kiểm `git merge-base --is-ancestor 480e38fb5a2b5af7bc9e54e0545c2bd9475363c4 origin/main`. Chạy `git merge --no-edit origin/main` trên nhánh tạm nếu chưa có mốc này. Giữ TC-037 của Kiên, không ghép QA. Cập nhật ghi chú phụ thuộc #17 trong báo cáo hiện tại. Giữ PR ở Draft.
2. Dùng Node 24 hoặc 26, chạy npm ci, npm run setup, npm run build. Trước sửa, chạy `bash "$work/kit/chay-ui.sh" || echo "Kiểm tra lỗi UI"` rồi `bash "$work/kit/chay-api.sh" || echo "Kiểm tra lỗi API"` để giữ phiên Bash khi test báo lỗi. Cả hai dự kiến thất bại ở bản cũ. Ghi kết quả riêng, tiếp tục bằng phiên Bash giữ nguyên biến. API dùng PostgreSQL tạm, xem điều kiện trong README. Không sửa hai test đối chứng để làm chúng đạt.
3. Khi lưu địa chỉ chậm và chuyển sang “Đã giao đủ”, danh sách bị tải lại theo điều kiện cũ. Sửa OrdersPage.tsx để thao tác lưu làm mới danh sách theo bộ lọc hiện tại. Kiểm cả tạo, xác nhận, hủy. Giữ bảo vệ phản hồi về muộn. Bổ sung test vào order-workflow-ui.test.tsx kiểm cả bộ lọc và dòng thực sự hiển thị.
4. Trong orders.validation.ts, validateAuditQuery chỉ được nhận page và page_size. API lịch sử phải trả 400 INVALID_QUERY khi truyền fulfillment_status hay expected_delivery_at. Danh sách đơn vẫn phải lọc được. Bổ sung test cho từng tham số và ca phân trang hợp lệ.
5. B4 hiện có 0/6 bản ghi có lý do. Tách NFR-06 khỏi kết luận PASS chung trong DOC-03, ghi đúng tình trạng trong doi-chieu-b.md. Đối chiếu BR-039 với CLOSED_SHORT và bàn giao qua đối tác. Kiểm quyết định của nhóm về thông báo CSV, ngày UTC+7 và nguồn lý do. Nếu chưa chốt, ghi rõ phần chờ và gửi Khôi câu hỏi kèm ví dụ, không tự đặt quy tắc hoặc bịa lý do. Nếu đã có quyết định thì triển khai đúng nguồn và assert lý do bắt buộc trên 6 sự kiện mới. Giữ lịch sử cũ.
6. Chạy lại check, lint, build, hai test độc lập và bộ suite trong [hướng dẫn phần B](../TAI-HIEN.md). Không thêm phụ thuộc. Chỉ tính hai lỗi đã sửa khi cùng test thất bại đúng nguyên nhân trước sửa và đạt sau sửa. Không nhận B4 đã xong khi mới đo số lý do.

## Kiểm tra và gửi lại đúng PR

Ghi rõ điều kiện, lệnh, SHA đã thử, kết quả trước và sau, số ca đạt, lỗi, bỏ qua và phần chờ xác nhận. Không sửa bằng chứng cũ thành kết quả mới. Kiểm tra diff rồi git add từng tệp thuộc việc của mình. Xem git diff --cached, chạy git diff --cached --check và commit bằng danh tính sẵn có của người thực hiện. Không đưa thư mục kit, bí mật, dữ liệu thật hoặc file ngoài phạm vi vào commit. Chỉ chạy khối sau khi kiểm tra đạt và đã xác nhận lại tài khoản, remote và PR.

```bash
test "$branch" = "fix/hoan-tat-phan-b"
test -z "$(git status --porcelain)"
git merge-base --is-ancestor "$start" HEAD
test "$(git rev-parse HEAD)" != "$start"
test "$(git ls-remote --exit-code origin "refs/heads/$branch" | cut -f1)" = "$start"
test "$(git ls-remote --exit-code origin "refs/heads/$base" | cut -f1)" = "$(git rev-parse "origin/$base")"
git diff --check "$start" HEAD
git diff --stat "origin/$base...HEAD"
git push origin "HEAD:refs/heads/$branch"
test "$(git ls-remote --exit-code origin "refs/heads/$branch" | cut -f1)" = "$(git rev-parse HEAD)"
```

Nếu remote tiến lên thì fetch, đối chiếu và chạy lại trước khi gửi. Xác nhận PR #19 nhận đúng SHA, kiểm CI rồi trả link, SHA, kết quả và phần còn lại. Tách phần người khác đã làm khỏi phần mình bổ sung.
