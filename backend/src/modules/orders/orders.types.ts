import { UserRole } from "../auth/auth.types";

export type OrderStatus = "DRAFT" | "CONFIRMED" | "CANCELLED";
export type ProductUnit = "cai" | "hop" | "thung" | "chai" | "tui" | "goi";
export type AvailabilityStatus = "ENOUGH" | "SHORTAGE" | "UNKNOWN";

export interface OrderItemInput {
  product_id: string;
  quantity: number;
}

export interface CreateOrderInput {
  order_code: string;
  recipient_name: string;
  delivery_address: string;
  items: OrderItemInput[];
}

export interface UpdateOrderInput {
  order_code?: string;
  recipient_name?: string;
  delivery_address?: string;
  items?: OrderItemInput[];
}

export interface ListOrdersQuery {
  page: number;
  page_size: number;
  status?: OrderStatus;
  q?: string;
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
  id: string;
  order_code: string;
  recipient_name: string;
  delivery_address: string;
  status: OrderStatus;
  created_by: string;
  confirmed_at: string | null;
  cancelled_at: string | null;
  created_at: string;
  updated_at: string;
  item_type_count: number;
  order_total_vnd: string;
  items: CoordinatorOrderItemResponse[];
}

export type CoordinatorOrderListItemResponse = Omit<
  CoordinatorOrderResponse,
  "items"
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
  id: string;
  orderCode: string;
  recipientName: string;
  deliveryAddress: string;
  status: OrderStatus;
  createdById: string;
  confirmedAt: Date | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  items: OrderItemRecord[];
}

export type RoleForProjection = UserRole;