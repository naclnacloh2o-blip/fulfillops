import { Injectable } from "@nestjs/common";
import { createHash, randomUUID } from "node:crypto";
import type {
  Prisma,
  TripStatus,
  UserRole,
} from "../../generated/prisma/client";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import { writeAuditLog } from "../orders/order-write";
import {
  projectTrip,
  TRIP_INCLUDE,
  TripRecord,
  weightGrams,
} from "./transport.projection";
import {
  transportUuid,
  validateCancel,
  validateDelivery,
  validateDriverUpdate,
  validateEligibleQuery,
  validateIdempotencyKey,
  validateTripQuery,
  validateTripWrite,
  validateVehicleCreate,
  validateVehicleUpdate,
  validateVersionCommand,
} from "./transport.validation";

type Tx = Prisma.TransactionClient;
const SLOT_STATUSES: TripStatus[] = ["DRAFT", "READY", "IN_TRANSIT"];

function uniqueError(error: unknown): boolean {
  return (
    error !== null &&
    typeof error === "object" &&
    "code" in error &&
    (error as { code?: unknown }).code === "P2002"
  );
}
function projectInterval(trip: {
  id: string;
  scheduledStartAt: Date;
  scheduledEndAt: Date;
  status: TripStatus;
}) {
  return {
    trip_id: trip.id,
    scheduled_start_at: trip.scheduledStartAt.toISOString(),
    scheduled_end_at: trip.scheduledEndAt.toISOString(),
    status: trip.status,
  };
}

@Injectable()
export class TransportService {
  constructor(private readonly db: DatabaseService) {}

  async resources() {
    const [vehicles, drivers] = await Promise.all([
      this.db.vehicle.findMany({
        include: {
          trips: {
            where: { status: { in: SLOT_STATUSES } },
            select: {
              id: true,
              scheduledStartAt: true,
              scheduledEndAt: true,
              status: true,
            },
            orderBy: [{ scheduledStartAt: "asc" }, { id: "asc" }],
          },
        },
        orderBy: [{ vehicleCode: "asc" }, { id: "asc" }],
      }),
      this.db.user.findMany({
        where: { role: "DRIVER" },
        include: {
          driverProfile: true,
          drivenTrips: {
            where: { status: { in: SLOT_STATUSES } },
            select: {
              id: true,
              scheduledStartAt: true,
              scheduledEndAt: true,
              status: true,
            },
            orderBy: [{ scheduledStartAt: "asc" }, { id: "asc" }],
          },
        },
        orderBy: [{ fullName: "asc" }, { username: "asc" }, { id: "asc" }],
      }),
    ]);
    return {
      vehicles: vehicles.map((vehicle) => ({
        id: vehicle.id,
        vehicle_code: vehicle.vehicleCode,
        plate_number: vehicle.plateNumber,
        max_payload_grams: vehicle.maxPayloadGrams.toString(10),
        active: vehicle.active,
        version: vehicle.version,
        busy_intervals: vehicle.trips.map(projectInterval),
      })),
      drivers: drivers.map((driver) => ({
        id: driver.id,
        full_name: driver.fullName ?? driver.username,
        username: driver.username,
        license_number: driver.driverProfile?.licenseNumber ?? null,
        active: driver.active && (driver.driverProfile?.active ?? true),
        version: driver.driverProfile?.version ?? 0,
        busy_intervals: driver.drivenTrips.map(projectInterval),
      })),
    };
  }

  async createVehicle(raw: unknown, actorId: string) {
    const input = validateVehicleCreate(raw);
    try {
      return await this.db.$transaction(async (tx) => {
        const row = await tx.vehicle.create({
          data: {
            vehicleCode: input.vehicle_code,
            plateNumber: input.plate_number,
            maxPayloadGrams: input.max_payload_grams,
          },
        });
        await writeAuditLog(tx, {
          actorId,
          action: "VEHICLE_CREATED",
          entityType: "VEHICLE",
          entityId: row.id,
          afterState: {
            vehicle_code: row.vehicleCode,
            plate_number: row.plateNumber,
            max_payload_grams: row.maxPayloadGrams.toString(10),
            active: row.active,
            version: row.version,
          },
        });
        return this.projectVehicle(row);
      });
    } catch (error) {
      if (uniqueError(error))
        throw apiError(
          409,
          "RESOURCE_CONFLICT",
          "Mã xe hoặc biển số đã tồn tại.",
        );
      throw error;
    }
  }

  async updateVehicle(rawId: string, raw: unknown, actorId: string) {
    const id = transportUuid(rawId);
    const input = validateVehicleUpdate(raw);
    try {
      return await this.db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM "vehicles" WHERE id = ${id}::uuid FOR UPDATE`;
        const existing = await tx.vehicle.findUnique({ where: { id } });
        if (!existing)
          throw apiError(
            404,
            "RESOURCE_NOT_FOUND",
            "Không tìm thấy phương tiện.",
          );
        if (existing.version !== input.expected_version)
          throw this.concurrent();
        const activeTrips = await tx.trip.findMany({
          where: { vehicleId: id, status: { in: SLOT_STATUSES } },
          include: TRIP_INCLUDE,
        });
        if (input.active === false && activeTrips.length > 0)
          throw apiError(
            409,
            "RESOURCE_IN_USE",
            "Phương tiện đang giữ chuyến hoạt động.",
          );
        if (input.max_payload_grams !== undefined) {
          const tooHeavy = activeTrips.some(
            (trip) => this.payloadOrThrow(trip) > input.max_payload_grams!,
          );
          if (tooHeavy)
            throw apiError(
              409,
              "VEHICLE_CAPACITY_EXCEEDED",
              "Tải trọng mới thấp hơn chuyến đang giữ.",
            );
        }
        const saved = await tx.vehicle.update({
          where: { id },
          data: {
            ...(input.vehicle_code ? { vehicleCode: input.vehicle_code } : {}),
            ...(input.plate_number ? { plateNumber: input.plate_number } : {}),
            ...(input.max_payload_grams !== undefined
              ? { maxPayloadGrams: input.max_payload_grams }
              : {}),
            ...(input.active !== undefined ? { active: input.active } : {}),
            version: { increment: 1 },
          },
        });
        await writeAuditLog(tx, {
          actorId,
          action: "VEHICLE_UPDATED",
          entityType: "VEHICLE",
          entityId: id,
          beforeState: this.vehicleAudit(existing),
          afterState: this.vehicleAudit(saved),
        });
        return this.projectVehicle(saved);
      });
    } catch (error) {
      if (uniqueError(error))
        throw apiError(
          409,
          "RESOURCE_CONFLICT",
          "Mã xe hoặc biển số đã tồn tại.",
        );
      throw error;
    }
  }

  async updateDriver(rawId: string, raw: unknown, actorId: string) {
    const userId = transportUuid(rawId);
    const input = validateDriverUpdate(raw);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${userId}::uuid FOR UPDATE`;
      const user = await tx.user.findUnique({
        where: { id: userId },
        include: { driverProfile: true },
      });
      if (!user || user.role !== "DRIVER")
        throw apiError(404, "RESOURCE_NOT_FOUND", "Không tìm thấy tài xế.");
      const currentVersion = user.driverProfile?.version ?? 0;
      if (currentVersion !== input.expected_version) throw this.concurrent();
      if (
        input.active === false &&
        (await tx.trip.findFirst({
          where: { driverUserId: userId, status: { in: SLOT_STATUSES } },
          select: { id: true },
        }))
      ) {
        throw apiError(
          409,
          "RESOURCE_IN_USE",
          "Tài xế đang giữ chuyến hoạt động.",
        );
      }
      const profile = user.driverProfile
        ? await tx.driverProfile.update({
            where: { userId },
            data: {
              ...(input.license_number !== undefined
                ? { licenseNumber: input.license_number }
                : {}),
              ...(input.active !== undefined ? { active: input.active } : {}),
              version: { increment: 1 },
            },
          })
        : await tx.driverProfile.create({
            data: {
              userId,
              licenseNumber: input.license_number,
              active: input.active ?? true,
            },
          });
      await writeAuditLog(tx, {
        actorId,
        action: "DRIVER_PROFILE_UPDATED",
        entityType: "USER",
        entityId: userId,
        beforeState: {
          license_number: user.driverProfile?.licenseNumber ?? null,
          active: user.driverProfile?.active ?? true,
          version: currentVersion,
        },
        afterState: {
          license_number: profile.licenseNumber,
          active: profile.active,
          version: profile.version,
        },
      });
      return {
        id: user.id,
        full_name: user.fullName ?? user.username,
        username: user.username,
        license_number: profile.licenseNumber,
        active: user.active && profile.active,
        version: profile.version,
        busy_intervals: [],
      };
    });
  }

  async eligibleAllocations(rawQuery: Record<string, unknown>) {
    const query = validateEligibleQuery(rawQuery);
    const rows = await this.db.allocation.findMany({
      where: {
        warehouseId: query.warehouse_id,
        status: "ISSUED",
        OR: [
          { tripMemberships: { none: { removedAt: null } } },
          ...(query.trip_id
            ? [
                {
                  tripMemberships: {
                    some: { tripId: query.trip_id, removedAt: null },
                  },
                },
              ]
            : []),
        ],
      },
      include: {
        order: { select: { orderCode: true } },
        warehouse: { select: { warehouseCode: true } },
        items: { include: { orderItem: true }, orderBy: [{ id: "asc" }] },
      },
      orderBy: [{ issuedAt: "asc" }, { id: "asc" }],
    });
    return {
      items: rows.map((row) => ({
        id: row.id,
        order_id: row.orderId,
        order_code: row.order.orderCode,
        warehouse_id: row.warehouseId,
        warehouse_code: row.warehouse.warehouseCode,
        items: row.items.map((item) => ({
          id: item.id,
          product_code: item.orderItem.productCodeSnapshot,
          product_name: item.orderItem.productNameSnapshot,
          quantity: item.quantity,
          unit: item.orderItem.unitSnapshot,
          unit_weight_grams:
            weightGrams(item.orderItem.unitWeightKgSnapshot)?.toString(10) ??
            null,
        })),
      })),
    };
  }

  async listTrips(
    role: UserRole,
    actorId: string,
    rawQuery: Record<string, unknown>,
  ) {
    const query = validateTripQuery(rawQuery);
    const rows = await this.db.trip.findMany({
      where: {
        ...(role === "DRIVER" ? { driverUserId: actorId } : {}),
        ...(query.status ? { status: query.status } : {}),
        ...(query.warehouse_id ? { warehouseId: query.warehouse_id } : {}),
        ...(query.scheduled_from || query.scheduled_to
          ? {
              scheduledStartAt: {
                ...(query.scheduled_from ? { gte: query.scheduled_from } : {}),
                ...(query.scheduled_to ? { lt: query.scheduled_to } : {}),
              },
            }
          : {}),
      },
      include: TRIP_INCLUDE,
      orderBy: [{ scheduledStartAt: "asc" }, { id: "asc" }],
    });
    return { items: rows.map(projectTrip) };
  }

  async getTrip(rawId: string, role: UserRole, actorId: string) {
    const id = transportUuid(rawId);
    const trip = await this.db.trip.findFirst({
      where: { id, ...(role === "DRIVER" ? { driverUserId: actorId } : {}) },
      include: TRIP_INCLUDE,
    });
    if (!trip) throw apiError(404, "TRIP_NOT_FOUND", "Không tìm thấy chuyến.");
    return projectTrip(trip);
  }

  async createTrip(raw: unknown, actorId: string) {
    const input = validateTripWrite(raw, false);
    const trip = await this.db.$transaction(async (tx) => {
      await this.assertPlan(
        tx,
        input.warehouse_id!,
        input.driver_user_id!,
        input.vehicle_id!,
        input.scheduled_start_at!,
        input.scheduled_end_at!,
        input.allocation_ids!,
      );
      const created = await tx.trip.create({
        data: {
          tripCode: this.newTripCode(),
          warehouseId: input.warehouse_id!,
          driverUserId: input.driver_user_id!,
          vehicleId: input.vehicle_id!,
          scheduledStartAt: input.scheduled_start_at!,
          scheduledEndAt: input.scheduled_end_at!,
          createdById: actorId,
          updatedById: actorId,
          allocations: {
            create: input.allocation_ids!.map((allocationId) => ({
              allocationId,
              addedById: actorId,
            })),
          },
        },
        include: TRIP_INCLUDE,
      });
      await writeAuditLog(tx, {
        actorId,
        action: "TRIP_CREATED",
        entityType: "TRIP",
        entityId: created.id,
        afterState: this.tripAudit(created),
      });
      return created;
    });
    return projectTrip(trip);
  }

  async updateTrip(rawId: string, raw: unknown, actorId: string) {
    const id = transportUuid(rawId);
    const input = validateTripWrite(raw, true);
    const trip = await this.db.$transaction(async (tx) => {
      const preliminary = await tx.trip.findUnique({
        where: { id },
        include: TRIP_INCLUDE,
      });
      if (!preliminary)
        throw apiError(404, "TRIP_NOT_FOUND", "Không tìm thấy chuyến.");
      const allocationIds =
        input.allocation_ids ??
        preliminary.allocations.map((row) => row.allocationId);
      const effective = {
        warehouseId: input.warehouse_id ?? preliminary.warehouseId,
        driverId: input.driver_user_id ?? preliminary.driverUserId,
        vehicleId: input.vehicle_id ?? preliminary.vehicleId,
        start: input.scheduled_start_at ?? preliminary.scheduledStartAt,
        end: input.scheduled_end_at ?? preliminary.scheduledEndAt,
      };
      await this.assertPlan(
        tx,
        effective.warehouseId,
        effective.driverId,
        effective.vehicleId,
        effective.start,
        effective.end,
        allocationIds,
        id,
      );
      await tx.$queryRaw`SELECT id FROM "trips" WHERE id = ${id}::uuid FOR UPDATE`;
      const current = await tx.trip.findUnique({
        where: { id },
        include: TRIP_INCLUDE,
      });
      if (!current)
        throw apiError(404, "TRIP_NOT_FOUND", "Không tìm thấy chuyến.");
      if (current.status !== "DRAFT") throw this.tripState();
      if (current.version !== input.expected_version) throw this.concurrent();
      const now = new Date();
      const memberships = await tx.tripAllocation.findMany({
        where: { tripId: id },
      });
      const desired = new Set(allocationIds);
      for (const membership of memberships.filter(
        (row) => row.removedAt === null && !desired.has(row.allocationId),
      )) {
        await tx.tripAllocation.update({
          where: { id: membership.id },
          data: {
            removedAt: now,
            removedById: actorId,
            removeReason: "Cập nhật chuyến DRAFT",
          },
        });
      }
      for (const allocationId of allocationIds) {
        const active = memberships.find(
          (row) => row.allocationId === allocationId && row.removedAt === null,
        );
        if (!active)
          await tx.tripAllocation.create({
            data: { tripId: id, allocationId, addedById: actorId },
          });
      }
      const saved = await tx.trip.update({
        where: { id },
        data: {
          warehouseId: effective.warehouseId,
          driverUserId: effective.driverId,
          vehicleId: effective.vehicleId,
          scheduledStartAt: effective.start,
          scheduledEndAt: effective.end,
          version: { increment: 1 },
          updatedById: actorId,
        },
        include: TRIP_INCLUDE,
      });
      await writeAuditLog(tx, {
        actorId,
        action: "TRIP_UPDATED",
        entityType: "TRIP",
        entityId: id,
        beforeState: this.tripAudit(current),
        afterState: this.tripAudit(saved),
      });
      return saved;
    });
    return projectTrip(trip);
  }

  async readyTrip(rawId: string, raw: unknown, actorId: string) {
    return this.transitionCoordinator(rawId, raw, actorId, "READY");
  }

  async cancelTrip(rawId: string, raw: unknown, actorId: string) {
    const id = transportUuid(rawId);
    const input = validateCancel(raw);
    const saved = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "trips" WHERE id = ${id}::uuid FOR UPDATE`;
      const current = await tx.trip.findUnique({
        where: { id },
        include: TRIP_INCLUDE,
      });
      if (!current)
        throw apiError(404, "TRIP_NOT_FOUND", "Không tìm thấy chuyến.");
      if (!(["DRAFT", "READY"] as TripStatus[]).includes(current.status))
        throw this.tripState();
      if (current.version !== input.expected_version) throw this.concurrent();
      const now = new Date();
      await tx.tripAllocation.updateMany({
        where: { tripId: id, removedAt: null },
        data: {
          removedAt: now,
          removedById: actorId,
          removeReason: input.reason,
        },
      });
      const trip = await tx.trip.update({
        where: { id },
        data: {
          status: "CANCELLED",
          cancelledAt: now,
          cancelReason: input.reason,
          version: { increment: 1 },
          updatedById: actorId,
        },
        include: TRIP_INCLUDE,
      });
      await writeAuditLog(tx, {
        actorId,
        action: "TRIP_CANCELLED",
        entityType: "TRIP",
        entityId: id,
        beforeState: this.tripAudit(current),
        afterState: this.tripAudit(trip),
        reason: input.reason,
      });
      return trip;
    });
    return projectTrip(saved);
  }

  async startTrip(rawId: string, raw: unknown, actorId: string) {
    const id = transportUuid(rawId);
    const input = validateVersionCommand(raw);
    const saved = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "trips" WHERE id = ${id}::uuid FOR UPDATE`;
      const current = await tx.trip.findFirst({
        where: { id, driverUserId: actorId },
        include: TRIP_INCLUDE,
      });
      if (!current)
        throw apiError(
          404,
          "TRIP_NOT_FOUND",
          "Không tìm thấy chuyến trong phạm vi tài xế.",
        );
      if (current.status !== "READY") throw this.tripState();
      if (current.version !== input.expected_version) throw this.concurrent();
      await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${actorId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM "vehicles" WHERE id = ${current.vehicleId}::uuid FOR UPDATE`;
      const [driver, vehicle, otherRunning] = await Promise.all([
        tx.user.findUnique({
          where: { id: actorId },
          include: { driverProfile: true },
        }),
        tx.vehicle.findUnique({ where: { id: current.vehicleId } }),
        tx.trip.findFirst({
          where: {
            id: { not: id },
            status: "IN_TRANSIT",
            OR: [{ driverUserId: actorId }, { vehicleId: current.vehicleId }],
          },
          select: { id: true },
        }),
      ]);
      if (
        !driver?.active ||
        !(driver.driverProfile?.active ?? true) ||
        !vehicle?.active
      )
        throw apiError(
          409,
          "RESOURCE_INACTIVE",
          "Tài xế hoặc phương tiện không còn hoạt động.",
        );
      if (otherRunning)
        throw apiError(
          409,
          "RESOURCE_SCHEDULE_CONFLICT",
          "Tài xế hoặc xe đang thực hiện chuyến khác.",
        );
      const trip = await tx.trip.update({
        where: { id },
        data: {
          status: "IN_TRANSIT",
          startedAt: new Date(),
          version: { increment: 1 },
          updatedById: actorId,
        },
        include: TRIP_INCLUDE,
      });
      await writeAuditLog(tx, {
        actorId,
        action: "TRIP_STARTED",
        entityType: "TRIP",
        entityId: id,
        beforeState: this.tripAudit(current),
        afterState: this.tripAudit(trip),
      });
      return trip;
    });
    return projectTrip(saved);
  }

  async reportDelivery(
    rawTripId: string,
    raw: unknown,
    rawKey: string | string[] | undefined,
    actorId: string,
  ) {
    const tripId = transportUuid(rawTripId);
    const key = validateIdempotencyKey(rawKey);
    const input = validateDelivery(raw);
    const canonicalInput = {
      ...input,
      lines: [...input.lines].sort((a, b) =>
        a.allocation_item_id.localeCompare(b.allocation_item_id),
      ),
    };
    const payloadHash = createHash("sha256")
      .update(JSON.stringify(canonicalInput))
      .digest("hex");
    const result = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "trips" WHERE id = ${tripId}::uuid FOR UPDATE`;
      const trip = await tx.trip.findFirst({
        where: { id: tripId, driverUserId: actorId },
        include: TRIP_INCLUDE,
      });
      if (!trip)
        throw apiError(
          404,
          "TRIP_NOT_FOUND",
          "Không tìm thấy chuyến trong phạm vi tài xế.",
        );
      const prior = await tx.deliveryAttempt.findUnique({
        where: { tripId_idempotencyKey: { tripId, idempotencyKey: key } },
      });
      if (prior) {
        if (prior.payloadHash !== payloadHash)
          throw apiError(
            409,
            "IDEMPOTENCY_CONFLICT",
            "Idempotency-Key đã được dùng cho payload khác.",
          );
        return { attemptId: prior.id, trip };
      }
      if (trip.status !== "IN_TRANSIT") throw this.tripState();
      const membership = trip.allocations.find(
        (row) => row.allocationId === input.allocation_id,
      );
      if (!membership)
        throw apiError(
          404,
          "ALLOCATION_NOT_FOUND",
          "Allocation không thuộc chuyến.",
        );
      await tx.$queryRaw`SELECT id FROM "allocations" WHERE id = ${input.allocation_id}::uuid FOR UPDATE`;
      const itemIds = input.lines.map((line) => line.allocation_item_id).sort();
      for (const itemId of itemIds)
        await tx.$queryRaw`SELECT id FROM "allocation_items" WHERE id = ${itemId}::uuid FOR UPDATE`;
      const allocationItems = await tx.allocationItem.findMany({
        where: { allocationId: input.allocation_id },
        include: { deliveryResultLines: true },
      });
      const itemMap = new Map(allocationItems.map((item) => [item.id, item]));
      for (const line of input.lines) {
        const item = itemMap.get(line.allocation_item_id);
        if (!item)
          throw apiError(
            400,
            "INVALID_DELIVERY_RESULT",
            "Dòng kết quả không thuộc Allocation.",
          );
        const delivered = item.deliveryResultLines.reduce(
          (sum, row) => sum + row.deliveredQuantity,
          0,
        );
        const remaining = item.quantity - delivered;
        const valid =
          line.outcome === "FULL"
            ? line.delivered_quantity === remaining && remaining > 0
            : line.outcome === "PARTIAL"
              ? line.delivered_quantity > 0 &&
                line.delivered_quantity < remaining
              : line.delivered_quantity === 0 && remaining > 0;
        if (!valid)
          throw apiError(
            409,
            "DELIVERY_QUANTITY_EXCEEDED",
            "Số lượng giao không khớp phần còn lại.",
            [{ allocation_item_id: item.id, remaining_quantity: remaining }],
          );
      }
      const attempt = await tx.deliveryAttempt.create({
        data: {
          tripId,
          allocationId: input.allocation_id,
          idempotencyKey: key,
          payloadHash,
          sequence: trip.version,
          reportedById: actorId,
          lines: {
            create: input.lines.map((line) => ({
              allocationItemId: line.allocation_item_id,
              outcome: line.outcome,
              deliveredQuantity: line.delivered_quantity,
              reason: line.reason,
            })),
          },
        },
      });
      const saved = await tx.trip.update({
        where: { id: tripId },
        data: { version: { increment: 1 }, updatedById: actorId },
        include: TRIP_INCLUDE,
      });
      await writeAuditLog(tx, {
        actorId,
        action: "DELIVERY_ATTEMPT_RECORDED",
        entityType: "TRIP",
        entityId: tripId,
        afterState: {
          attempt_id: attempt.id,
          allocation_id: input.allocation_id,
          idempotency_key: key,
        },
      });
      return { attemptId: attempt.id, trip: saved };
    });
    return { attempt_id: result.attemptId, trip: projectTrip(result.trip) };
  }

  async completeTrip(rawId: string, raw: unknown, actorId: string) {
    const id = transportUuid(rawId);
    const input = validateVersionCommand(raw);
    const saved = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "trips" WHERE id = ${id}::uuid FOR UPDATE`;
      const current = await tx.trip.findFirst({
        where: { id, driverUserId: actorId },
        include: TRIP_INCLUDE,
      });
      if (!current)
        throw apiError(
          404,
          "TRIP_NOT_FOUND",
          "Không tìm thấy chuyến trong phạm vi tài xế.",
        );
      if (current.status !== "IN_TRANSIT") throw this.tripState();
      if (current.version !== input.expected_version) throw this.concurrent();
      const missing = current.allocations.some((membership) =>
        membership.allocation.items.some(
          (item) => item.deliveryResultLines.length === 0,
        ),
      );
      if (missing)
        throw apiError(
          409,
          "DELIVERY_RESULT_REQUIRED",
          "Mỗi dòng hàng phải có ít nhất một kết quả giao.",
        );
      const trip = await tx.trip.update({
        where: { id },
        data: {
          status: "COMPLETED",
          completedAt: new Date(),
          version: { increment: 1 },
          updatedById: actorId,
        },
        include: TRIP_INCLUDE,
      });
      await writeAuditLog(tx, {
        actorId,
        action: "TRIP_COMPLETED",
        entityType: "TRIP",
        entityId: id,
        beforeState: this.tripAudit(current),
        afterState: this.tripAudit(trip),
      });
      return trip;
    });
    return projectTrip(saved);
  }

  async orderProgress(rawId: string) {
    const id = transportUuid(rawId, "order_id");
    const order = await this.db.order.findUnique({
      where: { id },
      include: {
        items: {
          orderBy: [{ productCodeSnapshot: "asc" }, { id: "asc" }],
          include: {
            allocationItems: {
              include: {
                deliveryResultLines: true,
                allocation: {
                  include: {
                    task: true,
                    shipments: { select: { status: true } },
                    tripMemberships: {
                      where: { removedAt: null },
                      include: { trip: true },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });
    if (!order)
      throw apiError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
    const items = order.items.map((item) => ({
      order_item_id: item.id,
      product_code: item.productCodeSnapshot,
      ordered_quantity: item.quantity,
      delivered_quantity: item.allocationItems.reduce(
        (sum, allocated) =>
          sum +
          allocated.deliveryResultLines.reduce(
            (lineSum, line) => lineSum + line.deliveredQuantity,
            0,
          ),
        0,
      ),
    }));
    const activeAllocations = order.items
      .flatMap((item) => item.allocationItems)
      .map((item) => item.allocation)
      .filter(
        (allocation, index, rows) =>
          allocation.status !== "CANCELLED" &&
          rows.findIndex((row) => row.id === allocation.id) === index,
      );
    const deliveredTotal = items.reduce(
      (sum, item) => sum + item.delivered_quantity,
      0,
    );
    const hasFailed = order.items.some((item) =>
      item.allocationItems.some((allocated) =>
        allocated.deliveryResultLines.some((line) => line.outcome === "FAILED"),
      ),
    );
    let fulfillment = "UNALLOCATED";
    if (order.status === "CANCELLED") fulfillment = "CANCELLED";
    else if (order.closedShortAt) fulfillment = "CLOSED_SHORT";
    else if (
      items.length > 0 &&
      items.every((item) => item.delivered_quantity === item.ordered_quantity)
    )
      fulfillment = "DELIVERED";
    else if (
      activeAllocations.some((allocation) =>
        allocation.shipments.some((shipment) => shipment.status === "HANDED_OVER") || allocation.tripMemberships.some(
          (membership) => membership.trip.status === "IN_TRANSIT",
        ),
      )
    )
      fulfillment = "IN_TRANSIT";
    else if (deliveredTotal > 0) fulfillment = "PARTIALLY_DELIVERED";
    else if (
      hasFailed ||
      activeAllocations.some(
        (allocation) => allocation.task?.status === "BLOCKED",
      )
    )
      fulfillment = "EXCEPTION";
    else if (
      activeAllocations.length > 0 &&
      activeAllocations.every((allocation) => allocation.task?.status === "READY" || allocation.status === "ISSUED")
    )
      fulfillment = "READY_FOR_TRANSPORT";
    else if (activeAllocations.length > 0) fulfillment = "PREPARING";
    return {
      order_id: order.id,
      status: order.status,
      fulfillment_status: fulfillment,
      items,
    };
  }

  async replanFromControl(
    tx: Tx,
    tripId: string,
    proposed: {
      driver_user_id: string;
      vehicle_id: string;
      scheduled_start_at: string;
      scheduled_end_at: string;
      allocation_ids: string[];
    },
    actorId: string,
    reason: string,
    expected: { trip?: number; vehicle?: number; driver?: number },
  ) {
    const preliminary = await tx.trip.findUnique({
      where: { id: tripId },
      include: TRIP_INCLUDE,
    });
    if (!preliminary)
      throw apiError(404, "TARGET_NOT_FOUND", "Không tìm thấy Trip.");
    if (
      !(["DRAFT", "READY"] as TripStatus[]).includes(preliminary.status) ||
      preliminary.startedAt
    )
      throw apiError(
        409,
        "TRIP_ALREADY_DEPARTED",
        "Trip đã departure hoặc không còn được điều phối lại.",
      );
    const start = new Date(proposed.scheduled_start_at);
    const end = new Date(proposed.scheduled_end_at);
    await this.assertPlan(
      tx,
      preliminary.warehouseId,
      proposed.driver_user_id,
      proposed.vehicle_id,
      start,
      end,
      proposed.allocation_ids,
      tripId,
    );
    await tx.$queryRaw`SELECT id FROM "trips" WHERE id = ${tripId}::uuid FOR UPDATE`;
    const current = await tx.trip.findUnique({
      where: { id: tripId },
      include: TRIP_INCLUDE,
    });
    if (
      !current ||
      !(["DRAFT", "READY"] as TripStatus[]).includes(current.status) ||
      current.startedAt
    )
      throw apiError(
        409,
        "TRIP_ALREADY_DEPARTED",
        "Trip đã departure hoặc không còn được điều phối lại.",
      );
    const [vehicle, profile] = await Promise.all([
      tx.vehicle.findUnique({
        where: { id: proposed.vehicle_id },
        select: { version: true },
      }),
      tx.driverProfile.findUnique({
        where: { userId: proposed.driver_user_id },
        select: { version: true },
      }),
    ]);
    if (
      (expected.trip !== undefined && current.version !== expected.trip) ||
      (expected.vehicle !== undefined &&
        vehicle?.version !== expected.vehicle) ||
      (expected.driver !== undefined &&
        (profile?.version ?? 0) !== expected.driver)
    ) {
      throw apiError(
        409,
        "RECOMMENDATION_STALE",
        "Resource hoặc Trip đã thay đổi sau khi sinh recommendation.",
      );
    }
    const now = new Date();
    const desired = new Set(proposed.allocation_ids);
    const memberships = await tx.tripAllocation.findMany({ where: { tripId } });
    for (const membership of memberships.filter(
      (row) => row.removedAt === null && !desired.has(row.allocationId),
    )) {
      await tx.tripAllocation.update({
        where: { id: membership.id },
        data: { removedAt: now, removedById: actorId, removeReason: reason },
      });
    }
    for (const allocationId of proposed.allocation_ids) {
      if (
        !memberships.some(
          (row) => row.allocationId === allocationId && row.removedAt === null,
        )
      ) {
        await tx.tripAllocation.create({
          data: { tripId, allocationId, addedById: actorId },
        });
      }
    }
    const saved = await tx.trip.update({
      where: { id: tripId },
      data: {
        driverUserId: proposed.driver_user_id,
        vehicleId: proposed.vehicle_id,
        scheduledStartAt: start,
        scheduledEndAt: end,
        version: { increment: 1 },
        updatedById: actorId,
      },
      include: TRIP_INCLUDE,
    });
    await writeAuditLog(tx, {
      actorId,
      action: "TRIP_REPLANNED",
      entityType: "TRIP",
      entityId: tripId,
      beforeState: this.tripAudit(current),
      afterState: this.tripAudit(saved),
      reason,
    });
    return projectTrip(saved);
  }

  async transferTripFromControl(
    tx: Tx,
    sourceTripId: string,
    destinationTripId: string,
    actorId: string,
    reason: string,
    refs: Array<{ entity_type: string; entity_id: string; version: number }>,
  ) {
    for (const id of [sourceTripId, destinationTripId].sort())
      await tx.$queryRaw`SELECT id FROM "trips" WHERE id=${id}::uuid FOR UPDATE`;
    const [source, destination] = await Promise.all([
      tx.trip.findUnique({
        where: { id: sourceTripId },
        include: TRIP_INCLUDE,
      }),
      tx.trip.findUnique({
        where: { id: destinationTripId },
        include: TRIP_INCLUDE,
      }),
    ]);
    if (
      !source ||
      !destination ||
      source.id === destination.id ||
      source.warehouseId !== destination.warehouseId
    )
      throw apiError(
        409,
        "RECOMMENDATION_STALE",
        "Cặp Trip chuyển lô không còn hợp lệ.",
      );
    if (
      ![source, destination].every(
        (trip) =>
          (["DRAFT", "READY"] as TripStatus[]).includes(trip.status) &&
          !trip.startedAt,
      )
    )
      throw apiError(
        409,
        "TRIP_ALREADY_DEPARTED",
        "Trip nguồn hoặc đích đã departure.",
      );
    for (const trip of [source, destination]) {
      const expected = refs.find(
        (ref) => ref.entity_type === "TRIP" && ref.entity_id === trip.id,
      )?.version;
      if (expected !== undefined && trip.version !== expected)
        throw apiError(409, "RECOMMENDATION_STALE", "Trip đã thay đổi.");
    }
    const movedIds = source.allocations.map((row) => row.allocationId).sort();
    const combinedIds = [
      ...new Set([
        ...destination.allocations.map((row) => row.allocationId),
        ...movedIds,
      ]),
    ].sort();
    const now = new Date();
    await tx.tripAllocation.updateMany({
      where: { tripId: source.id, removedAt: null },
      data: { removedAt: now, removedById: actorId, removeReason: reason },
    });
    await tx.trip.update({
      where: { id: source.id },
      data: {
        status: "CANCELLED",
        cancelledAt: now,
        cancelReason: reason,
        version: { increment: 1 },
        updatedById: actorId,
      },
    });
    await this.assertPlan(
      tx,
      destination.warehouseId,
      destination.driverUserId,
      destination.vehicleId,
      destination.scheduledStartAt,
      destination.scheduledEndAt,
      combinedIds,
      destination.id,
    );
    const destinationActive = new Set(
      destination.allocations.map((row) => row.allocationId),
    );
    for (const allocationId of movedIds)
      if (!destinationActive.has(allocationId))
        await tx.tripAllocation.create({
          data: { tripId: destination.id, allocationId, addedById: actorId },
        });
    const saved = await tx.trip.update({
      where: { id: destination.id },
      data: { version: { increment: 1 }, updatedById: actorId },
      include: TRIP_INCLUDE,
    });
    const cancelledSource = await tx.trip.findUniqueOrThrow({
      where: { id: source.id },
      include: TRIP_INCLUDE,
    });
    await writeAuditLog(tx, {
      actorId,
      action: "TRIP_CARGO_TRANSFERRED_OUT",
      entityType: "TRIP",
      entityId: source.id,
      beforeState: this.tripAudit(source),
      afterState: this.tripAudit(cancelledSource),
      reason,
    });
    await writeAuditLog(tx, {
      actorId,
      action: "TRIP_CARGO_TRANSFERRED_IN",
      entityType: "TRIP",
      entityId: destination.id,
      beforeState: this.tripAudit(destination),
      afterState: this.tripAudit(saved),
      reason,
    });
    return projectTrip(saved);
  }

  private async transitionCoordinator(
    rawId: string,
    raw: unknown,
    actorId: string,
    target: "READY",
  ) {
    const id = transportUuid(rawId);
    const input = validateVersionCommand(raw);
    const saved = await this.db.$transaction(async (tx) => {
      const preliminary = await tx.trip.findUnique({
        where: { id },
        include: TRIP_INCLUDE,
      });
      if (!preliminary)
        throw apiError(404, "TRIP_NOT_FOUND", "Không tìm thấy chuyến.");
      await this.assertPlan(
        tx,
        preliminary.warehouseId,
        preliminary.driverUserId,
        preliminary.vehicleId,
        preliminary.scheduledStartAt,
        preliminary.scheduledEndAt,
        preliminary.allocations.map((row) => row.allocationId),
        id,
      );
      await tx.$queryRaw`SELECT id FROM "trips" WHERE id = ${id}::uuid FOR UPDATE`;
      const current = await tx.trip.findUnique({
        where: { id },
        include: TRIP_INCLUDE,
      });
      if (!current)
        throw apiError(404, "TRIP_NOT_FOUND", "Không tìm thấy chuyến.");
      if (current.status !== "DRAFT") throw this.tripState();
      if (current.version !== input.expected_version) throw this.concurrent();
      const trip = await tx.trip.update({
        where: { id },
        data: {
          status: target,
          version: { increment: 1 },
          updatedById: actorId,
        },
        include: TRIP_INCLUDE,
      });
      await writeAuditLog(tx, {
        actorId,
        action: "TRIP_READY",
        entityType: "TRIP",
        entityId: id,
        beforeState: this.tripAudit(current),
        afterState: this.tripAudit(trip),
      });
      return trip;
    });
    return projectTrip(saved);
  }

  private async assertPlan(
    tx: Tx,
    warehouseId: string,
    driverId: string,
    vehicleId: string,
    start: Date,
    end: Date,
    allocationIds: string[],
    excludeTripId?: string,
  ) {
    if (start >= end)
      throw apiError(
        400,
        "INVALID_INTERVAL",
        "Khoảng lịch phải có start < end.",
      );
    await tx.$queryRaw`SELECT id FROM "users" WHERE id = ${driverId}::uuid FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "vehicles" WHERE id = ${vehicleId}::uuid FOR UPDATE`;
    const [driver, vehicle] = await Promise.all([
      tx.user.findUnique({
        where: { id: driverId },
        include: { driverProfile: true },
      }),
      tx.vehicle.findUnique({ where: { id: vehicleId } }),
    ]);
    if (!driver || driver.role !== "DRIVER")
      throw apiError(404, "RESOURCE_NOT_FOUND", "Không tìm thấy tài xế.");
    if (!vehicle)
      throw apiError(404, "RESOURCE_NOT_FOUND", "Không tìm thấy phương tiện.");
    if (!driver.active || !(driver.driverProfile?.active ?? true))
      throw apiError(409, "RESOURCE_INACTIVE", "Tài xế không hoạt động.");
    if (!vehicle.active)
      throw apiError(409, "RESOURCE_INACTIVE", "Phương tiện không hoạt động.");
    await tx.$queryRaw`SELECT id FROM "warehouses" WHERE id = ${warehouseId}::uuid FOR SHARE`;
    const warehouse = await tx.warehouse.findUnique({
      where: { id: warehouseId },
      select: { id: true },
    });
    if (!warehouse)
      throw apiError(
        404,
        "RESOURCE_NOT_FOUND",
        "Không tìm thấy kho xuất phát.",
      );
    const exclude = excludeTripId ?? "00000000-0000-0000-0000-000000000000";
    const conflicts = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM "trips"
      WHERE id <> ${exclude}::uuid AND status IN ('DRAFT','READY','IN_TRANSIT')
        AND (driver_user_id = ${driverId}::uuid OR vehicle_id = ${vehicleId}::uuid)
        AND scheduled_start_at < ${end} AND ${start} < scheduled_end_at
      ORDER BY id
    `;
    if (conflicts.length > 0)
      throw apiError(
        409,
        "RESOURCE_SCHEDULE_CONFLICT",
        "Tài xế hoặc phương tiện trùng lịch.",
      );
    const allocationOrders = await tx.allocation.findMany({
      where: { id: { in: allocationIds } },
      select: { orderId: true },
    });
    if (allocationOrders.length !== allocationIds.length)
      throw apiError(404, "ALLOCATION_NOT_FOUND", "Không tìm thấy Allocation.");
    // Match Order -> Allocation lock order used by fulfillment and cancellation.
    for (const orderId of [...new Set(allocationOrders.map((row) => row.orderId))].sort())
      await tx.$queryRaw`SELECT id FROM "orders" WHERE id = ${orderId}::uuid FOR UPDATE`;
    for (const allocationId of [...allocationIds].sort())
      await tx.$queryRaw`SELECT id FROM "allocations" WHERE id = ${allocationId}::uuid FOR UPDATE`;
    const allocations = await tx.allocation.findMany({
      where: { id: { in: allocationIds } },
      include: {
        items: { include: { orderItem: true } },
        tripMemberships: { where: { removedAt: null } },
      },
    });
    if (allocations.length !== allocationIds.length)
      throw apiError(404, "ALLOCATION_NOT_FOUND", "Không tìm thấy Allocation.");
    let payload = 0n;
    for (const allocation of allocations) {
      if (allocation.status !== "ISSUED")
        throw apiError(
          409,
          "ALLOCATION_NOT_ISSUED",
          "Chỉ Allocation ISSUED được lập chuyến.",
        );
      if (allocation.warehouseId !== warehouseId)
        throw apiError(
          409,
          "WAREHOUSE_MISMATCH",
          "Mọi Allocation phải cùng kho với Trip.",
        );
      if (
        allocation.tripMemberships.some(
          (membership) => membership.tripId !== excludeTripId,
        )
      )
        throw apiError(
          409,
          "ALLOCATION_ALREADY_ASSIGNED",
          "Allocation đã thuộc chuyến khác.",
        );
      for (const item of allocation.items) {
        const grams = weightGrams(item.orderItem.unitWeightKgSnapshot);
        if (grams === null)
          throw apiError(
            409,
            "WEIGHT_SNAPSHOT_REQUIRED",
            "Dòng hàng thiếu snapshot khối lượng.",
            [{ allocation_item_id: item.id }],
          );
        payload += grams * BigInt(item.quantity);
      }
    }
    if (payload > vehicle.maxPayloadGrams)
      throw apiError(
        409,
        "VEHICLE_CAPACITY_EXCEEDED",
        "Tổng tải vượt tải trọng xe.",
        [
          {
            payload_grams: payload.toString(10),
            max_payload_grams: vehicle.maxPayloadGrams.toString(10),
          },
        ],
      );
  }

  private payloadOrThrow(row: TripRecord): bigint {
    let total = 0n;
    for (const membership of row.allocations)
      for (const item of membership.allocation.items) {
        const grams = weightGrams(item.orderItem.unitWeightKgSnapshot);
        if (grams === null)
          throw apiError(
            409,
            "WEIGHT_SNAPSHOT_REQUIRED",
            "Dòng hàng thiếu snapshot khối lượng.",
          );
        total += grams * BigInt(item.quantity);
      }
    return total;
  }
  private projectVehicle(row: {
    id: string;
    vehicleCode: string;
    plateNumber: string;
    maxPayloadGrams: bigint;
    active: boolean;
    version: number;
  }) {
    return {
      id: row.id,
      vehicle_code: row.vehicleCode,
      plate_number: row.plateNumber,
      max_payload_grams: row.maxPayloadGrams.toString(10),
      active: row.active,
      version: row.version,
      busy_intervals: [],
    };
  }
  private vehicleAudit(row: {
    vehicleCode: string;
    plateNumber: string;
    maxPayloadGrams: bigint;
    active: boolean;
    version: number;
  }) {
    return {
      vehicle_code: row.vehicleCode,
      plate_number: row.plateNumber,
      max_payload_grams: row.maxPayloadGrams.toString(10),
      active: row.active,
      version: row.version,
    };
  }
  private tripAudit(row: TripRecord) {
    return {
      status: row.status,
      version: row.version,
      warehouse_id: row.warehouseId,
      driver_user_id: row.driverUserId,
      vehicle_id: row.vehicleId,
      scheduled_start_at: row.scheduledStartAt.toISOString(),
      scheduled_end_at: row.scheduledEndAt.toISOString(),
      allocation_ids: row.allocations.map(
        (membership) => membership.allocationId,
      ),
    };
  }
  private newTripCode(): string {
    const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
    return `trip-${date}-${randomUUID().slice(0, 8)}`;
  }
  private concurrent() {
    return apiError(
      409,
      "CONCURRENT_UPDATE",
      "Dữ liệu đã thay đổi. Vui lòng tải lại.",
    );
  }
  private tripState() {
    return apiError(
      409,
      "TRIP_STATE_CONFLICT",
      "Trạng thái chuyến không cho phép thao tác này.",
    );
  }
}
