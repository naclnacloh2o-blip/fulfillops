import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from "@nestjs/common";
import type { OperationalAlert, Prisma } from "../../generated/prisma/client";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import { writeAuditLog } from "../orders/order-write";
import {
  validateAlertEvaluation,
  validateAlertList,
  validateAlertTransition,
} from "./alerts.validation";

interface AlertCandidate {
  rule_code: string;
  entity_type: string;
  entity_id: string;
  severity: "MEDIUM" | "HIGH" | "CRITICAL";
  evidence: Prisma.JsonValue;
}

interface UpsertResult {
  id: string;
  inserted: boolean;
  version: number;
}

const AUTO_RESOLVE_RULES = [
  "ORDER_ALLOCATION_SHORTAGE",
  "TASK_BLOCKED",
  "TASK_OVERDUE",
  "TRIP_DEPARTURE_OVERDUE",
  "ORDER_DELIVERY_OVERDUE",
  "DELIVERY_FAILED_OR_PARTIAL",
  "TRANSPORT_DATA_MISSING",
] as const;

@Injectable()
export class AlertsService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AlertsService.name);
  private timer?: ReturnType<typeof setInterval>;
  private timerRunning = false;

  constructor(private readonly database: DatabaseService) {}

  onModuleInit(): void {
    const configured = process.env.FULFILLOPS_ALERT_INTERVAL_MS;
    const parsed = configured === undefined ? 60_000 : Number(configured);
    const production = process.env.NODE_ENV === "production";
    const interval =
      Number.isSafeInteger(parsed) && parsed >= 0 ? parsed : 60_000;
    const effectiveInterval = production && interval === 0 ? 60_000 : interval;
    if (effectiveInterval === 0) return;
    this.timer = setInterval(
      () => void this.scheduledEvaluation(),
      effectiveInterval,
    );
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async scheduledEvaluation(): Promise<void> {
    if (this.timerRunning) return;
    this.timerRunning = true;
    try {
      await this.evaluate({}, null);
    } catch (error) {
      const record =
        error && typeof error === "object"
          ? (error as { name?: unknown; code?: unknown })
          : {};
      this.logger.error(
        JSON.stringify({
          event: "alert_evaluation_failed",
          error_name: typeof record.name === "string" ? record.name : "Error",
          error_code: typeof record.code === "string" ? record.code : null,
        }),
      );
    } finally {
      this.timerRunning = false;
    }
  }

  private alert(row: OperationalAlert) {
    return {
      id: row.id,
      rule_code: row.ruleCode,
      entity_type: row.entityType,
      entity_id: row.entityId,
      severity: row.severity,
      status: row.status,
      evidence: row.evidence,
      first_detected_at: row.firstDetectedAt.toISOString(),
      last_detected_at: row.lastDetectedAt.toISOString(),
      acknowledged_by: row.acknowledgedById,
      acknowledged_at: row.acknowledgedAt?.toISOString() ?? null,
      resolved_by: row.resolvedById,
      resolved_at: row.resolvedAt?.toISOString() ?? null,
      resolution_reason: row.resolutionReason,
      previous_occurrence_id: row.previousOccurrenceId,
      version: row.version,
    };
  }

  private async candidates(
    tx: Prisma.TransactionClient,
    instant: Date,
  ): Promise<AlertCandidate[]> {
    return tx.$queryRaw<AlertCandidate[]>`
      WITH delivered AS (
        SELECT ai.id AS allocation_item_id, COALESCE(SUM(drl.delivered_quantity), 0)::int AS delivered_quantity
        FROM allocation_items ai
        LEFT JOIN delivery_result_lines drl ON drl.allocation_item_id = ai.id
        GROUP BY ai.id
      ),
      reconciled AS (
        SELECT ai.id AS allocation_item_id,
          COALESCE(SUM(rrl.quantity + rrl.not_eligible_quantity), 0)::int AS reconciled_quantity
        FROM allocation_items ai
        LEFT JOIN return_receipt_lines rrl ON rrl.allocation_item_id = ai.id
        GROUP BY ai.id
      ),
      order_item_delivered AS (
        SELECT oi.id AS order_item_id, oi.order_id, oi.quantity AS ordered_quantity,
          COALESCE(SUM(drl.delivered_quantity), 0)::int AS delivered_quantity
        FROM order_items oi
        LEFT JOIN allocation_items ai ON ai.order_item_id = oi.id
        LEFT JOIN allocations a ON a.id = ai.allocation_id AND a.status <> 'CANCELLED'
        LEFT JOIN delivery_result_lines drl ON drl.allocation_item_id = ai.id AND a.id IS NOT NULL
        GROUP BY oi.id, oi.order_id, oi.quantity
      ),
      order_outstanding AS (
        SELECT order_id,
          COUNT(*) FILTER (WHERE ordered_quantity > delivered_quantity)::int AS outstanding_line_count
        FROM order_item_delivered
        GROUP BY order_id
      ),
      latest_results AS (
        SELECT DISTINCT ON (drl.allocation_item_id)
          drl.allocation_item_id, drl.outcome, drl.reason, da.reported_at
        FROM delivery_result_lines drl
        JOIN delivery_attempts da ON da.id = drl.attempt_id
        ORDER BY drl.allocation_item_id, da.sequence DESC, drl.id DESC
      ),
      shortage_orders AS (
        SELECT o.id, o.version,
          COUNT(*) FILTER (WHERE COALESCE(stock.available, 0) < oi.quantity)::int AS shortage_line_count
        FROM orders o
        JOIN order_items oi ON oi.order_id = o.id
        LEFT JOIN LATERAL (
          SELECT SUM(GREATEST(i.quantity - i.reserved_quantity, 0)) AS available
          FROM inventories i
          JOIN warehouses w ON w.id = i.warehouse_id AND w.active
          WHERE i.product_id = oi.product_id
        ) stock ON true
        WHERE o.status = 'CONFIRMED'
          AND o.closed_short_at IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM allocations a
            WHERE a.order_id = o.id AND a.status IN ('HELD', 'ISSUED')
          )
        GROUP BY o.id, o.version
        HAVING COUNT(*) FILTER (WHERE COALESCE(stock.available, 0) < oi.quantity) > 0
      ),
      completed_allocation_exceptions AS (
        SELECT a.id AS allocation_id, o.id AS order_id,
          cs.id AS carrier_shipment_id, cs.tracking_code::text AS tracking_code, NULL::uuid AS trip_id,
          COUNT(*) FILTER (WHERE ai.quantity > d.delivered_quantity)::int AS remaining_line_count,
          COUNT(*) FILTER (WHERE lr.outcome = 'FAILED')::int AS latest_failed_line_count,
          MAX(lr.reason) FILTER (WHERE lr.outcome = 'FAILED') AS latest_failure_reason,
          COALESCE(SUM(GREATEST(ai.quantity - d.delivered_quantity - r.reconciled_quantity, 0)), 0)::int AS outside_warehouse_quantity
        FROM carrier_shipments cs
        JOIN allocations a ON a.id = cs.allocation_id
        JOIN orders o ON o.id = a.order_id
        JOIN order_outstanding oo ON oo.order_id = o.id
        JOIN allocation_items ai ON ai.allocation_id = a.id
        JOIN delivered d ON d.allocation_item_id = ai.id
        JOIN reconciled r ON r.allocation_item_id = ai.id
        LEFT JOIN latest_results lr ON lr.allocation_item_id = ai.id
        WHERE cs.status = 'RESULT_RECORDED'
          AND a.status <> 'CANCELLED'
          AND o.status = 'CONFIRMED'
          AND o.closed_short_at IS NULL
        GROUP BY a.id, o.id, cs.id, cs.tracking_code, oo.outstanding_line_count
        HAVING (COUNT(*) FILTER (WHERE ai.quantity > d.delivered_quantity) > 0
             OR COUNT(*) FILTER (WHERE lr.outcome = 'FAILED') > 0)
           AND (COALESCE(SUM(GREATEST(ai.quantity - d.delivered_quantity - r.reconciled_quantity, 0)), 0) > 0
             OR oo.outstanding_line_count > 0)
        UNION ALL
        SELECT a.id AS allocation_id, o.id AS order_id,
          NULL::uuid AS carrier_shipment_id, NULL::text AS tracking_code, t.id AS trip_id,
          COUNT(*) FILTER (WHERE ai.quantity > d.delivered_quantity)::int AS remaining_line_count,
          COUNT(*) FILTER (WHERE lr.outcome = 'FAILED')::int AS latest_failed_line_count,
          MAX(lr.reason) FILTER (WHERE lr.outcome = 'FAILED') AS latest_failure_reason,
          COALESCE(SUM(GREATEST(ai.quantity - d.delivered_quantity - r.reconciled_quantity, 0)), 0)::int AS outside_warehouse_quantity
        FROM trips t
        JOIN trip_allocations ta ON ta.trip_id = t.id AND ta.removed_at IS NULL
        JOIN allocations a ON a.id = ta.allocation_id
        JOIN orders o ON o.id = a.order_id
        JOIN order_outstanding oo ON oo.order_id = o.id
        JOIN allocation_items ai ON ai.allocation_id = a.id
        JOIN delivered d ON d.allocation_item_id = ai.id
        JOIN reconciled r ON r.allocation_item_id = ai.id
        LEFT JOIN latest_results lr ON lr.allocation_item_id = ai.id
        WHERE t.status = 'COMPLETED'
          AND a.status <> 'CANCELLED'
          AND o.status = 'CONFIRMED'
          AND o.closed_short_at IS NULL
          AND NOT EXISTS (
            SELECT 1 FROM carrier_shipments cs
            WHERE cs.allocation_id = a.id AND cs.status = 'RESULT_RECORDED'
          )
        GROUP BY a.id, o.id, t.id, oo.outstanding_line_count
        HAVING (COUNT(*) FILTER (WHERE ai.quantity > d.delivered_quantity) > 0
             OR COUNT(*) FILTER (WHERE lr.outcome = 'FAILED') > 0)
           AND (COALESCE(SUM(GREATEST(ai.quantity - d.delivered_quantity - r.reconciled_quantity, 0)), 0) > 0
             OR oo.outstanding_line_count > 0)
      )
      SELECT 'ORDER_ALLOCATION_SHORTAGE'::text AS rule_code, 'ORDER'::text AS entity_type,
             s.id AS entity_id, 'HIGH'::text AS severity,
             jsonb_build_object('order_id', s.id, 'shortage_line_count', s.shortage_line_count, 'order_version', s.version) AS evidence
      FROM shortage_orders s
      UNION ALL
      SELECT 'TASK_BLOCKED', 'WAREHOUSE_TASK', wt.id, 'HIGH',
             jsonb_build_object('task_id', wt.id, 'allocation_id', wt.allocation_id,
               'order_id', a.order_id, 'warehouse_id', a.warehouse_id, 'reason', wt.reason,
               'updated_at', wt.updated_at, 'version', wt.version)
      FROM warehouse_tasks wt
      JOIN allocations a ON a.id = wt.allocation_id
      JOIN orders o ON o.id = a.order_id
      WHERE wt.status = 'BLOCKED'
        AND a.status <> 'CANCELLED'
        AND o.status = 'CONFIRMED'
        AND o.closed_short_at IS NULL
      UNION ALL
      SELECT 'TASK_OVERDUE', 'WAREHOUSE_TASK', wt.id, 'HIGH',
             jsonb_build_object('task_id', wt.id, 'created_at', wt.created_at, 'assigned_at', wt.assigned_at,
               'effective_task_due_at', COALESCE(wt.assigned_at, wt.created_at) + interval '4 hours',
               'status', wt.status, 'assignee_id', wt.assignee_id, 'version', wt.version)
      FROM warehouse_tasks wt
      JOIN allocations a ON a.id = wt.allocation_id
      JOIN orders o ON o.id = a.order_id
      WHERE wt.status NOT IN ('ISSUED', 'CANCELLED')
        AND a.status <> 'CANCELLED'
        AND o.status = 'CONFIRMED'
        AND o.closed_short_at IS NULL
        AND COALESCE(wt.assigned_at, wt.created_at) + interval '4 hours' < ${instant}
      UNION ALL
      SELECT 'TRIP_DEPARTURE_OVERDUE', 'TRIP', t.id, 'HIGH',
             jsonb_build_object('trip_id', t.id, 'driver_user_id', t.driver_user_id, 'vehicle_id', t.vehicle_id,
               'scheduled_start_at', t.scheduled_start_at, 'version', t.version)
      FROM trips t
      WHERE t.status = 'READY' AND t.started_at IS NULL AND t.scheduled_start_at < ${instant}
      UNION ALL
      SELECT 'ORDER_DELIVERY_OVERDUE', 'ORDER', o.id, 'CRITICAL',
             jsonb_build_object('order_id', o.id, 'expected_delivery_at', o.expected_delivery_at,
               'outstanding_line_count', oo.outstanding_line_count,
               'order_version', o.version)
      FROM orders o
      JOIN order_outstanding oo ON oo.order_id = o.id
      WHERE o.status = 'CONFIRMED'
        AND o.closed_short_at IS NULL
        AND o.expected_delivery_at < ${instant}
        AND oo.outstanding_line_count > 0
      UNION ALL
      SELECT 'DELIVERY_FAILED_OR_PARTIAL', 'ALLOCATION', e.allocation_id, 'HIGH',
             jsonb_build_object('carrier_shipment_id', e.carrier_shipment_id, 'tracking_code', e.tracking_code,
               'trip_id', e.trip_id, 'allocation_id', e.allocation_id, 'order_id', e.order_id,
               'remaining_line_count', e.remaining_line_count, 'latest_failed_line_count', e.latest_failed_line_count,
               'latest_failure_reason', e.latest_failure_reason,
               'outside_warehouse_quantity', e.outside_warehouse_quantity)
      FROM completed_allocation_exceptions e
      UNION ALL
      SELECT 'TRANSPORT_DATA_MISSING', 'ALLOCATION', a.id, 'MEDIUM',
             jsonb_build_object('allocation_id', a.id, 'order_id', o.id,
               'missing_delivery_address', true, 'allocation_status', a.status)
      FROM allocations a
      JOIN orders o ON o.id = a.order_id
      JOIN order_outstanding oo ON oo.order_id = o.id
      WHERE o.status = 'CONFIRMED'
        AND o.closed_short_at IS NULL
        AND BTRIM(o.delivery_address) = ''
        AND (
          a.status = 'HELD'
          OR (
            a.status = 'ISSUED'
            AND oo.outstanding_line_count > 0
            AND EXISTS (
              SELECT 1
              FROM allocation_items ai
              JOIN delivered d ON d.allocation_item_id = ai.id
              WHERE ai.allocation_id = a.id AND ai.quantity > d.delivered_quantity
            )
          )
        )
      ORDER BY rule_code, entity_type, entity_id`;
  }

  private async upsertCandidate(
    tx: Prisma.TransactionClient,
    candidate: AlertCandidate,
    instant: Date,
  ): Promise<UpsertResult> {
    const evidence = JSON.stringify(candidate.evidence);
    const rows = await tx.$queryRawUnsafe<UpsertResult[]>(
      `
      INSERT INTO operational_alerts
        (id, rule_code, entity_type, entity_id, severity, status, evidence,
         first_detected_at, last_detected_at, previous_occurrence_id, version, created_at, updated_at)
      VALUES
        (gen_random_uuid(), $1::alert_rule_code, $2::varchar, $3::uuid, $4::alert_severity, 'OPEN', $5::jsonb,
         $6::timestamptz, $6::timestamptz,
         (SELECT id FROM operational_alerts
          WHERE rule_code = $1::alert_rule_code AND entity_type = $2::varchar AND entity_id = $3::uuid
          ORDER BY first_detected_at DESC, id DESC LIMIT 1),
         1, $6::timestamptz, $6::timestamptz)
      ON CONFLICT (rule_code, entity_type, entity_id) WHERE status <> 'RESOLVED'
      DO UPDATE SET
                    severity = CASE WHEN EXCLUDED.last_detected_at >= operational_alerts.last_detected_at THEN EXCLUDED.severity ELSE operational_alerts.severity END,
                    evidence = CASE WHEN EXCLUDED.last_detected_at >= operational_alerts.last_detected_at THEN EXCLUDED.evidence ELSE operational_alerts.evidence END,
                    last_detected_at = GREATEST(operational_alerts.last_detected_at, EXCLUDED.last_detected_at),
                    version = operational_alerts.version + 1,
                    updated_at = GREATEST(operational_alerts.updated_at, EXCLUDED.updated_at)
      RETURNING id, (xmax = 0) AS inserted, version`,
      candidate.rule_code,
      candidate.entity_type,
      candidate.entity_id,
      candidate.severity,
      evidence,
      instant,
    );
    return rows[0];
  }

  async evaluate(raw: unknown, actorId: string | null = null) {
    const { evaluation_instant: instant, custom_instant: customInstant } =
      validateAlertEvaluation(raw);
    if (customInstant && process.env.NODE_ENV === "production") {
      throw apiError(
        400,
        "VALIDATION_ERROR",
        "Không được đặt evaluation_instant trong môi trường production.",
      );
    }
    return this.database.$transaction(async (tx) => {
      const candidates = await this.candidates(tx, instant);
      const detected = new Set(
        candidates.map(
          (row) => `${row.rule_code}:${row.entity_type}:${row.entity_id}`,
        ),
      );
      let opened = 0;
      let refreshed = 0;

      for (const candidate of candidates) {
        const saved = await this.upsertCandidate(tx, candidate, instant);
        if (saved.inserted) {
          opened += 1;
          await writeAuditLog(tx, {
            actorId,
            action: "ALERT_OPENED",
            entityType: "OPERATIONAL_ALERT",
            entityId: saved.id,
            afterState: {
              rule_code: candidate.rule_code,
              entity_type: candidate.entity_type,
              entity_id: candidate.entity_id,
              version: saved.version,
            },
          });
        } else {
          refreshed += 1;
        }
      }

      const active = await tx.operationalAlert.findMany({
        where: {
          status: { not: "RESOLVED" },
          ruleCode: { in: [...AUTO_RESOLVE_RULES] },
        },
      });
      let autoResolved = 0;
      for (const alert of active) {
        if (
          detected.has(
            `${alert.ruleCode}:${alert.entityType}:${alert.entityId}`,
          )
        )
          continue;
        if (alert.lastDetectedAt > instant) continue;
        const updated = await tx.operationalAlert.updateMany({
          where: {
            id: alert.id,
            version: alert.version,
            status: { not: "RESOLVED" },
            lastDetectedAt: { lte: instant },
          },
          data: {
            status: "RESOLVED",
            resolvedById: null,
            resolvedAt: instant,
            resolutionReason: "AUTO_RESOLVED_RULE_NOT_DETECTED",
            version: { increment: 1 },
          },
        });
        if (updated.count === 0) continue;
        autoResolved += 1;
        await writeAuditLog(tx, {
          actorId,
          action: "ALERT_AUTO_RESOLVED",
          entityType: "OPERATIONAL_ALERT",
          entityId: alert.id,
          beforeState: { status: alert.status, version: alert.version },
          afterState: { status: "RESOLVED", version: alert.version + 1 },
          reason: "AUTO_RESOLVED_RULE_NOT_DETECTED",
        });
      }

      return {
        evaluated_at: instant.toISOString(),
        opened_count: opened,
        refreshed_count: refreshed,
        auto_resolved_count: autoResolved,
      };
    });
  }

  async list(raw: Record<string, unknown>) {
    const query = validateAlertList(raw);
    const where: Prisma.OperationalAlertWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.severity ? { severity: query.severity } : {}),
      ...(query.rule_code ? { ruleCode: query.rule_code } : {}),
      ...(query.entity_type ? { entityType: query.entity_type } : {}),
      ...(query.entity_id ? { entityId: query.entity_id } : {}),
    };
    const [total, rows] = await this.database.$transaction([
      this.database.operationalAlert.count({ where }),
      this.database.operationalAlert.findMany({
        where,
        orderBy: [{ lastDetectedAt: "desc" }, { id: "asc" }],
        skip: (query.page - 1) * query.page_size,
        take: query.page_size,
      }),
    ]);
    return {
      items: rows.map((row) => this.alert(row)),
      page: query.page,
      page_size: query.page_size,
      total,
    };
  }

  async transition(id: string, raw: unknown, actorId: string) {
    const input = validateAlertTransition(raw);
    return this.database.$transaction(async (tx) => {
      const current = await tx.operationalAlert.findUnique({ where: { id } });
      if (!current)
        throw apiError(404, "ALERT_NOT_FOUND", "Không tìm thấy cảnh báo.");
      if (current.version !== input.expected_version) {
        throw apiError(
          409,
          "CONCURRENT_UPDATE",
          "Cảnh báo đã thay đổi; hãy tải lại dữ liệu.",
        );
      }
      if (input.action === "ACKNOWLEDGE" && current.status !== "OPEN") {
        throw apiError(
          409,
          "ALERT_STATE_CONFLICT",
          "Chỉ cảnh báo OPEN mới có thể được tiếp nhận.",
        );
      }
      if (input.action === "RESOLVE" && current.status === "RESOLVED") {
        throw apiError(409, "ALERT_STATE_CONFLICT", "Cảnh báo đã được đóng.");
      }

      const now = new Date();
      const updated = await tx.operationalAlert.updateMany({
        where: { id, version: input.expected_version, status: current.status },
        data:
          input.action === "ACKNOWLEDGE"
            ? {
                status: "ACKNOWLEDGED",
                acknowledgedById: actorId,
                acknowledgedAt: now,
                version: { increment: 1 },
              }
            : {
                status: "RESOLVED",
                resolvedById: actorId,
                resolvedAt: now,
                resolutionReason: input.reason,
                version: { increment: 1 },
              },
      });
      if (updated.count !== 1)
        throw apiError(
          409,
          "CONCURRENT_UPDATE",
          "Cảnh báo đã thay đổi; hãy tải lại dữ liệu.",
        );
      const saved = await tx.operationalAlert.findUniqueOrThrow({
        where: { id },
      });
      await writeAuditLog(tx, {
        actorId,
        action:
          input.action === "ACKNOWLEDGE"
            ? "ALERT_ACKNOWLEDGED"
            : "ALERT_RESOLVED",
        entityType: "OPERATIONAL_ALERT",
        entityId: id,
        beforeState: { status: current.status, version: current.version },
        afterState: { status: saved.status, version: saved.version },
        reason: input.reason,
      });
      return this.alert(saved);
    });
  }
}
