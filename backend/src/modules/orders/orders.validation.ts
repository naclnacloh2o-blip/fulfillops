import { apiError } from "../auth/api-error";
import { parseIsoInstant } from "../shared/iso-instant";
import {
  CreateOrderInput,
  ListOrdersQuery,
  OrderItemInput,
  OrderStatus,
  UpdateOrderInput,
} from "./orders.types";

export const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const CODE_PATTERN = /^[a-z0-9_-]{1,50}$/;
export const MAX_INT32 = 2_147_483_647;
export const MAX_ORDER_ITEMS = 1_000;
const ORDER_STATUSES: ReadonlySet<string> = new Set([
  "DRAFT",
  "CONFIRMED",
  "CANCELLED",
]);

export interface FieldErrorDetail {
  field: string;
  reason: string;
}

export interface PaginationQuery {
  page: number;
  page_size: number;
}

export function assertUuid(value: string): string {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    throw apiError(400, "INVALID_ID", "Mã định danh UUID không hợp lệ.");
  }
  return value.toLowerCase();
}

export function assertJsonContentType(
  headers: Record<string, string | string[] | undefined>,
): void {
  const raw = headers["content-type"];
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (
    !value ||
    value.split(";", 1)[0].trim().toLowerCase() !== "application/json"
  ) {
    throw apiError(
      415,
      "UNSUPPORTED_MEDIA_TYPE",
      "Endpoint này chỉ nhận application/json.",
    );
  }
}

export function normalizeCode(value: string): string {
  return value.trim().toLowerCase();
}

function parsePositiveIntStrict(
  raw: unknown,
  min: number,
  max: number,
): number | null {
  if (typeof raw === "number") {
    if (!Number.isSafeInteger(raw) || raw < min || raw > max) return null;
    return raw;
  }
  if (typeof raw === "string") {
    const trimmed = raw.trim();
    if (!/^[0-9]+$/.test(trimmed)) return null;
    const parsed = Number(trimmed);
    if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
      return null;
    }
    return parsed;
  }
  return null;
}

export function validateListOrdersQuery(
  query: Record<string, unknown>,
): ListOrdersQuery {
  const allowedKeys = new Set([
    "page",
    "page_size",
    "status",
    "q",
    "import_batch_id",
    "fulfillment_status",
    "expected_delivery_at",
  ]);
  for (const key of Object.keys(query)) {
    if (!allowedKeys.has(key)) {
      throw apiError(
        400,
        "INVALID_QUERY",
        "Tham số truy vấn không được hỗ trợ.",
        [{ field: key, reason: "unknown_query_param" }],
      );
    }
  }

  let page = 1;
  if (query.page !== undefined) {
    const parsedPage = parsePositiveIntStrict(query.page, 1, MAX_INT32);
    if (parsedPage === null) {
      throw apiError(
        400,
        "INVALID_PAGINATION",
        "Tham số page không hợp lệ.",
        [{ field: "page", reason: "invalid_pagination" }],
      );
    }
    page = parsedPage;
  }

  let pageSize = 20;
  if (query.page_size !== undefined) {
    const parsedPageSize = parsePositiveIntStrict(query.page_size, 1, 100);
    if (parsedPageSize === null) {
      throw apiError(
        400,
        "INVALID_PAGINATION",
        "Tham số page_size phải từ 1 đến 100.",
        [{ field: "page_size", reason: "invalid_pagination" }],
      );
    }
    pageSize = parsedPageSize;
  }

  let status: OrderStatus | undefined;
  if (query.status !== undefined) {
    if (typeof query.status !== "string" || !ORDER_STATUSES.has(query.status)) {
      throw apiError(
        400,
        "INVALID_QUERY",
        "Trạng thái đơn hàng cần lọc không hợp lệ.",
        [{ field: "status", reason: "invalid_status" }],
      );
    }
    status = query.status as OrderStatus;
  }

  let q: string | undefined;
  if (query.q !== undefined) {
    if (typeof query.q !== "string") {
      throw apiError(
        400,
        "INVALID_QUERY",
        "Từ khóa tìm kiếm không hợp lệ.",
        [{ field: "q", reason: "invalid_query" }],
      );
    }
    const trimmed = query.q.trim();
    if (trimmed.length > 200) {
      throw apiError(
        400,
        "INVALID_QUERY",
        "Từ khóa tìm kiếm không được vượt quá 200 ký tự.",
        [{ field: "q", reason: "max_length_exceeded" }],
      );
    }
    if (trimmed.length > 0) {
      q = trimmed;
    }
  }

  let importBatchId: string | undefined;
  if (query.import_batch_id !== undefined) {
    if (
      typeof query.import_batch_id !== "string" ||
      !UUID_PATTERN.test(query.import_batch_id)
    ) {
      throw apiError(400, "INVALID_QUERY", "Mã lô import không hợp lệ.", [
        { field: "import_batch_id", reason: "invalid_uuid" },
      ]);
    }
    importBatchId = query.import_batch_id.toLowerCase();
  }

  const outcome = query.fulfillment_status;
  if (outcome !== undefined && (typeof outcome !== "string" ||
    !["CANCELLED", "CLOSED_SHORT", "DELIVERED", "IN_TRANSIT", "PARTIALLY_DELIVERED",
      "EXCEPTION", "READY_FOR_TRANSPORT", "PREPARING", "UNALLOCATED"].includes(outcome))) {
    throw apiError(400, "INVALID_QUERY", "Kết quả thực hiện không hợp lệ.");
  }
  const day = query.expected_delivery_at;
  let start: Date | undefined;
  if (day !== undefined) {
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
        !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day) {
      throw apiError(400, "INVALID_QUERY", "Hạn giao không hợp lệ.");
    }
    start = new Date(day + "T00:00:00+07:00");
  }
  return {
    ...(outcome ? { fulfillment_status: outcome } : {}),
    ...(start ? { expected_delivery_at: start } : {}),
    page,
    page_size: pageSize,
    ...(status !== undefined ? { status } : {}),
    ...(q !== undefined ? { q } : {}),
    ...(importBatchId !== undefined
      ? { import_batch_id: importBatchId }
      : {}),
  };
}

export function validateAuditQuery(
  query: Record<string, unknown>,
): PaginationQuery {
  if (Object.keys(query).some((key) => key !== "page" && key !== "page_size")) {
    throw apiError(400, "INVALID_QUERY", "Audit chỉ hỗ trợ phân trang.");
  }
  const { page, page_size } = validateListOrdersQuery(query);
  return { page, page_size };
}

function validateOrderItemsField(
  rawItems: unknown,
  details: FieldErrorDetail[],
): OrderItemInput[] | null {
  if (
    !Array.isArray(rawItems) ||
    rawItems.length < 1 ||
    rawItems.length > MAX_ORDER_ITEMS
  ) {
    details.push({ field: "items", reason: "invalid_items_length" });
    return null;
  }

  const normalizedItems: OrderItemInput[] = [];
  for (let i = 0; i < rawItems.length; i += 1) {
    const entry = rawItems[i];
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      details.push({ field: `items[${i}]`, reason: "must_be_object" });
      continue;
    }
    const itemRecord = entry as Record<string, unknown>;
    const itemKeys = Object.keys(itemRecord);
    if (
      itemKeys.some((key) => !["product_id", "quantity", "unit_price_vnd"].includes(key))
    ) {
      details.push({ field: `items[${i}]`, reason: "invalid_fields" });
      continue;
    }
    const rawProductId = itemRecord.product_id;
    const rawQuantity = itemRecord.quantity;
    let itemValid = true;

    if (typeof rawProductId !== "string" || !UUID_PATTERN.test(rawProductId)) {
      details.push({
        field: `items[${i}].product_id`,
        reason: "invalid_uuid",
      });
      itemValid = false;
    }

    if (
      typeof rawQuantity !== "number" ||
      !Number.isInteger(rawQuantity) ||
      rawQuantity < 1 ||
      rawQuantity > MAX_INT32
    ) {
      details.push({
        field: `items[${i}].quantity`,
        reason: "invalid_quantity",
      });
      itemValid = false;
    }

    const rawPrice = itemRecord.unit_price_vnd;
    let unitPrice: bigint | undefined;
    if (rawPrice !== undefined) {
      if (typeof rawPrice === "string" && /^[0-9]{1,19}$/.test(rawPrice) &&
          BigInt(rawPrice) <= 9_223_372_036_854_775_807n) {
        unitPrice = BigInt(rawPrice);
      } else {
        details.push({ field: `items[${i}].unit_price_vnd`, reason: "invalid_price" });
        itemValid = false;
      }
    }
    if (itemValid) {
      normalizedItems.push({
        product_id: (rawProductId as string).toLowerCase(),
        quantity: rawQuantity as number,
        ...(unitPrice !== undefined ? { unit_price_vnd: unitPrice } : {}),
      });
    }
  }

  if (details.length > 0) {
    return null;
  }

  const seenProducts = new Set<string>();
  for (const item of normalizedItems) {
    if (seenProducts.has(item.product_id)) {
      throw apiError(
        422,
        "DUPLICATE_ORDER_PRODUCT",
        "Mỗi sản phẩm chỉ được xuất hiện tối đa một dòng trong cùng đơn hàng.",
        [{ field: "items", reason: "DUPLICATE_ORDER_PRODUCT" }],
      );
    }
    seenProducts.add(item.product_id);
  }

  return normalizedItems;
}

function validateDeliveryMetadata(
  record: Record<string, unknown>,
  details: FieldErrorDetail[],
): Pick<UpdateOrderInput, "recipient_phone" | "expected_delivery_at"> {
  const result: Pick<UpdateOrderInput, "recipient_phone" | "expected_delivery_at"> = {};
  if ("recipient_phone" in record) {
    const raw = record.recipient_phone;
    const phone = typeof raw === "string" ? raw.trim() : "";
    if (raw === null) result.recipient_phone = null;
    else if (phone.length <= 25 && /^\+?[0-9 ()-]+$/.test(phone) && phone.replace(/\D/g, "").length >= 7) {
      result.recipient_phone = phone;
    } else details.push({ field: "recipient_phone", reason: "invalid_recipient_phone" });
  }
  if ("expected_delivery_at" in record) {
    const raw = record.expected_delivery_at;
    if (raw === null) result.expected_delivery_at = null;
    else {
      const instant = parseIsoInstant(raw);
      if (instant) result.expected_delivery_at = instant;
      else details.push({ field: "expected_delivery_at", reason: "invalid_timestamp_with_timezone" });
    }
  }
  return result;
}

export function validateCreateOrderBody(body: unknown): CreateOrderInput {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw apiError(
      422,
      "VALIDATION_FAILED",
      "Dữ liệu tạo đơn hàng không hợp lệ.",
      [{ field: "body", reason: "must_be_object" }],
    );
  }

  const record = body as Record<string, unknown>;
  const allowedKeys = new Set([
    "order_code",
    "recipient_name",
    "delivery_address",
    "recipient_phone",
    "expected_delivery_at",
    "items",
  ]);
  const details: FieldErrorDetail[] = [];

  for (const key of Object.keys(record)) {
    if (!allowedKeys.has(key)) {
      details.push({ field: key, reason: "unknown_field" });
    }
  }

  const rawCode = record.order_code;
  const orderCode =
    typeof rawCode === "string" ? normalizeCode(rawCode) : "";
  if (typeof rawCode !== "string" || !CODE_PATTERN.test(orderCode)) {
    details.push({ field: "order_code", reason: "invalid_order_code" });
  }

  const rawRecipient = record.recipient_name;
  const recipientName =
    typeof rawRecipient === "string" ? rawRecipient.trim() : "";
  if (
    typeof rawRecipient !== "string" ||
    recipientName.length < 1 ||
    recipientName.length > 200
  ) {
    details.push({
      field: "recipient_name",
      reason: "invalid_recipient_name",
    });
  }

  const rawAddress = record.delivery_address;
  const deliveryAddress =
    typeof rawAddress === "string" ? rawAddress.trim() : "";
  if (
    typeof rawAddress !== "string" ||
    deliveryAddress.length < 1 ||
    deliveryAddress.length > 500
  ) {
    details.push({
      field: "delivery_address",
      reason: "invalid_delivery_address",
    });
  }

  const deliveryMetadata = validateDeliveryMetadata(record, details);
  if (record.recipient_phone === undefined || record.recipient_phone === null) {
    details.push({ field: "recipient_phone", reason: "required" });
  }
  const items = validateOrderItemsField(record.items, details);
  if (details.length > 0 || !items) {
    throw apiError(
      422,
      "VALIDATION_FAILED",
      "Dữ liệu tạo đơn hàng không hợp lệ.",
      details,
    );
  }

  return {
    order_code: orderCode,
    recipient_name: recipientName,
    delivery_address: deliveryAddress,
    ...deliveryMetadata,
    items,
  };
}

export function validateUpdateOrderBody(body: unknown): UpdateOrderInput {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw apiError(
      422,
      "VALIDATION_FAILED",
      "Dữ liệu cập nhật đơn hàng không hợp lệ.",
      [{ field: "body", reason: "must_be_object" }],
    );
  }

  const record = body as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length === 0) {
    throw apiError(
      422,
      "VALIDATION_FAILED",
      "Nội dung cập nhật không được để trống.",
      [{ field: "body", reason: "empty_body" }],
    );
  }

  const allowedKeys = new Set([
    "expected_version",
    "reason",
    "order_code",
    "recipient_name",
    "delivery_address",
    "recipient_phone",
    "expected_delivery_at",
    "items",
  ]);
  const details: FieldErrorDetail[] = [];

  for (const key of keys) {
    if (!allowedKeys.has(key)) {
      details.push({ field: key, reason: "unknown_field" });
    }
  }

  const reason = typeof record.reason === "string" ? record.reason.trim() : "";
  if (!reason || reason.length > 500) {
    details.push({ field: "reason", reason: "invalid_reason" });
  }
  const result: UpdateOrderInput = {
    ...validateDeliveryMetadata(record, details),
    reason,
  };

  if ("expected_version" in record) {
    const expectedVersion = parsePositiveIntStrict(
      record.expected_version,
      1,
      MAX_INT32,
    );
    if (expectedVersion === null) {
      details.push({ field: "expected_version", reason: "invalid_version" });
    } else {
      result.expected_version = expectedVersion;
    }
  }

  if ("order_code" in record) {
    const rawCode = record.order_code;
    const orderCode =
      typeof rawCode === "string" ? normalizeCode(rawCode) : "";
    if (typeof rawCode !== "string" || !CODE_PATTERN.test(orderCode)) {
      details.push({ field: "order_code", reason: "invalid_order_code" });
    } else {
      result.order_code = orderCode;
    }
  }

  if ("recipient_name" in record) {
    const rawRecipient = record.recipient_name;
    const recipientName =
      typeof rawRecipient === "string" ? rawRecipient.trim() : "";
    if (
      typeof rawRecipient !== "string" ||
      recipientName.length < 1 ||
      recipientName.length > 200
    ) {
      details.push({
        field: "recipient_name",
        reason: "invalid_recipient_name",
      });
    } else {
      result.recipient_name = recipientName;
    }
  }

  if ("delivery_address" in record) {
    const rawAddress = record.delivery_address;
    const deliveryAddress =
      typeof rawAddress === "string" ? rawAddress.trim() : "";
    if (
      typeof rawAddress !== "string" ||
      deliveryAddress.length < 1 ||
      deliveryAddress.length > 500
    ) {
      details.push({
        field: "delivery_address",
        reason: "invalid_delivery_address",
      });
    } else {
      result.delivery_address = deliveryAddress;
    }
  }

  if ("items" in record) {
    const items = validateOrderItemsField(record.items, details);
    if (items) {
      result.items = items;
    }
  }

  if (details.length > 0) {
    throw apiError(
      422,
      "VALIDATION_FAILED",
      "Dữ liệu cập nhật đơn hàng không hợp lệ.",
      details,
    );
  }

  if (Object.keys(result).every((key) => key === "expected_version" || key === "reason")) {
    throw apiError(
      422,
      "VALIDATION_FAILED",
      "Nội dung cập nhật phải có ít nhất một trường thay đổi.",
      [{ field: "body", reason: "empty_changes" }],
    );
  }

  return result;
}
