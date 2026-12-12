import { apiError } from "../auth/api-error";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE = /^[A-Z0-9_-]{1,30}$/;

function object(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw apiError(422, "VALIDATION_FAILED", "Dữ liệu đối tác không hợp lệ.");
  return raw as Record<string, unknown>;
}

export function validateCarrierId(id: string): string {
  if (!UUID.test(id)) throw apiError(400, "INVALID_ID", "UUID không hợp lệ.");
  return id.toLowerCase();
}

export function validateCarrierList(raw: Record<string, unknown>) {
  const allowed = new Set(["q", "active", "page", "page_size"]);
  const unknown = Object.keys(raw).find((key) => !allowed.has(key));
  if (unknown) throw apiError(400, "INVALID_QUERY", "Tham số truy vấn không được hỗ trợ.");
  const integer = (value: unknown, fallback: number, max: number) => {
    if (value === undefined) return fallback;
    const parsed = typeof value === "string" && /^\d+$/.test(value) ? Number(value) : NaN;
    if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > max) throw apiError(400, "INVALID_PAGINATION", "Phân trang không hợp lệ.");
    return parsed;
  };
  let active: boolean | undefined;
  if (raw.active !== undefined) {
    if (raw.active !== "true" && raw.active !== "false") throw apiError(400, "INVALID_QUERY", "Trạng thái không hợp lệ.");
    active = raw.active === "true";
  }
  if (raw.q !== undefined && (typeof raw.q !== "string" || raw.q.trim().length > 200)) throw apiError(400, "INVALID_QUERY", "Từ khóa không hợp lệ.");
  return { page: integer(raw.page, 1, 2_147_483_647), page_size: integer(raw.page_size, 20, 100), q: typeof raw.q === "string" ? raw.q.trim() || undefined : undefined, active };
}

export function validateCreateCarrier(raw: unknown) {
  const value = object(raw);
  const unknown = Object.keys(value).find((key) => !["code", "name"].includes(key));
  const code = typeof value.code === "string" ? value.code.trim().toUpperCase() : "";
  const name = typeof value.name === "string" ? value.name.trim() : "";
  if (unknown || !CODE.test(code) || name.length < 1 || name.length > 200) throw apiError(422, "VALIDATION_FAILED", "Mã hoặc tên đối tác không hợp lệ.");
  return { code, name };
}

export function validateUpdateCarrier(raw: unknown) {
  const value = object(raw);
  const unknown = Object.keys(value).find((key) => !["name", "active", "expected_version"].includes(key));
  if (unknown || !Number.isInteger(value.expected_version) || (value.expected_version as number) < 1) throw apiError(422, "VALIDATION_FAILED", "Phiên bản cập nhật không hợp lệ.");
  const result: { name?: string; active?: boolean; expected_version: number } = { expected_version: value.expected_version as number };
  if ("name" in value) {
    if (typeof value.name !== "string" || value.name.trim().length < 1 || value.name.trim().length > 200) throw apiError(422, "VALIDATION_FAILED", "Tên đối tác không hợp lệ.");
    result.name = value.name.trim();
  }
  if ("active" in value) {
    if (typeof value.active !== "boolean") throw apiError(422, "VALIDATION_FAILED", "Trạng thái đối tác không hợp lệ.");
    result.active = value.active;
  }
  if (result.name === undefined && result.active === undefined) throw apiError(422, "VALIDATION_FAILED", "Không có thay đổi đối tác.");
  return result;
}
