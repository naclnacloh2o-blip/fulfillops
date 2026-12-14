import { apiError } from "../auth/api-error";
import { parseIsoInstant } from "../shared/iso-instant";

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const RULE_CODES = [
  "ORDER_ALLOCATION_SHORTAGE",
  "TASK_BLOCKED",
  "TASK_OVERDUE",
  "TRIP_DEPARTURE_OVERDUE",
  "ORDER_DELIVERY_OVERDUE",
  "DELIVERY_FAILED_OR_PARTIAL",
  "TRANSPORT_DATA_MISSING",
] as const;
const STATUSES = ["OPEN", "ACKNOWLEDGED", "RESOLVED"] as const;
const SEVERITIES = ["MEDIUM", "HIGH", "CRITICAL"] as const;
const ENTITY_TYPES = ["WAREHOUSE_TASK", "TRIP", "ORDER", "ALLOCATION"] as const;

type RuleCode = (typeof RULE_CODES)[number];
type AlertStatus = (typeof STATUSES)[number];
type AlertSeverity = (typeof SEVERITIES)[number];
type AlertEntityType = (typeof ENTITY_TYPES)[number];

function objectBody(raw: unknown): Record<string, unknown> {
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
  if (unknown) {
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "Dữ liệu yêu cầu có trường không hợp lệ.",
      [{ field: unknown, reason: "unknown_field" }],
    );
  }
}

function enumValue<T extends string>(
  value: unknown,
  values: readonly T[],
  field: string,
): T | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== "string" || !values.includes(value as T)) {
    throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`, [
      { field, reason: "invalid_value" },
    ]);
  }
  return value as T;
}

function positiveInteger(
  value: unknown,
  field: string,
  defaultValue: number,
  maximum: number,
): number {
  if (value === undefined) return defaultValue;
  const parsed =
    typeof value === "string" && /^\d+$/.test(value) ? Number(value) : value;
  if (
    !Number.isSafeInteger(parsed) ||
    (parsed as number) < 1 ||
    (parsed as number) > maximum
  ) {
    throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`, [
      { field, reason: `integer_1_to_${maximum}` },
    ]);
  }
  return parsed as number;
}

export function alertUuid(value: string, field = "id"): string {
  if (!UUID.test(value)) {
    throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`, [
      { field, reason: "invalid_uuid" },
    ]);
  }
  return value.toLowerCase();
}

export function validateAlertEvaluation(raw: unknown): {
  evaluation_instant: Date;
  custom_instant: boolean;
} {
  const body = objectBody(raw);
  only(body, ["evaluation_instant"]);
  if (body.evaluation_instant === undefined)
    return { evaluation_instant: new Date(), custom_instant: false };
  const instant = parseIsoInstant(body.evaluation_instant);
  if (!instant) {
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "evaluation_instant phải là ISO-8601 hợp lệ có timezone.",
      [{ field: "evaluation_instant", reason: "invalid_iso_instant" }],
    );
  }
  return { evaluation_instant: instant, custom_instant: true };
}

export function validateAlertList(raw: Record<string, unknown>) {
  only(raw, [
    "status",
    "severity",
    "rule_code",
    "entity_type",
    "entity_id",
    "page",
    "page_size",
  ]);
  const entityId = raw.entity_id;
  if (entityId !== undefined && typeof entityId !== "string") {
    throw apiError(400, "VALIDATION_ERROR", "entity_id không hợp lệ.");
  }
  return {
    status: enumValue<AlertStatus>(raw.status, STATUSES, "status"),
    severity: enumValue<AlertSeverity>(raw.severity, SEVERITIES, "severity"),
    rule_code: enumValue<RuleCode>(raw.rule_code, RULE_CODES, "rule_code"),
    entity_type: enumValue<AlertEntityType>(
      raw.entity_type,
      ENTITY_TYPES,
      "entity_type",
    ),
    entity_id:
      entityId === undefined ? undefined : alertUuid(entityId, "entity_id"),
    page: positiveInteger(raw.page, "page", 1, 1_000_000),
    page_size: positiveInteger(raw.page_size, "page_size", 20, 100),
  };
}

export function validateAlertTransition(raw: unknown) {
  const body = objectBody(raw);
  only(body, ["expected_version", "action", "reason"]);
  if (
    !Number.isSafeInteger(body.expected_version) ||
    (body.expected_version as number) < 1
  ) {
    throw apiError(400, "VALIDATION_ERROR", "expected_version không hợp lệ.");
  }
  if (body.action !== "ACKNOWLEDGE" && body.action !== "RESOLVE") {
    throw apiError(400, "VALIDATION_ERROR", "action không hợp lệ.");
  }
  if (
    typeof body.reason !== "string" ||
    body.reason.trim().length < 1 ||
    body.reason.trim().length > 500
  ) {
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "reason phải có từ 1 đến 500 ký tự.",
    );
  }
  return {
    expected_version: body.expected_version as number,
    action: body.action,
    reason: body.reason.trim(),
  } as const;
}
