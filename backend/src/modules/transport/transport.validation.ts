import { apiError } from "../auth/api-error";
import { parseIsoInstant } from "../shared/iso-instant";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_PAYLOAD_GRAMS = 9_223_372_036_854_775_807n;

function bodyObject(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw apiError(400, "VALIDATION_ERROR", "Dữ liệu yêu cầu không hợp lệ.");
  }
  return raw as Record<string, unknown>;
}
function only(
  record: Record<string, unknown>,
  fields: readonly string[],
): void {
  const unknown = Object.keys(record).find((key) => !fields.includes(key));
  if (unknown)
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "Dữ liệu yêu cầu có trường không hợp lệ.",
      [{ field: unknown, reason: "unknown_field" }],
    );
}
export function transportUuid(value: string, field = "id"): string {
  if (!UUID.test(value))
    throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`, [
      { field, reason: "invalid_uuid" },
    ]);
  return value.toLowerCase();
}
function requiredString(value: unknown, field: string, max: number): string {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.trim().length > max
  ) {
    throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`, [
      { field, reason: `required_1_to_${max}_chars` },
    ]);
  }
  return value.trim();
}
function optionalReason(value: unknown, required = false): string | undefined {
  if (value === undefined && !required) return undefined;
  return requiredString(value, "reason", 500);
}
function version(value: unknown): number {
  if (!Number.isSafeInteger(value) || (value as number) < 0)
    throw apiError(400, "VALIDATION_ERROR", "expected_version không hợp lệ.");
  return value as number;
}
function gram(value: unknown): bigint {
  if (
    (typeof value !== "string" && !Number.isSafeInteger(value)) ||
    !/^\d+$/.test(String(value))
  ) {
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "max_payload_grams phải là số nguyên dương.",
    );
  }
  const digits = String(value).replace(/^0+/, "");
  const parsed = digits.length <= 19 ? BigInt(digits) : MAX_PAYLOAD_GRAMS + 1n;
  if (parsed <= 0n || parsed > MAX_PAYLOAD_GRAMS)
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "max_payload_grams phải lớn hơn 0 và nằm trong giới hạn bigint PostgreSQL.",
    );
  return parsed;
}
function date(value: unknown, field: string): Date {
  const instant = parseIsoInstant(value);
  if (!instant)
    throw apiError(
      400,
      "VALIDATION_ERROR",
      `${field} phải là ngày ISO-8601 hợp lệ có timezone.`,
    );
  return instant;
}

export function validateVehicleCreate(raw: unknown) {
  const body = bodyObject(raw);
  only(body, ["vehicle_code", "plate_number", "max_payload_grams"]);
  return {
    vehicle_code: requiredString(
      body.vehicle_code,
      "vehicle_code",
      50,
    ).toLowerCase(),
    plate_number: requiredString(
      body.plate_number,
      "plate_number",
      30,
    ).toUpperCase(),
    max_payload_grams: gram(body.max_payload_grams),
  };
}
export function validateVehicleUpdate(raw: unknown) {
  const body = bodyObject(raw);
  only(body, [
    "expected_version",
    "vehicle_code",
    "plate_number",
    "max_payload_grams",
    "active",
  ]);
  const result: {
    expected_version: number;
    vehicle_code?: string;
    plate_number?: string;
    max_payload_grams?: bigint;
    active?: boolean;
  } = { expected_version: version(body.expected_version) };
  if (body.vehicle_code !== undefined)
    result.vehicle_code = requiredString(
      body.vehicle_code,
      "vehicle_code",
      50,
    ).toLowerCase();
  if (body.plate_number !== undefined)
    result.plate_number = requiredString(
      body.plate_number,
      "plate_number",
      30,
    ).toUpperCase();
  if (body.max_payload_grams !== undefined)
    result.max_payload_grams = gram(body.max_payload_grams);
  if (body.active !== undefined) {
    if (typeof body.active !== "boolean")
      throw apiError(400, "VALIDATION_ERROR", "active phải là boolean.");
    result.active = body.active;
  }
  if (Object.keys(result).length === 1)
    throw apiError(400, "VALIDATION_ERROR", "Không có trường cập nhật.");
  return result;
}
export function validateDriverUpdate(raw: unknown) {
  const body = bodyObject(raw);
  only(body, ["expected_version", "license_number", "active"]);
  const result: {
    expected_version: number;
    license_number?: string | null;
    active?: boolean;
  } = { expected_version: version(body.expected_version) };
  if (body.license_number !== undefined)
    result.license_number =
      body.license_number === null
        ? null
        : requiredString(body.license_number, "license_number", 100);
  if (body.active !== undefined) {
    if (typeof body.active !== "boolean")
      throw apiError(400, "VALIDATION_ERROR", "active phải là boolean.");
    result.active = body.active;
  }
  if (Object.keys(result).length === 1)
    throw apiError(400, "VALIDATION_ERROR", "Không có trường cập nhật.");
  return result;
}

export function validateTripWrite(raw: unknown, patch: boolean) {
  const body = bodyObject(raw);
  only(body, [
    "expected_version",
    "warehouse_id",
    "driver_user_id",
    "vehicle_id",
    "scheduled_start_at",
    "scheduled_end_at",
    "allocation_ids",
  ]);
  const result: {
    expected_version?: number;
    warehouse_id?: string;
    driver_user_id?: string;
    vehicle_id?: string;
    scheduled_start_at?: Date;
    scheduled_end_at?: Date;
    allocation_ids?: string[];
  } = {};
  if (patch) result.expected_version = version(body.expected_version);
  for (const field of [
    "warehouse_id",
    "driver_user_id",
    "vehicle_id",
  ] as const) {
    if (body[field] !== undefined) {
      if (typeof body[field] !== "string")
        throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`);
      result[field] = transportUuid(body[field] as string, field);
    }
  }
  if (body.scheduled_start_at !== undefined)
    result.scheduled_start_at = date(
      body.scheduled_start_at,
      "scheduled_start_at",
    );
  if (body.scheduled_end_at !== undefined)
    result.scheduled_end_at = date(body.scheduled_end_at, "scheduled_end_at");
  if (body.allocation_ids !== undefined) {
    if (
      !Array.isArray(body.allocation_ids) ||
      body.allocation_ids.length === 0 ||
      body.allocation_ids.length > 10_000 ||
      body.allocation_ids.some((id) => typeof id !== "string")
    ) {
      throw apiError(
        400,
        "VALIDATION_ERROR",
        "allocation_ids phải là mảng UUID không rỗng.",
      );
    }
    const ids = body.allocation_ids.map((id, index) =>
      transportUuid(id as string, `allocation_ids[${index}]`),
    );
    if (new Set(ids).size !== ids.length)
      throw apiError(
        400,
        "VALIDATION_ERROR",
        "allocation_ids không được trùng.",
      );
    result.allocation_ids = ids;
  }
  if (
    !patch &&
    (!result.warehouse_id ||
      !result.driver_user_id ||
      !result.vehicle_id ||
      !result.scheduled_start_at ||
      !result.scheduled_end_at ||
      !result.allocation_ids)
  ) {
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "Thiếu dữ liệu bắt buộc để tạo chuyến.",
    );
  }
  if (patch && Object.keys(result).length === 1)
    throw apiError(400, "VALIDATION_ERROR", "Không có trường cập nhật.");
  return result;
}
export function validateVersionCommand(raw: unknown) {
  const body = bodyObject(raw);
  only(body, ["expected_version"]);
  return { expected_version: version(body.expected_version) };
}
export function validateCancel(raw: unknown) {
  const body = bodyObject(raw);
  only(body, ["expected_version", "reason"]);
  return {
    expected_version: version(body.expected_version),
    reason: optionalReason(body.reason, true)!,
  };
}

export type Outcome = "FULL" | "PARTIAL" | "FAILED";
export function validateDelivery(raw: unknown) {
  const body = bodyObject(raw);
  only(body, ["allocation_id", "lines"]);
  if (
    typeof body.allocation_id !== "string" ||
    !Array.isArray(body.lines) ||
    body.lines.length === 0 ||
    body.lines.length > 10_000
  ) {
    throw apiError(
      400,
      "INVALID_DELIVERY_RESULT",
      "Kết quả giao không hợp lệ.",
    );
  }
  const allocation_id = transportUuid(body.allocation_id, "allocation_id");
  const lines = body.lines.map((rawLine, index) => {
    const line = bodyObject(rawLine);
    only(line, [
      "allocation_item_id",
      "outcome",
      "delivered_quantity",
      "reason",
    ]);
    if (
      typeof line.allocation_item_id !== "string" ||
      !["FULL", "PARTIAL", "FAILED"].includes(String(line.outcome)) ||
      !Number.isSafeInteger(line.delivered_quantity) ||
      (line.delivered_quantity as number) < 0
    ) {
      throw apiError(
        400,
        "INVALID_DELIVERY_RESULT",
        `Dòng giao ${index + 1} không hợp lệ.`,
      );
    }
    const outcome = line.outcome as Outcome;
    const reason =
      line.reason === undefined ? undefined : optionalReason(line.reason, true);
    if ((outcome === "PARTIAL" || outcome === "FAILED") && !reason)
      throw apiError(
        400,
        "INVALID_DELIVERY_RESULT",
        "PARTIAL/FAILED bắt buộc có reason.",
      );
    if (outcome === "PARTIAL" && (line.delivered_quantity as number) === 0)
      throw apiError(
        400,
        "INVALID_DELIVERY_RESULT",
        "PARTIAL phải có delivered_quantity dương.",
      );
    if (outcome === "FAILED" && (line.delivered_quantity as number) !== 0)
      throw apiError(
        400,
        "INVALID_DELIVERY_RESULT",
        "FAILED phải có delivered_quantity bằng 0.",
      );
    return {
      allocation_item_id: transportUuid(
        line.allocation_item_id,
        `lines[${index}].allocation_item_id`,
      ),
      outcome,
      delivered_quantity: line.delivered_quantity as number,
      reason,
    };
  });
  if (
    new Set(lines.map((line) => line.allocation_item_id)).size !== lines.length
  )
    throw apiError(
      400,
      "INVALID_DELIVERY_RESULT",
      "Mỗi allocation item chỉ xuất hiện một lần.",
    );
  return { allocation_id, lines };
}
export function validateIdempotencyKey(
  value: string | string[] | undefined,
): string {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.trim().length > 100
  )
    throw apiError(400, "VALIDATION_ERROR", "Thiếu Idempotency-Key hợp lệ.");
  return value.trim();
}

export function validateEligibleQuery(raw: Record<string, unknown>) {
  only(raw, ["warehouse_id", "trip_id"]);
  if (typeof raw.warehouse_id !== "string")
    throw apiError(400, "VALIDATION_ERROR", "warehouse_id là bắt buộc.");
  return {
    warehouse_id: transportUuid(raw.warehouse_id, "warehouse_id"),
    ...(typeof raw.trip_id === "string"
      ? { trip_id: transportUuid(raw.trip_id, "trip_id") }
      : {}),
  };
}
export function validateTripQuery(raw: Record<string, unknown>) {
  only(raw, ["status", "warehouse_id", "scheduled_from", "scheduled_to"]);
  const statuses = [
    "DRAFT",
    "READY",
    "IN_TRANSIT",
    "COMPLETED",
    "CANCELLED",
  ] as const;
  const result: {
    status?: (typeof statuses)[number];
    warehouse_id?: string;
    scheduled_from?: Date;
    scheduled_to?: Date;
  } = {};
  if (raw.status !== undefined) {
    if (
      typeof raw.status !== "string" ||
      !statuses.includes(raw.status as (typeof statuses)[number])
    )
      throw apiError(400, "VALIDATION_ERROR", "status không hợp lệ.");
    result.status = raw.status as (typeof statuses)[number];
  }
  if (typeof raw.warehouse_id === "string")
    result.warehouse_id = transportUuid(raw.warehouse_id, "warehouse_id");
  else if (raw.warehouse_id !== undefined)
    throw apiError(400, "VALIDATION_ERROR", "warehouse_id không hợp lệ.");
  if (raw.scheduled_from !== undefined)
    result.scheduled_from = date(raw.scheduled_from, "scheduled_from");
  if (raw.scheduled_to !== undefined)
    result.scheduled_to = date(raw.scheduled_to, "scheduled_to");
  return result;
}
