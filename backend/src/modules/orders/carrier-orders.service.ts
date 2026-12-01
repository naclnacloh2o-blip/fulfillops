import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import {
  commandActor,
  commandBody,
  commandId,
  commandLines,
  commandQuantity,
  commandText,
  replayCommand,
} from "../shared/carrier-command";
import { requireCarrierMode } from "../shared/carrier-mode";
import { parseIsoInstant } from "../shared/iso-instant";
import {
  carrierOrderDetail,
  carrierOrderInclude,
  carrierProgress,
} from "./carrier-progress";
import { writeAuditLog } from "./order-write";

@Injectable()
export class CarrierOrdersService {
  constructor(private readonly db: DatabaseService) {}

  async deadline(rawId: string, raw: unknown, actorId: string) {
    requireCarrierMode();
    const id = commandId(rawId);
    const body = commandBody(raw, [
      "expected_version",
      "expected_delivery_at",
      "reason",
    ]);
    const version = commandQuantity(body.expected_version);
    const reason = commandText(body.reason, "Lý do");
    const deadline =
      body.expected_delivery_at === null
        ? null
        : parseIsoInstant(body.expected_delivery_at);
    if (!deadline && body.expected_delivery_at !== null)
      throw apiError(
        422,
        "INVALID_DELIVERY_DEADLINE",
        "Hạn giao không hợp lệ.",
      );
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
      await commandActor(tx, actorId, "COORDINATOR");
      const order = await tx.order.findUnique({
        where: { id },
        include: carrierOrderInclude,
      });
      if (!order) throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn.");
      const now = new Date();
      if (
        order.version !== version ||
        carrierProgress(order, now).summary.fulfillment_outcome !== "OPEN"
      )
        throw apiError(
          409,
          "CONCURRENT_UPDATE",
          "Đơn đã đổi hoặc đã kết thúc.",
        );
      if (
        (!deadline &&
          (await tx.allocation.count({ where: { orderId: id } }))) ||
        (deadline &&
          (deadline <= now ||
            order.allocations.some((lot) =>
              lot.shipments.some(
                (s) =>
                  s.status !== "CANCELLED" &&
                  deadline <= (s.handedOverAt ?? s.handoverDueAt),
              ),
            )))
      )
        throw apiError(
          409,
          "INVALID_DELIVERY_DEADLINE",
          "Hạn giao phải sau các hạn bàn giao liên quan.",
        );
      const updated = await tx.order.update({
        where: { id },
        include: carrierOrderInclude,
        data: {
          expectedDeliveryAt: deadline,
          updatedById: actorId,
          version: { increment: 1 },
        },
      });
      await writeAuditLog(tx, {
        actorId,
        action: "ORDER_DELIVERY_DEADLINE_CHANGED",
        entityType: "ORDER",
        entityId: id,
        beforeState: {
          expected_delivery_at: order.expectedDeliveryAt?.toISOString() ?? null,
        },
        afterState: { expected_delivery_at: deadline?.toISOString() ?? null },
        reason,
      });
      return carrierOrderDetail(updated, now);
    });
  }

  async closeShort(rawId: string, raw: unknown, key: unknown, actorId: string) {
    requireCarrierMode();
    const id = commandId(rawId);
    const body = commandBody(raw, [
      "expected_version",
      "reason",
      "evidence",
      "unrecoverable",
    ]);
    const version = commandQuantity(body.expected_version);
    const reason = commandText(body.reason, "Lý do");
    const evidence = commandText(body.evidence, "Chứng cứ");
    const unrecoverable =
      body.unrecoverable === undefined ||
      (Array.isArray(body.unrecoverable) && !body.unrecoverable.length)
        ? []
        : commandLines(body.unrecoverable, (rawLine) => {
            const line = commandBody(rawLine, [
              "allocation_item_id",
              "quantity",
              "evidence",
            ]);
            return {
              id: commandId(line.allocation_item_id),
              quantity: commandQuantity(line.quantity),
              evidence: commandText(line.evidence, "Chứng cứ"),
            };
          });
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${id}::uuid FOR UPDATE`;
      await commandActor(tx, actorId, "COORDINATOR");
      return replayCommand(
        tx,
        actorId,
        "CLOSE_SHORT",
        key,
        { id, version, reason, evidence, unrecoverable },
        async () => {
          const order = await tx.order.findUnique({
            where: { id },
            include: carrierOrderInclude,
          });
          if (!order)
            throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn.");
          const now = new Date();
          const progress = carrierProgress(order, now);
          if (order.version !== version)
            throw apiError(409, "CONCURRENT_UPDATE", "Đơn hàng đã thay đổi.");
          if (
            order.status !== "CONFIRMED" ||
            !progress.summary.short_item_count ||
            progress.summary.fulfillment_outcome !== "OPEN"
          )
            throw apiError(
              409,
              "CLOSE_SHORT_BLOCKED",
              "Đơn chưa xác nhận, đã đủ hàng hoặc đã kết thúc.",
            );
          const pending = progress.lots.some(
            ({ lot, lines }) =>
              lot.status === "HELD" ||
              lines.some((line) => line.waiting || line.delivering || line.recalling),
          );
          const outside = new Map(
            progress.lots.flatMap(({ lines }) =>
              lines
                .filter((line) => line.failed > 0)
                .map((line) => [line.item.id, line.failed] as const),
            ),
          );
          if (
            pending ||
            outside.size !== unrecoverable.length ||
            unrecoverable.some((line) => outside.get(line.id) !== line.quantity)
          )
            throw apiError(
              409,
              "CLOSE_SHORT_BLOCKED",
              "Còn công việc hoặc hàng ngoài kho chưa được đối soát.",
              [...outside].map(([allocation_item_id, quantity]) => ({
                allocation_item_id,
                quantity,
              })),
            );
          const updated = await tx.order.update({
            where: { id },
            data: {
              closedShortAt: now,
              updatedById: actorId,
              version: { increment: 1 },
            },
          });
          const short = progress.items
            .filter((item) => item.delivery_progress.missing_quantity > 0)
            .map((item) => ({
              order_item_id: item.id,
              quantity: item.delivery_progress.missing_quantity,
            }));
          await writeAuditLog(tx, {
            actorId,
            action: "ORDER_CLOSED_SHORT",
            entityType: "ORDER",
            entityId: id,
            afterState: { short, unrecoverable, evidence },
            reason,
          });
          return carrierOrderDetail({ ...order, ...updated }, now);
        },
      );
    });
  }
}
