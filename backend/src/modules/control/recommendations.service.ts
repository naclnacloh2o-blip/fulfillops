import { Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import type { Prisma, RecommendationType } from "../../generated/prisma/client";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import {
  FULFILLMENT_INCLUDE,
  projectFulfillment,
} from "../fulfillment/fulfillment.projection";
import { writeAuditLog } from "../orders/order-write";
import { TransportService } from "../transport/transport.service";
import { TRIP_INCLUDE, weightGrams } from "../transport/transport.projection";
import {
  projectRecommendation,
  RECOMMENDATION_INCLUDE,
} from "./recommendations.projection";
import {
  validateRecommendationDecision,
  validateRecommendationGenerate,
  validateRecommendationList,
} from "./recommendations.validation";
import { rankAllocationPlans } from "./allocation-ranking";
import { transportUuid } from "../transport/transport.validation";

interface VersionRef {
  entity_type: string;
  entity_id: string;
  version: number;
}
interface PlanLine {
  order_item_id: string;
  warehouse_id: string;
  quantity: number;
}
interface CandidateDraft {
  hard: unknown;
  components: Record<string, string | number>;
  signature: string;
  proposed: unknown;
}

@Injectable()
export class RecommendationsService {
  constructor(
    private readonly db: DatabaseService,
    private readonly transport: TransportService,
  ) {}

  async list(raw: Record<string, unknown>) {
    const query = validateRecommendationList(raw);
    const where = query.target_id ? { targetId: query.target_id } : {};
    const [items, total] = await Promise.all([
      this.db.recommendation.findMany({
        where,
        include: RECOMMENDATION_INCLUDE,
        orderBy: [{ generatedAt: "desc" }, { id: "asc" }],
        skip: (query.page - 1) * query.page_size,
        take: query.page_size,
      }),
      this.db.recommendation.count({ where }),
    ]);
    return {
      items: items.map(projectRecommendation),
      page: query.page,
      page_size: query.page_size,
      total,
    };
  }
  async get(rawId: string) {
    const row = await this.db.recommendation.findUnique({
      where: { id: this.uuid(rawId) },
      include: RECOMMENDATION_INCLUDE,
    });
    if (!row)
      throw apiError(
        404,
        "RECOMMENDATION_NOT_FOUND",
        "Không tìm thấy recommendation.",
      );
    return projectRecommendation(row);
  }

  async generate(raw: unknown, actorId: string) {
    const input = validateRecommendationGenerate(raw);
    return this.db.$transaction(
      async (tx) => {
        if (input.alert_id) {
          const alert = await tx.operationalAlert.findUnique({
            where: { id: input.alert_id },
            select: { status: true },
          });
          if (!alert || alert.status === "RESOLVED")
            throw apiError(
              404,
              "ALERT_NOT_FOUND",
              "Alert không tồn tại hoặc đã resolve.",
            );
        }
        let generated: {
          candidates: CandidateDraft[];
          versions: VersionRef[];
          reasons: Prisma.InputJsonValue[];
        };
        if (input.type === "ALLOCATION_REPLACEMENT")
          generated = await this.allocationCandidates(tx, input.target_id);
        else if (input.type === "TRIP_REASSIGNMENT")
          generated = await this.tripCandidates(
            tx,
            input.target_id,
            input.scheduled_start_at,
            input.scheduled_end_at,
            input.destination_trip_id,
          );
        else generated = await this.recoveryCandidates(tx, input.target_id);
        const status =
          generated.candidates.length > 0 ? "READY" : "NO_FEASIBLE_OPTION";
        const row = await tx.recommendation.create({
          data: {
            alertId: input.alert_id,
            type: input.type,
            targetId: input.target_id,
            status,
            inputVersionSet:
              generated.versions as unknown as Prisma.InputJsonValue,
            noFeasibleReasons:
              generated.reasons as unknown as Prisma.InputJsonValue,
            generatedById: actorId,
            candidates: {
              create: generated.candidates.map((candidate, index) => ({
                rank: index + 1,
                hardConstraints: candidate.hard as Prisma.InputJsonValue,
                rankComponents: candidate.components,
                canonicalSignature: candidate.signature,
                canonicalSignatureHash: createHash("sha256")
                  .update(candidate.signature)
                  .digest("hex"),
                proposedChanges: candidate.proposed as Prisma.InputJsonValue,
              })),
            },
          },
          include: RECOMMENDATION_INCLUDE,
        });
        return projectRecommendation(row);
      },
      { isolationLevel: "RepeatableRead" },
    );
  }

  async reject(rawId: string, raw: unknown, actorId: string) {
    const id = this.uuid(rawId);
    const input = validateRecommendationDecision(raw, false);
    const row = await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "recommendations" WHERE id = ${id}::uuid FOR UPDATE`;
      const current = await tx.recommendation.findUnique({
        where: { id },
        include: RECOMMENDATION_INCLUDE,
      });
      if (!current)
        throw apiError(
          404,
          "RECOMMENDATION_NOT_FOUND",
          "Không tìm thấy recommendation.",
        );
      this.assertDecidable(
        current.status,
        current.version,
        input.expected_version,
        false,
      );
      const saved = await tx.recommendation.update({
        where: { id },
        data: {
          status: "REJECTED",
          decidedById: actorId,
          decidedAt: new Date(),
          decisionReason: input.reason,
          version: { increment: 1 },
        },
        include: RECOMMENDATION_INCLUDE,
      });
      await writeAuditLog(tx, {
        actorId,
        action: "RECOMMENDATION_REJECTED",
        entityType: "RECOMMENDATION",
        entityId: id,
        beforeState: { status: current.status, version: current.version },
        afterState: { status: saved.status, version: saved.version },
        reason: input.reason,
      });
      return saved;
    });
    return projectRecommendation(row);
  }

  async approve(rawId: string, raw: unknown, actorId: string) {
    const id = this.uuid(rawId);
    const input = validateRecommendationDecision(raw, true);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM "recommendations" WHERE id = ${id}::uuid FOR UPDATE`;
      const current = await tx.recommendation.findUnique({
        where: { id },
        include: RECOMMENDATION_INCLUDE,
      });
      if (!current)
        throw apiError(
          404,
          "RECOMMENDATION_NOT_FOUND",
          "Không tìm thấy recommendation.",
        );
      this.assertDecidable(
        current.status,
        current.version,
        input.expected_version,
        true,
      );
      const candidate = current.candidates.find(
        (row) => row.id === input.candidate_id,
      );
      if (!candidate)
        throw apiError(
          404,
          "TARGET_NOT_FOUND",
          "Candidate không thuộc recommendation.",
        );
      const versionRefs = current.inputVersionSet as unknown as VersionRef[];
      await this.assertVersions(tx, versionRefs);
      const proposed = candidate.proposedChanges as unknown as Record<
        string,
        unknown
      >;
      let result: unknown;
      if (current.type === "ALLOCATION_REPLACEMENT")
        result = await this.applyAllocationReplacement(
          tx,
          proposed,
          actorId,
          input.reason,
          versionRefs,
        );
      else if (
        current.type === "TRIP_REASSIGNMENT" &&
        typeof proposed.destination_trip_id === "string"
      )
        result = await this.transport.transferTripFromControl(
          tx,
          current.targetId,
          proposed.destination_trip_id,
          actorId,
          input.reason,
          versionRefs,
        );
      else if (current.type === "TRIP_REASSIGNMENT")
        result = await this.transport.replanFromControl(
          tx,
          current.targetId,
          proposed as unknown as {
            driver_user_id: string;
            vehicle_id: string;
            scheduled_start_at: string;
            scheduled_end_at: string;
            allocation_ids: string[];
          },
          actorId,
          input.reason,
          {
            trip: versionRefs.find(
              (ref) =>
                ref.entity_type === "TRIP" &&
                ref.entity_id === current.targetId,
            )?.version,
            vehicle: versionRefs.find(
              (ref) =>
                ref.entity_type === "VEHICLE" &&
                ref.entity_id === proposed.vehicle_id,
            )?.version,
            driver: versionRefs.find(
              (ref) =>
                ref.entity_type === "DRIVER_PROFILE" &&
                ref.entity_id === proposed.driver_user_id,
            )?.version,
          },
        );
      else
        result = await this.applyRecovery(
          tx,
          proposed,
          actorId,
          input.reason,
          versionRefs,
        );
      const saved = await tx.recommendation.update({
        where: { id },
        data: {
          status: "APPROVED",
          decidedById: actorId,
          decidedAt: new Date(),
          decisionReason: input.reason,
          version: { increment: 1 },
        },
        include: RECOMMENDATION_INCLUDE,
      });
      await writeAuditLog(tx, {
        actorId,
        action: "RECOMMENDATION_APPROVED",
        entityType: "RECOMMENDATION",
        entityId: id,
        beforeState: { status: current.status, version: current.version },
        afterState: {
          status: saved.status,
          version: saved.version,
          candidate_id: candidate.id,
        },
        reason: input.reason,
      });
      return { recommendation: projectRecommendation(saved), result };
    });
  }

  private async allocationCandidates(
    tx: Prisma.TransactionClient,
    orderId: string,
  ) {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        allocations: {
          where: { status: { not: "CANCELLED" } },
          include: { items: true, task: true },
        },
      },
    });
    if (!order)
      throw apiError(404, "TARGET_NOT_FOUND", "Không tìm thấy Order.");
    const versions: VersionRef[] = [
      { entity_type: "ORDER", entity_id: order.id, version: order.version },
    ];
    for (const allocation of order.allocations)
      if (allocation.task)
        versions.push({
          entity_type: "WAREHOUSE_TASK",
          entity_id: allocation.task.id,
          version: allocation.task.version,
        });
    if (
      order.status !== "CONFIRMED" ||
      order.allocations.some((row) => row.status === "ISSUED")
    )
      return {
        candidates: [],
        versions,
        reasons: [
          { code: "REALLOCATION_AFTER_ISSUE_FORBIDDEN", entity_id: order.id },
        ] as Prisma.InputJsonValue[],
      };
    const warehouses = await tx.warehouse.findMany({
      where: { active: true },
      include: {
        inventories: {
          where: {
            productId: { in: order.items.map((item) => item.productId) },
          },
        },
      },
      orderBy: [{ warehouseCode: "asc" }, { id: "asc" }],
    });
    const workloadRows = await tx.allocation.findMany({
      where: {
        warehouseId: { in: warehouses.map((row) => row.id) },
        task: {
          status: {
            in: ["PENDING", "ASSIGNED", "IN_PROGRESS", "READY", "BLOCKED"],
          },
        },
      },
      select: { warehouseId: true },
    });
    const workloadByWarehouse = new Map<string, number>();
    for (const allocation of workloadRows)
      workloadByWarehouse.set(
        allocation.warehouseId,
        (workloadByWarehouse.get(allocation.warehouseId) ?? 0) + 1,
      );
    const oldInventoryRows = await tx.inventory.findMany({
      where: {
        OR: order.allocations.flatMap((allocation) =>
          allocation.items.map((item) => ({
            warehouseId: allocation.warehouseId,
            productId: order.items.find(
              (orderItem) => orderItem.id === item.orderItemId,
            )!.productId,
          })),
        ),
      },
    });
    versions.push(
      ...oldInventoryRows.map((row) => ({
        entity_type: "INVENTORY",
        entity_id: row.id,
        version: row.version,
      })),
    );
    const current = new Map(
      order.allocations.flatMap((allocation) =>
        allocation.items.map(
          (item) =>
            [
              `${item.orderItemId}:${allocation.warehouseId}`,
              item.quantity,
            ] as const,
        ),
      ),
    );
    const blockedWarehouses = new Set(
      order.allocations
        .filter((allocation) => allocation.task?.status === "BLOCKED")
        .map((allocation) => allocation.warehouseId),
    );
    const ranked = rankAllocationPlans(
      order.items,
      warehouses
        .filter((warehouse) => !blockedWarehouses.has(warehouse.id))
        .map((warehouse) => ({
          id: warehouse.id,
          code: warehouse.warehouseCode,
          workload: workloadByWarehouse.get(warehouse.id) ?? 0,
          available: new Map(
            warehouse.inventories.map((inventory) => {
              const ownHeld = order.allocations
                .filter(
                  (allocation) =>
                    allocation.warehouseId === warehouse.id &&
                    allocation.status === "HELD",
                )
                .flatMap((allocation) => allocation.items)
                .filter(
                  (item) =>
                    order.items.find(
                      (orderItem) => orderItem.id === item.orderItemId,
                    )?.productId === inventory.productId,
                )
                .reduce((sum, item) => sum + item.quantity, 0);
              return [
                inventory.productId,
                inventory.quantity - inventory.reservedQuantity + ownHeld,
              ] as const;
            }),
          ),
        })),
      current,
    );
    for (const warehouse of warehouses)
      for (const inv of warehouse.inventories)
        versions.push({
          entity_type: "INVENTORY",
          entity_id: inv.id,
          version: inv.version,
        });
    const drafts: CandidateDraft[] = ranked.map((candidate) => ({
      hard: [
        {
          code: "FULL_COVERAGE",
          passed: true,
          detail: "active warehouses and net availability",
        },
      ],
      components: candidate.components,
      signature: candidate.signature,
      proposed: {
        type: "ALLOCATION_REPLACEMENT",
        order_id: order.id,
        source_allocation_ids: order.allocations.map((row) => row.id).sort(),
        lines: candidate.lines,
      },
    }));
    const reasons: Prisma.InputJsonValue[] = drafts.length
      ? []
      : [{ code: "INSUFFICIENT_AVAILABLE_QUANTITY", entity_id: order.id }];
    return {
      candidates: drafts,
      versions: this.uniqueVersions(versions),
      reasons,
    };
  }

  private async tripCandidates(
    tx: Prisma.TransactionClient,
    tripId: string,
    requestedStart?: Date,
    requestedEnd?: Date,
    destinationTripId?: string,
  ) {
    const trip = await tx.trip.findUnique({
      where: { id: tripId },
      include: TRIP_INCLUDE,
    });
    if (!trip) throw apiError(404, "TARGET_NOT_FOUND", "Không tìm thấy Trip.");
    const versions: VersionRef[] = [
      { entity_type: "TRIP", entity_id: trip.id, version: trip.version },
    ];
    if (
      !(["DRAFT", "READY"] as string[]).includes(trip.status) ||
      trip.startedAt
    )
      return {
        candidates: [],
        versions,
        reasons: [
          { code: "TRIP_ALREADY_DEPARTED", entity_id: trip.id },
        ] as Prisma.InputJsonValue[],
      };
    if (destinationTripId) {
      const destination = await tx.trip.findUnique({
        where: { id: destinationTripId },
        include: TRIP_INCLUDE,
      });
      if (
        !destination ||
        destination.id === trip.id ||
        destination.warehouseId !== trip.warehouseId ||
        !(["DRAFT", "READY"] as string[]).includes(destination.status) ||
        destination.startedAt
      )
        return {
          candidates: [],
          versions,
          reasons: [
            { code: "TRIP_DESTINATION_INVALID", entity_id: destinationTripId },
          ] as Prisma.InputJsonValue[],
        };
      versions.push({
        entity_type: "TRIP",
        entity_id: destination.id,
        version: destination.version,
      });
      let combinedPayload = 0n;
      for (const membership of [
        ...trip.allocations,
        ...destination.allocations,
      ])
        for (const item of membership.allocation.items) {
          const grams = weightGrams(item.orderItem.unitWeightKgSnapshot);
          if (grams === null)
            return {
              candidates: [],
              versions,
              reasons: [
                { code: "WEIGHT_SNAPSHOT_REQUIRED", entity_id: item.id },
              ] as Prisma.InputJsonValue[],
            };
          combinedPayload += grams * BigInt(item.quantity);
        }
      if (combinedPayload > destination.vehicle.maxPayloadGrams)
        return {
          candidates: [],
          versions,
          reasons: [
            {
              code: "VEHICLE_CAPACITY_EXCEEDED",
              entity_id: destination.vehicleId,
            },
          ] as Prisma.InputJsonValue[],
        };
      versions.push({
        entity_type: "VEHICLE",
        entity_id: destination.vehicleId,
        version: destination.vehicle.version,
      });
      const allocationIds = [
        ...new Set(
          [...destination.allocations, ...trip.allocations].map(
            (row) => row.allocationId,
          ),
        ),
      ].sort();
      return {
        candidates: [
          {
            hard: [
              {
                code: "SAME_WAREHOUSE_AND_CAPACITY",
                passed: true,
                detail: "full source cargo transfer",
              },
            ],
            components: {
              vehicle_capacity_slack_grams: (
                destination.vehicle.maxPayloadGrams - combinedPayload
              ).toString(10),
              driver_active_trip_count_in_window: 0,
            },
            signature: `transfer:${trip.id}:${destination.id}:${allocationIds.join(",")}`,
            proposed: {
              type: "TRIP_REASSIGNMENT",
              trip_id: trip.id,
              destination_trip_id: destination.id,
              driver_user_id: destination.driverUserId,
              vehicle_id: destination.vehicleId,
              scheduled_start_at: destination.scheduledStartAt.toISOString(),
              scheduled_end_at: destination.scheduledEndAt.toISOString(),
              allocation_ids: allocationIds,
            },
          },
        ],
        versions: this.uniqueVersions(versions),
        reasons: [],
      };
    }
    const start = requestedStart ?? trip.scheduledStartAt;
    const end = requestedEnd ?? trip.scheduledEndAt;
    let payload = 0n;
    for (const membership of trip.allocations)
      for (const item of membership.allocation.items) {
        const grams = weightGrams(item.orderItem.unitWeightKgSnapshot);
        if (grams === null)
          return {
            candidates: [],
            versions,
            reasons: [
              { code: "WEIGHT_SNAPSHOT_REQUIRED", entity_id: item.id },
            ] as Prisma.InputJsonValue[],
          };
        payload += grams * BigInt(item.quantity);
      }
    const dayStart = new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()),
    );
    const dayEnd = new Date(dayStart.getTime() + 86_400_000);
    const [drivers, vehicles, conflicts, workloads] = await Promise.all([
      tx.user.findMany({
        where: {
          role: "DRIVER",
          active: true,
          OR: [{ driverProfile: null }, { driverProfile: { active: true } }],
        },
        include: { driverProfile: true },
        orderBy: [{ username: "asc" }, { id: "asc" }],
      }),
      tx.vehicle.findMany({
        where: { active: true, maxPayloadGrams: { gte: payload } },
        orderBy: [
          { maxPayloadGrams: "asc" },
          { vehicleCode: "asc" },
          { id: "asc" },
        ],
      }),
      tx.trip.findMany({
        where: {
          id: { not: trip.id },
          status: { in: ["DRAFT", "READY", "IN_TRANSIT"] },
          scheduledStartAt: { lt: end },
          scheduledEndAt: { gt: start },
        },
        select: { driverUserId: true, vehicleId: true },
      }),
      tx.trip.groupBy({
        by: ["driverUserId"],
        where: {
          id: { not: trip.id },
          status: { in: ["DRAFT", "READY", "IN_TRANSIT"] },
          scheduledStartAt: { gte: dayStart, lt: dayEnd },
        },
        _count: true,
      }),
    ]);
    const busyDrivers = new Set(conflicts.map((row) => row.driverUserId));
    const busyVehicles = new Set(conflicts.map((row) => row.vehicleId));
    const workloadByDriver = new Map(
      workloads.map((row) => [row.driverUserId, row._count]),
    );
    const candidates: CandidateDraft[] = [];
    for (const driver of drivers)
      for (const vehicle of vehicles) {
        if (busyDrivers.has(driver.id) || busyVehicles.has(vehicle.id))
          continue;
        const workload = workloadByDriver.get(driver.id) ?? 0;
        const signature = [
          driver.username,
          vehicle.vehicleCode,
          driver.id,
          vehicle.id,
        ].join(":");
        candidates.push({
          hard: [
            {
              code: "CAPACITY_AND_SCHEDULE",
              passed: true,
              detail: "resource pair feasible",
            },
          ],
          components: {
            vehicle_capacity_slack_grams: (
              vehicle.maxPayloadGrams - payload
            ).toString(10),
            driver_active_trip_count_in_window: workload,
            driver_username: driver.username,
            vehicle_code: vehicle.vehicleCode,
          },
          signature,
          proposed: {
            type: "TRIP_REASSIGNMENT",
            trip_id: trip.id,
            driver_user_id: driver.id,
            vehicle_id: vehicle.id,
            scheduled_start_at: start.toISOString(),
            scheduled_end_at: end.toISOString(),
            allocation_ids: trip.allocations
              .map((row) => row.allocationId)
              .sort(),
          },
        });
        versions.push(
          {
            entity_type: "DRIVER_PROFILE",
            entity_id: driver.id,
            version: driver.driverProfile?.version ?? 0,
          },
          {
            entity_type: "VEHICLE",
            entity_id: vehicle.id,
            version: vehicle.version,
          },
        );
      }
    candidates.sort((a, b) =>
      BigInt(String(a.components.vehicle_capacity_slack_grams)) <
      BigInt(String(b.components.vehicle_capacity_slack_grams))
        ? -1
        : BigInt(String(a.components.vehicle_capacity_slack_grams)) >
            BigInt(String(b.components.vehicle_capacity_slack_grams))
          ? 1
          : Number(a.components.driver_active_trip_count_in_window) -
              Number(b.components.driver_active_trip_count_in_window) ||
            a.signature.localeCompare(b.signature),
    );
    return {
      candidates,
      versions: this.uniqueVersions(versions),
      reasons: candidates.length
        ? []
        : ([
            { code: "NO_ACTIVE_RESOURCE_PAIR", entity_id: trip.id },
          ] as Prisma.InputJsonValue[]),
    };
  }

  private async recoveryCandidates(
    tx: Prisma.TransactionClient,
    allocationId: string,
  ) {
    const origin = await tx.allocation.findUnique({
      where: { id: allocationId },
      include: {
        items: {
          include: {
            orderItem: true,
            returnReceiptLines: { include: { receipt: true } },
            deliveryResultLines: true,
          },
        },
        recoveryAllocations: {
          where: { status: { not: "CANCELLED" } },
          include: { items: true },
        },
        warehouse: true,
      },
    });
    if (!origin || origin.status !== "ISSUED")
      throw apiError(
        404,
        "TARGET_NOT_FOUND",
        "Không tìm thấy origin Allocation đã issue.",
      );
    const inventoryRows = await tx.inventory.findMany({
      where: {
        warehouseId: origin.warehouseId,
        productId: { in: origin.items.map((item) => item.orderItem.productId) },
      },
    });
    const inventory = new Map(inventoryRows.map((row) => [row.productId, row]));
    const lines: PlanLine[] = [];
    const receiptIds = new Set<string>();
    for (const item of origin.items) {
      const returned = item.returnReceiptLines.reduce((sum, row) => {
        receiptIds.add(row.receiptId);
        return sum + row.quantity;
      }, 0);
      const used = origin.recoveryAllocations
        .flatMap((row) => row.items)
        .filter((row) => row.orderItemId === item.orderItemId)
        .reduce((sum, row) => sum + row.quantity, 0);
      const quantity = returned - used;
      const inv = inventory.get(item.orderItem.productId);
      if (
        quantity > 0 &&
        inv &&
        inv.quantity - inv.reservedQuantity >= quantity
      )
        lines.push({
          order_item_id: item.orderItemId,
          warehouse_id: origin.warehouseId,
          quantity,
        });
    }
    const versions: VersionRef[] = [
      ...inventoryRows.map((row) => ({
        entity_type: "INVENTORY",
        entity_id: row.id,
        version: row.version,
      })),
      ...origin.items.flatMap((item) =>
        item.returnReceiptLines.map((line) => ({
          entity_type: "RETURN_RECEIPT",
          entity_id: line.receiptId,
          version: line.receipt.version,
        })),
      ),
    ];
    if (lines.length === 0)
      return {
        candidates: [],
        versions: this.uniqueVersions(versions),
        reasons: [
          { code: "NO_CONFIRMED_RETURN_AVAILABLE", entity_id: origin.id },
        ] as Prisma.InputJsonValue[],
      };
    const signature = lines
      .map(
        (line) => `${line.order_item_id}:${line.warehouse_id}:${line.quantity}`,
      )
      .sort()
      .join("|");
    return {
      candidates: [
        {
          hard: [
            {
              code: "CONFIRMED_RETURN_AND_AVAILABILITY",
              passed: true,
              detail: "recovery quantity available",
            },
          ],
          components: {
            warehouse_count: 1,
            changed_allocation_line_count: lines.length,
            minimum_availability_slack_bps: 0,
            open_task_count_at_candidate_warehouses: 0,
          },
          signature,
          proposed: {
            type: "DELIVERY_RECOVERY",
            origin_allocation_id: origin.id,
            returned_receipt_ids: [...receiptIds].sort(),
            lines,
          },
        },
      ],
      versions: this.uniqueVersions(versions),
      reasons: [],
    };
  }

  private async applyAllocationReplacement(
    tx: Prisma.TransactionClient,
    proposed: Record<string, unknown>,
    actorId: string,
    reason: string,
    refs: VersionRef[],
  ) {
    const orderId = String(proposed.order_id);
    const lines = proposed.lines as unknown as PlanLine[];
    await tx.$queryRaw`SELECT id FROM "orders" WHERE id = ${orderId}::uuid FOR UPDATE`;
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        allocations: {
          where: { status: { not: "CANCELLED" } },
          include: { items: { include: { orderItem: true } }, task: true },
        },
      },
    });
    if (!order || order.status !== "CONFIRMED")
      throw apiError(409, "RECOMMENDATION_STALE", "Order không còn hợp lệ.");
    if (order.allocations.some((row) => row.status === "ISSUED"))
      throw apiError(
        409,
        "REALLOCATION_AFTER_ISSUE_FORBIDDEN",
        "Không thay Allocation sau issue.",
      );
    const capturedSources = (
      (proposed.source_allocation_ids as unknown as string[]) ?? []
    )
      .slice()
      .sort();
    const currentSources = order.allocations.map((row) => row.id).sort();
    if (JSON.stringify(capturedSources) !== JSON.stringify(currentSources))
      throw apiError(
        409,
        "RECOMMENDATION_STALE",
        "Kế hoạch Allocation nguồn đã thay đổi.",
      );
    for (const allocation of [...order.allocations].sort((a, b) =>
      a.id.localeCompare(b.id),
    ))
      await tx.$queryRaw`SELECT id FROM "allocations" WHERE id = ${allocation.id}::uuid FOR UPDATE`;
    for (const task of order.allocations
      .flatMap((allocation) => (allocation.task ? [allocation.task] : []))
      .sort((a, b) => a.id.localeCompare(b.id)))
      await tx.$queryRaw`SELECT id FROM "warehouse_tasks" WHERE id=${task.id}::uuid FOR UPDATE`;
    const itemMap = new Map(order.items.map((item) => [item.id, item]));
    const totals = new Map<string, number>();
    for (const line of lines)
      totals.set(
        line.order_item_id,
        (totals.get(line.order_item_id) ?? 0) + line.quantity,
      );
    if (
      order.items.some((item) => totals.get(item.id) !== item.quantity) ||
      lines.some(
        (line) => !itemMap.has(line.order_item_id) || line.quantity <= 0,
      )
    )
      throw apiError(
        409,
        "RECOMMENDATION_STALE",
        "Candidate không còn full coverage.",
      );
    for (const warehouseId of [
      ...new Set(lines.map((line) => line.warehouse_id)),
    ].sort()) {
      await tx.$queryRaw`SELECT id FROM "warehouses" WHERE id=${warehouseId}::uuid FOR SHARE`;
      const warehouse = await tx.warehouse.findUnique({
        where: { id: warehouseId },
        select: { active: true },
      });
      if (!warehouse?.active)
        throw apiError(
          409,
          "RECOMMENDATION_STALE",
          "Kho đích không còn hoạt động.",
        );
    }
    const inventoryKeys = new Map<
      string,
      { warehouseId: string; productId: string }
    >();
    for (const allocation of order.allocations)
      for (const item of allocation.items)
        inventoryKeys.set(
          `${allocation.warehouseId}:${item.orderItem.productId}`,
          {
            warehouseId: allocation.warehouseId,
            productId: item.orderItem.productId,
          },
        );
    for (const line of lines)
      inventoryKeys.set(
        `${line.warehouse_id}:${itemMap.get(line.order_item_id)!.productId}`,
        {
          warehouseId: line.warehouse_id,
          productId: itemMap.get(line.order_item_id)!.productId,
        },
      );
    for (const key of [...inventoryKeys.values()].sort((a, b) =>
      `${a.warehouseId}:${a.productId}`.localeCompare(
        `${b.warehouseId}:${b.productId}`,
      ),
    ))
      await tx.$queryRaw`SELECT id FROM "inventories" WHERE warehouse_id=${key.warehouseId}::uuid AND product_id=${key.productId}::uuid FOR UPDATE`;
    await this.assertVersions(tx, refs);
    for (const allocation of order.allocations) {
      for (const item of allocation.items)
        await this.adjustReservation(
          tx,
          allocation.warehouseId,
          item.orderItem.productId,
          -item.quantity,
          allocation.id,
          actorId,
          "RELEASE",
          reason,
        );
      if (allocation.task)
        await tx.warehouseTask.update({
          where: { id: allocation.task.id },
          data: {
            status: "CANCELLED",
            cancelledAt: new Date(),
            reason,
            version: { increment: 1 },
          },
        });
      await tx.allocation.update({
        where: { id: allocation.id },
        data: { status: "CANCELLED", cancelledAt: new Date() },
      });
    }
    const generation =
      ((
        await tx.allocation.aggregate({
          where: { orderId },
          _max: { generation: true },
        })
      )._max.generation ?? 0) + 1;
    const createdIds: string[] = [];
    for (const warehouseId of [
      ...new Set(lines.map((line) => line.warehouse_id)),
    ].sort()) {
      const group = lines.filter((line) => line.warehouse_id === warehouseId);
      const allocation = await tx.allocation.create({
        data: {
          orderId,
          warehouseId,
          generation,
          status: "HELD",
          approvedById: actorId,
          items: {
            create: group.map((line) => ({
              orderItemId: line.order_item_id,
              quantity: line.quantity,
            })),
          },
          task: { create: { status: "PENDING" } },
        },
      });
      createdIds.push(allocation.id);
      for (const line of group)
        await this.adjustReservation(
          tx,
          warehouseId,
          itemMap.get(line.order_item_id)!.productId,
          line.quantity,
          allocation.id,
          actorId,
          "RESERVE",
          reason,
        );
    }
    await writeAuditLog(tx, {
      actorId,
      action: "ALLOCATION_PLAN_REPLACED",
      entityType: "ORDER",
      entityId: orderId,
      beforeState: { allocation_ids: order.allocations.map((row) => row.id) },
      afterState: { allocation_ids: createdIds, generation },
      reason,
    });
    const created = await tx.allocation.findMany({
      where: { id: { in: createdIds } },
      include: FULFILLMENT_INCLUDE,
      orderBy: [{ warehouseId: "asc" }],
    });
    return { items: created.map(projectFulfillment) };
  }

  private async applyRecovery(
    tx: Prisma.TransactionClient,
    proposed: Record<string, unknown>,
    actorId: string,
    reason: string,
    refs: VersionRef[],
  ) {
    const originId = String(proposed.origin_allocation_id);
    const lines = proposed.lines as unknown as PlanLine[];
    const preliminary = await tx.allocation.findUnique({
      where: { id: originId },
      select: { orderId: true },
    });
    if (!preliminary)
      throw apiError(
        404,
        "TARGET_NOT_FOUND",
        "Không tìm thấy origin Allocation.",
      );
    await tx.$queryRaw`SELECT id FROM "orders" WHERE id=${preliminary.orderId}::uuid FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "allocations" WHERE id=${originId}::uuid FOR UPDATE`;
    const origin = await tx.allocation.findUnique({
      where: { id: originId },
      include: {
        items: { include: { orderItem: true, returnReceiptLines: true } },
        recoveryAllocations: {
          where: { status: { not: "CANCELLED" } },
          include: { items: true },
        },
      },
    });
    if (!origin || origin.status !== "ISSUED")
      throw apiError(
        409,
        "RECOMMENDATION_STALE",
        "Origin Allocation không còn hợp lệ.",
      );
    await tx.$queryRaw`SELECT id FROM "warehouses" WHERE id=${origin.warehouseId}::uuid FOR SHARE`;
    const warehouse = await tx.warehouse.findUnique({
      where: { id: origin.warehouseId },
      select: { active: true },
    });
    if (!warehouse?.active)
      throw apiError(
        409,
        "RECOMMENDATION_STALE",
        "Kho recovery không còn hoạt động.",
      );
    const originItems = new Map(
      origin.items.map((item) => [item.orderItemId, item]),
    );
    for (const line of lines) {
      const item = originItems.get(line.order_item_id);
      if (!item || line.warehouse_id !== origin.warehouseId)
        throw apiError(
          409,
          "RECOMMENDATION_STALE",
          "Recovery line không hợp lệ.",
        );
      const returned = item.returnReceiptLines.reduce(
        (sum, row) => sum + row.quantity,
        0,
      );
      const used = origin.recoveryAllocations
        .flatMap((row) => row.items)
        .filter((row) => row.orderItemId === item.orderItemId)
        .reduce((sum, row) => sum + row.quantity, 0);
      if (line.quantity > returned - used)
        throw apiError(
          409,
          "RECOMMENDATION_STALE",
          "Recovery vượt confirmed return chưa dùng.",
        );
      await tx.$queryRaw`SELECT id FROM "inventories" WHERE warehouse_id=${origin.warehouseId}::uuid AND product_id=${item.orderItem.productId}::uuid FOR UPDATE`;
    }
    await this.assertVersions(tx, refs);
    const generation =
      ((
        await tx.allocation.aggregate({
          where: { orderId: origin.orderId },
          _max: { generation: true },
        })
      )._max.generation ?? 0) + 1;
    const allocation = await tx.allocation.create({
      data: {
        orderId: origin.orderId,
        warehouseId: origin.warehouseId,
        generation,
        status: "HELD",
        approvedById: actorId,
        originAllocationId: origin.id,
        items: {
          create: lines.map((line) => ({
            orderItemId: line.order_item_id,
            quantity: line.quantity,
          })),
        },
        task: { create: { status: "PENDING" } },
      },
    });
    for (const line of lines)
      await this.adjustReservation(
        tx,
        origin.warehouseId,
        originItems.get(line.order_item_id)!.orderItem.productId,
        line.quantity,
        allocation.id,
        actorId,
        "RESERVE",
        reason,
      );
    await writeAuditLog(tx, {
      actorId,
      action: "RECOVERY_ALLOCATION_CREATED",
      entityType: "ALLOCATION",
      entityId: allocation.id,
      afterState: {
        origin_allocation_id: origin.id,
        lines: lines as unknown as Prisma.InputJsonArray,
      },
      reason,
    });
    const saved = await tx.allocation.findUniqueOrThrow({
      where: { id: allocation.id },
      include: FULFILLMENT_INCLUDE,
    });
    return projectFulfillment(saved);
  }

  private async adjustReservation(
    tx: Prisma.TransactionClient,
    warehouseId: string,
    productId: string,
    delta: number,
    referenceId: string,
    actorId: string,
    movementType: "RELEASE" | "RESERVE",
    reason: string,
  ) {
    const inventory = await tx.inventory.findUnique({
      where: { warehouseId_productId: { warehouseId, productId } },
    });
    if (
      !inventory ||
      inventory.reservedQuantity + delta < 0 ||
      inventory.quantity - inventory.reservedQuantity < Math.max(delta, 0)
    )
      throw apiError(
        409,
        "INSUFFICIENT_AVAILABLE_QUANTITY",
        "Tồn khả dụng đã thay đổi.",
      );
    const after = inventory.reservedQuantity + delta;
    await tx.inventory.update({
      where: { id: inventory.id },
      data: {
        reservedQuantity: after,
        version: { increment: 1 },
        updatedById: actorId,
      },
    });
    await tx.inventoryMovement.create({
      data: {
        warehouseId,
        productId,
        movementType,
        beforeOnHand: inventory.quantity,
        deltaOnHand: 0,
        afterOnHand: inventory.quantity,
        beforeReserved: inventory.reservedQuantity,
        deltaReserved: delta,
        afterReserved: after,
        referenceType: "ALLOCATION",
        referenceId,
        reason,
        actorId,
      },
    });
  }

  private async assertVersions(
    tx: Prisma.TransactionClient,
    refs: VersionRef[],
  ) {
    for (const ref of refs) {
      let current: number | null = null;
      if (ref.entity_type === "ORDER")
        current =
          (
            await tx.order.findUnique({
              where: { id: ref.entity_id },
              select: { version: true },
            })
          )?.version ?? null;
      else if (ref.entity_type === "INVENTORY")
        current =
          (
            await tx.inventory.findUnique({
              where: { id: ref.entity_id },
              select: { version: true },
            })
          )?.version ?? null;
      else if (ref.entity_type === "WAREHOUSE_TASK")
        current =
          (
            await tx.warehouseTask.findUnique({
              where: { id: ref.entity_id },
              select: { version: true },
            })
          )?.version ?? null;
      else if (ref.entity_type === "TRIP")
        current =
          (
            await tx.trip.findUnique({
              where: { id: ref.entity_id },
              select: { version: true },
            })
          )?.version ?? null;
      else if (ref.entity_type === "VEHICLE")
        current =
          (
            await tx.vehicle.findUnique({
              where: { id: ref.entity_id },
              select: { version: true },
            })
          )?.version ?? null;
      else if (ref.entity_type === "DRIVER_PROFILE")
        current =
          (
            await tx.driverProfile.findUnique({
              where: { userId: ref.entity_id },
              select: { version: true },
            })
          )?.version ?? 0;
      else if (ref.entity_type === "RETURN_RECEIPT")
        current =
          (
            await tx.returnReceipt.findUnique({
              where: { id: ref.entity_id },
              select: { version: true },
            })
          )?.version ?? null;
      if (current !== ref.version)
        throw apiError(
          409,
          "RECOMMENDATION_STALE",
          "Dữ liệu nguồn đã thay đổi.",
          [{ entity_type: ref.entity_type, entity_id: ref.entity_id }],
        );
    }
  }
  private assertDecidable(
    status: string,
    version: number,
    expected: number,
    approve: boolean,
  ) {
    if (version !== expected)
      throw apiError(409, "CONCURRENT_UPDATE", "Recommendation đã thay đổi.");
    if (
      (approve && status !== "READY") ||
      (!approve && status !== "READY" && status !== "NO_FEASIBLE_OPTION")
    )
      throw apiError(
        409,
        "RECOMMENDATION_ALREADY_DECIDED",
        "Recommendation không còn được quyết định.",
      );
  }
  private changedLines(current: Map<string, number>, lines: PlanLine[]) {
    const next = new Map(
      lines.map((line) => [
        `${line.order_item_id}:${line.warehouse_id}`,
        line.quantity,
      ]),
    );
    return (
      new Set([...current.keys(), ...next.keys()]).size -
      [...current.entries()].filter(([key, value]) => next.get(key) === value)
        .length
    );
  }
  private planSignature(warehouseCode: string, lines: PlanLine[]) {
    return lines
      .map((line) => `${warehouseCode}:${line.order_item_id}:${line.quantity}`)
      .sort()
      .join("|");
  }
  private uniqueVersions(refs: VersionRef[]) {
    return [
      ...new Map(
        refs.map((ref) => [`${ref.entity_type}:${ref.entity_id}`, ref]),
      ).values(),
    ].sort((a, b) =>
      `${a.entity_type}:${a.entity_id}`.localeCompare(
        `${b.entity_type}:${b.entity_id}`,
      ),
    );
  }
  private uuid(value: string) {
    return transportUuid(value);
  }
}
