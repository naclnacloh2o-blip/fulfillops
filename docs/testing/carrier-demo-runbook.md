# FulfillOps · Chạy demo Carrier v0.3 và kiểm tra trước chuyển

[Đặc tả đã duyệt](../specs/SPEC-007-carrier-demo.md) · [RTM](../specs/carrier-demo-traceability.md) · [Báo cáo nghiệm thu](carrier-demo-acceptance.md).

## Chuẩn bị database demo riêng

**Chạy nhanh:** chuẩn bị một DB demo trống, áp dụng hai migration Carrier bằng lệnh bên dưới, seed tài khoản rồi mở backend/frontend. Dùng hai phiên trình duyệt riêng cho điều phối viên và nhân viên kho. Chrome và Playwright chỉ cần cho smoke tự động.

Dùng Node theo yêu cầu trong `package.json` và PostgreSQL đang chạy cục bộ. Nếu dùng Compose, tạo database demo trong một project hoặc cụm PostgreSQL dành riêng cho demo. Các lệnh chạy từ thư mục gốc repository. Thay URI bên dưới bằng URI của database demo trước khi chạy.

```bash
npm ci
npm run setup
npm run build

export DATABASE_URL='postgresql://fulfillops:YOUR_DEMO_PASSWORD@127.0.0.1:5432/fulfillops_test_carrier'
export FULFILLOPS_CARRIER_MODE=1
export FULFILLOPS_DEMO_PASSWORD='FulfillOps-Demo-2026!'
export MAX_DELIVERY_RETRIES=2
export AUTH_CSRF_SECRET="$(node -e 'process.stdout.write(require("node:crypto").randomBytes(32).toString("base64url"))')"
export AUTH_ALLOWED_ORIGINS='http://localhost:5173'
npm run prisma:migrate:deploy --workspace=@fulfillops/backend
npm run carrier:preflight --workspace=@fulfillops/backend
npm run prisma:seed --workspace=@fulfillops/backend

export DEMO_ADMIN_USERNAME=admin01
export DEMO_ADMIN_PASSWORD="$FULFILLOPS_DEMO_PASSWORD"
npm run carrier:bootstrap-admin --workspace=@fulfillops/backend
```

Đặt `FULFILLOPS_DEMO_PASSWORD` trong shell trước khi seed để dùng cùng mật khẩu cho tài khoản demo và Admin. Seed tạo `coordinator01` và `warehouse01`. Dùng Admin tạo thêm một Warehouse Staff cho kho thứ hai. Bootstrap chỉ tạo Admin lần đầu. Khởi chạy `npm run dev:backend` và `npm run dev:frontend` ở hai terminal có cùng cấu hình cần thiết, rồi mở `http://localhost:5173`.

## Kịch bản trình diễn

1. Admin tạo Carrier active, ví dụ mã `DEMO-A` với giới hạn 2, và `DEMO-B` với giới hạn 2. Chọn hạn bàn giao tương lai trong ngày Việt Nam để thử bàn giao ngay.
2. Điều phối viên tạo sản phẩm X, Y và hai kho A, B. Nhập tồn A là X6/Y4, B là X4. Tạo đơn X10/Y4, xác nhận, phân bổ A X6/Y4 và B X4. Gán nhân viên đúng kho và xem lượng giữ.
3. Kho nhận việc, soạn, đánh dấu sẵn sàng và xuất. Điều phối tạo vận đơn nháp cho hai lô, kiểm tra chỗ còn lại, rồi bàn giao đủ mỗi lô.
4. Chọn `DEMO_SPLIT_A` cho A khi mã X đứng trước Y. Tra chi tiết đơn trước khi ghi kết quả B để thấy X6/Y2 đã giao, thiếu X4/Y2. Chọn FULL cho B, phát tín hiệu dự kiến hoàn cho A, sau đó kho A xác nhận thực nhận Y2 đủ điều kiện.
5. Vào **Giao lại hoặc đóng thiếu**, tìm mã đơn, chọn lô gốc A và duyệt Y2. Xuất lô con qua quy trình kho, tạo vận đơn và chọn FULL. Chi tiết đơn hiện X10/Y4, phần thiếu bằng 0. Thử nhánh FAILED trên đơn riêng để xem kết quả lỗi, hoàn đủ hoặc không đủ điều kiện, rồi đóng thiếu khi đã đủ chứng cứ.
6. Với lô riêng đã xuất, thử đổi đối tác/hạn nếu tiếp tục giao. Nếu dừng, chọn **Yêu cầu thu hồi lô** trong chi tiết nháp hoặc **Thu hồi lô chưa có vận đơn**. Kho gốc nhập đủ điều kiện, hỏng hoặc thiếu/mất, ghi chứng cứ cho ngoại lệ rồi xác nhận. Xem lô từ **Chờ thu hồi** sang **Đã đối soát**, lượng nhập lại và lịch sử xuất. Với lô gốc có thể duyệt phân bổ lại đúng phần thiếu hoặc đóng thiếu. Lô con đã xuất vẫn tính lượt đã dùng.
7. Xem vận đơn, nguồn kết quả giả lập, phiếu, audit và chuyến cũ qua giao diện đọc. Trình duyệt chỉ cần frontend, API và PostgreSQL local sau khi đã cài dependency.

## Chạy lại bằng chứng

Khi API Carrier chạy trên database demo riêng, dùng `AUTH_TEST_BASE_URL` là URL API local và `AUTH_TEST_DATABASE_URL` là cùng URI database có tên bắt đầu bằng `fulfillops_test`.

```bash
FULFILLOPS_TEST_ALLOW_WRITES=yes AUTH_TEST_BASE_URL=http://127.0.0.1:3000 \
  AUTH_TEST_DATABASE_URL="$DATABASE_URL" npm run test:carrier --workspace=@fulfillops/backend
```

Lấy mã từ dòng `DEMO completed order` và ID ở dòng `DEMO browser allocation` trong kết quả. Với Python có Playwright và Chrome cài tại máy, chạy:

```bash
CARRIER_UI_BASE=http://localhost:5173 CARRIER_UI_ORDER=MA_DON_DA_GIAO \
  CARRIER_UI_LOT=ID_LO_BROWSER python3 scripts/smoke-carrier-browser.py
```

Để chạy `npm run test:release`, dùng một database kiểm thử khác, áp dụng cùng migration rồi chạy API với `FULFILLOPS_CARRIER_MODE=0` và seed ba tài khoản cũ. Đặt `AUTH_TEST_BASE_URL`, `AUTH_UI_REAL_BASE_URL`, `AUTH_TEST_DATABASE_URL`, `DATABASE_URL`, `AUTH_CSRF_SECRET` và `FULFILLOPS_TEST_ALLOW_WRITES=yes`. Hai biến database trỏ cùng database hồi quy vì một số kiểm thử tự mở tiến trình API.

## Database đích và chuyển đổi một lần

1. Trên bản đang chạy, xác nhận URI database đích và sao lưu. Trỏ `DATABASE_URL` đến đúng DB, rồi chạy `npm run carrier:preflight --workspace=@fulfillops/backend`. Lệnh đọc trong transaction read-only, trả ID/trạng thái chuyến mở và lượng chưa đối soát theo dòng, cùng số lô giao lại legacy chưa khép. Exit 0 là đủ các điều kiện dữ liệu được kiểm, exit 2 có vướng mắc, exit 1 là lỗi truy cập hoặc schema.
2. Xử lý các vướng mắc bằng quy trình legacy trước khi triển khai. Chuyến chưa đi kiểm và hủy theo quyền hiện có. Chuyến đã đi hoàn tất và đối soát kết quả/hoàn thực tế. Vướng custody thiếu chứng cứ cần quyết định nghiệp vụ. Chạy lại preflight sau khi dừng writer legacy.
3. Áp dụng các migration `20261201160000_carrier_demo` và `20261201214000_pre_handover_recall` còn thiếu khi điều kiện đã đủ, rồi triển khai với `FULFILLOPS_CARRIER_MODE=1`. Bản Carrier chạy lại preflight trước khi mở cổng API. Chỉ chạy một writer cho database đã chuyển. Từ lần ghi Carrier đầu tiên, sửa tiến hoặc phục hồi theo quy trình có giữ lịch sử bàn giao, kết quả và số dư.

### PostgreSQL local trên máy đã kiểm tra

Docker Desktop đang chạy. Nguyên nhân cổng 5432 không phản hồi là container `fulfillops-postgres-1` đã dừng, còn Homebrew PostgreSQL 16 chưa đăng ký chạy dịch vụ. Có thể khởi động lại đúng container hiện có bằng `docker start fulfillops-postgres-1` và đợi `pg_isready -h 127.0.0.1 -p 5432` báo accepting connections. Cơ sở dữ liệu `fulfillops` ở cổng đó chưa có bảng nghiệp vụ.

Bản local-view dùng container `fulfillops-local-view-postgres-1`, cổng 55527 và DB `fulfillops_demo`. Khởi động riêng PostgreSQL bằng `docker start fulfillops-local-view-postgres-1`. Truy vấn read-only tìm thấy schema legacy và 0 đơn, 0 chuyến mở, 0 dòng chưa đối soát, 0 lô giao lại cũ chưa khép. Checkout chưa có cấu hình xác nhận DB nào là đích chuyển đổi. Giữ hai volume hiện có, không áp dụng migration lên chúng. Các test dùng database riêng trên cổng 55439.

Cho máy thành viên mới, ưu tiên dùng một Compose project riêng cho demo và khởi động riêng DB trước, ví dụ `docker compose -p fulfillops-carrier-v03 up -d postgres`. Đặt `POSTGRES_PORT` và URI đúng với project đã tạo. Nếu cổng 5432 đang được project khác dùng, đặt cổng riêng cho demo. Chạy preflight cùng đúng URI ngay trước khi bật Carrier.
