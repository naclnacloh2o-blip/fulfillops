// DRIVER remains readable during the migration because existing databases can
// contain historical driver accounts. New Sprint 3 account management never
// creates or grants that legacy role.
export const USER_ROLES = [
  "ADMIN",
  "COORDINATOR",
  "WAREHOUSE_STAFF",
  "DRIVER",
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export interface AuthenticatedSession {
  sessionId: string;
  expiresAt: Date;
  user: { id: string; username: string; role: UserRole };
}

export interface AuthRequest {
  method: string;
  headers: Record<string, string | string[] | undefined>;
  auth?: AuthenticatedSession;
}

export interface CookieResponse {
  append(name: string, value: string | readonly string[]): void;
}

export interface AuthResponse {
  user: AuthenticatedSession["user"];
  session_expires_at: string;
}
