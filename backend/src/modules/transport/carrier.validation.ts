import { apiError } from "../auth/api-error";
import { parseIsoInstant } from "../shared/iso-instant";
import { transportUuid } from "./transport.validation";

function object(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw apiError(400, "VALIDATION_ERROR", "Dữ liệu yêu cầu không hợp lệ.");
  return raw as Record<string, unknown>;
}
function only(value: Record<string, unknown>, fields: readonly string[]): void {
  const unknown = Object.keys(value).find((field) => !fields.includes(field));
  if (unknown)
    throw apiError(400, "VALIDATION_ERROR", "Dữ liệu có trường không hợp lệ.", [
      { field: unknown, reason: "unknown_field" },
    ]);
}
function string(value: unknown, field: string, max: number): string {
  if (
    typeof value !== "string" ||
    value.trim().length < 1 ||
    value.trim().length > max
  )
    throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`, [
      { field, reason: `required_1_to_${max}_chars` },
    ]);
  return value.trim();
}
function bool(value: unknown, field: string): boolean {
  if (typeof value !== "boolean")
    throw apiError(400, "VALIDATION_ERROR", `${field} phải là boolean.`);
  return value;
}
function integer(
  value: unknown,
  field: string,
  min: number,
  max = Number.MAX_SAFE_INTEGER,
): number {
  if (
    !Number.isSafeInteger(value) ||
    (value as number) < min ||
    (value as number) > max
  )
    throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`);
  return value as number;
}
function instant(value: unknown, field: string): Date {
  const result = parseIsoInstant(value);
  if (!result)
    throw apiError(
      400,
      "VALIDATION_ERROR",
      `${field} phải là ISO-8601 có timezone.`,
    );
  return result;
}
function nullableString(
  value: unknown,
  field: string,
  max: number,
): string | null {
  return value === null ? null : string(value, field, max);
}
function page(raw: Record<string, unknown>) {
  return {
    page: raw.page === undefined ? 1 : integer(Number(raw.page), "page", 1),
    page_size:
      raw.page_size === undefined
        ? 20
        : integer(Number(raw.page_size), "page_size", 1, 100),
  };
}
function optionalBooleanQuery(
  value: unknown,
  field: string,
): boolean | undefined {
  if (value === undefined) return undefined;
  if (value === "true") return true;
  if (value === "false") return false;
  throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`);
}

export function validateCarrierCreate(raw: unknown) {
  const body = object(raw);
  only(body, ["code", "name", "active", "daily_lot_limit", "reason"]);
  const code = string(body.code, "code", 30).toUpperCase();
  if (!/^[A-Z0-9_-]{2,30}$/.test(code))
    throw apiError(400, "VALIDATION_ERROR", "code không hợp lệ.");
  return {
    code,
    name: string(body.name, "name", 200),
    active: body.active === undefined ? true : bool(body.active, "active"),
    daily_lot_limit:
      body.daily_lot_limit === undefined || body.daily_lot_limit === null
        ? null
        : integer(body.daily_lot_limit, "daily_lot_limit", 1, 10_000),
    reason:
      body.reason === undefined
        ? undefined
        : string(body.reason, "reason", 500),
  };
}

export function validateCarrierUpdate(raw: unknown) {
  const body = object(raw);
  only(body, [
    "expected_version",
    "name",
    "active",
    "daily_lot_limit",
    "reason",
  ]);
  const result: {
    expected_version: number;
    name?: string;
    active?: boolean;
    daily_lot_limit?: number | null;
    reason?: string;
  } = {
    expected_version: integer(body.expected_version, "expected_version", 1),
  };
  if (body.name !== undefined) result.name = string(body.name, "name", 200);
  if (body.active !== undefined) result.active = bool(body.active, "active");
  if (body.daily_lot_limit !== undefined)
    result.daily_lot_limit =
      body.daily_lot_limit === null
        ? null
        : integer(body.daily_lot_limit, "daily_lot_limit", 1, 10_000);
  if (body.reason !== undefined)
    result.reason = string(body.reason, "reason", 500);
  if (result.active !== undefined || result.daily_lot_limit !== undefined) {
    if (!result.reason)
      throw apiError(
        400,
        "VALIDATION_ERROR",
        "reason là bắt buộc khi đổi trạng thái hoặc giới hạn.",
      );
  }
  if (Object.keys(result).length === 1)
    throw apiError(400, "VALIDATION_ERROR", "Không có trường cập nhật.");
  return result;
}

export function validateCarrierList(raw: Record<string, unknown>) {
  only(raw, [
    "q",
    "active",
    "capacity_configured",
    "page",
    "page_size",
    "sort",
  ]);
  const sorting = ["code_asc", "name_asc", "updated_at_desc"];
  if (
    raw.sort !== undefined &&
    (typeof raw.sort !== "string" || !sorting.includes(raw.sort))
  )
    throw apiError(400, "VALIDATION_ERROR", "sort không hợp lệ.");
  return {
    q: typeof raw.q === "string" && raw.q.trim() ? raw.q.trim() : undefined,
    active: optionalBooleanQuery(raw.active, "active"),
    capacity_configured: optionalBooleanQuery(
      raw.capacity_configured,
      "capacity_configured",
    ),
    sort: (raw.sort as string | undefined) ?? "code_asc",
    ...page(raw),
  };
}

export function validateEligibleCarriers(raw: Record<string, unknown>) {
  only(raw, ["handover_due_at", "page", "page_size"]);
  return {
    handover_due_at: instant(raw.handover_due_at, "handover_due_at"),
    ...page(raw),
  };
}

export function validateShipmentCreate(raw: unknown) {
  const body = object(raw);
  only(body, [
    "allocation_id",
    "carrier_id",
    "handover_due_at",
    "delivery_note",
  ]);
  return {
    allocation_id: transportUuid(
      String(body.allocation_id ?? ""),
      "allocation_id",
    ),
    carrier_id: transportUuid(String(body.carrier_id ?? ""), "carrier_id"),
    handover_due_at: instant(body.handover_due_at, "handover_due_at"),
    delivery_note:
      body.delivery_note === undefined
        ? null
        : nullableString(body.delivery_note, "delivery_note", 500),
  };
}

export function validateShipmentUpdate(raw: unknown) {
  const body = object(raw);
  only(body, [
    "expected_version",
    "carrier_id",
    "handover_due_at",
    "delivery_note",
    "reason",
  ]);
  const result: {
    expected_version: number;
    carrier_id?: string;
    handover_due_at?: Date;
    delivery_note?: string | null;
    reason?: string;
  } = {
    expected_version: integer(body.expected_version, "expected_version", 1),
  };
  if (body.carrier_id !== undefined)
    result.carrier_id = transportUuid(String(body.carrier_id), "carrier_id");
  if (body.handover_due_at !== undefined)
    result.handover_due_at = instant(body.handover_due_at, "handover_due_at");
  if (body.delivery_note !== undefined)
    result.delivery_note = nullableString(
      body.delivery_note,
      "delivery_note",
      500,
    );
  if (body.reason !== undefined)
    result.reason = string(body.reason, "reason", 500);
  if ((result.carrier_id || result.handover_due_at) && !result.reason)
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "reason là bắt buộc khi đổi Carrier hoặc hạn bàn giao.",
    );
  if (Object.keys(result).length === 1)
    throw apiError(400, "VALIDATION_ERROR", "Không có trường cập nhật.");
  return result;
}

export function validateShipmentList(raw: Record<string, unknown>) {
  only(raw, [
    "q",
    "status",
    "carrier_id",
    "warehouse_id",
    "order_id",
    "handover_due_from",
    "handover_due_to",
    "handover_overdue",
    "page",
    "page_size",
    "sort",
  ]);
  const statuses = ["DRAFT", "HANDED_OVER", "RESULT_RECORDED", "CANCELLED"];
  const sorts = [
    "created_at_desc",
    "tracking_code_asc",
    "handover_due_at_asc",
    "handover_due_at_desc",
  ];
  if (
    raw.status !== undefined &&
    (typeof raw.status !== "string" || !statuses.includes(raw.status))
  )
    throw apiError(400, "VALIDATION_ERROR", "status không hợp lệ.");
  if (
    raw.sort !== undefined &&
    (typeof raw.sort !== "string" || !sorts.includes(raw.sort))
  )
    throw apiError(400, "VALIDATION_ERROR", "sort không hợp lệ.");
  const from =
    raw.handover_due_from === undefined
      ? undefined
      : instant(raw.handover_due_from, "handover_due_from");
  const to =
    raw.handover_due_to === undefined
      ? undefined
      : instant(raw.handover_due_to, "handover_due_to");
  if (
    (from && !to) ||
    (!from && to) ||
    (from &&
      to &&
      (to <= from || to.getTime() - from.getTime() > 366 * 86_400_000))
  )
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "Khoảng handover_due phải có hai đầu hợp lệ và không quá 366 ngày.",
    );
  return {
    q: typeof raw.q === "string" && raw.q.trim() ? raw.q.trim() : undefined,
    status: raw.status as
      "DRAFT" | "HANDED_OVER" | "RESULT_RECORDED" | "CANCELLED" | undefined,
    carrier_id:
      raw.carrier_id === undefined
        ? undefined
        : transportUuid(String(raw.carrier_id), "carrier_id"),
    warehouse_id:
      raw.warehouse_id === undefined
        ? undefined
        : transportUuid(String(raw.warehouse_id), "warehouse_id"),
    order_id:
      raw.order_id === undefined
        ? undefined
        : transportUuid(String(raw.order_id), "order_id"),
    from,
    to,
    overdue: optionalBooleanQuery(raw.handover_overdue, "handover_overdue"),
    sort: (raw.sort as string | undefined) ?? "created_at_desc",
    ...page(raw),
  };
}

function lines(value: unknown, required: boolean) {
  if (
    !Array.isArray(value) ||
    (required && value.length === 0) ||
    value.length > 10_000
  )
    throw apiError(400, "VALIDATION_ERROR", "lines không hợp lệ.");
  const parsed = value.map((raw, index) => {
    const line = object(raw);
    only(line, ["allocation_item_id", "actual_quantity"]);
    return {
      allocation_item_id: transportUuid(
        String(line.allocation_item_id ?? ""),
        `lines[${index}].allocation_item_id`,
      ),
      actual_quantity: integer(
        line.actual_quantity,
        `lines[${index}].actual_quantity`,
        0,
      ),
    };
  });
  if (
    new Set(parsed.map((line) => line.allocation_item_id)).size !==
    parsed.length
  )
    throw apiError(400, "VALIDATION_ERROR", "lines không được trùng.");
  return parsed;
}

export function validateHandover(raw: unknown) {
  const body = object(raw);
  only(body, ["expected_version", "lines", "evidence"]);
  return {
    expected_version: integer(body.expected_version, "expected_version", 1),
    lines: lines(body.lines, true),
    evidence: string(body.evidence, "evidence", 500),
  };
}
export function validateHandoverRejection(raw: unknown) {
  const body = object(raw);
  only(body, ["expected_version", "reason", "lines"]);
  return {
    expected_version: integer(body.expected_version, "expected_version", 1),
    reason: string(body.reason, "reason", 500),
    lines: lines(body.lines ?? [], false),
  };
}
export function validateCancelShipment(raw: unknown) {
  const body = object(raw);
  only(body, ["expected_version", "reason"]);
  return {
    expected_version: integer(body.expected_version, "expected_version", 1),
    reason: string(body.reason, "reason", 500),
  };
}
export function validateSimulator(raw: unknown) {
  const body = object(raw);
  only(body, ["expected_version", "scenario"]);
  const scenarios = ["FULL", "FAILED", "PARTIAL", "DEMO_SPLIT_A"] as const;
  if (
    typeof body.scenario !== "string" ||
    !scenarios.includes(body.scenario as (typeof scenarios)[number])
  )
    throw apiError(400, "VALIDATION_ERROR", "scenario không hợp lệ.");
  return {
    expected_version: integer(body.expected_version, "expected_version", 1),
    scenario: body.scenario as (typeof scenarios)[number],
  };
}
export function validateReturnExpected(raw: unknown) {
  const body = object(raw);
  only(body, ["expected_version"]);
  return {
    expected_version: integer(body.expected_version, "expected_version", 1),
  };
}
export function validateIdempotencyKey(
  value: string | string[] | undefined,
): string {
  if (typeof value !== "string" || !/^[\x21-\x7e]{8,100}$/.test(value))
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "Idempotency-Key phải có từ 8 đến 100 ký tự ASCII.",
    );
  return value;
}

export function validateSimulatorLines(
  items: readonly { id: string; quantity: number }[],
  lines: readonly {
    allocationItemId: string;
    deliveredQuantity: number;
    outcome: "FULL" | "PARTIAL" | "FAILED";
    reason: string | null;
  }[],
) {
  const remaining = new Map(items.map((item) => [item.id, item.quantity]));
  const invalid = () =>
    apiError(
      409,
      "DELIVERY_TOTAL_INCONSISTENT",
      "Kết quả mô phỏng không khớp số lượng đã bàn giao.",
    );
  for (const line of lines) {
    const quantity = remaining.get(line.allocationItemId);
    const delivered = line.deliveredQuantity;
    if (
      quantity === undefined ||
      !["FULL", "PARTIAL", "FAILED"].includes(line.outcome) ||
      !Number.isInteger(delivered) ||
      delivered < 0 ||
      delivered > quantity ||
      (line.outcome === "FULL" && delivered !== quantity) ||
      (line.outcome === "PARTIAL" &&
        (delivered === 0 || delivered === quantity)) ||
      (line.outcome === "FAILED" && delivered !== 0) ||
      (line.outcome !== "FULL" && !line.reason?.trim())
    )
      throw invalid();
    remaining.delete(line.allocationItemId);
  }
  if (remaining.size) throw invalid();
}
