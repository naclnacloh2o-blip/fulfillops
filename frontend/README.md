# Frontend FulfillOps

Một ứng dụng React dùng chung cho toàn bộ dự án.

```bash
npm run dev --workspace @fulfillops/frontend
npm run check --workspace @fulfillops/frontend
npm run build --workspace @fulfillops/frontend
```

Trong môi trường phát triển, Vite chuyển tiếp `/api` tới backend tại `http://127.0.0.1:3000`.

Feature mới đặt trong `src/features/<ten-feature>/` và được nối vào ứng dụng hiện có. Không khởi tạo thêm React app, `package.json` hoặc API client riêng cho từng feature.
