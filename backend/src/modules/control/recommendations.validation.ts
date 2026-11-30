import { apiError } from "../auth/api-error";
import { parseIsoInstant } from "../shared/iso-instant";
import { transportUuid } from "../transport/transport.validation";

function object(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "Dữ liệu recommendation không hợp lệ.",
    );
  return raw as Record<string, unknown>;
}
function only(body: Record<string, unknown>, fields: string[]) {
  const unknown = Object.keys(body).find((key) => !fields.includes(key));
  if (unknown)
    throw apiError(400, "VALIDATION_ERROR", "Dữ liệu có trường không hợp lệ.", [
      { field: unknown },
    ]);
}
function reason(value: unknown): string {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.trim().length > 500
  )
    throw apiError(400, "VALIDATION_ERROR", "reason là bắt buộc.");
  return value.trim();
}
function version(value: unknown): number {
  if (!Number.isSafeInteger(value) || (value as number) < 1)
    throw apiError(400, "VALIDATION_ERROR", "expected_version không hợp lệ.");
  return value as number;
}

export function validateRecommendationGenerate(raw: unknown) {
  const body = object(raw);
  only(body, [
    "alert_id",
    "type",
    "target_id",
    "scheduled_start_at",
    "scheduled_end_at",
    "destination_trip_id",
  ]);
  const types = [
    "ALLOCATION_REPLACEMENT",
    "TRIP_REASSIGNMENT",
    "DELIVERY_RECOVERY",
  ] as const;
  if (
    typeof body.type !== "string" ||
    !types.includes(body.type as (typeof types)[number]) ||
    typeof body.target_id !== "string"
  )
    throw apiError(400, "VALIDATION_ERROR", "type/target_id không hợp lệ.");
  const type = body.type as (typeof types)[number];
  const hasStart = body.scheduled_start_at !== undefined;
  const hasEnd = body.scheduled_end_at !== undefined;
  if (
    hasStart !== hasEnd ||
    ((hasStart || hasEnd) && type !== "TRIP_REASSIGNMENT")
  )
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "Khoảng lịch chỉ dùng cùng nhau cho TRIP_REASSIGNMENT.",
    );
  if (
    body.destination_trip_id !== undefined &&
    (type !== "TRIP_REASSIGNMENT" ||
      hasStart ||
      typeof body.destination_trip_id !== "string")
  )
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "destination_trip_id chỉ dùng riêng cho TRIP_REASSIGNMENT.",
    );
  let scheduled_start_at: Date | undefined;
  let scheduled_end_at: Date | undefined;
  if (hasStart) {
    const parsedStart = parseIsoInstant(body.scheduled_start_at);
    const parsedEnd = parseIsoInstant(body.scheduled_end_at);
    if (!parsedStart || !parsedEnd || parsedStart >= parsedEnd)
      throw apiError(400, "VALIDATION_ERROR", "Khoảng lịch không hợp lệ.");
    scheduled_start_at = parsedStart;
    scheduled_end_at = parsedEnd;
  }
  return {
    type,
    target_id: transportUuid(body.target_id, "target_id"),
    ...(typeof body.alert_id === "string"
      ? { alert_id: transportUuid(body.alert_id, "alert_id") }
      : {}),
    ...(typeof body.destination_trip_id === "string"
      ? {
          destination_trip_id: transportUuid(
            body.destination_trip_id,
            "destination_trip_id",
          ),
        }
      : {}),
    ...(scheduled_start_at && scheduled_end_at
      ? { scheduled_start_at, scheduled_end_at }
      : {}),
  };
}
export function validateRecommendationDecision(raw: unknown, approve: boolean) {
  const body = object(raw);
  only(
    body,
    approve
      ? ["expected_version", "candidate_id", "reason"]
      : ["expected_version", "reason"],
  );
  if (approve && typeof body.candidate_id !== "string")
    throw apiError(400, "VALIDATION_ERROR", "candidate_id là bắt buộc.");
  return {
    expected_version: version(body.expected_version),
    ...(approve
      ? {
          candidate_id: transportUuid(
            body.candidate_id as string,
            "candidate_id",
          ),
        }
      : {}),
    reason: reason(body.reason),
  };
}
export function validateRecommendationList(raw: Record<string, unknown>) {
  only(raw, ["target_id", "page", "page_size"]);
  const page = raw.page === undefined ? 1 : Number(raw.page);
  const pageSize = raw.page_size === undefined ? 20 : Number(raw.page_size);
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    !Number.isSafeInteger(pageSize) ||
    pageSize < 1 ||
    pageSize > 100
  )
    throw apiError(400, "VALIDATION_ERROR", "Pagination không hợp lệ.");
  return {
    page,
    page_size: pageSize,
    ...(typeof raw.target_id === "string"
      ? { target_id: transportUuid(raw.target_id, "target_id") }
      : {}),
  };
}
