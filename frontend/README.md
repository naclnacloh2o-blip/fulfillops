# Frontend — FulfillOps

Ứng dụng giao diện React + Vite cho hệ thống Điều phối thực hiện đơn hàng.

- **Điểm khởi động:** `index.html` → `src/main.tsx` → `src/app/App.tsx` (khôi phục phiên qua `/api/auth/me`, điều hướng theo 3 vai trò `ADMIN`, `COORDINATOR`, `WAREHOUSE_STAFF` và lắng nghe sự kiện hết phiên `fulfillops:session-expired`).
- **Tầng gọi API dùng chung:** `src/shared/api/client.ts` (cookie cùng origin, tự gắn `X-CSRF-Token` cho yêu cầu ghi) và các màn hình nghiệp vụ trong `src/features/` (`admin`, `auth`, `catalog`, `orders`, `fulfillment`, `transport`, `reconciliation`).
- **Proxy phát triển:** Vite chuyển tiếp `/api` tới `VITE_API_TARGET` (mặc định `http://127.0.0.1:3000`, Docker dùng `http://backend:3000`).

## Lệnh phát triển & kiểm thử

```sh
npm run dev --workspace=@fulfillops/frontend
npm run check --workspace=@fulfillops/frontend
npm run test --workspace=@fulfillops/frontend
npm run build --workspace=@fulfillops/frontend
```

Xem hướng dẫn khởi chạy đầy đủ và kịch bản kiểm thử tích hợp tại [README gốc](../README.md) và [Báo cáo nghiệm thu Sprint 3](../docs/sprint-3/ket-qua-kiem-thu-tich-hop.md).
