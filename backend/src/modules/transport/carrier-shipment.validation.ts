import { apiError } from "../auth/api-error";
import { parseIsoInstant } from "../shared/iso-instant";
import { transportUuid } from "./transport.validation";

export type ShipmentStatusFilter =
  | "DRAFT"
  | "HANDED_OVER"
  | "RESULT_RECORDED"
  | "CANCELLED";

const SHIPMENT_STATUSES: readonly ShipmentStatusFilter[] = [
  "DRAFT",
  "HANDED_OVER",
  "RESULT_RECORDED",
  "CANCELLED",
];

const SHIPMENT_SORTS = [
  "created_at_desc",
  "tracking_code_asc",
  "handover_due_at_asc",
  "handover_due_at_desc",
] as const;

export type ShipmentSort = (typeof SHIPMENT_SORTS)[number];

const MAX_WINDOW_MS = 366 * 86_400_000;
const VN_OFFSET_MS = 7 * 3_600_000;

export function vietnamBusinessDate(value: Date): string {
  return new Date(value.getTime() + VN_OFFSET_MS).toISOString().slice(0, 10);
}

export function vietnamBusinessRange(value: Date): {
  date: string;
  start: Date;
  end: Date;
} {
  const date = vietnamBusinessDate(value);
  const start = new Date(`${date}T00:00:00+07:00`);
  return { date, start, end: new Date(start.getTime() + 86_400_000) };
}

function object(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw apiError(400, "VALIDATION_ERROR", "Dữ liệu yêu cầu không hợp lệ.");
  }
  return raw as Record<string, unknown>;
}

function only(value: Record<string, unknown>, fields: readonly string[]): void {
  const unknown = Object.keys(value).find((field) => !fields.includes(field));
  if (unknown) {
    throw apiError(400, "VALIDATION_ERROR", "Dữ liệu có trường không hợp lệ.", [
      { field: unknown, reason: "unknown_field" },
    ]);
  }
}

function requiredString(value: unknown, field: string, max: number): string {
  if (
    typeof value !== "string" ||
    value.trim().length < 1 ||
    value.trim().length > max
  ) {
    throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`, [
      { field, reason: `required_1_to_${max}_chars` },
    ]);
  }
  return value.trim();
}

function nullableString(
  value: unknown,
  field: string,
  max: number,
): string | null {
  return value === null ? null : requiredString(value, field, max);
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
  ) {
    throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`);
  }
  return value as number;
}

function instant(value: unknown, field: string): Date {
  const parsed = parseIsoInstant(value);
  if (!parsed) {
    throw apiError(
      400,
      "VALIDATION_ERROR",
      `${field} phải là ISO-8601 có timezone.`,
    );
  }
  return parsed;
}

function pagination(raw: Record<string, unknown>) {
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

function parseHandoverLines(value: unknown, required: boolean) {
  if (
    !Array.isArray(value) ||
    (required && value.length === 0) ||
    value.length > 10_000
  ) {
    throw apiError(400, "VALIDATION_ERROR", "lines không hợp lệ.");
  }
  const parsed = value.map((raw, index) => {
    const line = object(raw);
    only(line, ["allocation_item_id", "actual_quantity"]);
    if (typeof line.allocation_item_id !== "string") {
      throw apiError(
        400,
        "VALIDATION_ERROR",
        `lines[${index}].allocation_item_id không hợp lệ.`,
      );
    }
    return {
      allocation_item_id: transportUuid(
        line.allocation_item_id,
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
  ) {
    throw apiError(400, "VALIDATION_ERROR", "lines không được trùng.");
  }
  return parsed;
}

export function validateEligibleAllocationsQuery(raw: Record<string, unknown>) {
  only(raw, ["q", "warehouse_id", "page", "page_size"]);
  let warehouse_id: string | undefined;
  if (raw.warehouse_id !== undefined) {
    if (typeof raw.warehouse_id !== "string") {
      throw apiError(400, "VALIDATION_ERROR", "warehouse_id không hợp lệ.");
    }
    warehouse_id = transportUuid(raw.warehouse_id, "warehouse_id");
  }
  return {
    q: typeof raw.q === "string" && raw.q.trim() ? raw.q.trim() : undefined,
    warehouse_id,
    ...pagination(raw),
  };
}

export function validateEligibleCarriers(raw: Record<string, unknown>) {
  only(raw, ["handover_due_at", "page", "page_size"]);
  return {
    handover_due_at: instant(raw.handover_due_at, "handover_due_at"),
    ...pagination(raw),
  };
}

export function validateShipmentCreate(raw: unknown) {
  const body = object(raw);
  only(body, ["allocation_id", "carrier_id", "handover_due_at", "delivery_note"]);
  if (
    typeof body.allocation_id !== "string" ||
    typeof body.carrier_id !== "string"
  ) {
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "allocation_id và carrier_id phải là UUID hợp lệ.",
    );
  }
  return {
    allocation_id: transportUuid(body.allocation_id, "allocation_id"),
    carrier_id: transportUuid(body.carrier_id, "carrier_id"),
    handover_due_at: instant(body.handover_due_at, "handover_due_at"),
    delivery_note:
      body.delivery_note === undefined
        ? null
        : nullableString(body.delivery_note, "delivery_note", 500),
  };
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
  if (
    raw.status !== undefined &&
    (typeof raw.status !== "string" ||
      !SHIPMENT_STATUSES.includes(raw.status as ShipmentStatusFilter))
  ) {
    throw apiError(400, "VALIDATION_ERROR", "status không hợp lệ.");
  }
  if (
    raw.sort !== undefined &&
    (typeof raw.sort !== "string" ||
      !SHIPMENT_SORTS.includes(raw.sort as ShipmentSort))
  ) {
    throw apiError(400, "VALIDATION_ERROR", "sort không hợp lệ.");
  }
  const hasFrom = raw.handover_due_from !== undefined;
  const hasTo = raw.handover_due_to !== undefined;
  if (hasFrom !== hasTo) {
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "handover_due_from và handover_due_to phải đi cùng nhau.",
    );
  }
  const from = hasFrom
    ? instant(raw.handover_due_from, "handover_due_from")
    : undefined;
  const to = hasTo
    ? instant(raw.handover_due_to, "handover_due_to")
    : undefined;
  if (
    from &&
    to &&
    (from >= to || to.getTime() - from.getTime() > MAX_WINDOW_MS)
  ) {
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "Khoảng handover_due phải hợp lệ và không quá 366 ngày.",
    );
  }
  const uuidOpt = (value: unknown, field: string): string | undefined => {
    if (value === undefined) return undefined;
    if (typeof value !== "string") {
      throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`);
    }
    return transportUuid(value, field);
  };
  return {
    q: typeof raw.q === "string" && raw.q.trim() ? raw.q.trim() : undefined,
    status: raw.status as ShipmentStatusFilter | undefined,
    carrier_id: uuidOpt(raw.carrier_id, "carrier_id"),
    warehouse_id: uuidOpt(raw.warehouse_id, "warehouse_id"),
    order_id: uuidOpt(raw.order_id, "order_id"),
    from,
    to,
    overdue: optionalBooleanQuery(raw.handover_overdue, "handover_overdue"),
    sort: ((raw.sort as string | undefined) ?? "created_at_desc") as ShipmentSort,
    ...pagination(raw),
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
  if (body.carrier_id !== undefined) {
    if (typeof body.carrier_id !== "string") {
      throw apiError(400, "VALIDATION_ERROR", "carrier_id không hợp lệ.");
    }
    result.carrier_id = transportUuid(body.carrier_id, "carrier_id");
  }
  if (body.handover_due_at !== undefined) {
    result.handover_due_at = instant(body.handover_due_at, "handover_due_at");
  }
  if (body.delivery_note !== undefined) {
    result.delivery_note = nullableString(
      body.delivery_note,
      "delivery_note",
      500,
    );
  }
  if (body.reason !== undefined) {
    result.reason = requiredString(body.reason, "reason", 500);
  }
  if (
    (result.carrier_id !== undefined || result.handover_due_at !== undefined) &&
    !result.reason
  ) {
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "reason là bắt buộc khi đổi đối tác hoặc hạn bàn giao.",
    );
  }
  if (
    result.carrier_id === undefined &&
    result.handover_due_at === undefined &&
    result.delivery_note === undefined
  ) {
    throw apiError(400, "VALIDATION_ERROR", "Không có trường cập nhật.");
  }
  return result;
}

export function validateCancelShipment(raw: unknown) {
  const body = object(raw);
  only(body, ["expected_version", "reason"]);
  return {
    expected_version: integer(body.expected_version, "expected_version", 1),
    reason: requiredString(body.reason, "reason", 500),
  };
}

export function validateHandover(raw: unknown) {
  const body = object(raw);
  only(body, ["expected_version", "lines", "evidence"]);
  return {
    expected_version: integer(body.expected_version, "expected_version", 1),
    lines: parseHandoverLines(body.lines, true),
    evidence: requiredString(body.evidence, "evidence", 500),
  };
}

export function validateHandoverRejection(raw: unknown) {
  const body = object(raw);
  only(body, ["expected_version", "reason", "lines"]);
  return {
    expected_version: integer(body.expected_version, "expected_version", 1),
    reason: requiredString(body.reason, "reason", 500),
    lines: parseHandoverLines(body.lines ?? [], false),
  };
}

export function validateIdempotencyKey(
  value: string | string[] | undefined,
): string {
  if (typeof value !== "string" || !/^[\x21-\x7e]{8,100}$/.test(value)) {
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "Idempotency-Key phải có từ 8 đến 100 ký tự ASCII.",
    );
  }
  return value;
}

export function assertHandoverMatchesAllocation(
  expectedItems: readonly { id: string; quantity: number }[],
  actualLines: readonly {
    allocation_item_id: string;
    actual_quantity: number;
  }[],
): void {
  const expected = new Map(
    expectedItems.map((item) => [item.id, item.quantity]),
  );
  if (
    actualLines.length !== expected.size ||
    actualLines.some(
      (line) => expected.get(line.allocation_item_id) !== line.actual_quantity,
    )
  ) {
    throw apiError(
      409,
      "HANDOVER_QUANTITY_MISMATCH",
      "Carrier phải nhận đúng toàn bộ lô.",
    );
  }
}
