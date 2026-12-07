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
      title: "Kiện hàng mã vận đơn",
      caption: "Niêm phong kiện, gắn mã vận đơn và giữ tải ngày",
      photo: opsPhotos.parcel,
      alt: "Kiện hàng thùng carton được dán nhãn mã vận đơn",
    },
    {
      step: "03",
      title: "Xe tải đối tác nhận bàn giao",
      caption: "Bàn giao nguyên lô và đối soát kết quả giao",
      photo: opsPhotos.truck,
      alt: "Xe tải thùng kín của đối tác vận chuyển nhận bàn giao hàng",
    },
  ];

  return (
    <div
      className={`supply-chain supply-chain--${variant}`}
      aria-label="Chuỗi vận hành kho hàng, kiện vận đơn và xe tải đối tác"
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

export function ShipmentFlowStepper({
  shipmentStatus,
  outcome,
}: {
  shipmentStatus?: "DRAFT" | "HANDED_OVER" | "RESULT_RECORDED" | "CANCELLED" | null;
  outcome?: string | null;
}) {
  const currentIndex = !shipmentStatus
    ? 0
    : shipmentStatus === "DRAFT"
      ? 1
      : shipmentStatus === "HANDED_OVER"
        ? 2
        : shipmentStatus === "RESULT_RECORDED"
          ? 3
          : -1;

  const steps = [
    {
      key: "warehouse-issue",
      title: "Kho xuất",
      desc: "Lô hàng đã xuất kho sẵn sàng vận chuyển",
      icon: (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M3 9.5 12 4l9 5.5V20H3V9.5Z" />
          <path d="M9 20v-6h6v6M8 10h8" />
        </svg>
      ),
    },
    {
      key: "reserve-slot",
      title: "Giữ chỗ",
      desc: "Tạo vận đơn nháp & giữ hạn mức đối tác",
      icon: (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4M16 3v4M4 10h16M9 15l2 2 4-4" />
        </svg>
      ),
    },
    {
      key: "handover",
      title: "Bàn giao",
      desc: "Đối tác kiểm nhận đủ nguyên lô tại kho",
      icon: (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M3 7h11v10H3zM14 10h4l3 3v4h-7z" />
          <circle cx="7.5" cy="18" r="1.8" />
          <circle cx="17.5" cy="18" r="1.8" />
        </svg>
      ),
    },
    {
      key: "delivery-result",
      title: "Kết quả giao",
      desc: outcome
        ? `Kết quả: ${OUTCOME_LABELS[outcome] ?? outcome}`
        : "Đối soát giao đủ, giao một phần hoặc hoàn kho",
      icon: (
        <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="M9 4h6a2 2 0 0 1 2 2v14H7V6a2 2 0 0 1 2-2Z" />
          <path d="M9 12.5 11.2 15 15.5 10" />
        </svg>
      ),
    },
  ];

  return (
    <div className="ops-stepper" aria-label="Tiến trình vận đơn đối tác">
      {steps.map((step, index) => {
        let state: "done" | "current" | "upcoming" | "cancelled" = "upcoming";
        if (shipmentStatus === "CANCELLED") {
          state = index === 0 ? "done" : index === 1 ? "cancelled" : "upcoming";
        } else if (!shipmentStatus) {
          state = index === 0 ? "current" : "upcoming";
        } else if (shipmentStatus === "RESULT_RECORDED") {
          state = "done";
        } else if (index < currentIndex) {
          state = "done";
        } else if (index === currentIndex) {
          state = "current";
        }
        return (
          <div
            key={step.key}
            className={`ops-stepper__step ops-stepper__step--${state}`}
          >
            <div className="ops-stepper__icon">{step.icon}</div>
            <div className="ops-stepper__text">
              <span className="ops-stepper__index">Bước {index + 1}</span>
              <strong>{step.title}</strong>
              <small>{step.desc}</small>
            </div>
          </div>
        );
      })}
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
