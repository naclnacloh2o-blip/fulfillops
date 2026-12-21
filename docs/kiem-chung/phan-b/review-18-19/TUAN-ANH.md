# Tuấn Anh · Sửa tiếp PR #18

Hãy trực tiếp xử lý nhận xét của PR #18 trong repo https://github.com/naclnacloh2o-blip/fulfillops. Tôi là người phụ trách nhánh `qa/doi-chieu-dang-nhap`. Giữ nguyên các commit gốc, chỉ thêm commit mới do chính tôi thực hiện và kiểm tra trên máy của tôi. Không mạo danh, không đổi Git identity, không dùng --author, amend, squash, rebase hoặc force push. Không mở PR mới, tự merge PR hay đẩy lên nhánh đích.

## Lấy đúng phiên bản

Kiểm tra URL fetch và mọi URL push của origin đều thuộc repo trên, SSH hoặc HTTPS. Kiểm tra GitHub đang dùng tài khoản `ltasa123`, tên và email Git thuộc người làm. Nếu không xác minh được thì chỉ kiểm tra và chuẩn bị thay đổi cục bộ, dừng trước commit hoặc push. Xác nhận [PR #18](https://github.com/naclnacloh2o-blip/fulfillops/pull/18) vẫn mở đúng head `qa/doi-chieu-dang-nhap` và base `qa/doi-chieu-sprint-3`. Dùng bản sao sạch riêng, giữ nguyên việc dở. Chạy trong Bash ở gốc repo. Dừng khi lệnh kiểm tra thất bại.

```bash
set -euo pipefail
branch=qa/doi-chieu-dang-nhap
base=qa/doi-chieu-sprint-3
old=32e772ffd3733e32dc7df905502460edda2bd689
git fetch origin "refs/heads/$branch:refs/remotes/origin/$branch" "refs/heads/$base:refs/remotes/origin/$base"
git fetch origin refs/heads/qa/doi-chieu-sprint-3:refs/remotes/origin/qa/doi-chieu-sprint-3
start=$(git rev-parse "origin/$branch")
git merge-base --is-ancestor "$old" "$start"
work=$(mktemp -d)
git worktree add --detach "$work/pr" "$start"
mkdir "$work/kit"
git archive origin/qa/doi-chieu-sprint-3:docs/kiem-chung/phan-b/review-18-19 | tar -xf - -C "$work/kit"
cd "$work/pr"
git switch -c "review-18-$(basename "$work")"
git log --oneline "$old..HEAD"
```

Đọc `$work/kit/README.md` và `minh-chung.txt`. Nếu có commit mới hơn mốc trên thì kiểm tra lại và bỏ qua việc đã xong. Nhánh local tạm chỉ để cách ly thay đổi. Đầu ra duy nhất là nhánh GitHub cũ của PR #18.

## Việc cần sửa

1. PR này chỉ cập nhật hai báo cáo DOI-CHIEU-DANG-NHAP.md, DOI-CHIEU-KIEM-THU-BACKEND.md và bằng chứng liên quan ở docs/kiem-chung. Không ghép main hay #19 vào QA. Không sửa code của Duy Anh. Dùng `git fetch origin refs/heads/main:refs/remotes/origin/main` rồi `git worktree add --detach "$work/main" origin/main` để chạy thử trên code thật. Ghi SHA bằng git rev-parse HEAD tại từng nơi chạy.
2. Dùng Node 24 hoặc 26, ghi rõ phiên bản Node, npm, PostgreSQL và lệnh. Trong worktree main chạy npm ci, npm run setup, npm run build. Trích script bằng `git archive origin/qa/doi-chieu-sprint-3:docs/kiem-chung/phan-b | tar -xf - -C "$work/kit"`. Đọc TAI-HIEN.md, chạy `bash "$work/kit/tai-hien/run.sh" suite` với DB tạm mới. Chạy admin trước các suite khác. Chỉ ghi kết quả đã quan sát. Phân biệt lần chạy cũ bị chặn vì 3 admin với lần chạy mới. Không xóa DB đang dùng.
3. Bốn log cũ có 127 lượt đạt, 124 tên test khác nhau do 3 bài auth đã nằm trong test:sprint3. Ghi đúng hai con số cho mốc cũ, tách suite admin. Đếm lại theo log mới và SHA thực, kiểm cả alert-inbox. Không gắn log cũ vào SHA mới hoặc gọi bốn suite là độc lập.
4. Mỗi dòng AC-01.4 và TC-004 cần thao tác, header, mã HTTP kỳ vọng, thực tế, đường dẫn test và assertion. Login thiếu Origin 400, đủ Origin chưa cần CSRF 200. Sau cấp phiên, thử riêng tạo đơn và logout thiếu từng header, bốn lượt 403. Logout đủ 204, dùng cookie cũ 401. Kiểm riêng phiên hết hạn. Phân biệt thiếu và sai header. Log dang-nhap-log.txt chỉ chứa một bài ghi kho, không chứng minh đủ luồng này.
5. Chạy các ca HTTP còn thiếu trên DB thử hoặc dẫn đúng [test phiên do Duy Anh bổ sung ở #19](https://github.com/naclnacloh2o-blip/fulfillops/blob/c41352f0570a16e32d027117ae214463591d52d6/backend/test/sprint3-session.integration.test.cjs). Ghi rõ SHA, tác giả và phân biệt bằng chứng tham khảo với lần tự chạy. Không ghi đạt nếu chưa kiểm. Ẩn cookie, CSRF, mật khẩu, đường dẫn cá nhân và dữ liệu thật. Kiểm link, số đếm, diff trong `$work/pr` rồi quay về `cd "$work/pr"` trước khi commit.

## Kiểm tra và gửi lại đúng PR

Ghi rõ điều kiện, lệnh, SHA đã thử, kết quả trước và sau, số ca đạt, lỗi, bỏ qua và phần chờ xác nhận. Không sửa bằng chứng cũ thành kết quả mới. Kiểm tra diff rồi git add từng tệp thuộc việc của mình. Xem git diff --cached, chạy git diff --cached --check và commit bằng danh tính sẵn có của người thực hiện. Không đưa thư mục kit, bí mật, dữ liệu thật hoặc file ngoài phạm vi vào commit. Chỉ chạy khối sau khi kiểm tra đạt và đã xác nhận lại tài khoản, remote và PR.

```bash
test "$branch" = "qa/doi-chieu-dang-nhap"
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

Nếu remote tiến lên thì fetch, đối chiếu và chạy lại trước khi gửi. Xác nhận PR #18 nhận đúng SHA, kiểm CI rồi trả link, SHA, kết quả và phần còn lại. Tách phần người khác đã làm khỏi phần mình bổ sung.
