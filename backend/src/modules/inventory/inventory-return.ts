import type { Prisma } from "../../generated/prisma/client";
import { apiError } from "../auth/api-error";

export async function recordInventoryReturn(
  tx: Prisma.TransactionClient,
  input: {
    warehouseId: string;
    productId: string;
    quantity: number;
    receiptId: string;
    actorId: string;
    reason: string;
  },
) {
  const { warehouseId, productId, quantity, receiptId, actorId, reason } =
    input;
  const inventory = await tx.inventory.findUnique({
    where: { warehouseId_productId: { warehouseId, productId } },
  });
  if (!inventory)
    throw apiError(
      409,
      "TARGET_NOT_FOUND",
      "Kho không có bản ghi tồn cho hàng trả.",
    );
  const after = inventory.quantity + quantity;
  if (after > 2_147_483_647)
    throw apiError(
      409,
      "RETURN_EXCEEDS_OUTSTANDING",
      "Tồn sau khi nhận trả vượt giới hạn.",
    );
  await tx.inventory.update({
    where: { id: inventory.id },
    data: { quantity: after, version: { increment: 1 }, updatedById: actorId },
  });
  await tx.inventoryMovement.create({
    data: {
      warehouseId,
      productId,
      movementType: "RETURN",
      beforeOnHand: inventory.quantity,
      deltaOnHand: quantity,
      afterOnHand: after,
      beforeReserved: inventory.reservedQuantity,
      deltaReserved: 0,
      afterReserved: inventory.reservedQuantity,
      referenceType: "RETURN_RECEIPT",
      referenceId: receiptId,
      reason,
      actorId,
    },
  });
}
