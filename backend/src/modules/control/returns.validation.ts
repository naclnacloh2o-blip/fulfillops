import { apiError } from "../auth/api-error";
import { transportUuid } from "../transport/transport.validation";

export function validateReturnKey(
  value: string | string[] | undefined,
): string {
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.trim().length > 100
  ) {
    throw apiError(400, "VALIDATION_ERROR", "Thiếu Idempotency-Key hợp lệ.");
  }
  return value.trim();
}

export function validateReturnBody(raw: unknown) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw apiError(400, "VALIDATION_ERROR", "Dữ liệu return không hợp lệ.");
  const body = raw as Record<string, unknown>;
  const unknown = Object.keys(body).find(
    (key) => !["allocation_id", "lines", "reason"].includes(key),
  );
  if (unknown)
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "Dữ liệu return có trường không hợp lệ.",
      [{ field: unknown }],
    );
  if (
    typeof body.allocation_id !== "string" ||
    !Array.isArray(body.lines) ||
    body.lines.length === 0 ||
    body.lines.length > 10_000
  ) {
    throw apiError(
      400,
      "INVALID_RETURN_QUANTITY",
      "Return phải có allocation và danh sách dòng.",
    );
  }
  const lines = body.lines.map((rawLine, index) => {
    if (!rawLine || typeof rawLine !== "object" || Array.isArray(rawLine))
      throw apiError(
        400,
        "INVALID_RETURN_QUANTITY",
        "Dòng return không hợp lệ.",
      );
    const line = rawLine as Record<string, unknown>;
    if (
      Object.keys(line).some(
        (key) => !["allocation_item_id", "quantity"].includes(key),
      ) ||
      typeof line.allocation_item_id !== "string" ||
      !Number.isSafeInteger(line.quantity) ||
      (line.quantity as number) <= 0
    ) {
      throw apiError(
        400,
        "INVALID_RETURN_QUANTITY",
        `Dòng return ${index + 1} không hợp lệ.`,
      );
    }
    return {
      allocation_item_id: transportUuid(
        line.allocation_item_id,
        `lines[${index}].allocation_item_id`,
      ),
      quantity: line.quantity as number,
    };
  });
  if (
    new Set(lines.map((line) => line.allocation_item_id)).size !== lines.length
  )
    throw apiError(
      400,
      "INVALID_RETURN_QUANTITY",
      "Dòng return không được trùng.",
    );
  let reason: string | undefined;
  if (body.reason !== undefined) {
    if (
      typeof body.reason !== "string" ||
      body.reason.trim().length === 0 ||
      body.reason.trim().length > 500
    )
      throw apiError(400, "VALIDATION_ERROR", "reason không hợp lệ.");
    reason = body.reason.trim();
  }
  return {
    allocation_id: transportUuid(body.allocation_id, "allocation_id"),
    lines,
    ...(reason ? { reason } : {}),
  };
}
