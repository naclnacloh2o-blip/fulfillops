import { Injectable } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import type { Prisma } from "../../generated/prisma/client";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import { writeAuditLog } from "../orders/order-write";
import {
  assertHandoverMatchesAllocation,
  validateCancelShipment,
  validateEligibleAllocationsQuery,
  validateEligibleCarriers,
  validateHandover,
  validateHandoverRejection,
  validateIdempotencyKey,
  validateShipmentCreate,
  validateShipmentList,
  validateShipmentUpdate,
  vietnamBusinessDate,
  vietnamBusinessRange,
} from "./carrier-shipment.validation";
import { transportUuid } from "./transport.validation";

type Tx = Prisma.TransactionClient;

const SHIPMENT_INCLUDE = {
  carrier: true,
  allocation: {
    include: {
      warehouse: { select: { id: true, warehouseCode: true } },
      order: {
        select: {
          id: true,
          orderCode: true,
          recipientPhone: true,
          deliveryAddress: true,
          expectedDeliveryAt: true,
        },
      },
      items: {
        include: { orderItem: true },
        orderBy: [
          { orderItem: { productCodeSnapshot: "asc" as const } },
          { id: "asc" as const },
        ],
      },
      task: true,
    },
  },
} satisfies Prisma.CarrierShipmentInclude;

type ShipmentRow = Prisma.CarrierShipmentGetPayload<{
  include: typeof SHIPMENT_INCLUDE;
}>;

function isUniqueError(error: unknown): boolean {
  return (
    error !== null &&
    typeof error === "object" &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}

function payloadHashOf(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

function carrierSummary(row: {
  id: string;
  code: string;
  name: string;
  active: boolean;
  dailyLotLimit: number | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}) {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    active: row.active,
    daily_lot_limit: row.dailyLotLimit,
    version: row.version,
    created_at: row.createdAt.toISOString(),
    updated_at: row.updatedAt.toISOString(),
  };
}

function shipmentView(row: ShipmentRow, now = new Date()) {
  return {
    id: row.id,
    tracking_code: row.trackingCode,
    allocation_id: row.allocationId,
    order_id: row.allocation.order.id,
    order_code: row.allocation.order.orderCode,
    warehouse_id: row.allocation.warehouse.id,
    warehouse_code: row.allocation.warehouse.warehouseCode,
    carrier_id: row.carrierId,
    carrier_code: row.carrier.code,
    carrier_name: row.carrier.name,
    status: row.status,
    delivery_note: row.deliveryNote,
    version: row.version,
    created_at: row.createdAt.toISOString(),
    handover_due_at: row.handoverDueAt.toISOString(),
    handover_overdue: row.status === "DRAFT" && row.handoverDueAt < now,
    evaluation_instant: now.toISOString(),
    order_expected_delivery_at:
      row.allocation.order.expectedDeliveryAt?.toISOString() ?? null,
    handed_over_at: row.handedOverAt?.toISOString() ?? null,
    demo: true as const,
    lines: row.allocation.items.map((item) => ({
      allocation_item_id: item.id,
      order_item_id: item.orderItemId,
      product_code: item.orderItem.productCodeSnapshot,
      product_name: item.orderItem.productNameSnapshot,
      unit: item.orderItem.unitSnapshot,
      quantity: item.quantity,
    })),
  };
}

@Injectable()
export class CarrierShipmentService {
  constructor(private readonly db: DatabaseService) {}

  private concurrent() {
    return apiError(
      409,
      "CONCURRENT_UPDATE",
      "Dữ liệu đã thay đổi. Vui lòng tải lại.",
    );
  }

  private stateConflict() {
    return apiError(
      409,
      "SHIPMENT_STATE_CONFLICT",
      "Trạng thái vận đơn không cho phép thao tác này.",
    );
  }

  private async verifyCoordinatorActor(tx: Tx, actorId: string): Promise<void> {
    const rows = await tx.$queryRaw<{ role: string; active: boolean }[]>`
      SELECT role::text, active FROM users WHERE id = ${actorId}::uuid FOR SHARE
    `;
    const actor = rows[0];
    if (!actor?.active || actor.role !== "COORDINATOR") {
      throw apiError(
        403,
        "FORBIDDEN",
        "Tài khoản không có quyền thực hiện thao tác.",
      );
    }
  }

  private async lockCarrier(tx: Tx, id: string): Promise<void> {
    await tx.$queryRaw`SELECT id FROM "carriers" WHERE id = ${id}::uuid FOR UPDATE`;
  }

  private async lockShipment(
    tx: Tx,
    id: string,
    actorId: string,
  ): Promise<void> {
    const shipment = await tx.carrierShipment.findUnique({
      where: { id },
      select: { allocationId: true, allocation: { select: { orderId: true } } },
    });
    if (!shipment) {
      throw apiError(404, "RESOURCE_NOT_FOUND", "Không tìm thấy vận đơn.");
    }
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${shipment.allocation.orderId}::uuid FOR UPDATE`;
    await this.verifyCoordinatorActor(tx, actorId);
    await tx.$queryRaw`SELECT id FROM allocations WHERE id = ${shipment.allocationId}::uuid FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "carrier_shipments" WHERE id = ${id}::uuid FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM warehouse_tasks WHERE allocation_id = ${shipment.allocationId}::uuid FOR UPDATE`;
  }

  private async loadShipment(tx: Tx, id: string): Promise<ShipmentRow> {
    const row = await tx.carrierShipment.findUnique({
      where: { id },
      include: SHIPMENT_INCLUDE,
    });
    if (!row) {
      throw apiError(404, "RESOURCE_NOT_FOUND", "Không tìm thấy vận đơn.");
    }
    return row;
  }

  private ensureFuture(due: Date): void {
    if (due <= new Date()) {
      throw apiError(
        409,
        "HANDOVER_BUSINESS_DATE_PASSED",
        "Hạn bàn giao phải ở tương lai.",
      );
    }
  }

  private ensureBeforeOrderDeadline(
    due: Date,
    orderDeadline: Date | null,
  ): void {
    if (orderDeadline && due >= orderDeadline) {
      throw apiError(
        409,
        "INVALID_HANDOVER_DEADLINE",
        "Hạn bàn giao phải trước hạn giao đủ của đơn hàng.",
      );
    }
  }

  private async assertActiveCarrier(tx: Tx, carrierId: string) {
    const carrier = await tx.carrier.findUnique({ where: { id: carrierId } });
    if (!carrier) {
      throw apiError(404, "RESOURCE_NOT_FOUND", "Không tìm thấy Carrier.");
    }
    if (!carrier.active) {
      throw apiError(409, "CARRIER_INACTIVE", "Carrier đã ngừng hoạt động.");
    }
  }

  private async assertLegacyDeduct(
    tx: Tx,
    allocation: {
      id: string;
      warehouseId: string;
      items: readonly { quantity: number; orderItem: { productId: string } }[];
    },
  ): Promise<void> {
    const expected = new Map<string, number>();
    for (const item of allocation.items) {
      expected.set(
        item.orderItem.productId,
        (expected.get(item.orderItem.productId) ?? 0) + item.quantity,
      );
    }
    const movements = await tx.inventoryMovement.findMany({
      where: {
        movementType: "DEDUCT",
        referenceType: "ALLOCATION",
        referenceId: allocation.id,
        warehouseId: allocation.warehouseId,
      },
      select: { productId: true, deltaOnHand: true, deltaReserved: true },
    });
    const actual = new Map<string, number>();
    for (const movement of movements) {
      if (movement.deltaOnHand >= 0 || movement.deltaOnHand !== movement.deltaReserved) {
        throw apiError(409, "LEGACY_DEDUCT_UNVERIFIED", "Sổ kho ghi nhận dữ liệu trừ tồn lịch sử không hợp lệ.");
      }
      actual.set(
        movement.productId,
        (actual.get(movement.productId) ?? 0) - movement.deltaOnHand,
      );
    }
    if (
      expected.size !== actual.size ||
      [...expected].some(
        ([productId, quantity]) => actual.get(productId) !== quantity,
      )
    ) {
      throw apiError(
        409,
        "LEGACY_DEDUCT_PROOF_MISSING",
        "Lô ISSUED lịch sử không có đủ bằng chứng đã trừ tồn.",
      );
    }
  }

  private async findReplay(
    tx: Tx,
    actorId: string,
    command: string,
    key: string,
    payloadHash: string,
  ) {
    const scope = JSON.stringify({ actorId, command, key });
    await tx.$queryRaw`SELECT 1 FROM (SELECT pg_advisory_xact_lock(hashtextextended(${scope}, 0))) AS lock`;
    const row = await tx.carrierCommandReplay.findUnique({
      where: { actorId_command_key: { actorId, command, key } },
    });
    if (!row) return undefined;
    if (row.payloadHash !== payloadHash) {
      throw apiError(
        409,
        "IDEMPOTENCY_CONFLICT",
        "Idempotency-Key đã được dùng với dữ liệu khác.",
      );
    }
    return row.response;
  }

  async eligibleAllocations(raw: Record<string, unknown>) {
    const query = validateEligibleAllocationsQuery(raw);
    const where: Prisma.AllocationWhereInput = {
      status: { in: ["HELD", "ISSUED"] },
      deliveryAttempts: { none: {} },
      shipments: { none: { status: { not: "CANCELLED" } } },
      tripMemberships: {
        none: { removedAt: null, trip: { status: { not: "CANCELLED" } } },
      },
      ...(query.warehouse_id ? { warehouseId: query.warehouse_id } : {}),
      ...(query.q
        ? {
            OR: [
              {
                order: {
                  orderCode: { contains: query.q, mode: "insensitive" },
                },
              },
              {
                warehouse: {
                  warehouseCode: { contains: query.q, mode: "insensitive" },
                },
              },
              {
                items: {
                  some: {
                    orderItem: {
                      OR: [
                        {
                          productCodeSnapshot: {
                            contains: query.q,
                            mode: "insensitive",
                          },
                        },
                        {
                          productNameSnapshot: {
                            contains: query.q,
                            mode: "insensitive",
                          },
                        },
                      ],
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };
    const include = {
      order: {
        select: { id: true, orderCode: true, expectedDeliveryAt: true },
      },
      warehouse: { select: { id: true, warehouseCode: true } },
      items: {
        include: { orderItem: true },
        orderBy: [{ id: "asc" as const }],
      },
    };
    const [items, total] = await Promise.all([
      this.db.allocation.findMany({
        where,
        include,
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        skip: (query.page - 1) * query.page_size,
        take: query.page_size,
      }),
      this.db.allocation.count({ where }),
    ]);
    return {
      items: items.map((row) => ({
        id: row.id,
        allocation_id: row.id,
        order_id: row.order.id,
        order_code: row.order.orderCode,
        order_expected_delivery_at:
          row.order.expectedDeliveryAt?.toISOString() ?? null,
        warehouse_id: row.warehouse.id,
        warehouse_code: row.warehouse.warehouseCode,
        issued_at: row.issuedAt?.toISOString() ?? null,
        lines: row.items.map((item) => ({
          allocation_item_id: item.id,
          order_item_id: item.orderItemId,
          product_code: item.orderItem.productCodeSnapshot,
          product_name: item.orderItem.productNameSnapshot,
          unit: item.orderItem.unitSnapshot,
          quantity: item.quantity,
        })),
      })),
      page: query.page,
      page_size: query.page_size,
      total,
    };
  }

  async eligibleCarriers(raw: Record<string, unknown>) {
    const query = validateEligibleCarriers(raw);
    const range = vietnamBusinessRange(query.handover_due_at);
    const [carriers, total] = await Promise.all([
      this.db.carrier.findMany({
        orderBy: [{ code: "asc" }, { id: "asc" }],
        skip: (query.page - 1) * query.page_size,
        take: query.page_size,
      }),
      this.db.carrier.count(),
    ]);
    const toChoice = (carrier: (typeof carriers)[number]) => {
      const reasons: string[] = [];
      if (!carrier.active) reasons.push("CARRIER_INACTIVE");
      return {
        ...carrierSummary(carrier),
        business_date: range.date,
        committed_count: null,
        remaining_capacity: null,
        eligible: reasons.length === 0,
        exclusion_reasons: reasons,
      };
    };
    const eligibleTotal = await this.db.carrier.count({
      where: { active: true },
    });
    return {
      items: carriers.map(toChoice),
      page: query.page,
      page_size: query.page_size,
      total,
      eligible_total: eligibleTotal,
      ineligible_total: total - eligibleTotal,
      ...(eligibleTotal === 0 ? { overall_reason: "NO_ELIGIBLE_CARRIER" } : {}),
      business_date: range.date,
    };
  }

  async createShipment(
    raw: unknown,
    rawKey: string | string[] | undefined,
    actorId: string,
  ) {
    const input = validateShipmentCreate(raw);
    const key = validateIdempotencyKey(rawKey);
    const hash = payloadHashOf(input);
    try {
      return await this.db.$transaction(async (tx) => {
        const preliminary = await tx.allocation.findUnique({
          where: { id: input.allocation_id },
          select: { orderId: true },
        });
        if (!preliminary) {
          throw apiError(
            404,
            "RESOURCE_NOT_FOUND",
            "Không tìm thấy lô phân bổ.",
          );
        }
        await tx.$queryRaw`SELECT id FROM orders WHERE id = ${preliminary.orderId}::uuid FOR UPDATE`;
        await this.verifyCoordinatorActor(tx, actorId);
        const replay = await this.findReplay(
          tx,
          actorId,
          "CREATE_SHIPMENT",
          key,
          hash,
        );
        if (replay) return replay;

        this.ensureFuture(input.handover_due_at);
        await tx.$queryRaw`SELECT id FROM "allocations" WHERE id = ${input.allocation_id}::uuid FOR UPDATE`;
        await this.lockCarrier(tx, input.carrier_id);

        const allocation = await tx.allocation.findUnique({
          where: { id: input.allocation_id },
          include: {
            order: true,
            shipments: true,
            deliveryAttempts: true,
            tripMemberships: { include: { trip: true } },
            items: { include: { orderItem: true } },
          },
        });
        if (!allocation) {
          throw apiError(
            404,
            "RESOURCE_NOT_FOUND",
            "Không tìm thấy lô phân bổ.",
          );
        }
        this.ensureBeforeOrderDeadline(
          input.handover_due_at,
          allocation.order.expectedDeliveryAt,
        );
        if (allocation.status !== "HELD" && allocation.status !== "ISSUED") {
          throw apiError(
            409,
            "ALLOCATION_NOT_AVAILABLE_FOR_SHIPMENT",
            "Lô không còn hợp lệ để lập vận đơn.",
          );
        }
        if (allocation.status === "ISSUED") {
          await this.assertLegacyDeduct(tx, allocation);
        }
        if (allocation.shipments.some((s) => s.status !== "CANCELLED")) {
          throw apiError(409, "SHIPMENT_ALREADY_EXISTS", "Lô đã có vận đơn.");
        }
        const dispatchedByLegacyTrip =
          allocation.deliveryAttempts.length > 0 ||
          allocation.tripMemberships.some((membership) => {
            const start = membership.trip.startedAt;
            return Boolean(
              start &&
              membership.addedAt <= start &&
              (!membership.removedAt || membership.removedAt >= start),
            );
          });
        if (dispatchedByLegacyTrip) {
          throw apiError(
            409,
            "ALLOCATION_DISPATCHED_BY_LEGACY_TRIP",
            "Lô đã được điều phối theo chuyến cũ.",
          );
        }
        await this.assertActiveCarrier(tx, input.carrier_id);

        const trackingCode = `DEMO-${vietnamBusinessDate(new Date()).replaceAll("-", "")}-${randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
        const created = await tx.carrierShipment.create({
          data: {
            trackingCode,
            allocationId: input.allocation_id,
            carrierId: input.carrier_id,
            handoverDueAt: input.handover_due_at,
            deliveryNote: input.delivery_note,
          },
          include: SHIPMENT_INCLUDE,
        });
        const response = shipmentView(created);
        await writeAuditLog(tx, {
          actorId,
          action: "CARRIER_SHIPMENT_CREATED",
          entityType: "CARRIER_SHIPMENT",
          entityId: created.id,
          afterState: response as Prisma.InputJsonObject,
        });
        await tx.carrierCommandReplay.create({
          data: {
            actorId,
            command: "CREATE_SHIPMENT",
            key,
            payloadHash: hash,
            response: response as Prisma.InputJsonObject,
          },
        });
        return response;
      });
    } catch (error) {
      if (isUniqueError(error)) {
        throw apiError(
          409,
          "SHIPMENT_ALREADY_EXISTS",
          "Lô đã có vận đơn hoặc mã bị trùng.",
        );
      }
      throw error;
    }
  }

  async listShipments(raw: Record<string, unknown>) {
    const query = validateShipmentList(raw);
    const now = new Date();
    const filters: Prisma.CarrierShipmentWhereInput[] = [];
    if (query.q) {
      filters.push({
        OR: [
          { trackingCode: { contains: query.q, mode: "insensitive" } },
          { carrier: { code: { contains: query.q, mode: "insensitive" } } },
          { carrier: { name: { contains: query.q, mode: "insensitive" } } },
          {
            allocation: {
              order: { orderCode: { contains: query.q, mode: "insensitive" } },
            },
          },
        ],
      });
    }
    if (query.overdue === true) {
      filters.push({ status: "DRAFT", handoverDueAt: { lt: now } });
    }
    if (query.overdue === false) {
      filters.push({
        OR: [{ status: { not: "DRAFT" } }, { handoverDueAt: { gte: now } }],
      });
    }
    const where: Prisma.CarrierShipmentWhereInput = {
      ...(filters.length ? { AND: filters } : {}),
      ...(query.status ? { status: query.status } : {}),
      ...(query.carrier_id ? { carrierId: query.carrier_id } : {}),
      ...(query.warehouse_id || query.order_id
        ? {
            allocation: {
              ...(query.warehouse_id
                ? { warehouseId: query.warehouse_id }
                : {}),
              ...(query.order_id ? { orderId: query.order_id } : {}),
            },
          }
        : {}),
      ...(query.from && query.to
        ? { handoverDueAt: { gte: query.from, lt: query.to } }
        : {}),
    };
    const orderBy: Prisma.CarrierShipmentOrderByWithRelationInput[] =
      query.sort === "tracking_code_asc"
        ? [{ trackingCode: "asc" }, { id: "asc" }]
        : query.sort === "handover_due_at_asc"
          ? [{ handoverDueAt: "asc" }, { id: "asc" }]
          : query.sort === "handover_due_at_desc"
            ? [{ handoverDueAt: "desc" }, { id: "asc" }]
            : [{ createdAt: "desc" }, { id: "asc" }];
    const [items, total] = await Promise.all([
      this.db.carrierShipment.findMany({
        where,
        include: SHIPMENT_INCLUDE,
        orderBy,
        skip: (query.page - 1) * query.page_size,
        take: query.page_size,
      }),
      this.db.carrierShipment.count({ where }),
    ]);
    return {
      items: items.map((item) => shipmentView(item, now)),
      page: query.page,
      page_size: query.page_size,
      total,
    };
  }

  async getShipment(rawId: string) {
    const id = transportUuid(rawId);
    const shipment = await this.loadShipment(this.db, id);
    const audit = await this.db.auditLog.findMany({
      where: { entityType: "CARRIER_SHIPMENT", entityId: id },
      select: { action: true, actorId: true, reason: true, createdAt: true },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    return {
      ...shipmentView(shipment),
      recipient_phone: shipment.allocation.order.recipientPhone,
      delivery_address: shipment.allocation.order.deliveryAddress,
      audit: audit.map((row) => ({
        action: row.action,
        actor_id: row.actorId,
        reason: row.reason,
        created_at: row.createdAt.toISOString(),
      })),
    };
  }

  async updateShipment(rawId: string, raw: unknown, actorId: string) {
    const id = transportUuid(rawId);
    const input = validateShipmentUpdate(raw);
    if (input.handover_due_at) {
      this.ensureFuture(input.handover_due_at);
    }
    return this.db.$transaction(async (tx) => {
      await this.lockShipment(tx, id, actorId);
      const before = await this.loadShipment(tx, id);
      if (before.version !== input.expected_version) throw this.concurrent();
      if (before.status !== "DRAFT") throw this.stateConflict();

      const targetCarrier = input.carrier_id ?? before.carrierId;
      const targetDue = input.handover_due_at ?? before.handoverDueAt;
      if (input.handover_due_at) {
        this.ensureBeforeOrderDeadline(
          targetDue,
          before.allocation.order.expectedDeliveryAt,
        );
      }
      for (const carrierId of [
        ...new Set([before.carrierId, targetCarrier]),
      ].sort()) {
        await this.lockCarrier(tx, carrierId);
      }
      await this.assertActiveCarrier(tx, targetCarrier);
      const updated = await tx.carrierShipment.update({
        where: { id },
        data: {
          ...(input.carrier_id ? { carrierId: input.carrier_id } : {}),
          ...(input.handover_due_at
            ? { handoverDueAt: input.handover_due_at }
            : {}),
          ...(input.delivery_note !== undefined
            ? { deliveryNote: input.delivery_note }
            : {}),
          version: { increment: 1 },
        },
        include: SHIPMENT_INCLUDE,
      });
      const response = shipmentView(updated);
      await writeAuditLog(tx, {
        actorId,
        action: "CARRIER_SHIPMENT_UPDATED",
        entityType: "CARRIER_SHIPMENT",
        entityId: id,
        beforeState: shipmentView(before) as Prisma.InputJsonObject,
        afterState: response as Prisma.InputJsonObject,
        reason: input.reason,
      });
      return response;
    });
  }

  async cancelShipment(rawId: string, raw: unknown, actorId: string) {
    const id = transportUuid(rawId);
    const input = validateCancelShipment(raw);
    return this.db.$transaction(async (tx) => {
      await this.lockShipment(tx, id, actorId);
      const before = await this.loadShipment(tx, id);
      await this.lockCarrier(tx, before.carrierId);
      if (before.version !== input.expected_version) throw this.concurrent();
      if (before.status !== "DRAFT") throw this.stateConflict();

      const updated = await tx.carrierShipment.update({
        where: { id },
        data: { status: "CANCELLED", version: { increment: 1 } },
        include: SHIPMENT_INCLUDE,
      });
      const response = shipmentView(updated);
      await writeAuditLog(tx, {
        actorId,
        action: "CARRIER_SHIPMENT_CANCELLED",
        entityType: "CARRIER_SHIPMENT",
        entityId: id,
        beforeState: shipmentView(before) as Prisma.InputJsonObject,
        afterState: response as Prisma.InputJsonObject,
        reason: input.reason,
      });
      return response;
    });
  }

  async handover(rawId: string, raw: unknown, actorId: string) {
    const id = transportUuid(rawId);
    const input = validateHandover(raw);
    return this.db.$transaction(async (tx) => {
      await this.lockShipment(tx, id, actorId);
      const before = await this.loadShipment(tx, id);
      await this.lockCarrier(tx, before.carrierId);
      if (before.version !== input.expected_version) throw this.concurrent();
      if (before.status !== "DRAFT") throw this.stateConflict();

      const carrier = await tx.carrier.findUnique({
        where: { id: before.carrierId },
      });
      if (!carrier?.active) {
        throw apiError(409, "CARRIER_INACTIVE", "Carrier đã ngừng hoạt động.");
      }
      const now = new Date();
      if (!before.allocation.task) {
        throw apiError(
          409,
          "WAREHOUSE_TASK_NOT_FOUND",
          "Lô chưa có công việc kho để xác nhận bàn giao.",
        );
      }
      assertHandoverMatchesAllocation(before.allocation.items, input.lines);

      if (before.allocation.status === "HELD") {
        if (before.allocation.task.status !== "READY") {
          throw apiError(
            409,
            "WAREHOUSE_TASK_NOT_READY",
            "Công việc kho chưa sẵn sàng bàn giao.",
          );
        }
        const quantities = new Map<string, number>();
        for (const item of before.allocation.items) {
          quantities.set(
            item.orderItem.productId,
            (quantities.get(item.orderItem.productId) ?? 0) + item.quantity,
          );
        }
        const lines = [...quantities]
          .map(([productId, quantity]) => ({ productId, quantity }))
          .sort((a, b) => a.productId.localeCompare(b.productId));
        for (const line of lines) {
          await tx.$queryRaw`SELECT id FROM inventories WHERE warehouse_id = ${before.allocation.warehouse.id}::uuid AND product_id = ${line.productId}::uuid FOR UPDATE`;
        }
        for (const line of lines) {
          const inventory = await tx.inventory.findUnique({
            where: {
              warehouseId_productId: {
                warehouseId: before.allocation.warehouse.id,
                productId: line.productId,
              },
            },
          });
          if (
            !inventory ||
            inventory.quantity < line.quantity ||
            inventory.reservedQuantity < line.quantity
          ) {
            throw apiError(
              409,
              "RESERVATION_INTEGRITY_CONFLICT",
              "Số dư tồn không còn khớp lượng đã giữ.",
            );
          }
          const afterOnHand = inventory.quantity - line.quantity;
          const afterReserved = inventory.reservedQuantity - line.quantity;
          await tx.inventory.update({
            where: { id: inventory.id },
            data: {
              quantity: afterOnHand,
              reservedQuantity: afterReserved,
              version: { increment: 1 },
              updatedById: actorId,
            },
          });
          await tx.inventoryMovement.create({
            data: {
              warehouseId: before.allocation.warehouse.id,
              productId: line.productId,
              movementType: "DEDUCT",
              beforeOnHand: inventory.quantity,
              deltaOnHand: -line.quantity,
              afterOnHand,
              beforeReserved: inventory.reservedQuantity,
              deltaReserved: -line.quantity,
              afterReserved,
              referenceType: "ALLOCATION",
              referenceId: before.allocation.id,
              reason: "Bàn giao đủ hàng cho đối tác vận chuyển",
              actorId,
            },
          });
        }
        await tx.allocation.update({
          where: { id: before.allocation.id },
          data: { status: "ISSUED", issuedAt: now },
        });
        await tx.warehouseTask.update({
          where: { id: before.allocation.task.id },
          data: { status: "ISSUED", issuedAt: now, version: { increment: 1 } },
        });
      } else if (before.allocation.status === "ISSUED") {
        await this.assertLegacyDeduct(tx, { ...before.allocation, warehouseId: before.allocation.warehouse.id });
      } else {
        throw this.stateConflict();
      }

      const updated = await tx.carrierShipment.update({
        where: { id },
        data: {
          status: "HANDED_OVER",
          handedOverAt: now,
          version: { increment: 1 },
        },
        include: SHIPMENT_INCLUDE,
      });
      const response = shipmentView(updated, now);
      await writeAuditLog(tx, {
        actorId,
        action: "CARRIER_SHIPMENT_HANDED_OVER",
        reason: `Kiểm đếm khớp số lượng phân bổ trên cả ${input.lines.length} dòng hàng.`,
        entityType: "CARRIER_SHIPMENT",
        entityId: id,
        beforeState: shipmentView(before, now) as Prisma.InputJsonObject,
        afterState: {
          ...response,
          evidence: input.evidence,
          accepted_lines: input.lines,
        } as Prisma.InputJsonObject,
      });
      return response;
    });
  }

  async rejectHandover(rawId: string, raw: unknown, actorId: string) {
    const id = transportUuid(rawId);
    const input = validateHandoverRejection(raw);
    return this.db.$transaction(async (tx) => {
      await this.lockShipment(tx, id, actorId);
      const shipment = await this.loadShipment(tx, id);
      await this.lockCarrier(tx, shipment.carrierId);
      if (shipment.version !== input.expected_version) throw this.concurrent();
      if (shipment.status !== "DRAFT") throw this.stateConflict();

      const carrier = await tx.carrier.findUnique({
        where: { id: shipment.carrierId },
      });
      if (!carrier?.active) {
        throw apiError(409, "CARRIER_INACTIVE", "Carrier đã ngừng hoạt động.");
      }
      const itemIds = new Set(shipment.allocation.items.map((item) => item.id));
      if (input.lines.some((line) => !itemIds.has(line.allocation_item_id))) {
        throw apiError(
          400,
          "VALIDATION_ERROR",
          "Dòng kiểm đếm không thuộc lô.",
        );
      }
      const expected = new Map(
        shipment.allocation.items.map((item) => [item.id, item.quantity]),
      );
      const hasDiscrepancy =
        input.lines.length > 0 &&
        (input.lines.length !== expected.size ||
          input.lines.some(
            (line) =>
              expected.get(line.allocation_item_id) !== line.actual_quantity,
          ));
      if (hasDiscrepancy) {
        const task = shipment.allocation.task;
        if (!task || shipment.allocation.status !== "HELD") {
          throw this.stateConflict();
        }
        if (task.status !== "READY" && task.status !== "IN_PROGRESS") {
          throw apiError(
            409,
            "WAREHOUSE_TASK_STATE_CONFLICT",
            "Công việc kho không thể ghi nhận sai lệch ở trạng thái hiện tại.",
          );
        }
        await tx.warehouseTask.update({
          where: { id: task.id },
          data: {
            status: "BLOCKED",
            reason: input.reason,
            version: { increment: 1 },
          },
        });
      }
      await writeAuditLog(tx, {
        actorId,
        action: "CARRIER_HANDOVER_REJECTED",
        entityType: "CARRIER_SHIPMENT",
        entityId: id,
        afterState: {
          status: "DRAFT",
          task_status: hasDiscrepancy
            ? "BLOCKED"
            : shipment.allocation.task?.status,
          rejected_lines: input.lines,
        },
        reason: input.reason,
      });
      return shipmentView(shipment);
    });
  }
}
