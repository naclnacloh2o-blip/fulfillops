import { apiError } from "../auth/api-error";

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

export function validateNotificationList(raw: Record<string, unknown>) {
  only(raw, ["page", "page_size"]);
  return {
    page: positiveInteger(raw.page, "page", 1, 1_000_000),
    page_size: positiveInteger(raw.page_size, "page_size", 20, 100),
  };
}
