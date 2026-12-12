import { apiError } from "../auth/api-error";
import type { UserRole } from "../auth/auth.types";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const USERNAME_PATTERN = /^[a-z0-9._-]{3,50}$/;
const WRITABLE_ROLES = new Set<UserRole>([
  "ADMIN",
  "COORDINATOR",
  "WAREHOUSE_STAFF",
]);
const READABLE_ROLES = new Set<UserRole>([...WRITABLE_ROLES, "DRIVER"]);

export interface AdminUserListQuery {
  q?: string;
  role?: UserRole;
  active?: boolean;
  warehouse_id?: string;
  page: number;
  page_size: number;
  sort: "created_at_desc" | "username_asc" | "updated_at_desc";
}

export interface CreateAdminUserInput {
  username: string;
  full_name?: string | null;
  password: string;
  role: Exclude<UserRole, "DRIVER">;
}

export interface UpdateAdminUserInput {
  expected_version: number;
  full_name?: string | null;
  active?: boolean;
  role?: Exclude<UserRole, "DRIVER">;
  new_password?: string;
}

function validation(details: { field: string; reason: string }[]): never {
  throw apiError(
    422,
    "VALIDATION_FAILED",
    "Dữ liệu tài khoản không hợp lệ.",
    details,
  );
}

function objectBody(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    validation([{ field: "body", reason: "must_be_object" }]);
  }
  return raw as Record<string, unknown>;
}

function rejectUnknown(
  record: Record<string, unknown>,
  allowed: readonly string[],
): void {
  const unknown = Object.keys(record).find((key) => !allowed.includes(key));
  if (unknown) validation([{ field: unknown, reason: "unknown_field" }]);
}

function parsePage(value: unknown, fallback: number, max: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^[0-9]+$/.test(value)) {
    throw apiError(400, "INVALID_QUERY", "Tham số phân trang không hợp lệ.");
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > max) {
    throw apiError(400, "INVALID_QUERY", "Tham số phân trang không hợp lệ.");
  }
  return parsed;
}

function parseUuid(value: unknown, field: string): string {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    throw apiError(400, "INVALID_ID", "UUID không hợp lệ.", [
      { field, reason: "invalid_uuid" },
    ]);
  }
  return value.toLowerCase();
}

function parseFullName(value: unknown): string | null {
  if (value === null) return null;
  if (typeof value !== "string") {
    validation([{ field: "full_name", reason: "invalid_string" }]);
  }
  const normalized = value.trim();
  if (normalized.length < 1 || normalized.length > 200) {
    validation([{ field: "full_name", reason: "required_1_to_200_chars" }]);
  }
  return normalized;
}

function parsePassword(value: unknown, field: string): string {
  if (typeof value !== "string" || value.length < 12 || value.length > 128) {
    validation([{ field, reason: "required_12_to_128_chars" }]);
  }
  return value;
}

function parseWritableRole(value: unknown): Exclude<UserRole, "DRIVER"> {
  if (value === "DRIVER") {
    throw apiError(
      409,
      "LEGACY_DRIVER_GRANT_DISABLED",
      "Không thể cấp mới vai trò tài xế nội bộ.",
    );
  }
  if (typeof value !== "string" || !WRITABLE_ROLES.has(value as UserRole)) {
    validation([{ field: "role", reason: "unsupported_role" }]);
  }
  return value as Exclude<UserRole, "DRIVER">;
}

export function validateAdminUserId(raw: string): string {
  return parseUuid(raw, "id");
}

export function validateAdminUserListQuery(
  raw: Record<string, unknown>,
): AdminUserListQuery {
  const allowed = [
    "q",
    "role",
    "active",
    "warehouse_id",
    "page",
    "page_size",
    "sort",
  ];
  const unknown = Object.keys(raw).find((key) => !allowed.includes(key));
  if (unknown) {
    throw apiError(
      400,
      "INVALID_QUERY",
      "Tham số truy vấn không được hỗ trợ.",
      [{ field: unknown, reason: "unknown_query_param" }],
    );
  }
  let q: string | undefined;
  if (raw.q !== undefined) {
    if (typeof raw.q !== "string" || raw.q.trim().length > 200) {
      throw apiError(400, "INVALID_QUERY", "Từ khóa tìm kiếm không hợp lệ.");
    }
    q = raw.q.trim() || undefined;
  }
  let role: UserRole | undefined;
  if (raw.role !== undefined) {
    if (
      typeof raw.role !== "string" ||
      !READABLE_ROLES.has(raw.role as UserRole)
    ) {
      throw apiError(400, "INVALID_QUERY", "Vai trò lọc không hợp lệ.");
    }
    role = raw.role as UserRole;
  }
  let active: boolean | undefined;
  if (raw.active !== undefined) {
    if (raw.active !== "true" && raw.active !== "false") {
      throw apiError(400, "INVALID_QUERY", "Trạng thái lọc không hợp lệ.");
    }
    active = raw.active === "true";
  }
  const sorts = ["created_at_desc", "username_asc", "updated_at_desc"] as const;
  const sort = raw.sort ?? "created_at_desc";
  if (
    typeof sort !== "string" ||
    !sorts.includes(sort as (typeof sorts)[number])
  ) {
    throw apiError(400, "INVALID_QUERY", "Cách sắp xếp không hợp lệ.");
  }
  return {
    ...(q ? { q } : {}),
    ...(role ? { role } : {}),
    ...(active !== undefined ? { active } : {}),
    ...(raw.warehouse_id !== undefined
      ? { warehouse_id: parseUuid(raw.warehouse_id, "warehouse_id") }
      : {}),
    page: parsePage(raw.page, 1, 2_147_483_647),
    page_size: parsePage(raw.page_size, 20, 100),
    sort: sort as AdminUserListQuery["sort"],
  };
}

export function validateCreateAdminUser(raw: unknown): CreateAdminUserInput {
  const body = objectBody(raw);
  rejectUnknown(body, ["username", "full_name", "password", "role"]);
  const username =
    typeof body.username === "string" ? body.username.trim().toLowerCase() : "";
  if (!USERNAME_PATTERN.test(username)) {
    validation([{ field: "username", reason: "invalid_username" }]);
  }
  return {
    username,
    ...(body.full_name !== undefined
      ? { full_name: parseFullName(body.full_name) }
      : {}),
    password: parsePassword(body.password, "password"),
    role: parseWritableRole(body.role),
  };
}

export function validateUpdateAdminUser(raw: unknown): UpdateAdminUserInput {
  const body = objectBody(raw);
  rejectUnknown(body, [
    "expected_version",
    "full_name",
    "active",
    "role",
    "new_password",
  ]);
  if (
    !Number.isSafeInteger(body.expected_version) ||
    (body.expected_version as number) < 1
  ) {
    validation([
      { field: "expected_version", reason: "positive_integer_required" },
    ]);
  }
  if (Object.keys(body).length === 1) {
    validation([{ field: "body", reason: "must_include_change" }]);
  }
  if (body.active !== undefined && typeof body.active !== "boolean") {
    validation([{ field: "active", reason: "must_be_boolean" }]);
  }
  return {
    expected_version: body.expected_version as number,
    ...(body.full_name !== undefined
      ? { full_name: parseFullName(body.full_name) }
      : {}),
    ...(body.active !== undefined ? { active: body.active as boolean } : {}),
    ...(body.role !== undefined ? { role: parseWritableRole(body.role) } : {}),
    ...(body.new_password !== undefined
      ? { new_password: parsePassword(body.new_password, "new_password") }
      : {}),
  };
}
