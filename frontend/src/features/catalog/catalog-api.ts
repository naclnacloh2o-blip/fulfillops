import { request } from "../../shared/api/client";

export interface Pagination {
  page: number;
  page_size: number;
  total_items: number;
  total_pages: number;
}
export interface Page<T> {
  items: T[];
  pagination: Pagination;
}
export interface Product {
  id: string;
  product_code: string;
  name: string;
  unit: string;
  current_unit_price_vnd?: string;
  unit_weight_kg: string | null;
  active: boolean;
}
export interface Warehouse {
  id: string;
  warehouse_code: string;
  name: string;
  address: string;
  active: boolean;
}
export interface InventoryItem {
  id: string;
  warehouse_id: string;
  product_id: string;
  product_code: string;
  product_name: string;
  unit: string;
  quantity: number;
  reserved_quantity: number;
  available_quantity?: number;
  version: number;
  updated_at?: string;
}
export interface InventoryPage extends Page<InventoryItem> {
  inventory_status?: "KNOWN" | "UNKNOWN";
}
export interface InventoryMovement {
  id: string;
  movement_type: string;
  before_on_hand: number | null;
  delta_on_hand: number;
  after_on_hand: number;
  before_reserved: number | null;
  delta_reserved: number;
  after_reserved: number;
  reason: string | null;
  actor_id: string | null;
  created_at: string;
  reference_type: string | null;
  reference_id: string | null;
}

function query(params: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== "") search.set(key, String(value));
  });
  return search.toString();
}

export const catalogApi = {
  listProducts: (params: { page: number; page_size: number; q?: string }) =>
    request<Page<Product>>(`/api/products?${query(params)}`),
  createProduct: (
    payload: Omit<Product, "id" | "active" | "current_unit_price_vnd"> & {
      active?: boolean;
      current_unit_price_vnd: string;
    },
  ) =>
    request<Product>("/api/products", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateProduct: (id: string, payload: Partial<Omit<Product, "id">> & { acknowledge_warnings?: boolean }) =>
    request<Product>(`/api/products/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  listWarehouses: (params: { page: number; page_size: number; q?: string }) =>
    request<Page<Warehouse>>(`/api/warehouses?${query(params)}`),
  createWarehouse: (
    payload: Omit<Warehouse, "id" | "active"> & { active?: boolean },
  ) =>
    request<Warehouse>("/api/warehouses", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateWarehouse: (id: string, payload: Partial<Omit<Warehouse, "id">> & { acknowledge_warnings?: boolean }) =>
    request<Warehouse>(`/api/warehouses/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  listInventory: (
    warehouseId: string,
    params: { page: number; page_size: number; product_code?: string },
  ) =>
    request<InventoryPage>(
      `/api/warehouses/${encodeURIComponent(warehouseId)}/inventory?${query(params)}`,
    ),
  updateInventory: (
    warehouseId: string,
    productId: string,
    payload: { quantity: number; expected_version?: number; reason: string },
  ) =>
    request<InventoryItem>(
      `/api/warehouses/${encodeURIComponent(warehouseId)}/inventory/${encodeURIComponent(productId)}`,
      { method: "PUT", body: JSON.stringify(payload) },
    ),
  listMovements: (
    warehouseId: string,
    productId: string,
    params: {
      page?: number;
      movement_type?: string;
      from?: string;
      to?: string;
    } = {},
  ) =>
    request<Page<InventoryMovement>>(
      `/api/warehouses/${encodeURIComponent(warehouseId)}/inventory/${encodeURIComponent(productId)}/movements?${query({
        page: params.page ?? 1,
        page_size: 20,
        movement_type: params.movement_type,
        from: params.from,
        to: params.to,
      })}`,
    ),
};
