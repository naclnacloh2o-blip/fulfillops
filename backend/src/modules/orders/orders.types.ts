import { UserRole } from "../auth/auth.types";

export type OrderStatus = "DRAFT" | "CONFIRMED" | "CANCELLED";
export type ProductUnit = "cai" | "hop" | "thung" | "chai" | "tui" | "goi";
export type AvailabilityStatus = "ENOUGH" | "SHORTAGE" | "UNKNOWN";
export type OrderSource = "MANUAL" | "CSV_IMPORT";

export interface OrderItemInput {
  product_id: string;
  quantity: number;
  unit_price_vnd?: bigint;
}

export interface CreateOrderInput {
  order_code: string;
  recipient_name: string;
  delivery_address: string;
  recipient_phone?: string | null;
  expected_delivery_at?: Date | null;
  items: OrderItemInput[];
}

export interface UpdateOrderInput {
  reason: string;
  expected_version?: number;
  order_code?: string;
  recipient_name?: string;
  delivery_address?: string;
  recipient_phone?: string | null;
  expected_delivery_at?: Date | null;
  items?: OrderItemInput[];
}

export interface ListOrdersQuery {
  page: number;
  page_size: number;
  status?: OrderStatus;
  q?: string;
  import_batch_id?: string;
  fulfillment_status?: string;
  expected_delivery_at?: Date;
}

export interface CoordinatorOrderItemResponse {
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

export interface CoordinatorOrderResponse {
  can_edit_contact: boolean;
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
  source: OrderSource | null;
  import_batch_id: string | null;
  version: number;
  updated_by: string | null;
  confirmed_by: string | null;
  cancelled_by: string | null;
  cancel_reason: string | null;
  item_type_count: number;
  order_total_vnd: string;
  items: CoordinatorOrderItemResponse[];
}

export type CoordinatorOrderListItemResponse = Omit<
  CoordinatorOrderResponse,
  "items" | "can_edit_contact"
>;

export interface MinimalOrderItemResponse {
  product_code_snapshot: string;
  product_name_snapshot: string;
  unit_snapshot: ProductUnit;
  quantity: number;
}

export interface MinimalOrderResponse {
  id: string;
  order_code: string;
  status: OrderStatus;
  item_type_count: number;
  items: MinimalOrderItemResponse[];
}

export type MinimalOrderListItemResponse = Omit<MinimalOrderResponse, "items">;

export type OrderDetailResponse =
  | CoordinatorOrderResponse
  | MinimalOrderResponse;

export type OrderListItemResponse =
  | CoordinatorOrderListItemResponse
  | MinimalOrderListItemResponse;

export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    page: number;
    page_size: number;
    total_items: number;
    total_pages: number;
  };
}

export interface OrderAuditItemResponse {
  id: string;
  action: string;
  actor_id: string | null;
  before_state: unknown;
  after_state: unknown;
  reason: string | null;
  created_at: string;
}

export interface OrderAvailabilityItemResponse {
  product_code: string;
  product_name: string;
  unit: ProductUnit;
  required_quantity: number;
  available_quantity: number | null;
  shortage_quantity: number | null;
  status: AvailabilityStatus;
}

export interface OrderAvailabilityWarehouseResponse {
  warehouse_id: string;
  warehouse_code: string;
  warehouse_name: string;
  status: AvailabilityStatus;
  items: OrderAvailabilityItemResponse[];
}

export interface OrderAvailabilityResponse {
  order_id: string;
  order_code: string;
  calculated_at: string;
  reservation_created: false;
  can_confirm: boolean;
  distance_ranking: "UNAVAILABLE";
  warehouses: OrderAvailabilityWarehouseResponse[];
}

export interface CsvRowErrorDetail {
  row: number;
  field: string;
  reason: string;
}

export interface CsvImportSuccessResponse {
  created_order_count: number;
  created_item_count: number;
  import_batch_id: string;
  status: "DRAFT";
}

export interface OrderItemRecord {
  id: string;
  orderId: string;
  productId: string;
  quantity: number;
  productCodeSnapshot: string;
  productNameSnapshot: string;
  unitSnapshot: ProductUnit;
  unitPriceVndSnapshot: bigint;
  unitWeightKgSnapshot: unknown;
}

export interface OrderRecord {
  closedShortAt?: Date | null;
  _count?: { allocations: number };
  id: string;
  orderCode: string;
  recipientName: string;
  deliveryAddress: string;
  recipientPhone?: string | null;
  expectedDeliveryAt?: Date | null;
  status: OrderStatus;
  source?: OrderSource | null;
  importBatchId?: string | null;
  itemTypeCount?: number;
  orderTotalVnd?:
    | { toString(): string; toFixed?(digits: number): string }
    | bigint
    | number
    | string;
  version?: number;
  createdById: string;
  updatedById?: string | null;
  confirmedById?: string | null;
  cancelledById?: string | null;
  cancelReason?: string | null;
  confirmedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  items: OrderItemRecord[];
}

export type OrderSummaryRecord = Omit<OrderRecord, "items">;

export type RoleForProjection = UserRole;
