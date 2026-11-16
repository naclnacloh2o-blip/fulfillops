import { apiError } from "../auth/api-error";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const CODE_PATTERN = /^[a-z0-9_-]{1,50}$/;
const MAX_INT32 = 2_147_483_647;

export function assertUuid(value: string): string {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    throw apiError(400, "INVALID_ID", "Mã định danh UUID không hợp lệ.");
  }
  return value.toLowerCase();
}

function parsePositiveInteger(raw: unknown, maximum: number): number | null {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const text = typeof raw === "number" ? String(raw) : raw.trim();
  if (!/^[0-9]+$/.test(text)) return null;
  const parsed = Number(text);
  if (!Number.isSafeInteger(parsed) || parsed < 1 || parsed > maximum) return null;
  return parsed;
}

export function validateInventoryListQuery(raw: Record<string, unknown>) {
  const allowed = new Set(["page", "page_size", "product_code"]);
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key)) {
      throw apiError(400, "INVALID_QUERY", "Tham số truy vấn không được hỗ trợ.", [
        { field: key, reason: "unknown_query_param" },
      ]);
    }
  }

  const page = raw.page === undefined ? 1 : parsePositiveInteger(raw.page, MAX_INT32);
  const pageSize =
    raw.page_size === undefined ? 20 : parsePositiveInteger(raw.page_size, 100);
  if (page === null || pageSize === null) {
    throw apiError(400, "INVALID_PAGINATION", "Tham số phân trang không hợp lệ.");
  }

  let productCode: string | undefined;
  if (raw.product_code !== undefined) {
    if (typeof raw.product_code !== "string") {
      throw apiError(400, "INVALID_QUERY", "Mã sản phẩm cần lọc không hợp lệ.");
    }
    productCode = raw.product_code.trim().toLowerCase();
    if (!CODE_PATTERN.test(productCode)) {
      throw apiError(400, "INVALID_QUERY", "Mã sản phẩm cần lọc không hợp lệ.", [
        { field: "product_code", reason: "invalid_code" },
      ]);
    }
  }
  return { page, page_size: pageSize, product_code: productCode };
}

export function validateSetInventoryBody(raw: unknown): { quantity: number } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw apiError(422, "VALIDATION_FAILED", "Dữ liệu tồn kho không hợp lệ.");
  }
  const record = raw as Record<string, unknown>;
  if (Object.keys(record).length !== 1 || !("quantity" in record)) {
    throw apiError(422, "VALIDATION_FAILED", "Body chỉ được chứa quantity.", [
      { field: "quantity", reason: "invalid_fields" },
    ]);
  }
  if (
    typeof record.quantity !== "number" ||
    !Number.isInteger(record.quantity) ||
    record.quantity < 0 ||
    record.quantity > MAX_INT32
  ) {
    throw apiError(422, "VALIDATION_FAILED", "Quantity phải là số nguyên không âm.", [
      { field: "quantity", reason: "invalid_quantity" },
    ]);
  }
  return { quantity: record.quantity };
}

export function assertJsonContentType(
  headers: Record<string, string | string[] | undefined>,
): void {
  const raw = headers["content-type"];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value || value.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    throw apiError(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "Endpoint này chỉ nhận application/json.",
    );
  }
}
