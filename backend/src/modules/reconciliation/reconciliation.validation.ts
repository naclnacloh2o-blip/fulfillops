import { apiError } from "../auth/api-error";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function object(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    throw apiError(400, "VALIDATION_ERROR", "Dữ liệu yêu cầu không hợp lệ.");
  return raw as Record<string, unknown>;
}

function only(body: Record<string, unknown>, allowed: readonly string[]): void {
  const unexpected = Object.keys(body).find((key) => !allowed.includes(key));
  if (unexpected)
    throw apiError(400, "VALIDATION_ERROR", "Dữ liệu có trường không hợp lệ.", [
      { field: unexpected },
    ]);
}

export function uuid(value: unknown, field = "id"): string {
  if (typeof value !== "string" || !UUID.test(value))
    throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`);
  return value;
}

export function idempotencyKey(value: string | string[] | undefined): string {
  if (typeof value !== "string" || !/^[\x21-\x7e]{8,100}$/.test(value))
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "Idempotency-Key phải có từ 8 đến 100 ký tự ASCII.",
    );
  return value;
}

function quantity(value: unknown, field: string, minimum = 0): number {
  if (!Number.isSafeInteger(value) || (value as number) < minimum)
    throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`);
  return value as number;
}

function text(value: unknown, field: string, required = true): string | undefined {
  if (value === undefined && !required) return undefined;
  if (
    typeof value !== "string" ||
    value.trim().length === 0 ||
    value.trim().length > 500
  )
    throw apiError(400, "VALIDATION_ERROR", `${field} không hợp lệ.`);
  return value.trim();
}

export function resultBody(raw: unknown) {
  const body = object(raw);
  only(body, ["lines"]);
  if (!Array.isArray(body.lines) || body.lines.length === 0 || body.lines.length > 1000)
    throw apiError(400, "VALIDATION_ERROR", "Danh sách kết quả không hợp lệ.");
  const lines = body.lines.map((value, index) => {
    const line = object(value);
    only(line, ["allocation_item_id", "delivered_quantity", "reason"]);
    return {
      allocation_item_id: uuid(line.allocation_item_id, `lines[${index}].allocation_item_id`),
      delivered_quantity: quantity(line.delivered_quantity, `lines[${index}].delivered_quantity`),
      reason: text(line.reason, `lines[${index}].reason`, false),
    };
  });
  if (new Set(lines.map((line) => line.allocation_item_id)).size !== lines.length)
    throw apiError(400, "VALIDATION_ERROR", "Dòng kết quả không được trùng.");
  return { lines };
}

export function returnBody(raw: unknown) {
  const body = object(raw);
  only(body, ["delivery_attempt_id", "lines", "reason"]);
  if (!Array.isArray(body.lines) || body.lines.length === 0 || body.lines.length > 1000)
    throw apiError(400, "VALIDATION_ERROR", "Danh sách hàng hoàn không hợp lệ.");
  const lines = body.lines.map((value, index) => {
    const line = object(value);
    only(line, [
      "allocation_item_id",
      "eligible_quantity",
      "damaged_quantity",
      "damage_reason",
    ]);
    const eligible = quantity(
      line.eligible_quantity ?? 0,
      `lines[${index}].eligible_quantity`,
    );
    const damaged = quantity(
      line.damaged_quantity ?? 0,
      `lines[${index}].damaged_quantity`,
    );
    if (eligible + damaged === 0)
      throw apiError(400, "VALIDATION_ERROR", "Mỗi dòng phải có hàng thực nhận.");
    return {
      allocation_item_id: uuid(line.allocation_item_id, `lines[${index}].allocation_item_id`),
      eligible_quantity: eligible,
      damaged_quantity: damaged,
      damage_reason:
        damaged > 0
          ? text(line.damage_reason, `lines[${index}].damage_reason`)
          : undefined,
    };
  });
  if (new Set(lines.map((line) => line.allocation_item_id)).size !== lines.length)
    throw apiError(400, "VALIDATION_ERROR", "Dòng hàng hoàn không được trùng.");
  return {
    delivery_attempt_id: uuid(body.delivery_attempt_id, "delivery_attempt_id"),
    lines,
    reason: text(body.reason, "reason", false),
  };
}

export function supplementBody(raw: unknown) {
  const body = object(raw);
  only(body, ["warehouse_id", "lines", "reason"]);
  if (!Array.isArray(body.lines) || body.lines.length === 0 || body.lines.length > 1000)
    throw apiError(400, "VALIDATION_ERROR", "Danh sách giao bổ sung không hợp lệ.");
  const lines = body.lines.map((value, index) => {
    const line = object(value);
    only(line, ["order_item_id", "quantity"]);
    return {
      order_item_id: uuid(line.order_item_id, `lines[${index}].order_item_id`),
      quantity: quantity(line.quantity, `lines[${index}].quantity`, 1),
    };
  });
  if (new Set(lines.map((line) => line.order_item_id)).size !== lines.length)
    throw apiError(400, "VALIDATION_ERROR", "Dòng giao bổ sung không được trùng.");
  return {
    warehouse_id: uuid(body.warehouse_id, "warehouse_id"),
    lines,
    reason: text(body.reason, "reason")!,
  };
}

export function cancelSupplementBody(raw: unknown) {
  const body = object(raw);
  only(body, ["reason"]);
  return { reason: text(body.reason, "reason")! };
}

export function closeBody(raw: unknown) {
  const body = object(raw);
  only(body, ["reason", "losses"]);
  const entries = body.losses === undefined ? [] : body.losses;
  if (!Array.isArray(entries) || entries.length > 1000)
    throw apiError(400, "VALIDATION_ERROR", "Danh sách hàng mất không hợp lệ.");
  const losses = entries.map((value) => {
    const line = object(value);
    only(line, ["allocation_item_id", "quantity", "reason", "evidence"]);
    return {
      allocation_item_id: uuid(line.allocation_item_id, "Dòng hàng mất"),
      quantity: quantity(line.quantity, "Số lượng mất", 1),
      reason: text(line.reason, "Lý do mất hàng")!,
      evidence: text(line.evidence, "Mã hoặc liên kết chứng cứ")!,
    };
  });
  if (new Set(losses.map((line) => line.allocation_item_id)).size !== losses.length)
    throw apiError(400, "VALIDATION_ERROR", "Dòng hàng mất không được trùng.");
  return { reason: text(body.reason, "Lý do đóng đơn")!, losses };
}
