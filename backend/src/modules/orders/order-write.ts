import type { Prisma, Product } from "../../generated/prisma/client";
import { calculateLineTotalVnd } from "./orders.projection";

export function isUniqueConstraintError(error: unknown): boolean {
  return (
    Boolean(error) &&
    typeof error === "object" &&
    "code" in (error as Record<string, unknown>) &&
    (error as { code?: unknown }).code === "P2002"
  );
}

export function computeTotalVndString(
  items: ReadonlyArray<{ unitPriceVndSnapshot: bigint; quantity: number }>,
): string {
  let sum = 0n;
  for (const item of items) {
    sum += calculateLineTotalVnd(item.unitPriceVndSnapshot, item.quantity);
  }
  return sum.toString(10);
}

export async function writeAuditLog(
  tx: Prisma.TransactionClient,
  entry: {
    actorId?: string | null;
    action: string;
    entityType: string;
    entityId: string;
    beforeState?: Prisma.InputJsonObject | null;
    afterState?: Prisma.InputJsonObject | null;
    reason?: string | null;
  },
): Promise<void> {
  await tx.auditLog.create({
    data: {
      actorId: entry.actorId ?? null,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId,
      beforeState: entry.beforeState ?? undefined,
      afterState: entry.afterState ?? undefined,
      reason: entry.reason ?? null,
    },
  });
}

export function snapshotOrderItem(
  product: Pick<
    Product,
    | "id"
    | "productCode"
    | "name"
    | "unit"
    | "currentUnitPriceVnd"
    | "unitWeightKg"
  >,
  quantity: number,
) {
  return {
    productId: product.id,
    quantity,
    productCodeSnapshot: product.productCode,
    productNameSnapshot: product.name,
    unitSnapshot: product.unit,
    unitPriceVndSnapshot: product.currentUnitPriceVnd,
    unitWeightKgSnapshot: product.unitWeightKg,
  };
}
