import { apiError } from "../auth/api-error";

const CODE_PATTERN = /^[a-z0-9_-]{1,50}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export interface WarehouseWriteInput { warehouse_code?: string; name?: string; address?: string; active?: boolean; acknowledge_warnings?: boolean }
export interface WarehouseListQuery { page: number; page_size: number; active?: boolean; q?: string }

function fail(details: { field: string; reason: string }[]): never { throw apiError(422, "VALIDATION_FAILED", "Dữ liệu kho không hợp lệ.", details); }
function pageValue(value: unknown, fallback: number, max: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^[0-9]+$/.test(value)) throw apiError(400, "INVALID_PAGINATION", "Tham số phân trang không hợp lệ.");
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > max) throw apiError(400, "INVALID_PAGINATION", "Tham số phân trang không hợp lệ.");
  return parsed;
}
export function validateWarehouseId(id: string): string {
  if (!UUID_PATTERN.test(id)) throw apiError(400, "INVALID_ID", "UUID không hợp lệ.");
  return id.toLowerCase();
}
export function validateWarehouseListQuery(raw: Record<string, unknown>): WarehouseListQuery {
  const allowed = new Set(["page", "page_size", "active", "q"]);
  const unknown = Object.keys(raw).find((key) => !allowed.has(key));
  if (unknown) throw apiError(400, "INVALID_QUERY", "Tham số truy vấn không được hỗ trợ.", [{ field: unknown, reason: "unknown_query_param" }]);
  const page = pageValue(raw.page, 1, 2_147_483_647);
  const page_size = pageValue(raw.page_size, 20, 100);
  let active: boolean | undefined;
  if (raw.active !== undefined) {
    if (raw.active !== "true" && raw.active !== "false") throw apiError(400, "INVALID_QUERY", "Tham số active không hợp lệ.", [{ field: "active", reason: "must_be_boolean" }]);
    active = raw.active === "true";
  }
  let q: string | undefined;
  if (raw.q !== undefined) {
    if (typeof raw.q !== "string" || raw.q.trim().length > 200) throw apiError(400, "INVALID_QUERY", "Từ khóa tìm kiếm không hợp lệ.", [{ field: "q", reason: "invalid_query" }]);
    q = raw.q.trim() || undefined;
  }
  return { page, page_size, active, q };
}
export function validateWarehouseBody(raw: unknown, partial: boolean): WarehouseWriteInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) fail([{ field: "body", reason: "must_be_object" }]);
  const record = raw as Record<string, unknown>;
  const allowed = new Set(["warehouse_code", "name", "address", ...(partial ? ["active", "acknowledge_warnings"] : [])]);
  const details: { field: string; reason: string }[] = [];
  for (const key of Object.keys(record)) if (!allowed.has(key)) details.push({ field: key, reason: "unknown_field" });
  if (partial && Object.keys(record).length === 0) details.push({ field: "body", reason: "must_not_be_empty" });
  for (const field of partial ? [] : ["warehouse_code", "name", "address"]) if (!(field in record)) details.push({ field, reason: "required" });
  const result: WarehouseWriteInput = {};
  if ("warehouse_code" in record) {
    const value = typeof record.warehouse_code === "string" ? record.warehouse_code.trim().toLowerCase() : "";
    if (!CODE_PATTERN.test(value)) details.push({ field: "warehouse_code", reason: "invalid_code" }); else result.warehouse_code = value;
  }
  for (const [field, max] of [["name", 200], ["address", 500]] as const) {
    if (field in record) {
      const value = typeof record[field] === "string" ? record[field].trim() : "";
      if (value.length < 1 || value.length > max) details.push({ field, reason: "invalid_length" }); else result[field] = value;
    }
  }
  if ("active" in record) {
    if (typeof record.active !== "boolean") details.push({ field: "active", reason: "must_be_boolean" }); else result.active = record.active;
  }
  if ("acknowledge_warnings" in record) {
    if (record.acknowledge_warnings !== true) details.push({ field: "acknowledge_warnings", reason: "must_be_true" }); else result.acknowledge_warnings = true;
  }
  if (details.length) fail(details);
  return result;
}
