import { ApiError, request } from "../../shared/api/client";
import type { Role } from "../auth/auth-api";

export type OrderStatus = "DRAFT" | "CONFIRMED" | "CANCELLED";
export type ProductUnit = "cai" | "hop" | "thung" | "chai" | "tui" | "goi";
export type AvailabilityStatus = "ENOUGH" | "SHORTAGE" | "UNKNOWN";

export const UNIT_LABELS: Record<ProductUnit, string> = {
  cai: "cái",
  hop: "hộp",
  thung: "thùng",
  chai: "chai",
  tui: "túi",
  goi: "gói",
};

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  DRAFT: "Nháp (DRAFT)",
  CONFIRMED: "Đã xác nhận (CONFIRMED)",
  CANCELLED: "Đã hủy (CANCELLED)",
};

export const AVAILABILITY_LABELS: Record<AvailabilityStatus, string> = {
  ENOUGH: "Đủ hàng (ENOUGH)",
  SHORTAGE: "Thiếu hàng (SHORTAGE)",
  UNKNOWN: "Chưa rõ tồn (UNKNOWN)",
};

export interface CoordinatorOrderItem {
  id: string;
  product_id: string;
  product_code_snapshot: string;
  product_name_snapshot: string;
  unit_snapshot: ProductUnit;
  quantity: number;
  unit_price_vnd_snapshot: string;
  unit_weight_kg_snapshot: string | null;
  line_total_vnd: string;
}

export interface MinimalOrderItem {
  product_code_snapshot: string;
  product_name_snapshot: string;
  unit_snapshot: ProductUnit;
  quantity: number;
}

export interface CoordinatorOrderDetail {
  id: string;
  order_code: string;
  recipient_name: string;
  delivery_address: string;
  recipient_phone: string | null;
  expected_delivery_at: string | null;
  status: OrderStatus;
  created_by: string;
  confirmed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  source?: string;
  import_batch_id?: string | null;
  version?: number;
  updated_by?: string | null;
  confirmed_by?: string | null;
  cancelled_by?: string | null;
  cancel_reason?: string | null;
  can_edit_contact?: boolean;
  item_type_count: number;
  order_total_vnd: string;
  items: CoordinatorOrderItem[];
}

export interface MinimalOrderDetail {
  id: string;
  order_code: string;
  status: OrderStatus;
  item_type_count: number;
  items: MinimalOrderItem[];
}

export type OrderDetail = CoordinatorOrderDetail | MinimalOrderDetail;

export interface OrderListItem {
  id: string;
  order_code: string;
  status: OrderStatus;
  item_type_count: number;
  recipient_name?: string;
  delivery_address?: string;
  recipient_phone?: string | null;
  expected_delivery_at?: string | null;
  created_by?: string;
  confirmed_at?: string | null;
  cancelled_at?: string | null;
  created_at?: string;
  updated_at?: string;
  order_total_vnd?: string;
}

export interface OrderFulfillmentProgress {
  order_id: string;
  status: OrderStatus;
  fulfillment_status: "CANCELLED" | "CLOSED_SHORT" | "DELIVERED" | "IN_TRANSIT" | "PARTIALLY_DELIVERED" |
    "EXCEPTION" | "READY_FOR_TRANSPORT" | "PREPARING" | "UNALLOCATED";
  items: Array<{ order_item_id: string; product_code: string; ordered_quantity: number; delivered_quantity: number;
    allocated_quantity: number; warehouse_held_quantity: number; handed_over_quantity: number;
    missing_quantity: number; supplemental_in_process_quantity: number; returned_total_quantity: number;
    lost_quantity: number; outside_warehouse_quantity: number;
  }>;
}

export interface PaginatedList<T> {
  items: T[];
  pagination: {
    page: number;
    page_size: number;
    total_items: number;
    total_pages: number;
  };
}

export interface OrderAvailabilityItem {
  product_code: string;
  product_name: string;
  unit: ProductUnit;
  required_quantity: number;
  available_quantity: number | null;
  shortage_quantity: number | null;
  status: AvailabilityStatus;
}

export interface OrderAvailabilityWarehouse {
  warehouse_id: string;
  warehouse_code: string;
  warehouse_name: string;
  status: AvailabilityStatus;
  items: OrderAvailabilityItem[];
}

export interface OrderAvailability {
  order_id: string;
  order_code: string;
  calculated_at: string;
  reservation_created: false;
  can_confirm: boolean;
  distance_ranking: "UNAVAILABLE";
  warehouses: OrderAvailabilityWarehouse[];
}

export interface CatalogProductOption {
  id: string;
  product_code: string;
  name: string;
  unit: ProductUnit;
  current_unit_price_vnd: string;
  unit_weight_kg: string | null;
  active: boolean;
}

export interface CsvImportSuccess {
  created_order_count: number;
  created_item_count: number;
  status: "DRAFT";
  import_batch_id?: string;
}

export interface OrderAuditItem {
  id: string;
  action: string;
  actor_id: string;
  before_state: unknown;
  after_state: unknown;
  reason: string | null;
  created_at: string;
}

export interface CsvErrorDetailItem {
  row?: number;
  field?: string;
  reason?: string;
}

export class CsvImportApiError extends ApiError {
  details: CsvErrorDetailItem[];
  errorCountReturned: number;
  hasMoreErrors: boolean;

  constructor(
    status: number,
    code: string,
    message: string,
    details: CsvErrorDetailItem[] = [],
    errorCountReturned = details.length,
    hasMoreErrors = false,
  ) {
    super(status, code, message);
    this.name = "CsvImportApiError";
    this.details = details;
    this.errorCountReturned = errorCountReturned;
    this.hasMoreErrors = hasMoreErrors;
  }
}

function readCsrfCookie(): string | undefined {
  const name =
    location.protocol === "https:"
      ? "__Host-fulfillops_csrf"
      : "fulfillops_csrf";
  return document.cookie
    .split("; ")
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

export function isCoordinatorOrder(
  order: OrderDetail,
  role: Role,
): order is CoordinatorOrderDetail {
  return role === "COORDINATOR" && "recipient_name" in order;
}

export function formatVnd(decimalString: string | undefined): string {
  if (!decimalString) return "0 ₫";
  const cleaned = decimalString.trim();
  if (!/^[0-9]+$/.test(cleaned)) return `${decimalString} ₫`;
  const withDots = cleaned.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${withDots} ₫`;
}

export function formatVnDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      dateStyle: "short",
      timeStyle: "medium",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const ordersApi = {
  suggestCode: () =>
    request<{ order_code: string }>("/api/orders/suggest-code"),

  listOrders: (params: {
    page?: number;
    page_size?: number;
    status?: string;
    q?: string;
    import_batch_id?: string;
    fulfillment_status?: string;
    expected_delivery_at?: string;
  }) => {
    const search = new URLSearchParams();
    if (params.page !== undefined) search.set("page", String(params.page));
    if (params.page_size !== undefined) {
      search.set("page_size", String(params.page_size));
    }
    if (params.status) search.set("status", params.status);
    if (params.q && params.q.trim()) search.set("q", params.q.trim());
    if (params.fulfillment_status) search.set("fulfillment_status", params.fulfillment_status);
    if (params.expected_delivery_at) search.set("expected_delivery_at", params.expected_delivery_at);
    if (params.import_batch_id?.trim()) search.set("import_batch_id", params.import_batch_id.trim());
    const qs = search.toString();
    return request<PaginatedList<OrderListItem>>(
      `/api/orders${qs ? `?${qs}` : ""}`,
    );
  },

  getOrder: (id: string) =>
    request<OrderDetail>(`/api/orders/${encodeURIComponent(id)}`),

  createOrder: (payload: {
    order_code: string;
    recipient_name: string;
    delivery_address: string;
    recipient_phone?: string | null;
    expected_delivery_at?: string | null;
    items: { product_id: string; quantity: number; unit_price_vnd?: string }[];
  }) =>
    request<CoordinatorOrderDetail>("/api/orders", {
      method: "POST",
      body: JSON.stringify(payload),
    }),

  updateOrder: (
    id: string,
    payload: {
      order_code?: string;
      recipient_name?: string;
      delivery_address?: string;
      recipient_phone?: string | null;
      expected_delivery_at?: string | null;
      items?: { product_id: string; quantity: number; unit_price_vnd?: string }[];
      expected_version?: number;
      reason: string;
    },
  ) =>
    request<CoordinatorOrderDetail>(`/api/orders/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),

  confirmOrder: (id: string, warehouseId: string) =>
    request<CoordinatorOrderDetail>(
      `/api/orders/${encodeURIComponent(id)}/confirm`,
      {
        method: "POST",
        body: JSON.stringify({ warehouse_id: warehouseId }),
      },
    ),

  reallocate: (id: string, allocationId: string, warehouseId: string, reason: string) =>
    request<{ allocation_id: string }>(`/api/orders/${encodeURIComponent(id)}/reallocate`, {
      method: "POST",
      body: JSON.stringify({ allocation_id: allocationId, warehouse_id: warehouseId, reason }),
    }),

  cancelOrder: (id: string, reason?: string) =>
    request<CoordinatorOrderDetail>(
      `/api/orders/${encodeURIComponent(id)}/cancel`,
      reason?.trim()
        ? { method: "POST", body: JSON.stringify({ reason: reason.trim() }) }
        : { method: "POST" },
    ),

  getAudit: (id: string, page = 1) =>
    request<PaginatedList<OrderAuditItem>>(`/api/orders/${encodeURIComponent(id)}/audit?page=${page}&page_size=20`),

  getFulfillmentProgress: (id: string) =>
    request<OrderFulfillmentProgress>(`/api/transport/orders/${encodeURIComponent(id)}/progress`),

  getAvailability: (id: string) =>
    request<OrderAvailability>(
      `/api/orders/${encodeURIComponent(id)}/availability`,
    ),

  listCatalogProducts: async (): Promise<CatalogProductOption[]> => {
    const firstPage = await request<PaginatedList<CatalogProductOption>>(
      "/api/products?page=1&page_size=100",
    );
    const products = [...firstPage.items];
    for (let page = 2; page <= firstPage.pagination.total_pages; page += 1) {
      const nextPage = await request<PaginatedList<CatalogProductOption>>(
        `/api/products?page=${page}&page_size=100`,
      );
      products.push(...nextPage.items);
    }
    return products;
  },

  importCsv: async (file: File): Promise<CsvImportSuccess> => {
    const formData = new FormData();
    formData.append("file", file);
    const headers = new Headers();
    headers.set("Accept", "application/json");
    const csrf = readCsrfCookie();
    if (csrf) {
      headers.set("X-CSRF-Token", decodeURIComponent(csrf));
    }

    let response: Response;
    try {
      response = await fetch("/api/order-imports/csv", {
        method: "POST",
        headers,
        body: formData,
        credentials: "same-origin",
      });
    } catch {
      throw new CsvImportApiError(
        0,
        "CONNECTION_ERROR",
        "Không thể kết nối đến máy chủ. Vui lòng kiểm tra kết nối và thử lại.",
      );
    }

    if (!response.ok) {
      if (response.status === 500) {
        const id = response.headers.get("X-Request-Id");
        throw new CsvImportApiError(500, "INTERNAL_ERROR",
          "Không thể lưu đơn hàng. Vui lòng thử lại." + (id ? " Mã tra cứu: " + id : ""));
      }
      if (response.status === 401) {
        window.dispatchEvent(new Event("fulfillops:session-expired"));
      }
      const body: unknown = await response.json().catch(() => null);
      const errObj =
        body && typeof body === "object"
          ? (body as {
              code?: unknown;
              message?: unknown;
              details?: unknown;
              error_count_returned?: unknown;
              has_more_errors?: unknown;
            })
          : {};
      const details = Array.isArray(errObj.details)
        ? (errObj.details as CsvErrorDetailItem[])
        : [];
      const errorCountReturned =
        typeof errObj.error_count_returned === "number"
          ? errObj.error_count_returned
          : details.length;
      const hasMoreErrors = Boolean(errObj.has_more_errors);

      throw new CsvImportApiError(
        response.status,
        typeof errObj.code === "string" ? errObj.code : "HTTP_ERROR",
        typeof errObj.message === "string"
          ? errObj.message
          : "Không thể nhập file CSV.",
        details,
        errorCountReturned,
        hasMoreErrors,
      );
    }

    return (await response.json()) as CsvImportSuccess;
  },
};
