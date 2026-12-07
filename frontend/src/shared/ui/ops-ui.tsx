import React from "react";

export const opsPhotos = {
  warehouse: new URL("../../assets/warehouse-ops.jpg", import.meta.url).href,
  parcel: new URL("../../assets/parcel-barcode.jpg", import.meta.url).href,
  truck: new URL("../../assets/carrier-truck.jpg", import.meta.url).href,
  emptyParcel: new URL("../../assets/empty-parcel.jpg", import.meta.url).href,
};

export type BadgeTone = "neutral" | "info" | "success" | "warning" | "danger";

export const LOT_STATUS_LABELS: Record<string, string> = {
  PENDING: "Chờ phân công",
  HELD: "Đang giữ hàng",
  ASSIGNED: "Đã phân công",
  IN_PROGRESS: "Đang soạn hàng",
  READY: "Sẵn sàng xuất",
  ISSUED: "Đã xuất kho",
  BLOCKED: "Có sai lệch",
  CANCELLED: "Đã hủy",
};

export const SHIPMENT_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Nháp",
  HANDED_OVER: "Đã bàn giao",
  RESULT_RECORDED: "Đã có kết quả",
  CANCELLED: "Đã hủy",
};

export const TRIP_STATUS_LABELS: Record<string, string> = {
  DRAFT: "Nháp",
  READY: "Sẵn sàng",
  IN_TRANSIT: "Đang giao",
  COMPLETED: "Hoàn tất",
  CANCELLED: "Đã hủy",
};

export const OUTCOME_LABELS: Record<string, string> = {
  FULL: "Giao đủ",
  PARTIAL: "Giao một phần",
  FAILED: "Giao thất bại",
  DELIVERED: "Đã giao đủ",
  OPEN: "Đang xử lý",
  CLOSED_SHORT: "Đã đóng thiếu",
};

export const ORDER_SOURCE_LABELS: Record<string, string> = {
  MANUAL: "Tạo thủ công",
  CSV_IMPORT: "Nhập từ tệp CSV",
  CSV: "Nhập từ tệp CSV",
};

export const MOVEMENT_TYPE_LABELS: Record<string, string> = {
  INIT: "Khởi tạo tồn",
  ADJUST: "Điều chỉnh kiểm kê",
  RESERVE: "Giữ hàng cho đơn",
  RELEASE: "Giải phóng giữ hàng",
  DEDUCT: "Xuất kho trừ tồn",
  RETURN: "Nhập hoàn về kho",
};

export const ALERT_STATUS_LABELS: Record<string, string> = {
  OPEN: "Đang mở",
  ACKNOWLEDGED: "Đã tiếp nhận",
  RESOLVED: "Đã xử lý",
};

export const ALERT_SEVERITY_LABELS: Record<string, string> = {
  MEDIUM: "Trung bình",
  HIGH: "Cao",
  CRITICAL: "Khẩn cấp",
};

export const ENTITY_TYPE_LABELS: Record<string, string> = {
  WAREHOUSE_TASK: "Nhiệm vụ kho",
  TRIP: "Chuyến giao",
  ORDER: "Đơn hàng",
  ALLOCATION: "Lô phân bổ",
};

export const RECOMMENDATION_STATUS_LABELS: Record<string, string> = {
  READY: "Sẵn sàng duyệt",
  APPROVED: "Đã phê duyệt",
  REJECTED: "Đã từ chối",
  SUPERSEDED: "Đã thay thế",
  NO_FEASIBLE_OPTION: "Chưa có phương án khả thi",
};

const TONE_BY_KEY: Record<string, BadgeTone> = {
  // Neutral: Nháp / Chờ / Chưa phân bổ
  DRAFT: "neutral",
  PENDING: "neutral",
  UNALLOCATED: "neutral",
  UNSET: "neutral",
  UNKNOWN: "neutral",
  OPEN: "warning",

  // Info (Blue): Đã xác nhận / Đã phân công / Đang soạn / Đã bàn giao / Đang giao
  CONFIRMED: "info",
  ASSIGNED: "info",
  IN_PROGRESS: "info",
  PREPARING: "info",
  HELD: "info",
  READY_FOR_TRANSPORT: "info",
  HANDED_OVER: "info",
  IN_TRANSIT: "info",
  ACKNOWLEDGED: "info",
  RESULT_RECORDED: "info",

  // Success (Green): Đã xuất / Giao đủ / Sẵn sàng / Hoàn tất / Đủ hàng / Đang hoạt động
  READY: "success",
  ISSUED: "success",
  FULL: "success",
  DELIVERED: "success",
  COMPLETED: "success",
  ENOUGH: "success",
  ON_TIME: "success",
  RESOLVED: "success",
  APPROVED: "success",
  ACTIVE: "success",

  // Warning (Amber): Quá hạn / Giao một phần / Chờ thu hồi / Đóng thiếu
  OVERDUE: "warning",
  PARTIAL: "warning",
  PARTIALLY_DELIVERED: "warning",
  MEDIUM: "warning",
  HIGH: "warning",
  CLOSED_SHORT: "warning",
  NO_FEASIBLE_OPTION: "warning",
  RECALL_PENDING: "warning",

  // Danger (Red): Sai lệch / Giao thất bại / Đã hủy / Thiếu hàng / Khẩn cấp
  BLOCKED: "danger",
  EXCEPTION: "danger",
  SHORTAGE: "danger",
  FAILED: "danger",
  CANCELLED: "danger",
  REJECTED: "danger",
  CRITICAL: "danger",
  INACTIVE: "danger",
};

export function resolveStatusTone(status?: string | null): BadgeTone {
  if (!status) return "neutral";
  return TONE_BY_KEY[status.toUpperCase()] ?? "neutral";
}

export function StatusBadge({
  status,
  label,
  tone,
  className = "",
}: {
  status?: string | null;
  label: string;
  tone?: BadgeTone;
  className?: string;
}) {
  const resolved = tone ?? resolveStatusTone(status);
  return (
    <span
      className={`status-badge status-badge--${resolved}${className ? ` ${className}` : ""}`}
    >
      {label}
    </span>
  );
}

export function SupplyChainShowcase({
  variant = "banner",
}: {
  variant?: "login" | "banner";
}) {
  const steps = [
    {
      step: "01",
      title: "Kho hàng xuất lô",
      caption: "Kiểm tồn, giữ hàng và đóng kiện theo phiếu",
      photo: opsPhotos.warehouse,
      alt: "Kho hàng kệ cao tầng với xe nâng soạn lô hàng xuất",
    },
    {
      step: "02",
      title: "Kiện hàng đã soạn",
      caption: "Đóng kiện và đối chiếu lô trước khi xuất",
      photo: opsPhotos.parcel,
      alt: "Thùng carton được dán nhãn",
    },
    {
      step: "03",
      title: "Xe tải giao hàng",
      caption: "Theo dõi chuyến và kết quả giao",
      photo: opsPhotos.truck,
      alt: "Xe tải thùng kín tại điểm xuất kho",
    },
  ];

  return (
    <div
      className={`supply-chain supply-chain--${variant}`}
      aria-label="Kho, kiện hàng và xe tải giao hàng"
    >
      {steps.map((item, index) => (
        <React.Fragment key={item.step}>
          <figure className="supply-chain__card">
            <div className="supply-chain__media">
              <img
                src={item.photo}
                alt={item.alt}
                loading={variant === "login" ? "eager" : "lazy"}
              />
              <span className="supply-chain__badge">{item.step}</span>
            </div>
            <figcaption className="supply-chain__caption">
              <strong>{item.title}</strong>
              <small>{item.caption}</small>
            </figcaption>
          </figure>
          {index < steps.length - 1 && (
            <span className="supply-chain__arrow" aria-hidden="true">
              →
            </span>
          )}
        </React.Fragment>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  compact = false,
}: {
  title: string;
  description?: string;
  compact?: boolean;
}) {
  return (
    <div className={`empty-state${compact ? " empty-state--compact" : ""}`}>
      <div className="empty-state__media">
        <img
          src={opsPhotos.emptyParcel}
          alt="Thùng hàng carton chờ đóng gói"
          loading="lazy"
        />
      </div>
      <div className="empty-state__body">
        <strong>{title}</strong>
        {description && <p>{description}</p>}
      </div>
    </div>
  );
}
