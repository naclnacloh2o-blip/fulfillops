import { request } from "../../shared/api/client";
import type { Role } from "../auth/auth-api";

export type ManagedRole = Exclude<Role, "DRIVER">;

export interface AdminUser {
  id: string;
  username: string;
  full_name: string | null;
  role: Role;
  warehouse_id: string | null;
  warehouse_code: string | null;
  active: boolean;
  last_login_at: string | null;
  active_nonterminal_task_count: number;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface AdminUserPage {
  items: AdminUser[];
  pagination: {
    page: number;
    page_size: number;
    total_items: number;
    total_pages: number;
  };
}

export interface AdminCarrier {
  id: string;
  code: string;
  name: string;
  active: boolean;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface AdminCarrierPage {
  items: AdminCarrier[];
  pagination: AdminUserPage["pagination"];
}

function query(values: Record<string, string | number | boolean | undefined>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const encoded = params.toString();
  return encoded ? `?${encoded}` : "";
}

export const adminApi = {
  listUsers: (
    filters: { q?: string; role?: string; active?: string; page?: number },
    signal: AbortSignal,
  ) =>
    request<AdminUserPage>(
      `/api/admin/users${query({ page: 1, page_size: 20, sort: "username_asc", ...filters })}`,
      { signal },
    ),
  getUser: (id: string, signal: AbortSignal) =>
    request<AdminUser>(`/api/admin/users/${encodeURIComponent(id)}`, { signal }),
  createUser: (payload: {
    username: string;
    full_name?: string;
    password: string;
    role: ManagedRole;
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
      role?: ManagedRole;
      active?: boolean;
      new_password?: string;
    },
  ) =>
    request<AdminUser>(`/api/admin/users/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  listCarriers: (filters: { q?: string; active?: string; page?: number }, signal?: AbortSignal) =>
    request<AdminCarrierPage>(`/api/admin/carriers${query({ page: 1, page_size: 20, ...filters })}`, { signal }),
  createCarrier: (payload: { code: string; name: string }) =>
    request<AdminCarrier>("/api/admin/carriers", { method: "POST", body: JSON.stringify(payload) }),
  updateCarrier: (id: string, payload: { name?: string; active?: boolean; expected_version: number }) =>
    request<AdminCarrier>(`/api/admin/carriers/${encodeURIComponent(id)}`, { method: "PATCH", body: JSON.stringify(payload) }),
};
