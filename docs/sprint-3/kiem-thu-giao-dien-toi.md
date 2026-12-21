# Kiểm thử giao diện tối trên desktop

## Mục tiêu

Xác nhận giao diện đăng nhập và workspace chọn màu theo hệ điều hành khi chưa có lựa chọn, lưu lựa chọn sáng hoặc tối sau khi tải lại và vẫn dùng được khi trình duyệt chặn `localStorage`.

## Kiểm thử tự động

Dùng đúng Node trong `.nvmrc` và lockfile của repository:

```bash
nvm use
npm ci
npm run setup
node --import tsx --test --test-name-pattern="dark mode|Storage" frontend/test/auth-ui.test.tsx
npm run check --workspace=@fulfillops/frontend
npm run lint
npm run build --workspace=@fulfillops/frontend
```

Các ca hồi quy trong `frontend/test/auth-ui.test.tsx` kiểm tra lựa chọn đã lưu, lựa chọn theo hệ điều hành, lỗi khi đọc Storage và lỗi khi ghi hoặc xóa Storage.

## Kiểm thử thủ công trên desktop

1. Xóa khóa `fulfillops-theme`, đặt hệ điều hành lần lượt ở chế độ sáng và tối, rồi mở trang đăng nhập. Giao diện phải theo hệ điều hành.
2. Bấm nút đổi giao diện tại trang đăng nhập và workspace. Tải lại trang, đăng xuất rồi đăng nhập lại. Lựa chọn phải được giữ nguyên.
3. Chặn quyền truy cập Storage của trang trong trình duyệt rồi tải lại. Trang đăng nhập vẫn phải hiển thị. Nút đổi giao diện vẫn đổi màu trong phiên hiện tại.
4. Ở giao diện tối, rê chuột lên liên kết hành động dưới các thẻ workspace. Chữ phải giữ độ tương phản rõ trên nền tối.
5. Dùng bàn phím Tab qua nút đổi giao diện và các liên kết hành động. Viền focus và nội dung điều khiển phải nhìn thấy rõ.

Ghi lại phiên bản Node, SHA đang kiểm thử, lệnh đã chạy và ảnh chụp cho bất kỳ lỗi nào tái hiện được.
