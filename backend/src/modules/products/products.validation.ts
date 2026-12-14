import { apiError } from "../auth/api-error";

const CODE_PATTERN = /^[a-z0-9_-]{1,50}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UNITS = new Set(["cai", "hop", "thung", "chai", "tui", "goi"]);
const MAX_PRICE_TEXT = "9223372036854775807";

export interface ProductWriteInput {
  product_code?: string;
  name?: string;
  unit?: string;
  current_unit_price_vnd?: string;
  unit_weight_kg?: string | null;
  active?: boolean;
  acknowledge_warnings?: boolean;
}

export interface ProductListQuery {
  page: number;
  page_size: number;
  active?: boolean;
  q?: string;
}

function validationError(details: { field: string; reason: string }[]): never {
  throw apiError(422, "VALIDATION_FAILED", "Dữ liệu sản phẩm không hợp lệ.", details);
}

function parsePositiveInt(value: unknown, fallback: number, max: number): number {
  if (value === undefined) return fallback;
  if (typeof value !== "string" || !/^[0-9]+$/.test(value)) {
    throw apiError(400, "INVALID_PAGINATION", "Tham số phân trang không hợp lệ.");
  }
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > max) {
    throw apiError(400, "INVALID_PAGINATION", "Tham số phân trang không hợp lệ.");
  }
  return parsed;
}

export function validateProductListQuery(raw: Record<string, unknown>): ProductListQuery {
  const allowed = new Set(["page", "page_size", "active", "q"]);
  const unknown = Object.keys(raw).find((key) => !allowed.has(key));
  if (unknown) {
    throw apiError(400, "INVALID_QUERY", "Tham số truy vấn không được hỗ trợ.", [
      { field: unknown, reason: "unknown_query_param" },
    ]);
  }
  const page = parsePositiveInt(raw.page, 1, 2_147_483_647);
  const page_size = parsePositiveInt(raw.page_size, 20, 100);
  let active: boolean | undefined;
  if (raw.active !== undefined) {
    if (raw.active !== "true" && raw.active !== "false") {
      throw apiError(400, "INVALID_QUERY", "Tham số active không hợp lệ.", [
        { field: "active", reason: "must_be_boolean" },
      ]);
    }
    active = raw.active === "true";
  }
  let q: string | undefined;
  if (raw.q !== undefined) {
    if (typeof raw.q !== "string" || raw.q.trim().length > 200) {
      throw apiError(400, "INVALID_QUERY", "Từ khóa tìm kiếm không hợp lệ.", [
        { field: "q", reason: "invalid_query" },
      ]);
    }
    q = raw.q.trim() || undefined;
  }
  return { page, page_size, active, q };
}

export function validateProductId(id: string): string {
  if (!UUID_PATTERN.test(id)) throw apiError(400, "INVALID_ID", "UUID không hợp lệ.");
  return id.toLowerCase();
}

export function validateProductBody(raw: unknown, partial: boolean): ProductWriteInput {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) validationError([{ field: "body", reason: "must_be_object" }]);
  const record = raw as Record<string, unknown>;
  const allowed = new Set(["product_code", "name", "unit", "current_unit_price_vnd", "unit_weight_kg", ...(partial ? ["active", "acknowledge_warnings"] : [])]);
  const details: { field: string; reason: string }[] = [];
  for (const key of Object.keys(record)) if (!allowed.has(key)) details.push({ field: key, reason: "unknown_field" });
  if (partial && Object.keys(record).length === 0) details.push({ field: "body", reason: "must_not_be_empty" });
  for (const field of partial ? [] : ["product_code", "name", "unit", "current_unit_price_vnd"]) {
    if (!(field in record)) details.push({ field, reason: "required" });
  }

  const result: ProductWriteInput = {};
  if ("product_code" in record) {
    const value = typeof record.product_code === "string" ? record.product_code.trim().toLowerCase() : "";
    if (!CODE_PATTERN.test(value)) details.push({ field: "product_code", reason: "invalid_code" }); else result.product_code = value;
  }
  if ("name" in record) {
    const value = typeof record.name === "string" ? record.name.trim() : "";
    if (value.length < 1 || value.length > 200) details.push({ field: "name", reason: "invalid_length" }); else result.name = value;
  }
  if ("unit" in record) {
    if (typeof record.unit !== "string" || !UNITS.has(record.unit)) details.push({ field: "unit", reason: "invalid_unit" }); else result.unit = record.unit;
  }
  if ("current_unit_price_vnd" in record) {
    const value = record.current_unit_price_vnd;
    if (typeof value !== "string" || !/^[0-9]+$/.test(value)) {
      details.push({ field: "current_unit_price_vnd", reason: "invalid_price" });
    } else {
      const normalized = value.replace(/^0+/, "") || "0";
      if (
        normalized.length > MAX_PRICE_TEXT.length ||
        (normalized.length === MAX_PRICE_TEXT.length && normalized > MAX_PRICE_TEXT)
      ) {
        details.push({ field: "current_unit_price_vnd", reason: "invalid_price" });
      } else {
        result.current_unit_price_vnd = normalized;
      }
    }
  }
  if ("unit_weight_kg" in record) {
    const value = record.unit_weight_kg;
    if (value === null) result.unit_weight_kg = null;
    else if (typeof value !== "string" || !/^\d+(\.\d{1,3})?$/.test(value) || Number(value) <= 0 || Number(value) > 100000) details.push({ field: "unit_weight_kg", reason: "invalid_weight" });
    else result.unit_weight_kg = value;
  }
  if ("active" in record) {
    if (typeof record.active !== "boolean") details.push({ field: "active", reason: "must_be_boolean" }); else result.active = record.active;
  }
  if ("acknowledge_warnings" in record) {
    if (record.acknowledge_warnings !== true) details.push({ field: "acknowledge_warnings", reason: "must_be_true" }); else result.acknowledge_warnings = true;
  }
  if (details.length > 0) validationError(details);
  return result;
}
