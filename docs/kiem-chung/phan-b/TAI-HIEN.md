# Cách tái hiện phần B trên máy khác

Mở [prompt](PROMPT.md) để giao việc. [Danh sách tồn đọng](TON-DONG.md) ghi rõ điều đã quan sát và điều còn cần quyết định. Lấy tài liệu và script bằng Git. Không cần xin bản ZIP. Các biểu mẫu, tài khoản demo và mã đơn đều dùng dữ liệu thử.

## 1. Môi trường

Đã chạy trên macOS với Git 2.51, Node 26.0.0, npm 11.12.1, PostgreSQL 16.14, Python 3.14, Requests 2.32.5, Playwright 1.58 và Chromium. Repo khai báo Node 24.22.2 tại `.nvmrc`. Các lệnh bên dưới dùng Bash và cần `curl`, `openssl`, `initdb`, `createdb`, `psql` và `pg_ctl` trong PATH. Dùng tài khoản thường có thể khởi động PostgreSQL cục bộ. Cần thêm `tar` để trích bộ kiểm chứng. Nếu chưa có Requests, Playwright hoặc Chromium, cài trong môi trường thử riêng. Có thể chỉ định `CHROMIUM_EXECUTABLE` trỏ tới file chạy Chromium tương thích.

Chạy trong một phiên Bash. Đoạn dưới tạo bản sao tạm từ GitHub, trích riêng thư mục phần B qua `git archive` và mở bản code cũ trong worktree độc lập. Không cần chuyển sang nhánh QA. Nếu máy đã có repo đúng nguồn, có thể bỏ dòng clone và thay `cd "$WORK/repo"` bằng đường dẫn repo hiện có ở cả hai bước. Dùng bản sao mới nếu có thay đổi đang làm dở.

```bash
set -euo pipefail
WORK="$(mktemp -d)"
KIT="$WORK/phan-b"
OLD=57a5b56291dca7daa57417d0fa9faff60d32e77c
git clone --branch main https://github.com/naclnacloh2o-blip/fulfillops.git "$WORK/repo"
cd "$WORK/repo"
git fetch origin refs/heads/main:refs/remotes/origin/main refs/heads/qa/doi-chieu-sprint-3:refs/remotes/origin/qa/doi-chieu-sprint-3
mkdir -p "$KIT"
git archive origin/qa/doi-chieu-sprint-3:docs/kiem-chung/phan-b | tar -xf - -C "$KIT"
test -f "$KIT/tai-hien/run.sh"
git merge-base --is-ancestor "$OLD" origin/main
git worktree add --detach "$WORK/moc-cu" "$OLD"
cd "$WORK/moc-cu"
npm ci
npm run setup
npm run build
python3 "$KIT/tai-hien/doi-chieu.py"
bash "$KIT/tai-hien/run.sh" baseline
```

`baseline` chỉ chạy với bản sao sạch ở SHA trên. Script tạo cụm PostgreSQL riêng, chạy migration, seed, API, Vite và Chromium. Nó dùng các cổng cục bộ 55637, 3547 và 5547 và dừng dịch vụ khi kết thúc. Hai lỗi ghi có chủ đích được tạo bằng trigger trong DB tạm và gỡ ngay sau phép thử. Các phản hồi HTTP do ứng dụng thật trả về. Mỗi lần chạy có thư mục mới trong `/tmp`, đường dẫn xuất hiện trên màn hình. Chỉ chia sẻ tệp đã kiểm tra trong `out/`. Thư mục cha có mật khẩu tạm và dữ liệu DB.

## 2. Đọc kết quả

**Chế độ baseline chạy thành công nghĩa là đã tái hiện được mốc cũ, kể cả các lỗi đã biết.** Một số điều kiện trong [verify.py](tai-hien/verify.py) chủ động xác nhận lỗi đang tồn tại. Không dùng chúng làm kỳ vọng đạt khi nghiệm thu bản sửa.

| Mục trong [observations.json](minh-chung/observations.json) | Điều cần đối chiếu |
|---|---|
| `tested_commit`, `tested_tree` | So với `git rev-parse HEAD` và `git rev-parse 'HEAD^{tree}'`. |
| `TC037` | Ba mã 409, số dư hai kho và số lần trừ kho trước/sau từng lần đổi. |
| `part_B.TC035` | Lỗi ghi audit trả 500. Nội dung 9 bảng không thay đổi. |
| `part_B.session` | 400 khi thiếu Origin lúc đăng nhập, 200 khi hợp lệ, 403 cho 4 trường hợp sau khi có phiên, 204 khi đăng xuất, 401 khi dùng lại phiên cũ. |
| `part_B.csv`, `csv_invalid`, `csv_valid` | Ba lượt 500, 422, 201. So số đơn mới, trường lỗi, dòng lỗi và [thông báo thực tế](minh-chung/loi-csv.png). |
| `part_B.audit` | Ba loại hành động, mỗi loại có 2 dòng, số lý do ghi nhận đều bằng 0. |
| `part_B.progress` | So [tiến độ giao 3/5](minh-chung/tien-do.png) với thiếu 2, hoàn 1, mất 1 trong đối soát. Nhân viên kho nhận 403 khi gọi API tiến độ. |
| `part_B.filters`, `filter_examples` | Đọc hai lỗi 400 và ba đơn mẫu có kết quả, hạn giao khác nhau. |

[doi-chieu.py](tai-hien/doi-chieu.py) đọc cả 60 mã của DOC-04 và DOC-05, so UC, AC, NFR ở cột chính, tách tham chiếu trong phần diễn giải và kiểm hai chiều UC/NFR của DOC-05. [Kết quả gốc](minh-chung/truy-vet.json) có 4 dòng lệch chính và 2 dòng nhắc ngoài cột. Phép so tìm mã ghi rõ, không tự diễn giải phạm vi viết tắt hay xác nhận ý nghĩa test.

## 3. Kiểm tra bản sửa

Tiếp tục trong cùng phiên Bash, quay lại `cd "$WORK/repo"`. Kiểm PR và nhánh theo [PROMPT.md](PROMPT.md). Tạo nhánh sửa từ `origin/main` sau khi fetch mới nhất. Nếu main đã tiến lên, kiểm tra từng lỗi với bản mới trước khi sửa và lưu SHA nền mới. Giữ `moc-cu` riêng để đối chứng. Không phát triển trong worktree đang tách HEAD.

Viết test cho hành vi đúng. Chạy với code nền trước khi sửa, xác nhận nguyên nhân thất bại rồi chạy lại với cùng đầu vào và điều kiện kiểm. Nếu code đã đúng mà test còn thiếu, chứng minh test có tác dụng bằng bản sao tạm bỏ đúng điều kiện cần kiểm hoặc tạo lỗi ghi có chủ đích. Không đưa thay đổi gây lỗi vào PR. Nếu chỉ sửa tài liệu, dùng đối chiếu văn bản và minh chứng thực tế.

Sau khi sửa, trong bản sao cần kiểm, chạy lần lượt các lệnh sau. Chế độ `suite` tạo cụm DB riêng mới cho bộ quản trị và bộ phát hành. Đảm bảo test mới được đưa vào lệnh CI hoặc chạy riêng và ghi lại kết quả.

```bash
npm ci
npm run setup
npm run check
npm run lint
npm run build
python3 "$KIT/tai-hien/doi-chieu.py"
bash "$KIT/tai-hien/run.sh" suite
git diff --check
git diff --check origin/main...HEAD
```

Trên bản nền đã chạy [setup](minh-chung/setup.txt), [kiểm tra kiểu](minh-chung/check.txt), [lint](minh-chung/lint.txt), [build](minh-chung/build.txt), [6 bài quản trị](minh-chung/admin.txt) và [184 bài phát hành](minh-chung/release.txt). Cả 190 bài đều đạt, 0 bỏ qua. Mốc này vẫn còn các vấn đề đã ghi. Sau khi thêm test, số bài có thể thay đổi.

## 4. Kiểm soát khi gửi PR

Lưu bảng đối chiếu trong mô tả PR hoặc tài liệu kiểm thử liên quan. Mỗi dòng cần mã yêu cầu, vị trí tài liệu, dữ liệu và vai trò, thao tác, kỳ vọng, thực tế trước/sau, tên test, đường dẫn ảnh/log và trạng thái. Ghi rõ phần chưa thử và các quyết định còn chờ.

Kiểm tra đúng remote, đúng nhánh, đúng phạm vi và trạng thái kiểm thử theo prompt trước khi push. Nếu máy chỉ có Git, sau khi push thành công có thể dùng [trang so sánh nhánh mặc định](https://github.com/naclnacloh2o-blip/fulfillops/compare/main...fix/hoan-tat-phan-b?expand=1) để mở PR bằng trình duyệt đã đăng nhập. Nếu đổi tên nhánh, đổi cả phần sau `main...` trong URL. Xác minh PR tồn tại và trả link thật.
