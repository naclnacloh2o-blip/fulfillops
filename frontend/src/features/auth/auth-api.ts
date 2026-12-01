import { request } from "../../shared/api/client";

export type Role = "ADMIN" | "COORDINATOR" | "WAREHOUSE_STAFF" | "DRIVER";
export interface Session {
  user: { id: string; username: string; role: Role };
  session_expires_at: string;
}

export const authApi = {
  mode: () => request<{ enabled: boolean }>("/api/carrier-demo/mode"),
  login: (username: string, password: string) =>
    request<Session>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  me: (signal?: AbortSignal) => request<Session>("/api/auth/me", { signal }),
  logout: () => request<void>("/api/auth/logout", { method: "POST" }),
};
