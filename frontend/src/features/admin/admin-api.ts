import { request } from "../../shared/api/client";
import type { Role } from "../auth/auth-api";

export interface Page<T> {
  items: T[];
  page: number;
  page_size: number;
  total: number;
}

export interface AdminUser {
  id: string;
  username: string;
  full_name: string | null;
  role: Role;
  warehouse_code: string | null;
  active: boolean;
  active_nonterminal_task_count: number;
  version: number;
}

export interface Carrier {
  id: string;
  code: string;
  name: string;
  active: boolean;
  daily_lot_limit: number | null;
  version: number;
}

function query(values: Record<string, string | number | boolean | undefined>) {
  const params = new URLSearchParams();
  Object.entries(values).forEach(([key, value]) => {
    if (value !== undefined && value !== "") params.set(key, String(value));
  });
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}

export const adminApi = {
  listUsers: (
    filters: { q?: string; page?: number; role?: string; active?: string } = {},
  ) =>
    request<{ items: AdminUser[]; pagination: { total_pages: number } }>(
      `/api/admin/users${query({ page: 1, page_size: 20, ...filters })}`,
    ),
  createUser: (payload: {
    username: string;
    full_name?: string;
    password: string;
    role: Exclude<Role, "DRIVER">;
  }) =>
    request<AdminUser>("/api/admin/users", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateUser: (
    id: string,
    payload: {
      expected_version: number;
      full_name?: string | null;
      active?: boolean;
      role?: Exclude<Role, "DRIVER">;
      new_password?: string;
    },
  ) =>
    request<AdminUser>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  listCarriers: (
    filters: {
      q?: string;
      page?: number;
      active?: string;
      capacity_configured?: string;
    } = {},
  ) =>
    request<Page<Carrier>>(
      `/api/admin/carriers${query({ page: 1, page_size: 20, ...filters })}`,
    ),
  createCarrier: (payload: {
    code: string;
    name: string;
    active: boolean;
    daily_lot_limit: number | null;
    reason?: string;
  }) =>
    request<Carrier>("/api/admin/carriers", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  updateCarrier: (
    id: string,
    payload: {
      expected_version: number;
      name?: string;
      active?: boolean;
      daily_lot_limit?: number | null;
      reason: string;
    },
  ) =>
    request<Carrier>(`/api/admin/carriers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
};
