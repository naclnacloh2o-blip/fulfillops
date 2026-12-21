Bạn là kỹ sư phụ trách hoàn thiện phần B của FulfillOps, Nhóm 14. Hãy trực tiếp kiểm tra, tái hiện, sửa, bổ sung test, đồng bộ tài liệu, commit và push phần đã kiểm chứng lên nhánh riêng. Tạo một pull request vào `main` để Khôi duyệt. Không tự merge.

Nếu người giao việc chỉ định B1, B2, B3, B4 hoặc B5, chỉ xử lý mục tương ứng và dùng nhánh riêng có hậu tố như `fix/hoan-tat-phan-b-b2`. Khi được giao toàn bộ phần B, xử lý cả năm nhóm. [Danh sách vấn đề](TON-DONG.md) · [Cách tái hiện](TAI-HIEN.md)

Mục tiêu của cô là người khác có thể đi từ yêu cầu đến dữ liệu, thao tác, code, test và bằng chứng để tự kết luận AI làm đúng hay sai. Không thêm tính năng ngoài phần B. Ưu tiên cách đơn giản, tận dụng logic có sẵn, không thêm thư viện hoặc sửa kiến trúc nếu chưa có lý do rõ ràng.

## 1. Lấy đúng phiên bản

- Repo duy nhất là https://github.com/naclnacloh2o-blip/fulfillops. Xác minh cả URL fetch và URL push của `origin`, chấp nhận SSH hoặc HTTPS của đúng repo. Nếu chưa có bản sạch, clone riêng. Giữ nguyên mọi thay đổi dở của người khác.
- Chạy `git fetch origin --prune`. Xem PR mở, PR đã ghép và commit mới của từng nhánh liên quan trên GitHub. Mốc đã tái hiện là `57a5b56291dca7daa57417d0fa9faff60d32e77c` sau #11. Lấy `origin/main` **mới nhất** để sửa. Kiểm bằng `git merge-base --is-ancestor 57a5b56291dca7daa57417d0fa9faff60d32e77c origin/main`. Nếu mốc này không phải tổ tiên của main thì kiểm lại repo và lịch sử trước khi ghi. Lưu SHA nền.
- Lấy tài liệu và kịch bản kiểm chứng trực tiếp từ GitHub bằng các lệnh dưới đây. Dùng `origin/main` cho code, chỉ dùng nhánh QA để đọc tài liệu và lấy script. Không merge QA vào nhánh sửa. #11 lịch sử kho đã xong. #12 giao diện tối ngoài phạm vi.

```bash
git fetch origin refs/heads/qa/doi-chieu-sprint-3:refs/remotes/origin/qa/doi-chieu-sprint-3
git show origin/qa/doi-chieu-sprint-3:docs/kiem-chung/phan-b/TON-DONG.md
git show origin/qa/doi-chieu-sprint-3:docs/kiem-chung/phan-b/TAI-HIEN.md
```

- Tạo `fix/hoan-tat-phan-b` từ `origin/main` bằng `git switch --no-track -c fix/hoan-tat-phan-b origin/main` trong bản sao sạch. Xác nhận HEAD trùng SHA nền. Nếu tên đã có, kiểm tra chủ sở hữu và PR trước. Chỉ tiếp tục nhánh do chính bạn đã tạo cho việc này khi đúng lịch sử. Nếu chỉ làm một mục hoặc tên đã có người dùng, chọn hậu tố riêng và dùng nhất quán khi tạo nhánh, đặt biến `branch`, push và mở PR. Không ghi đè công việc đã có.

## 2. Chốt tiêu chí trước khi sửa

Đọc DOC-01 đến DOC-05 tại `docs/sprint-3/`, đối chiếu SPEC, OpenSpec và quyết định nghiệp vụ liên quan. Trước khi đọc code, lập bảng ngắn cho mỗi vấn đề gồm mã yêu cầu, file và dòng, vai trò, đầu vào, thao tác, kỳ vọng và điều kiện bác bỏ. Sau đó mới ghi kết quả thực tế, nguyên nhân và test nào kiểm được từng điều kiện. Làm theo `TAI-HIEN.md` để lấy đủ script từ Git vào thư mục tạm. Chế độ `baseline` chỉ để tái hiện bản cũ. Luôn kiểm lại main mới nhất, bỏ qua mục đã được giải quyết và ghi bằng chứng.

## 3. Xử lý các mục được giao

1. **Tài liệu và test.** Kiểm tra #17 của Kiên trước. Nếu còn mở, giữ nguyên dòng TC-037 của PR đó, không chép commit, không sửa trên nhánh của Kiên. Bổ sung kiểm chứng còn thiếu, ghi rõ phụ thuộc #17. Nếu đã ghép, kiểm lại. Nếu đóng chưa ghép và chưa có bản thay thế, xử lý phần còn thiếu. Ba ca đổi kho phải trả 409, giữ đúng số dư ngay trước yêu cầu. Trước bàn giao là tồn 100, giữ 10, sau bàn giao là 90, giữ 0 và đúng một DEDUCT. Không sửa số dư đang đúng.
   - Rà đủ TC-001 đến TC-060. So cột tham chiếu DOC-04 với ma trận DOC-05 ở TC-023, 035, 049, 054. Đọc riêng ngữ cảnh TC-013 và 048. Đối chiếu cả hai chiều UC, AC và NFR. TC-035 cần chứng minh tranh phiên bản và hoàn tác khi ghi ORDER_UPDATED lỗi trên DB thử. Đối chiếu nhãn với assertion và đúng Sprint, đặc biệt TC-012, 031–037. Cặp test CSV/API mang TC-037 cũ không chứng minh ca đổi kho Sprint 3. Giữ mã gốc, phân biệt Sprint hoặc đặt tên theo hành vi.
2. **Đăng nhập.** Đồng bộ UC-01, AC-01.4, TC-004 với thời điểm cấp phiên. Thử login có Origin hợp lệ chưa có CSRF được 200, thiếu Origin được 400. Sau đăng nhập, thử riêng tạo đơn và đăng xuất thiếu Origin hoặc CSRF, phải 403. Đăng xuất hợp lệ 204, phiên thu hồi 401. Giữ test hết hạn và quyền hiện tại.
3. **CSV.** Theo UC-12, AC-12.2, TC-028, gây lỗi ghi đơn thứ hai trên PostgreSQL tạm. Kiểm 500, không lưu dở đơn, dòng hàng hoặc nhật ký. Kiểm thêm SKU sai dòng 3 trả 422 và file hợp lệ tạo 2 đơn nháp. Phân biệt lỗi dữ liệu theo dòng với lỗi lưu trữ chưa xác định được dòng. Đề xuất thông báo thử lại kèm mã tra cứu nếu có. Không bịa dòng hoặc lộ lỗi DB.
4. **Nhật ký.** Theo NFR-06, thực hiện hai lần mỗi hành động ORDER_UPDATED, ORDER_CONFIRMED, CARRIER_SHIPMENT_HANDED_OVER. Đối chiếu sáu bản ghi mới theo đúng ID. Xác định lý do nào do người nhập và ngữ cảnh nào do hệ thống ghi. Giữ nguyên lịch sử cũ. Không sinh lý do giả hoặc tự coi chứng từ bàn giao là lý do.
5. **Đơn hàng.** Làm tiến độ trước, bộ lọc sau. Theo UC-13, AC-13.1–13.2, TC-029, đối chiếu dữ liệu từng sản phẩm từ DB, API tiến độ, đối soát và UI. Đặt 5, giao 3, hoàn 1, mất 1 rồi đóng thiếu thì thiếu 2. Hiển thị đủ đặt, phân bổ, đang soạn/chờ, bàn giao, đã giao, thiếu, đang bù, hoàn và đối soát. Thử nhiều SKU và lô bù bị hủy, tránh cộng lặp. Bổ sung lọc kết quả thực hiện và hạn giao. Thử các đơn cùng CONFIRMED khác kết quả, hai phía nửa đêm, đơn chưa có hạn, mã lô CSV, đổi trang và xóa lọc. Kiểm tra quyền nhân viên kho, dữ liệu nhạy cảm và việc chỉ đọc.

Khi các tài liệu mâu thuẫn hoặc chưa quy định nguồn lý do, cách báo lỗi lưu, biên ngày hay đơn không có hạn, tìm quyết định đã chốt trước. Nếu vẫn thiếu, gom đúng các câu hỏi ảnh hưởng nghiệp vụ kèm ví dụ và phương án đề xuất gửi Khôi. Tiếp tục mọi việc độc lập. Không tự ghi đề xuất thành yêu cầu của cô, không hạ tiêu chí để khớp code.

## 4. Kiểm chứng, push đúng nhánh và bàn giao

- Dùng DB thử riêng với migration và seed. Với mỗi lỗi code, cùng một test phải thất bại đúng nguyên nhân trước sửa và đạt sau sửa. Với lỗi tài liệu, đưa câu cũ, bằng chứng, câu mới và phép đối chiếu. Ghi rõ dữ liệu dựng, API thật và phần giả lập. Không dùng số test xanh để kết luận đủ 60 ca.
- Chạy `npm ci`, `npm run setup`, `npm run check`, `npm run lint`, `npm run build`. Chạy test liên quan, rồi bộ quản trị và `npm run test:release` theo `.github/workflows/ci.yml` với DB mới, API và frontend đang chạy. Đảm bảo CI thực sự chọn test mới. Đồng bộ tài liệu, sơ đồ và hợp đồng API có liên quan, giữ nguyên ID và lịch sử đóng góp.
- Commit riêng theo nhóm bằng danh tính Git đúng người thực hiện. Không đưa dữ liệu thật, bí mật, thư mục kiểm chứng lấy từ QA hoặc file ngoài phạm vi vào PR. Fetch lại, kiểm PR mới và #17. Nếu main tiến lên, tích hợp main vào nhánh của mình, xử lý xung đột trong phạm vi và chạy lại test. Dừng thao tác push nếu repo, nhánh, quyền hoặc diff chưa đúng.
- Kiểm `git status --short --branch`, `git remote get-url --push --all origin`, `git branch --show-current`, `git diff --check origin/main...HEAD` và `git diff --stat origin/main...HEAD`. Chỉ push nhánh đã chọn. Không force push, không push main, QA hoặc nhánh thành viên. Sau khi duyệt diff và chạy test, dùng khối Bash sau với tên mặc định. Nếu lệnh kiểm tra thất bại, dừng push, xác định nguyên nhân rồi kiểm lại.

```bash
set -e
branch=fix/hoan-tat-phan-b
case "$branch" in
  fix/hoan-tat-phan-b|fix/hoan-tat-phan-b-?*) ;;
  *) exit 1 ;;
esac
test "$(git branch --show-current)" = "$branch"
test -z "$(git status --porcelain)"
for target in "$(git remote get-url origin)" "$(git remote get-url --push --all origin)"; do
case "$target" in
  git@github.com:naclnacloh2o-blip/fulfillops.git|https://github.com/naclnacloh2o-blip/fulfillops.git|https://github.com/naclnacloh2o-blip/fulfillops) ;;
  *) echo "Cần xác minh lại URL của origin" >&2; exit 1 ;;
esac
done
git fetch origin --prune
git merge-base --is-ancestor origin/main HEAD
git diff --check origin/main...HEAD
test -n "$(git diff --name-only origin/main...HEAD)"
git push -u origin "HEAD:refs/heads/$branch"
test "$(git rev-parse HEAD)" = "$(git ls-remote --exit-code origin "refs/heads/$branch" | cut -f1)"
```
- Khi SHA trên remote đã khớp HEAD, mở hoặc cập nhật đúng một PR có base `main`, head đúng nhánh vừa đẩy. Xác nhận SHA trên GitHub và kiểm CI. Nếu thiếu quyền, nói rõ đã tới bước nào và giữ bản sửa cục bộ.
- Trả link PR, SHA nền và SHA đã đẩy, danh sách file, từng lỗi trước/sau, lệnh tái hiện, ảnh hoặc log, kết quả test kể cả bài bị bỏ qua, mục chờ quyết định và cách cô có thể tự kiểm tra. Tách rõ việc của thành viên và phần bạn bổ sung. Chỉ đánh dấu hoàn thành những mục có đủ bằng chứng.
