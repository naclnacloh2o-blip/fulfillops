import { Injectable } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service";
import { apiError } from "../auth/api-error";
import { parseIsoInstant } from "../shared/iso-instant";

const MAX_WINDOW_MS = 366 * 24 * 60 * 60 * 1000;

interface MetricRow {
  code: string;
  numerator: string;
  denominator: string;
  value: string | null;
  unit: "count" | "seconds" | "ratio";
  numerator_ids: string[];
  denominator_ids: string[];
}

function dashboardWindow(query: Record<string, unknown>) {
  const from = parseIsoInstant(query.from);
  const to = parseIsoInstant(query.to);
  if (
    !from ||
    !to ||
    from >= to ||
    to.getTime() - from.getTime() > MAX_WINDOW_MS
  ) {
    throw apiError(
      400,
      "INVALID_TIME_WINDOW",
      "Khoảng thời gian phải có múi giờ, từ trước đến và không quá 366 ngày.",
    );
  }
  if (Object.keys(query).some((key) => key !== "from" && key !== "to")) {
    throw apiError(
      400,
      "VALIDATION_ERROR",
      "Truy vấn báo cáo có trường không hợp lệ.",
    );
  }
  return { from, to };
}

@Injectable()
export class DashboardService {
  constructor(private readonly database: DatabaseService) {}

  private metrics({
    from,
    to,
  }: {
    from: Date;
    to: Date;
  }): Promise<MetricRow[]> {
    return this.database.$queryRaw<MetricRow[]>`
      WITH bounds AS (
        SELECT ${from}::timestamptz AS from_at, ${to}::timestamptz AS to_at
      ),
      definitions(position, code, unit, reducer) AS (
        VALUES (1, 'confirmed_order_count', 'count', 'count'),
               (2, 'allocation_lead_time_seconds_avg', 'seconds', 'mean'),
               (3, 'warehouse_task_on_time_rate', 'ratio', 'mean'),
               (4, 'trip_on_time_departure_rate', 'ratio', 'mean'),
               (5, 'first_attempt_full_delivery_rate', 'ratio', 'mean'),
               (6, 'delivery_line_fill_rate', 'ratio', 'mean'),
               (7, 'active_alert_age_seconds_max', 'seconds', 'max'),
               (8, 'deadline_data_completeness_rate', 'ratio', 'mean')
      ),
      first_allocations AS (
        SELECT DISTINCT ON (order_id) id, order_id, approved_at
        FROM allocations
        ORDER BY order_id, approved_at, id
      ),
      first_attempts AS (
        SELECT DISTINCT ON (allocation_id) id, allocation_id, reported_at
        FROM delivery_attempts
        ORDER BY allocation_id, reported_at, sequence, id
      ),
      line_fill AS (
        SELECT ai.id, SUM(drl.delivered_quantity)::numeric / ai.quantity AS fraction
        FROM allocation_items ai
        JOIN delivery_result_lines drl ON drl.allocation_item_id = ai.id
        JOIN delivery_attempts da ON da.id = drl.attempt_id
        CROSS JOIN bounds b
        WHERE da.reported_at < b.to_at
        GROUP BY ai.id, ai.quantity
        HAVING BOOL_OR(da.reported_at >= b.from_at)
      ),
      facts(code, source_id, amount, contributes) AS (
        SELECT 'confirmed_order_count', o.id, 1::numeric, true
        FROM orders o CROSS JOIN bounds b
        WHERE o.confirmed_at >= b.from_at AND o.confirmed_at < b.to_at
        UNION ALL
        SELECT 'allocation_lead_time_seconds_avg', a.id,
               EXTRACT(epoch FROM (a.approved_at - o.confirmed_at)), true
        FROM first_allocations a JOIN orders o ON o.id = a.order_id CROSS JOIN bounds b
        WHERE o.confirmed_at IS NOT NULL AND a.approved_at >= b.from_at AND a.approved_at < b.to_at
        UNION ALL
        SELECT 'warehouse_task_on_time_rate', t.id,
               (t.issued_at <= COALESCE(t.assigned_at, t.created_at) + interval '4 hours')::int,
               t.issued_at <= COALESCE(t.assigned_at, t.created_at) + interval '4 hours'
        FROM warehouse_tasks t CROSS JOIN bounds b
        WHERE t.issued_at >= b.from_at AND t.issued_at < b.to_at
        UNION ALL
        SELECT 'trip_on_time_departure_rate', t.id,
               (t.started_at <= t.scheduled_start_at)::int, t.started_at <= t.scheduled_start_at
        FROM trips t CROSS JOIN bounds b
        WHERE t.started_at >= b.from_at AND t.started_at < b.to_at
        UNION ALL
        SELECT 'first_attempt_full_delivery_rate', a.allocation_id, delivered.full::int, delivered.full
        FROM first_attempts a CROSS JOIN bounds b
        CROSS JOIN LATERAL (
          SELECT NOT EXISTS (
            SELECT 1
            FROM allocation_items ai
            WHERE ai.allocation_id = a.allocation_id AND NOT EXISTS (
              SELECT 1 FROM delivery_result_lines drl
              WHERE drl.attempt_id = a.id AND drl.allocation_item_id = ai.id
                AND drl.outcome = 'FULL' AND drl.delivered_quantity = ai.quantity
            )
          ) AS full
        ) delivered
        WHERE a.reported_at >= b.from_at AND a.reported_at < b.to_at
        UNION ALL
        SELECT 'delivery_line_fill_rate', id, fraction, fraction > 0 FROM line_fill
        UNION ALL
        SELECT 'active_alert_age_seconds_max', a.id, EXTRACT(epoch FROM (b.to_at - a.first_detected_at)), true
        FROM operational_alerts a CROSS JOIN bounds b
        WHERE a.first_detected_at < b.to_at AND (a.resolved_at IS NULL OR a.resolved_at >= b.to_at)
        UNION ALL
        SELECT 'deadline_data_completeness_rate', o.id,
               (o.expected_delivery_at IS NOT NULL)::int, o.expected_delivery_at IS NOT NULL
        FROM orders o CROSS JOIN bounds b
        WHERE o.confirmed_at >= b.from_at AND o.confirmed_at < b.to_at
      ),
      totals AS (
        SELECT d.position, d.code, d.unit, d.reducer,
               COALESCE(CASE WHEN d.reducer = 'max' THEN max(f.amount) ELSE sum(f.amount) END, 0) AS numerator,
               CASE WHEN d.reducer = 'count' THEN 1 ELSE count(f.source_id) END AS denominator,
               COALESCE(array_agg(f.source_id::text ORDER BY f.source_id) FILTER (WHERE f.contributes), ARRAY[]::text[]) AS numerator_ids,
               COALESCE(array_agg(f.source_id::text ORDER BY f.source_id) FILTER (WHERE f.source_id IS NOT NULL), ARRAY[]::text[]) AS denominator_ids
        FROM definitions d LEFT JOIN facts f ON f.code = d.code
        GROUP BY d.position, d.code, d.unit, d.reducer
      )
      SELECT code, trim_scale(round(numerator, 6))::text AS numerator, denominator::text,
             trim_scale(round(CASE
               WHEN reducer IN ('count', 'max') AND denominator > 0 THEN numerator
               ELSE numerator / NULLIF(denominator, 0)
             END, 6))::text AS value,
             unit, numerator_ids, denominator_ids
      FROM totals ORDER BY position`;
  }

  async dashboard(query: Record<string, unknown>) {
    const window = dashboardWindow(query);
    const from = window.from.toISOString();
    const to = window.to.toISOString();
    const params = new URLSearchParams({ from, to }).toString();

    return {
      from,
      to,
      timezone: "UTC",
      generated_at: new Date().toISOString(),
      metrics: (await this.metrics(window)).map(
        ({ code, numerator, denominator, value, unit }) => ({
          code,
          numerator,
          denominator,
          value,
          unit,
          drill_down_url: `/api/control/dashboard/${code}/records?${params}`,
        }),
      ),
    };
  }

  async records(code: string, query: Record<string, unknown>) {
    const window = dashboardWindow(query);
    const row = (await this.metrics(window)).find(
      (metric) => metric.code === code,
    );
    if (!row) throw apiError(404, "METRIC_NOT_FOUND", "Không tìm thấy chỉ số.");
    return {
      code,
      from: window.from.toISOString(),
      to: window.to.toISOString(),
      numerator_ids: row.numerator_ids,
      denominator_ids: row.denominator_ids,
    };
  }
}
