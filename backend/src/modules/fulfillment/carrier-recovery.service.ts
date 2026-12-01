import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import type { Prisma } from "../../generated/prisma/client";
import { apiError } from "../auth/api-error";
import { writeAuditLog } from "../orders/order-write";
import {
  carrierOrderInclude,
  carrierProgress,
} from "../orders/carrier-progress";
import {
  commandActor,
  commandBody,
  commandId,
  commandLines,
  commandQuantity,
  commandText,
  replayCommand,
} from "../shared/carrier-command";
import { deliveryRetryLimit, requireCarrierMode } from "../shared/carrier-mode";
import { releaseOrderFulfillmentForCancellation } from "./fulfillment-order-hooks";

@Injectable()
export class CarrierRecoveryService {
  constructor(private readonly db: DatabaseService) {}

  async approve(raw: unknown, key: unknown, actorId: string) {
    requireCarrierMode();
    const body = commandBody(raw, ["root_allocation_id", "lines", "reason"]);
    const rootId = commandId(body.root_allocation_id);
    const reason = commandText(body.reason, "Lý do");
    const requests = commandLines(body.lines, (rawLine) => {
      const line = commandBody(rawLine, ["order_item_id", "quantity"]);
      return {
        id: commandId(line.order_item_id),
        quantity: commandQuantity(line.quantity),
      };
    });

    return this.db.$transaction(async (tx) => {
      const preliminary = await this.findLot(tx, rootId);
      await this.lockOrderAndRoot(tx, preliminary.orderId, rootId);
      await commandActor(tx, actorId, "COORDINATOR");
      return replayCommand(
        tx,
        actorId,
        "CARRIER_RETRY",
        key,
        { rootId, reason, requests },
        async () => {
          const order = await tx.order.findUniqueOrThrow({
            where: { id: preliminary.orderId },
            include: carrierOrderInclude,
          });
          if (order.closedShortAt || order.status !== "CONFIRMED")
            throw apiError(
              409,
              "FULFILLMENT_ALREADY_CLOSED",
              "Đơn không còn được phép giao lại.",
            );
          const progress = carrierProgress(order, new Date());
          const root = progress.lots.find(({ lot }) => lot.id === rootId);
          if (
            !root ||
            root.lot.originAllocationId ||
            root.lot.status !== "ISSUED" ||
            !root.lot.shipments.some((s) => s.status === "RESULT_RECORDED")
          )
            throw apiError(
              409,
              "REISSUE_ROOT_INVALID",
              "Chỉ giao lại từ lô gốc đã ghi kết quả Carrier.",
            );
          const children = progress.lots.filter(
            ({ lot }) => lot.originAllocationId === rootId,
          );
          const retryNo =
            children.filter(({ lot }) => lot.status === "ISSUED").length + 1;
          if (retryNo > deliveryRetryLimit())
            throw apiError(
              409,
              "REISSUE_LIMIT_EXCEEDED",
              "Lô gốc đã hết lượt giao lại.",
            );
          if (
            [root, ...children].some(
              ({ lot, lines }) =>
                lot.status === "HELD" ||
                lines.some(
                  (line) => line.waiting || line.delivering || line.failed || line.recalling,
                ),
            )
          )
            throw apiError(
              409,
              "REISSUE_PREVIOUS_PENDING",
              "Còn lô hoặc hàng của lượt trước chưa đối soát.",
            );

          const warehouseId = root.lot.warehouseId;
          const lines = requests
            .map(({ id, quantity }) => {
              const rootLine = root.lines.find(
                (line) => line.item.orderItemId === id,
              );
              const item = order.items.find((line) => line.id === id);
              if (!rootLine || !item)
                throw apiError(
                  422,
                  "VALIDATION_FAILED",
                  "Dòng hàng không thuộc lô gốc.",
                );
              const childLines = children.flatMap(({ lines }) =>
                lines.filter((line) => line.item.orderItemId === id),
              );
              const returned =
                rootLine.eligible +
                childLines.reduce(
                  (total, line) => total + line.eligible - line.item.quantity,
                  0,
                );
              const pending = progress.lots.reduce(
                (sum, { lot, lines }) =>
                  sum +
                  lines
                    .filter((line) => line.item.orderItemId === id)
                    .reduce(
                      (total, line) =>
                        total +
                        (lot.status === "HELD"
                          ? line.item.quantity
                          : line.waiting + line.delivering + line.failed + line.recalling),
                      0,
                    ),
                0,
              );
              const missing = progress.items.find((line) => line.id === id)!
                .delivery_progress.missing_quantity;
              if (quantity > Math.min(returned, missing - pending))
                throw apiError(
                  409,
                  "REISSUE_EXCEEDS_ELIGIBLE",
                  "Lượng giao lại vượt số đủ điều kiện hoặc phần còn thiếu.",
                );
              return { orderItemId: id, productId: item.productId, quantity };
            })
            .sort((a, b) => a.productId.localeCompare(b.productId));

          const stock = [];
          for (const line of lines) {
            await tx.$queryRaw`SELECT id FROM inventories WHERE warehouse_id = ${warehouseId}::uuid AND product_id = ${line.productId}::uuid FOR UPDATE`;
            const before = await tx.inventory.findUnique({
              where: {
                warehouseId_productId: {
                  warehouseId,
                  productId: line.productId,
                },
              },
            });
            if (
              !before ||
              before.quantity - before.reservedQuantity < line.quantity
            )
              throw apiError(
                409,
                "INSUFFICIENT_AVAILABLE_STOCK",
                "Tồn khả dụng không đủ để giao lại.",
              );
            stock.push({ before, line });
          }

          const generation = await tx.allocation.aggregate({
            where: { orderId: order.id },
            _max: { generation: true },
          });
          const allocation = await tx.allocation.create({
            data: {
              orderId: order.id,
              warehouseId,
              generation: (generation._max.generation ?? 0) + 1,
              status: "HELD",
              originAllocationId: rootId,
              retryNo,
              approvedById: actorId,
              items: {
                create: lines.map(({ orderItemId, quantity }) => ({
                  orderItemId,
                  quantity,
                })),
              },
              task: { create: { status: "PENDING" } },
            },
            include: { task: true },
          });
          for (const { before, line } of stock) {
            const afterReserved = before.reservedQuantity + line.quantity;
            await tx.inventory.update({
              where: { id: before.id },
              data: {
                reservedQuantity: afterReserved,
                version: { increment: 1 },
                updatedById: actorId,
              },
            });
            await tx.inventoryMovement.create({
              data: {
                warehouseId,
                productId: line.productId,
                movementType: "RESERVE",
                beforeOnHand: before.quantity,
                deltaOnHand: 0,
                afterOnHand: before.quantity,
                beforeReserved: before.reservedQuantity,
                deltaReserved: line.quantity,
                afterReserved,
                referenceType: "ALLOCATION",
                referenceId: allocation.id,
                reason,
                actorId,
              },
            });
          }
          const created = {
            id: allocation.id,
            order_id: order.id,
            warehouse_id: warehouseId,
            status: allocation.status,
            root_allocation_id: rootId,
            retry_no: retryNo,
            task_id: allocation.task!.id,
          };
          await writeAuditLog(tx, {
            actorId,
            action: "CARRIER_RETRY_APPROVED",
            entityType: "ORDER",
            entityId: order.id,
            afterState: { ...created, lines: requests },
            reason,
          });
          return created;
        },
      );
    });
  }

  async cancel(rawId: string, raw: unknown, key: unknown, actorId: string) {
    requireCarrierMode();
    const id = commandId(rawId);
    const reason = commandText(commandBody(raw, ["reason"]).reason, "Lý do");
    return this.db.$transaction(async (tx) => {
      const preliminary = await this.findLot(tx, id);
      if (!preliminary.originAllocationId || preliminary.retryNo === null)
        throw apiError(
          409,
          "REISSUE_ROOT_INVALID",
          "Đây không phải lô giao lại Carrier.",
        );
      await this.lockOrderAndRoot(
        tx,
        preliminary.orderId,
        preliminary.originAllocationId,
      );
      await commandActor(tx, actorId, "COORDINATOR");
      return replayCommand(
        tx,
        actorId,
        "CARRIER_RETRY_CANCEL",
        key,
        { id, reason },
        async () => {
          const lot = await this.findLot(tx, id);
          if (lot.status !== "HELD")
            throw apiError(
              409,
              "REISSUE_NOT_HELD",
              "Chỉ hủy được lô giao lại chưa xuất.",
            );
          await releaseOrderFulfillmentForCancellation(
            tx,
            lot.orderId,
            actorId,
            reason,
            id,
          );
          return { id, status: "CANCELLED" };
        },
      );
    });
  }

  private async findLot(tx: Prisma.TransactionClient, id: string) {
    const lot = await tx.allocation.findUnique({ where: { id } });
    if (!lot) throw apiError(404, "ALLOCATION_NOT_FOUND", "Không tìm thấy lô.");
    return lot;
  }

  private async lockOrderAndRoot(
    tx: Prisma.TransactionClient,
    orderId: string,
    rootId: string,
  ) {
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${orderId}::uuid FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM allocations WHERE id = ${rootId}::uuid FOR UPDATE`;
  }
}
