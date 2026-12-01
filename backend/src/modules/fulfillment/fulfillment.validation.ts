import { apiError } from "../auth/api-error";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function fulfillmentUuid(value: string, field = "id"): string {
  if (!UUID_PATTERN.test(value)) {
    throw apiError(400, "VALIDATION_FAILED", "Dữ liệu yêu cầu không hợp lệ.", [
      { field, reason: "invalid_uuid" },
    ]);
  }
  return value.toLowerCase();
}

function objectBody(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw apiError(400, "VALIDATION_FAILED", "Dữ liệu yêu cầu không hợp lệ.", [
      { field: "body", reason: "must_be_object" },
    ]);
  }
  return raw as Record<string, unknown>;
}

function rejectUnknown(
  record: Record<string, unknown>,
  allowed: readonly string[],
): void {
  const unknown = Object.keys(record).find((key) => !allowed.includes(key));
  if (unknown) {
    throw apiError(400, "VALIDATION_FAILED", "Dữ liệu yêu cầu không hợp lệ.", [
      { field: unknown, reason: "unknown_field" },
    ]);
  }
}

export function validateFulfillmentListQuery(raw: Record<string, unknown>): {
  order_id?: string;
} {
  rejectUnknown(raw, ["order_id"]);
  if (raw.order_id === undefined) return {};
  if (typeof raw.order_id !== "string") {
    throw apiError(400, "VALIDATION_FAILED", "order_id không hợp lệ.", [
      { field: "order_id", reason: "invalid_uuid" },
    ]);
  }
  return { order_id: fulfillmentUuid(raw.order_id, "order_id") };
}

export function validateStaffQuery(raw: Record<string, unknown>): {
  q?: string;
} {
  rejectUnknown(raw, ["q"]);
  if (raw.q === undefined) return {};
  if (typeof raw.q !== "string" || raw.q.trim().length > 200) {
    throw apiError(400, "VALIDATION_FAILED", "Từ khóa tìm kiếm không hợp lệ.", [
      { field: "q", reason: "invalid_string" },
    ]);
  }
  const q = raw.q.trim();
  return q.length === 0 ? {} : { q };
}

export function validateStaffAssignment(raw: unknown): {
  warehouse_id: string | null;
} {
  const body = objectBody(raw);
  rejectUnknown(body, ["warehouse_id"]);
  if (!("warehouse_id" in body)) {
    throw apiError(400, "VALIDATION_FAILED", "Thiếu warehouse_id.", [
      { field: "warehouse_id", reason: "required" },
    ]);
  }
  if (body.warehouse_id === null) return { warehouse_id: null };
  if (typeof body.warehouse_id !== "string") {
    throw apiError(400, "VALIDATION_FAILED", "warehouse_id không hợp lệ.", [
      { field: "warehouse_id", reason: "invalid_uuid" },
    ]);
  }
  return { warehouse_id: fulfillmentUuid(body.warehouse_id, "warehouse_id") };
}

export interface ApprovalLineInput {
  order_item_id: string;
  warehouse_id: string;
  quantity: number;
}

export function validateApproval(raw: unknown): { lines: ApprovalLineInput[] } {
  const body = objectBody(raw);
  rejectUnknown(body, ["lines"]);
  if (
    !Array.isArray(body.lines) ||
    body.lines.length === 0 ||
    body.lines.length > 10_000
  ) {
    throw apiError(
      400,
      "VALIDATION_FAILED",
      "Danh sách phân bổ không hợp lệ.",
      [{ field: "lines", reason: "required_non_empty_array" }],
    );
  }
  const lines = body.lines.map((rawLine, index) => {
    const line = objectBody(rawLine);
    rejectUnknown(line, ["order_item_id", "warehouse_id", "quantity"]);
    if (
      typeof line.order_item_id !== "string" ||
      typeof line.warehouse_id !== "string"
    ) {
      throw apiError(400, "VALIDATION_FAILED", "Dòng phân bổ không hợp lệ.", [
        { field: `lines[${index}]`, reason: "invalid_identifier" },
      ]);
    }
    if (
      !Number.isSafeInteger(line.quantity) ||
      (line.quantity as number) <= 0
    ) {
      throw apiError(
        400,
        "VALIDATION_FAILED",
        "Số lượng phân bổ phải là số nguyên dương.",
        [
          {
            field: `lines[${index}].quantity`,
            reason: "positive_integer_required",
          },
        ],
      );
    }
    return {
      order_item_id: fulfillmentUuid(
        line.order_item_id,
        `lines[${index}].order_item_id`,
      ),
      warehouse_id: fulfillmentUuid(
        line.warehouse_id,
        `lines[${index}].warehouse_id`,
      ),
      quantity: line.quantity as number,
    };
  });
  return { lines };
}

export type TaskAction =
  "assign" | "start" | "ready" | "report" | "resume" | "issue";

export function validateTaskAction(raw: unknown): {
  action: TaskAction;
  assignee_id?: string;
  reason?: string;
} {
  const body = objectBody(raw);
  rejectUnknown(body, ["action", "assignee_id", "reason"]);
  const actions: TaskAction[] = [
    "assign",
    "start",
    "ready",
    "report",
    "resume",
    "issue",
  ];
  if (
    typeof body.action !== "string" ||
    !actions.includes(body.action as TaskAction)
  ) {
    throw apiError(400, "VALIDATION_FAILED", "Thao tác task không hợp lệ.", [
      { field: "action", reason: "unsupported_action" },
    ]);
  }
  const action = body.action as TaskAction;
  let assignee_id: string | undefined;
  if (body.assignee_id !== undefined) {
    if (typeof body.assignee_id !== "string") {
      throw apiError(400, "VALIDATION_FAILED", "assignee_id không hợp lệ.", [
        { field: "assignee_id", reason: "invalid_uuid" },
      ]);
    }
    assignee_id = fulfillmentUuid(body.assignee_id, "assignee_id");
  }
  let reason: string | undefined;
  if (body.reason !== undefined) {
    if (
      typeof body.reason !== "string" ||
      body.reason.trim().length === 0 ||
      body.reason.trim().length > 500
    ) {
      throw apiError(400, "VALIDATION_FAILED", "Lý do không hợp lệ.", [
        { field: "reason", reason: "required_1_to_500_chars" },
      ]);
    }
    reason = body.reason.trim();
  }
  if (action === "assign" && !assignee_id) {
    throw apiError(400, "VALIDATION_FAILED", "Thiếu nhân viên nhận task.", [
      { field: "assignee_id", reason: "required" },
    ]);
  }
  if ((action === "report" || action === "resume") && !reason) {
    throw apiError(400, "VALIDATION_FAILED", "Thao tác này cần lý do.", [
      { field: "reason", reason: "required" },
    ]);
  }
  return {
    action,
    ...(assignee_id ? { assignee_id } : {}),
    ...(reason ? { reason } : {}),
  };
}

export function validateTaskReassignment(raw: unknown): {
  expected_version: number;
  assignee_id: string;
  reason: string;
} {
  const body = objectBody(raw);
  rejectUnknown(body, ["expected_version", "assignee_id", "reason"]);
  if (
    !Number.isSafeInteger(body.expected_version) ||
    (body.expected_version as number) < 1
  ) {
    throw apiError(400, "VALIDATION_FAILED", "expected_version không hợp lệ.", [
      { field: "expected_version", reason: "positive_integer_required" },
    ]);
  }
  if (typeof body.assignee_id !== "string") {
    throw apiError(400, "VALIDATION_FAILED", "assignee_id không hợp lệ.", [
      { field: "assignee_id", reason: "invalid_uuid" },
    ]);
  }
  if (
    typeof body.reason !== "string" ||
    body.reason.trim().length < 1 ||
    body.reason.trim().length > 500
  ) {
    throw apiError(400, "VALIDATION_FAILED", "Lý do bàn giao không hợp lệ.", [
      { field: "reason", reason: "required_1_to_500_chars" },
    ]);
  }
  return {
    expected_version: body.expected_version as number,
    assignee_id: fulfillmentUuid(body.assignee_id, "assignee_id"),
    reason: body.reason.trim(),
  };
}
