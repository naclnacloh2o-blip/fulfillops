import type { DatabaseService } from "./database.service";

export async function inspectCarrierReadiness(
  db: Pick<DatabaseService, "$queryRaw">,
) {
  const [
    {
      trips,
      unresolvedLines,
      heldRecoveries,
      pendingIssuedRecoveries,
      openTrips,
      unreconciled,
    },
  ] = await db.$queryRaw<
    Array<{
      trips: number;
      unresolvedLines: number;
      heldRecoveries: number;
      pendingIssuedRecoveries: number;
      openTrips: Array<{ id: string; trip_code: string; status: string }>;
      unreconciled: Array<{
        allocation_item_id: string;
        allocation_id: string;
        order_item_id: string;
        quantity: number;
      }>;
    }>
  >`
    WITH legacy_dispatch AS (
      SELECT DISTINCT ta.allocation_id
      FROM trip_allocations ta JOIN trips t ON t.id = ta.trip_id
      WHERE t.started_at IS NOT NULL AND ta.added_at <= t.started_at
        AND (ta.removed_at IS NULL OR ta.removed_at >= t.started_at)
      UNION
      SELECT allocation_id FROM delivery_attempts WHERE trip_id IS NOT NULL
    ), delivered AS (
      SELECT r.allocation_item_id, SUM(r.delivered_quantity) AS quantity
      FROM delivery_result_lines r JOIN delivery_attempts a ON a.id = r.attempt_id
      WHERE a.trip_id IS NOT NULL GROUP BY r.allocation_item_id
    ), returned AS (
      SELECT r.allocation_item_id, SUM(r.quantity) AS quantity
      FROM return_receipt_lines r JOIN return_receipts rr ON rr.id = r.receipt_id
      WHERE rr.status = 'CONFIRMED' GROUP BY r.allocation_item_id
    ), open_trips AS (
      SELECT id, trip_code, status FROM trips WHERE status IN ('DRAFT', 'READY', 'IN_TRANSIT')
    ), unreconciled AS (
      SELECT ai.id AS allocation_item_id, ai.allocation_id, ai.order_item_id,
        ai.quantity - COALESCE(d.quantity, 0) - COALESCE(r.quantity, 0) AS quantity
      FROM allocation_items ai JOIN legacy_dispatch l ON l.allocation_id = ai.allocation_id
      LEFT JOIN delivered d ON d.allocation_item_id = ai.id
      LEFT JOIN returned r ON r.allocation_item_id = ai.id
      WHERE ai.quantity <> COALESCE(d.quantity, 0) + COALESCE(r.quantity, 0)
    )
    SELECT
      (SELECT count(*)::int FROM open_trips) AS trips,
      (SELECT COALESCE(jsonb_agg(t ORDER BY t.trip_code, t.id), '[]'::jsonb) FROM open_trips t) AS "openTrips",
      (SELECT count(*)::int FROM unreconciled) AS "unresolvedLines",
      (SELECT COALESCE(jsonb_agg(u ORDER BY u.allocation_id, u.allocation_item_id), '[]'::jsonb) FROM unreconciled u) AS unreconciled,
      (SELECT count(*)::int FROM allocations a WHERE origin_allocation_id IS NOT NULL AND to_jsonb(a)->>'retry_no' IS NULL
        AND status = 'HELD') AS "heldRecoveries",
      (SELECT count(*)::int FROM allocations a WHERE a.origin_allocation_id IS NOT NULL AND to_jsonb(a)->>'retry_no' IS NULL
        AND a.status = 'ISSUED' AND NOT EXISTS (SELECT 1 FROM legacy_dispatch l WHERE l.allocation_id = a.id)) AS "pendingIssuedRecoveries"
  `;
  return {
    trips,
    unresolvedLines,
    heldRecoveries,
    pendingIssuedRecoveries,
    openTrips,
    unreconciled,
    ready:
      trips + unresolvedLines + heldRecoveries + pendingIssuedRecoveries === 0,
  };
}
