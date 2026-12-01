import { Injectable } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import type { Prisma } from "../../generated/prisma/client";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import { writeAuditLog } from "../orders/order-write";
import {
  commandActor,
  commandBody,
  commandText,
  replayCommand,
} from "../shared/carrier-command";
import { requireCarrierMode } from "../shared/carrier-mode";
import {
  validateCancelShipment,
  validateCarrierCreate,
  validateCarrierList,
  validateCarrierUpdate,
  validateEligibleCarriers,
  validateHandover,
  validateHandoverRejection,
  validateIdempotencyKey,
  validateReturnExpected,
  validateShipmentCreate,
  validateShipmentList,
  validateShipmentUpdate,
  validateSimulator,
  validateSimulatorLines,
} from "./carrier.validation";
import { transportUuid } from "./transport.validation";

type Tx = Prisma.TransactionClient;
const COMMITTED = ["DRAFT", "HANDED_OVER", "RESULT_RECORDED"] as const;

const SHIPMENT_INCLUDE = {
  carrier: true,
  allocation: {
    include: {
      warehouse: { select: { id: true, warehouseCode: true } },
      order: {
        select: {
          id: true,
          orderCode: true,
          expectedDeliveryAt: true,
          closedShortAt: true,
        },
      },
      items: {
        include: { orderItem: true },
        orderBy: [
          { orderItem: { productCodeSnapshot: "asc" as const } },
          { id: "asc" as const },
        ],
      },
    },
  },
  deliveryAttempt: {
    include: { lines: { orderBy: [{ allocationItemId: "asc" as const }] } },
  },
} satisfies Prisma.CarrierShipmentInclude;

type Shipment = Prisma.CarrierShipmentGetPayload<{
  include: typeof SHIPMENT_INCLUDE;
}>;

function uniqueError(error: unknown): boolean {
  return (
    error !== null &&
    typeof error === "object" &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}
function businessDate(value: Date): string {
  return new Date(value.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
}
function businessRange(value: Date): { date: string; start: Date; end: Date } {
  const date = businessDate(value);
  const start = new Date(`${date}T00:00:00+07:00`);
  return { date, start, end: new Date(start.getTime() + 86_400_000) };
}
function hash(value: unknown): string {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
function carrierView(row: {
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
function shipmentView(row: Shipment, now = new Date()) {
  const attempt = row.deliveryAttempt;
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
    demo: true,
    lines: row.allocation.items.map((item) => {
      const result = attempt?.lines.find(
        (line) => line.allocationItemId === item.id,
      );
      return {
        allocation_item_id: item.id,
        order_item_id: item.orderItemId,
        product_code: item.orderItem.productCodeSnapshot,
        product_name: item.orderItem.productNameSnapshot,
        unit: item.orderItem.unitSnapshot,
        quantity: item.quantity,
        delivered_quantity: result?.deliveredQuantity ?? null,
        outcome: result?.outcome ?? null,
        reason: result?.reason ?? null,
      };
    }),
    result: attempt
      ? {
          id: attempt.id,
          source: attempt.source,
          actor_id: attempt.reportedById,
          reported_at: attempt.reportedAt.toISOString(),
          lines: attempt.lines.map((line) => ({
            allocation_item_id: line.allocationItemId,
            outcome: line.outcome,
            delivered_quantity: line.deliveredQuantity,
            reason: line.reason,
          })),
        }
      : null,
  };
}

@Injectable()
export class CarrierService {
  constructor(private readonly db: DatabaseService) {}

  private active(): void {
    requireCarrierMode();
  }
  private concurrent() {
    return apiError(
      409,
      "CONCURRENT_UPDATE",
      "Dữ liệu đã thay đổi. Vui lòng tải lại.",
    );
  }
  private state() {
    return apiError(
      409,
      "SHIPMENT_STATE_CONFLICT",
      "Trạng thái vận đơn không cho phép thao tác này.",
    );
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
      select: { allocation: { select: { orderId: true } } },
    });
    if (!shipment)
      throw apiError(404, "RESOURCE_NOT_FOUND", "Không tìm thấy vận đơn.");
    await tx.$queryRaw`SELECT id FROM orders WHERE id = ${shipment.allocation.orderId}::uuid FOR UPDATE`;
    await commandActor(tx, actorId, "COORDINATOR");
    await tx.$queryRaw`SELECT id FROM "carrier_shipments" WHERE id = ${id}::uuid FOR UPDATE`;
  }
  private async capacity(
    tx: Tx,
    carrierId: string,
    due: Date,
    excludingId?: string,
  ) {
    const range = businessRange(due);
    const carrier = await tx.carrier.findUnique({ where: { id: carrierId } });
    if (!carrier)
      throw apiError(404, "RESOURCE_NOT_FOUND", "Không tìm thấy Carrier.");
    const committed = await tx.carrierShipment.count({
      where: {
        carrierId,
        handoverDueAt: { gte: range.start, lt: range.end },
        status: { in: [...COMMITTED] },
        ...(excludingId ? { id: { not: excludingId } } : {}),
      },
    });
    if (!carrier.active)
      throw apiError(409, "CARRIER_INACTIVE", "Carrier đã ngừng hoạt động.");
    if (carrier.dailyLotLimit === null)
      throw apiError(
        409,
        "CARRIER_CAPACITY_NOT_CONFIGURED",
        "Carrier chưa cấu hình giới hạn ngày.",
      );
    if (committed >= carrier.dailyLotLimit)
      throw apiError(
        409,
        "CARRIER_DAILY_CAPACITY_EXCEEDED",
        "Carrier đã hết chỗ trong ngày.",
      );
    return { carrier, committed, range };
  }
  private ensureDeadline(due: Date, deadline: Date | null) {
    if (deadline && due >= deadline)
      throw apiError(
        409,
        "INVALID_HANDOVER_DEADLINE",
        "Hạn bàn giao phải trước hạn giao đủ.",
      );
  }

  private ensureFuture(due: Date): void {
    if (due <= new Date())
      throw apiError(
        409,
        "HANDOVER_BUSINESS_DATE_PASSED",
        "Hạn bàn giao phải ở tương lai.",
      );
  }
  private async shipment(tx: Tx, id: string): Promise<Shipment> {
    const row = await tx.carrierShipment.findUnique({
      where: { id },
      include: SHIPMENT_INCLUDE,
    });
    if (!row)
      throw apiError(404, "RESOURCE_NOT_FOUND", "Không tìm thấy vận đơn.");
    return row;
  }
  private async replay(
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
    if (row.payloadHash !== payloadHash)
      throw apiError(
        409,
        "IDEMPOTENCY_CONFLICT",
        "Idempotency-Key đã được dùng với dữ liệu khác.",
      );
    return row.response;
  }

  async listCarriers(raw: Record<string, unknown>) {
    this.active();
    const query = validateCarrierList(raw);
    const where: Prisma.CarrierWhereInput = {
      ...(query.q
        ? {
            OR: [
              { code: { contains: query.q, mode: "insensitive" } },
              { name: { contains: query.q, mode: "insensitive" } },
            ],
          }
        : {}),
      ...(query.active === undefined ? {} : { active: query.active }),
      ...(query.capacity_configured === undefined
        ? {}
        : {
            dailyLotLimit: query.capacity_configured ? { not: null } : null,
          }),
    };
    const orderBy: Prisma.CarrierOrderByWithRelationInput[] =
      query.sort === "name_asc"
        ? [{ name: "asc" }, { id: "asc" }]
        : query.sort === "updated_at_desc"
          ? [{ updatedAt: "desc" }, { id: "asc" }]
          : [{ code: "asc" }, { id: "asc" }];
    const [items, total] = await Promise.all([
      this.db.carrier.findMany({
        where,
        orderBy,
        skip: (query.page - 1) * query.page_size,
        take: query.page_size,
      }),
      this.db.carrier.count({ where }),
    ]);
    return {
      items: items.map(carrierView),
      page: query.page,
      page_size: query.page_size,
      total,
    };
  }

  async createCarrier(raw: unknown, actorId: string) {
    this.active();
    const input = validateCarrierCreate(raw);
    try {
      return await this.db.$transaction(async (tx) => {
        await commandActor(tx, actorId, "ADMIN");
        const row = await tx.carrier.create({
          data: {
            code: input.code,
            name: input.name,
            active: input.active,
            dailyLotLimit: input.daily_lot_limit,
          },
        });
        await writeAuditLog(tx, {
          actorId,
          action: "CARRIER_CREATED",
          entityType: "CARRIER",
          entityId: row.id,
          afterState: carrierView(row),
          reason: input.reason,
        });
        return carrierView(row);
      });
    } catch (error) {
      if (uniqueError(error))
        throw apiError(409, "CARRIER_CODE_CONFLICT", "Mã Carrier đã tồn tại.");
      throw error;
    }
  }

  async getCarrier(rawId: string) {
    this.active();
    const id = transportUuid(rawId);
    const row = await this.db.carrier.findUnique({ where: { id } });
    if (!row)
      throw apiError(404, "RESOURCE_NOT_FOUND", "Không tìm thấy Carrier.");
    return carrierView(row);
  }

  async updateCarrier(rawId: string, raw: unknown, actorId: string) {
    const id = transportUuid(rawId);
    this.active();
    const input = validateCarrierUpdate(raw);
    return this.db.$transaction(async (tx) => {
      await commandActor(tx, actorId, "ADMIN");
      await this.lockCarrier(tx, id);
      const before = await tx.carrier.findUnique({ where: { id } });
      if (!before)
        throw apiError(404, "RESOURCE_NOT_FOUND", "Không tìm thấy Carrier.");
      if (before.version !== input.expected_version) throw this.concurrent();
      if (input.daily_lot_limit !== undefined) {
        const today = businessRange(new Date()).start;
        const commitments = await tx.carrierShipment.findMany({
          where: {
            carrierId: id,
            handoverDueAt: { gte: today },
            status: { in: [...COMMITTED] },
          },
          select: { handoverDueAt: true },
        });
        const perDay = new Map<string, number>();
        for (const item of commitments)
          perDay.set(
            businessDate(item.handoverDueAt),
            (perDay.get(businessDate(item.handoverDueAt)) ?? 0) + 1,
          );
        const max = Math.max(0, ...perDay.values());
        if (
          (input.daily_lot_limit === null && max > 0) ||
          (input.daily_lot_limit !== null && input.daily_lot_limit < max)
        )
          throw apiError(
            409,
            "CARRIER_LIMIT_BELOW_COMMITTED",
            "Giới hạn mới thấp hơn số chỗ đã cam kết.",
          );
      }
      const row = await tx.carrier.update({
        where: { id },
        data: {
          ...(input.name === undefined ? {} : { name: input.name }),
          ...(input.active === undefined ? {} : { active: input.active }),
          ...(input.daily_lot_limit === undefined
            ? {}
            : { dailyLotLimit: input.daily_lot_limit }),
          version: { increment: 1 },
        },
      });
      await writeAuditLog(tx, {
        actorId,
        action: "CARRIER_UPDATED",
        entityType: "CARRIER",
        entityId: id,
        beforeState: carrierView(before),
        afterState: carrierView(row),
        reason: input.reason,
      });
      return carrierView(row);
    });
  }

  async eligibleCarriers(raw: Record<string, unknown>) {
    this.active();
    const query = validateEligibleCarriers(raw);
    const range = businessRange(query.handover_due_at);
    const [carriers, total, grouped] = await Promise.all([
      this.db.carrier.findMany({
        orderBy: [{ code: "asc" }, { id: "asc" }],
        skip: (query.page - 1) * query.page_size,
        take: query.page_size,
      }),
      this.db.carrier.count(),
      this.db.carrierShipment.groupBy({
        by: ["carrierId"],
        where: {
          handoverDueAt: { gte: range.start, lt: range.end },
          status: { in: [...COMMITTED] },
        },
        _count: { _all: true },
      }),
    ]);
    const counts = new Map(
      grouped.map((item) => [item.carrierId, item._count._all]),
    );
    const all = await this.db.carrier.findMany({
      select: { active: true, dailyLotLimit: true, id: true },
    });
    const eligibility = (carrier: (typeof carriers)[number]) => {
      const committed = counts.get(carrier.id) ?? 0;
      const reasons: string[] = [];
      if (!carrier.active) reasons.push("CARRIER_INACTIVE");
      if (carrier.dailyLotLimit === null)
        reasons.push("CARRIER_CAPACITY_NOT_CONFIGURED");
      else if (committed >= carrier.dailyLotLimit)
        reasons.push("CARRIER_DAILY_CAPACITY_EXCEEDED");
      return {
        ...carrierView(carrier),
        business_date: range.date,
        committed_count: committed,
        remaining_capacity: Math.max(
          0,
          (carrier.dailyLotLimit ?? 0) - committed,
        ),
        eligible: reasons.length === 0,
        exclusion_reasons: reasons,
      };
    };
    const eligibleTotal = all.filter(
      (carrier) =>
        carrier.active &&
        carrier.dailyLotLimit !== null &&
        (counts.get(carrier.id) ?? 0) < carrier.dailyLotLimit,
    ).length;
    return {
      items: carriers.map(eligibility),
      page: query.page,
      page_size: query.page_size,
      total,
      eligible_total: eligibleTotal,
      ineligible_total: total - eligibleTotal,
      overall_reason: eligibleTotal === 0 ? "NO_ELIGIBLE_CARRIER" : null,
      business_date: range.date,
    };
  }

  async eligibleAllocations(raw: Record<string, unknown>) {
    this.active();
    const allowed = ["q", "warehouse_id", "page", "page_size"];
    const unknown = Object.keys(raw).find((key) => !allowed.includes(key));
    if (unknown) throw apiError(400, "VALIDATION_ERROR", "Query không hợp lệ.");
    const page = raw.page === undefined ? 1 : Number(raw.page);
    const size = raw.page_size === undefined ? 20 : Number(raw.page_size);
    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isSafeInteger(size) ||
      size < 1 ||
      size > 100
    )
      throw apiError(400, "VALIDATION_ERROR", "Phân trang không hợp lệ.");
    const where: Prisma.AllocationWhereInput = {
      status: "ISSUED",
      recallRequestedAt: null,
      order: { closedShortAt: null },
      deliveryAttempts: { none: { tripId: { not: null } } },
      shipments: { none: { status: { not: "CANCELLED" } } },
      tripMemberships: {
        none: { removedAt: null, trip: { status: { not: "CANCELLED" } } },
      },
      ...(raw.warehouse_id
        ? {
            warehouseId: transportUuid(
              String(raw.warehouse_id),
              "warehouse_id",
            ),
          }
        : {}),
      ...(typeof raw.q === "string" && raw.q.trim()
        ? {
            OR: [
              {
                order: {
                  orderCode: { contains: raw.q.trim(), mode: "insensitive" },
                },
              },
              {
                warehouse: {
                  warehouseCode: {
                    contains: raw.q.trim(),
                    mode: "insensitive",
                  },
                },
              },
              {
                items: {
                  some: {
                    orderItem: {
                      OR: [
                        {
                          productCodeSnapshot: {
                            contains: raw.q.trim(),
                            mode: "insensitive",
                          },
                        },
                        {
                          productNameSnapshot: {
                            contains: raw.q.trim(),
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
      order: { select: { id: true, orderCode: true } },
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
        orderBy: [{ issuedAt: "asc" }, { id: "asc" }],
        skip: (page - 1) * size,
        take: size,
      }),
      this.db.allocation.count({ where }),
    ]);
    return {
      items: items.map((row) => ({
        id: row.id,
        allocation_id: row.id,
        order_id: row.order.id,
        order_code: row.order.orderCode,
        warehouse_id: row.warehouse.id,
        warehouse_code: row.warehouse.warehouseCode,
        issued_at: row.issuedAt?.toISOString() ?? null,
        lines: row.items.map((item) => ({
          allocation_item_id: item.id,
          order_item_id: item.orderItemId,
          product_code: item.orderItem.productCodeSnapshot,
          product_name: item.orderItem.productNameSnapshot,
          quantity: item.quantity,
        })),
      })),
      page,
      page_size: size,
      total,
    };
  }

  async createShipment(
    raw: unknown,
    rawKey: string | string[] | undefined,
    actorId: string,
  ) {
    this.active();
    const input = validateShipmentCreate(raw);
    const key = validateIdempotencyKey(rawKey);
    const payloadHash = hash(input);
    try {
      return await this.db.$transaction(async (tx) => {
        const preliminary = await tx.allocation.findUnique({
          where: { id: input.allocation_id },
          select: { orderId: true },
        });
        if (!preliminary)
          throw apiError(
            404,
            "RESOURCE_NOT_FOUND",
            "Không tìm thấy lô phân bổ.",
          );
        await tx.$queryRaw`SELECT id FROM orders WHERE id = ${preliminary.orderId}::uuid FOR UPDATE`;
        await commandActor(tx, actorId, "COORDINATOR");
        const previous = await this.replay(
          tx,
          actorId,
          "CREATE_SHIPMENT",
          key,
          payloadHash,
        );
        if (previous) return previous;
        this.ensureFuture(input.handover_due_at);
        await tx.$queryRaw`SELECT id FROM "allocations" WHERE id = ${input.allocation_id}::uuid FOR UPDATE`;
        await this.lockCarrier(tx, input.carrier_id);
        const allocation = await tx.allocation.findUnique({
          where: { id: input.allocation_id },
          include: {
            order: true,
            shipments: true,
            deliveryAttempts: { where: { tripId: { not: null } } },
            tripMemberships: { include: { trip: true } },
          },
        });
        if (!allocation)
          throw apiError(
            404,
            "RESOURCE_NOT_FOUND",
            "Không tìm thấy lô phân bổ.",
          );
        if (allocation.recallRequestedAt)
          throw apiError(
            409,
            "ALLOCATION_RECALLED",
            "Lô đang hoặc đã được thu hồi.",
          );
        if (allocation.order.closedShortAt)
          throw apiError(
            409,
            "FULFILLMENT_ALREADY_CLOSED",
            "Đơn đã kết thúc xử lý.",
          );
        this.ensureDeadline(
          input.handover_due_at,
          allocation.order.expectedDeliveryAt,
        );
        if (allocation.status !== "ISSUED")
          throw apiError(
            409,
            "ALLOCATION_NOT_ISSUED",
            "Lô chưa được xuất kho.",
          );
        if (
          allocation.shipments.some(
            (shipment) => shipment.status !== "CANCELLED",
          )
        )
          throw apiError(409, "SHIPMENT_ALREADY_EXISTS", "Lô đã có vận đơn.");
        if (
          allocation.deliveryAttempts.length ||
          allocation.tripMemberships.some((membership) => {
            const start = membership.trip.startedAt;
            return (
              start &&
              membership.addedAt <= start &&
              (!membership.removedAt || membership.removedAt >= start)
            );
          })
        )
          throw apiError(
            409,
            "ALLOCATION_DISPATCHED_BY_LEGACY_TRIP",
            "Lô đã được điều phối theo chuyến cũ.",
          );
        await this.capacity(tx, input.carrier_id, input.handover_due_at);
        const trackingCode = `DEMO-${businessDate(new Date()).replaceAll("-", "")}-${randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase()}`;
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
            payloadHash,
            response: response as Prisma.InputJsonObject,
          },
        });
        return response;
      });
    } catch (error) {
      if (uniqueError(error))
        throw apiError(
          409,
          "SHIPMENT_ALREADY_EXISTS",
          "Lô đã có vận đơn hoặc mã bị trùng.",
        );
      throw error;
    }
  }

  async listShipments(raw: Record<string, unknown>) {
    this.active();
    const query = validateShipmentList(raw);
    const now = new Date();
    const filters: Prisma.CarrierShipmentWhereInput[] = [];
    if (query.q)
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
    if (query.overdue === true)
      filters.push({ status: "DRAFT", handoverDueAt: { lt: now } });
    if (query.overdue === false)
      filters.push({
        OR: [{ status: { not: "DRAFT" } }, { handoverDueAt: { gte: now } }],
      });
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
    this.active();
    const id = transportUuid(rawId);
    const shipment = await this.shipment(this.db, id);
    const audit = await this.db.auditLog.findMany({
      where: { entityType: "CARRIER_SHIPMENT", entityId: id },
      select: { action: true, actorId: true, reason: true, createdAt: true },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    return {
      ...shipmentView(shipment),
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
    this.active();
    const input = validateShipmentUpdate(raw);
    if (input.handover_due_at) this.ensureFuture(input.handover_due_at);
    return this.db.$transaction(async (tx) => {
      await this.lockShipment(tx, id, actorId);
      const before = await this.shipment(tx, id);
      if (before.version !== input.expected_version) throw this.concurrent();
      if (before.status !== "DRAFT") throw this.state();
      const targetCarrier = input.carrier_id ?? before.carrierId;
      const targetDue = input.handover_due_at ?? before.handoverDueAt;
      if (input.handover_due_at)
        this.ensureDeadline(
          targetDue,
          before.allocation.order.expectedDeliveryAt,
        );
      for (const carrierId of [
        ...new Set([before.carrierId, targetCarrier]),
      ].sort())
        await this.lockCarrier(tx, carrierId);
      if (
        targetCarrier !== before.carrierId ||
        businessDate(targetDue) !== businessDate(before.handoverDueAt)
      )
        await this.capacity(tx, targetCarrier, targetDue, id);
      else {
        const carrier = await tx.carrier.findUnique({
          where: { id: targetCarrier },
        });
        if (!carrier?.active)
          throw apiError(
            409,
            "CARRIER_INACTIVE",
            "Carrier đã ngừng hoạt động.",
          );
      }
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
      await writeAuditLog(tx, {
        actorId,
        action: "CARRIER_SHIPMENT_UPDATED",
        entityType: "CARRIER_SHIPMENT",
        entityId: id,
        beforeState: shipmentView(before) as Prisma.InputJsonObject,
        afterState: shipmentView(updated) as Prisma.InputJsonObject,
        reason: input.reason,
      });
      return shipmentView(updated);
    });
  }

  async cancelShipment(rawId: string, raw: unknown, actorId: string) {
    const id = transportUuid(rawId);
    this.active();
    const input = validateCancelShipment(raw);
    return this.db.$transaction(async (tx) => {
      await this.lockShipment(tx, id, actorId);
      const before = await this.shipment(tx, id);
      await this.lockCarrier(tx, before.carrierId);
      if (before.version !== input.expected_version) throw this.concurrent();
      if (before.status !== "DRAFT") throw this.state();
      return this.cancelDraft(tx, before, actorId, input.reason);
    });
  }

  private async cancelDraft(
    tx: Tx,
    before: Shipment,
    actorId: string,
    reason: string,
  ) {
    const updated = await tx.carrierShipment.update({
      where: { id: before.id },
      data: { status: "CANCELLED", version: { increment: 1 } },
      include: SHIPMENT_INCLUDE,
    });
    await writeAuditLog(tx, {
      actorId,
      action: "CARRIER_SHIPMENT_CANCELLED",
      entityType: "CARRIER_SHIPMENT",
      entityId: before.id,
      beforeState: shipmentView(before) as Prisma.InputJsonObject,
      afterState: shipmentView(updated) as Prisma.InputJsonObject,
      reason,
    });
    return shipmentView(updated);
  }

  async requestRecall(
    rawId: string,
    raw: unknown,
    key: unknown,
    actorId: string,
  ) {
    this.active();
    const id = transportUuid(rawId);
    const reason = commandText(
      commandBody(raw, ["reason"]).reason,
      "Lý do thu hồi",
    );
    return this.db.$transaction(async (tx) => {
      const found = await tx.allocation.findUnique({
        where: { id },
        select: { orderId: true },
      });
      if (!found)
        throw apiError(404, "RESOURCE_NOT_FOUND", "Không tìm thấy lô phân bổ.");
      await tx.$queryRaw`SELECT id FROM orders WHERE id = ${found.orderId}::uuid FOR UPDATE`;
      await commandActor(tx, actorId, "COORDINATOR");
      return replayCommand(
        tx,
        actorId,
        "RECALL_BEFORE_HANDOVER",
        key,
        { id, reason },
        async () => {
          await tx.$queryRaw`SELECT id FROM allocations WHERE id = ${id}::uuid FOR UPDATE`;
          const allocation = await tx.allocation.findUniqueOrThrow({
            where: { id },
            include: {
              order: { select: { status: true, closedShortAt: true } },
              shipments: { where: { status: { not: "CANCELLED" } } },
              deliveryAttempts: { select: { id: true } },
              tripMemberships: {
                include: { trip: { select: { startedAt: true } } },
              },
            },
          });
          const legacyDispatched = allocation.tripMemberships.some(
            ({ trip, addedAt, removedAt }) => {
              const start = trip.startedAt;
              return (
                start && addedAt <= start && (!removedAt || removedAt >= start)
              );
            },
          );
          if (
            allocation.order.closedShortAt ||
            allocation.order.status !== "CONFIRMED" ||
            allocation.status !== "ISSUED" ||
            allocation.recallRequestedAt ||
            allocation.deliveryAttempts.length ||
            legacyDispatched ||
            allocation.shipments.some((shipment) => shipment.status !== "DRAFT")
          ) {
            throw apiError(
              409,
              "RECALL_NOT_ALLOWED",
              "Chỉ thu hồi được lô đã xuất chưa bàn giao thuộc đơn đang xử lý.",
            );
          }
          const draft = allocation.shipments[0];
          if (draft) {
            await this.lockCarrier(tx, draft.carrierId);
            await this.cancelDraft(
              tx,
              await this.shipment(tx, draft.id),
              actorId,
              reason,
            );
          }
          const requestedAt = new Date();
          await tx.allocation.update({
            where: { id },
            data: { recallRequestedAt: requestedAt },
          });
          const response = {
            allocation_id: id,
            recall_requested_at: requestedAt.toISOString(),
            cancelled_shipment_id: draft?.id ?? null,
          };
          await writeAuditLog(tx, {
            actorId,
            action: "PRE_HANDOVER_RECALL_REQUESTED",
            entityType: "ALLOCATION",
            entityId: id,
            afterState: response,
            reason,
          });
          return response;
        },
      );
    });
  }

  async handover(rawId: string, raw: unknown, actorId: string) {
    const id = transportUuid(rawId);
    this.active();
    const input = validateHandover(raw);
    return this.db.$transaction(async (tx) => {
      await this.lockShipment(tx, id, actorId);
      const before = await this.shipment(tx, id);
      await this.lockCarrier(tx, before.carrierId);
      if (before.version !== input.expected_version) throw this.concurrent();
      if (before.status !== "DRAFT") throw this.state();
      const carrier = await tx.carrier.findUnique({
        where: { id: before.carrierId },
      });
      if (!carrier?.active)
        throw apiError(409, "CARRIER_INACTIVE", "Carrier đã ngừng hoạt động.");
      if (businessDate(before.handoverDueAt) !== businessDate(new Date()))
        throw apiError(
          409,
          "HANDOVER_BUSINESS_DATE_PASSED",
          "Chỉ có thể bàn giao trong ngày kế hoạch.",
        );
      const expected = new Map(
        before.allocation.items.map((item) => [item.id, item.quantity]),
      );
      if (
        input.lines.length !== expected.size ||
        input.lines.some(
          (line) =>
            expected.get(line.allocation_item_id) !== line.actual_quantity,
        )
      )
        throw apiError(
          409,
          "HANDOVER_QUANTITY_MISMATCH",
          "Carrier phải nhận đúng toàn bộ lô.",
        );
      const updated = await tx.carrierShipment.update({
        where: { id },
        data: {
          status: "HANDED_OVER",
          handedOverAt: new Date(),
          version: { increment: 1 },
        },
        include: SHIPMENT_INCLUDE,
      });
      await writeAuditLog(tx, {
        actorId,
        action: "CARRIER_SHIPMENT_HANDED_OVER",
        entityType: "CARRIER_SHIPMENT",
        entityId: id,
        beforeState: shipmentView(before) as Prisma.InputJsonObject,
        afterState: {
          ...shipmentView(updated),
          evidence: input.evidence,
          accepted_lines: input.lines,
        } as Prisma.InputJsonObject,
      });
      return shipmentView(updated);
    });
  }

  async rejectHandover(rawId: string, raw: unknown, actorId: string) {
    const id = transportUuid(rawId);
    this.active();
    const input = validateHandoverRejection(raw);
    return this.db.$transaction(async (tx) => {
      await this.lockShipment(tx, id, actorId);
      const shipment = await this.shipment(tx, id);
      await this.lockCarrier(tx, shipment.carrierId);
      if (shipment.version !== input.expected_version) throw this.concurrent();
      if (shipment.status !== "DRAFT") throw this.state();
      const carrier = await tx.carrier.findUnique({
        where: { id: shipment.carrierId },
      });
      if (!carrier?.active)
        throw apiError(409, "CARRIER_INACTIVE", "Carrier đã ngừng hoạt động.");
      const ids = new Set(shipment.allocation.items.map((item) => item.id));
      if (input.lines.some((line) => !ids.has(line.allocation_item_id)))
        throw apiError(
          400,
          "VALIDATION_ERROR",
          "Dòng kiểm đếm không thuộc lô.",
        );
      await writeAuditLog(tx, {
        actorId,
        action: "CARRIER_HANDOVER_REJECTED",
        entityType: "CARRIER_SHIPMENT",
        entityId: id,
        afterState: { status: "DRAFT", rejected_lines: input.lines },
        reason: input.reason,
      });
      return shipmentView(shipment);
    });
  }

  async simulate(
    rawId: string,
    raw: unknown,
    rawKey: string | string[] | undefined,
    actorId: string,
  ) {
    const id = transportUuid(rawId);
    this.active();
    const input = validateSimulator(raw);
    const key = validateIdempotencyKey(rawKey);
    const payloadHash = hash({ id, ...input });
    try {
      return await this.db.$transaction(async (tx) => {
        await this.lockShipment(tx, id, actorId);
        const old = await this.replay(
          tx,
          actorId,
          "SIMULATOR_RESULT",
          key,
          payloadHash,
        );
        if (old) return old;
        const shipment = await this.shipment(tx, id);
        if (shipment.version !== input.expected_version)
          throw this.concurrent();
        if (shipment.status !== "HANDED_OVER" || shipment.deliveryAttempt)
          throw this.state();
        const ordered = shipment.allocation.items;
        let splitId: string | undefined;
        if (input.scenario === "PARTIAL") {
          splitId = ordered.find((item) => item.quantity >= 2)?.id;
          if (!splitId)
            throw apiError(
              409,
              "SIMULATOR_SCENARIO_NOT_APPLICABLE",
              "Lô không có dòng phù hợp PARTIAL.",
            );
        }
        if (input.scenario === "DEMO_SPLIT_A") {
          if (
            ordered.length !== 2 ||
            ordered[0].quantity !== 6 ||
            ordered[1].quantity !== 4
          )
            throw apiError(
              409,
              "SIMULATOR_FIXTURE_MISMATCH",
              "Lô không khớp fixture DEMO_SPLIT_A.",
            );
          splitId = ordered[1].id;
        }
        const lines = ordered.map((item) => {
          const failed = input.scenario === "FAILED";
          const partial = item.id === splitId;
          const delivered = failed
            ? 0
            : partial
              ? Math.floor(item.quantity / 2)
              : item.quantity;
          return {
            allocationItemId: item.id,
            deliveredQuantity: delivered,
            outcome: failed
              ? ("FAILED" as const)
              : partial
                ? ("PARTIAL" as const)
                : ("FULL" as const),
            reason: failed
              ? "Mô phỏng giao thất bại."
              : partial
                ? "Mô phỏng giao thiếu."
                : null,
          };
        });
        validateSimulatorLines(ordered, lines);
        for (const [index, item] of ordered.entries()) {
          const prior = await tx.deliveryResultLine.aggregate({
            where: { allocationItem: { orderItemId: item.orderItemId } },
            _sum: { deliveredQuantity: true },
          });
          if (
            (prior._sum.deliveredQuantity ?? 0) +
              lines[index].deliveredQuantity >
            item.orderItem.quantity
          )
            throw apiError(
              409,
              "DELIVERY_TOTAL_INCONSISTENT",
              "Số lượng đã giao vượt số lượng đặt.",
            );
        }
        const attempt = await tx.deliveryAttempt.create({
          data: {
            carrierShipmentId: id,
            allocationId: shipment.allocationId,
            idempotencyKey: key,
            payloadHash,
            sequence:
              (await tx.deliveryAttempt.count({
                where: { allocationId: shipment.allocationId },
              })) + 1,
            reportedById: actorId,
            source: "DEMO_SERVICE",
            lines: { create: lines },
          },
          include: { lines: true },
        });
        const updated = await tx.carrierShipment.update({
          where: { id },
          data: { status: "RESULT_RECORDED", version: { increment: 1 } },
          include: SHIPMENT_INCLUDE,
        });
        const response = {
          shipment: shipmentView(updated),
          attempt: {
            id: attempt.id,
            source: attempt.source,
            actor_id: attempt.reportedById,
            reported_at: attempt.reportedAt.toISOString(),
            lines: attempt.lines.map((line) => ({
              allocation_item_id: line.allocationItemId,
              outcome: line.outcome,
              delivered_quantity: line.deliveredQuantity,
              reason: line.reason,
            })),
          },
        };
        await writeAuditLog(tx, {
          actorId,
          action: "CARRIER_SIMULATOR_RESULT_RECORDED",
          entityType: "CARRIER_SHIPMENT",
          entityId: id,
          beforeState: { status: shipment.status, version: shipment.version },
          afterState: {
            scenario: input.scenario,
            attempt: response.attempt,
          } as Prisma.InputJsonObject,
        });
        await tx.carrierCommandReplay.create({
          data: {
            actorId,
            command: "SIMULATOR_RESULT",
            key,
            payloadHash,
            response: response as Prisma.InputJsonObject,
          },
        });
        return response;
      });
    } catch (error) {
      if (uniqueError(error))
        throw apiError(
          409,
          "SHIPMENT_STATE_CONFLICT",
          "Vận đơn đã có kết quả.",
        );
      throw error;
    }
  }

  async signalReturnExpected(
    rawId: string,
    raw: unknown,
    rawKey: string | string[] | undefined,
    actorId: string,
  ) {
    const id = transportUuid(rawId);
    this.active();
    const input = validateReturnExpected(raw);
    const key = validateIdempotencyKey(rawKey);
    const payloadHash = hash({ id, ...input });
    return this.db.$transaction(async (tx) => {
      await this.lockShipment(tx, id, actorId);
      const old = await this.replay(
        tx,
        actorId,
        "RETURN_EXPECTED",
        key,
        payloadHash,
      );
      if (old) return old;
      const shipment = await this.shipment(tx, id);
      if (shipment.allocation.order.closedShortAt)
        throw apiError(
          409,
          "FULFILLMENT_ALREADY_CLOSED",
          "Đơn đã kết thúc xử lý.",
        );
      if (shipment.version !== input.expected_version) throw this.concurrent();
      if (shipment.status !== "RESULT_RECORDED" || !shipment.deliveryAttempt)
        throw this.state();
      const existing = await tx.auditLog.findFirst({
        where: {
          entityType: "CARRIER_SHIPMENT",
          entityId: id,
          action: "CARRIER_RETURN_EXPECTED",
        },
      });
      if (existing)
        throw apiError(
          409,
          "RETURN_EXPECTED_ALREADY_RECORDED",
          "Tín hiệu hoàn đã được ghi.",
        );
      const result = new Map(
        shipment.deliveryAttempt.lines.map((line) => [
          line.allocationItemId,
          line.deliveredQuantity,
        ]),
      );
      const actual = await tx.returnReceiptLine.findMany({
        where: {
          receipt: {
            deliveryAttemptId: shipment.deliveryAttempt.id,
            status: "CONFIRMED",
          },
        },
      });
      const lines = shipment.allocation.items
        .map((item) => ({
          allocation_item_id: item.id,
          expected_quantity:
            item.quantity -
            (result.get(item.id) ?? 0) -
            actual
              .filter((line) => line.allocationItemId === item.id)
              .reduce(
                (sum, line) => sum + line.quantity + line.notEligibleQuantity,
                0,
              ),
        }))
        .filter((line) => line.expected_quantity > 0);
      if (lines.length === 0)
        throw apiError(
          409,
          "RETURN_NOT_EXPECTED",
          "Kết quả giao đủ không có hàng dự kiến hoàn.",
        );
      const response = {
        shipment_id: id,
        delivery_attempt_id: shipment.deliveryAttempt.id,
        source: "DEMO_SERVICE",
        signaled_by: actorId,
        signaled_at: new Date().toISOString(),
        lines,
        inventory_mutated: false,
        receipt_created: false,
      };
      await writeAuditLog(tx, {
        actorId,
        action: "CARRIER_RETURN_EXPECTED",
        entityType: "CARRIER_SHIPMENT",
        entityId: id,
        afterState: response as Prisma.InputJsonObject,
      });
      await tx.carrierCommandReplay.create({
        data: {
          actorId,
          command: "RETURN_EXPECTED",
          key,
          payloadHash,
          response: response as Prisma.InputJsonObject,
        },
      });
      return response;
    });
  }
}
