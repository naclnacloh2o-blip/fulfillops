import { createHash } from "node:crypto";
import type { Prisma } from "../../generated/prisma/client";
import { apiError } from "../auth/api-error";

export function commandBody(
  raw: unknown,
  fields: string[],
): Record<string, unknown> {
  if (
    !raw ||
    typeof raw !== "object" ||
    Array.isArray(raw) ||
    Object.keys(raw).some((key) => !fields.includes(key))
  ) {
    throw apiError(422, "VALIDATION_FAILED", "Dữ liệu có trường không hợp lệ.");
  }
  return raw as Record<string, unknown>;
}

export function commandText(raw: unknown, label: string) {
  if (typeof raw !== "string" || !raw.trim() || raw.trim().length > 500)
    throw apiError(
      422,
      "VALIDATION_FAILED",
      `${label} phải dài từ 1 đến 500 ký tự.`,
    );
  return raw.trim();
}

export function commandQuantity(raw: unknown, min = 1) {
  if (
    typeof raw !== "number" ||
    !Number.isInteger(raw) ||
    raw < min ||
    raw > 2_147_483_647
  )
    throw apiError(
      422,
      "VALIDATION_FAILED",
      "Số lượng hoặc phiên bản không hợp lệ.",
    );
  return raw;
}

export function commandId(raw: unknown) {
  if (
    typeof raw !== "string" ||
    !/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(raw)
  )
    throw apiError(422, "VALIDATION_FAILED", "Mã định danh không hợp lệ.");
  return raw.toLowerCase();
}

export function commandLines<T extends { id: string }>(
  raw: unknown,
  parse: (line: unknown) => T,
) {
  if (!Array.isArray(raw) || raw.length < 1 || raw.length > 1000)
    throw apiError(422, "VALIDATION_FAILED", "Danh sách dòng không hợp lệ.");
  const lines = raw.map(parse).sort((a, b) => a.id.localeCompare(b.id));
  if (new Set(lines.map((line) => line.id)).size !== lines.length)
    throw apiError(422, "VALIDATION_FAILED", "Danh sách chứa dòng trùng.");
  return lines;
}

export async function commandActor(
  tx: Prisma.TransactionClient,
  actorId: string,
  role: "ADMIN" | "COORDINATOR" | "WAREHOUSE_STAFF",
  warehouseId?: string,
) {
  const rows = await tx.$queryRaw<
    { role: string; active: boolean; warehouseId: string | null }[]
  >`
    SELECT role::text, active, warehouse_id AS "warehouseId" FROM users WHERE id = ${actorId}::uuid FOR SHARE
  `;
  const actor = rows[0];
  if (
    !actor?.active ||
    actor.role !== role ||
    (warehouseId && actor.warehouseId !== warehouseId)
  )
    throw apiError(
      403,
      "FORBIDDEN",
      "Tài khoản không có quyền thực hiện thao tác.",
    );
}

export async function replayCommand<T extends Prisma.InputJsonValue>(
  tx: Prisma.TransactionClient,
  actorId: string,
  command: string,
  rawKey: unknown,
  input: unknown,
  execute: () => Promise<T>,
): Promise<T> {
  if (typeof rawKey !== "string" || !/^[\x21-\x7e]{8,100}$/.test(rawKey))
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "Idempotency-Key phải có từ 8 đến 100 ký tự.",
    );
  const key = rawKey;
  const payloadHash = createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex");
  const scope = { actorId, command, key };
  await tx.$queryRaw`SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtextextended(${JSON.stringify(scope)}, 0))) AS lock`;
  const prior = await tx.carrierCommandReplay.findUnique({
    where: { actorId_command_key: scope },
  });
  if (prior) {
    if (prior.payloadHash !== payloadHash)
      throw apiError(
        409,
        "IDEMPOTENCY_CONFLICT",
        "Khóa này đã dùng cho dữ liệu khác.",
      );
    return prior.response as T;
  }
  const response = await execute();
  await tx.carrierCommandReplay.create({
    data: { ...scope, payloadHash, response },
  });
  return response;
}
