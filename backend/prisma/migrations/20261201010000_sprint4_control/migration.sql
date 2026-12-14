BEGIN;

ALTER TYPE inventory_movement_type ADD VALUE IF NOT EXISTS 'RETURN';
CREATE TYPE alert_rule_code AS ENUM ('ORDER_ALLOCATION_SHORTAGE','TASK_BLOCKED','TASK_OVERDUE','TRIP_DEPARTURE_OVERDUE','ORDER_DELIVERY_OVERDUE','DELIVERY_FAILED_OR_PARTIAL','TRANSPORT_DATA_MISSING');
CREATE TYPE alert_status AS ENUM ('OPEN','ACKNOWLEDGED','RESOLVED');
CREATE TYPE alert_severity AS ENUM ('MEDIUM','HIGH','CRITICAL');
CREATE TYPE recommendation_type AS ENUM ('ALLOCATION_REPLACEMENT','TRIP_REASSIGNMENT','DELIVERY_RECOVERY');
CREATE TYPE recommendation_status AS ENUM ('READY','NO_FEASIBLE_OPTION','APPROVED','REJECTED','STALE');
CREATE TYPE return_receipt_status AS ENUM ('CONFIRMED');

ALTER TABLE allocations ADD COLUMN origin_allocation_id UUID REFERENCES allocations(id) ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX allocations_origin_allocation_idx ON allocations(origin_allocation_id);

CREATE TABLE operational_alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), rule_code alert_rule_code NOT NULL,
  entity_type VARCHAR(50) NOT NULL, entity_id UUID NOT NULL, severity alert_severity NOT NULL,
  status alert_status NOT NULL DEFAULT 'OPEN', evidence JSONB NOT NULL,
  first_detected_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  last_detected_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  acknowledged_by UUID REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  acknowledged_at TIMESTAMPTZ(3), resolved_by UUID REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  resolved_at TIMESTAMPTZ(3), resolution_reason VARCHAR(500),
  previous_occurrence_id UUID REFERENCES operational_alerts(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX operational_alerts_status_severity_last_idx ON operational_alerts(status,severity,last_detected_at DESC);
CREATE INDEX operational_alerts_rule_entity_idx ON operational_alerts(rule_code,entity_type,entity_id);
CREATE UNIQUE INDEX operational_alerts_one_active_rule_entity_idx ON operational_alerts(rule_code,entity_type,entity_id) WHERE status <> 'RESOLVED';
CREATE INDEX operational_alerts_first_detected_idx ON operational_alerts(first_detected_at);
CREATE INDEX operational_alerts_resolved_idx ON operational_alerts(resolved_at);

CREATE TABLE recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), alert_id UUID REFERENCES operational_alerts(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  type recommendation_type NOT NULL, target_id UUID NOT NULL, status recommendation_status NOT NULL,
  input_version_set JSONB NOT NULL, no_feasible_reasons JSONB NOT NULL,
  generated_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  generated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  decided_by UUID REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  decided_at TIMESTAMPTZ(3), decision_reason VARCHAR(500), version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0)
);
CREATE INDEX recommendations_type_target_generated_idx ON recommendations(type,target_id,generated_at DESC);
CREATE INDEX recommendations_status_generated_idx ON recommendations(status,generated_at DESC);

CREATE TABLE recommendation_candidates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), recommendation_id UUID NOT NULL REFERENCES recommendations(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  rank INTEGER NOT NULL CHECK (rank > 0), hard_constraints JSONB NOT NULL, rank_components JSONB NOT NULL,
  canonical_signature TEXT NOT NULL, canonical_signature_hash VARCHAR(64) NOT NULL, proposed_changes JSONB NOT NULL,
  CONSTRAINT recommendation_candidates_rank_key UNIQUE(recommendation_id,rank),
  CONSTRAINT recommendation_candidates_signature_hash_key UNIQUE(recommendation_id,canonical_signature_hash)
);

CREATE TABLE return_receipts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), allocation_id UUID NOT NULL REFERENCES allocations(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  warehouse_id UUID NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  idempotency_key VARCHAR(100) NOT NULL, payload_hash VARCHAR(64) NOT NULL,
  status return_receipt_status NOT NULL DEFAULT 'CONFIRMED', reason VARCHAR(500),
  confirmed_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  confirmed_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  CONSTRAINT return_receipts_warehouse_key UNIQUE(warehouse_id,idempotency_key)
);
CREATE INDEX return_receipts_allocation_confirmed_idx ON return_receipts(allocation_id,confirmed_at);
CREATE TABLE return_receipt_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), receipt_id UUID NOT NULL REFERENCES return_receipts(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  allocation_item_id UUID NOT NULL REFERENCES allocation_items(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  CONSTRAINT return_receipt_lines_receipt_item_key UNIQUE(receipt_id,allocation_item_id)
);
CREATE INDEX return_receipt_lines_item_idx ON return_receipt_lines(allocation_item_id);

CREATE FUNCTION validate_return_receipt_lineage()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM return_receipts rr JOIN allocation_items ai ON ai.allocation_id = rr.allocation_id
    WHERE rr.id = NEW.receipt_id AND ai.id = NEW.allocation_item_id
  ) THEN
    RAISE EXCEPTION 'Return receipt line does not belong to receipt allocation' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER return_receipt_lineage_guard BEFORE INSERT ON return_receipt_lines
FOR EACH ROW EXECUTE FUNCTION validate_return_receipt_lineage();
CREATE TRIGGER return_receipts_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON return_receipts
FOR EACH STATEMENT EXECUTE FUNCTION reject_fulfillops_history_mutation();
CREATE TRIGGER return_receipt_lines_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON return_receipt_lines
FOR EACH STATEMENT EXECUTE FUNCTION reject_fulfillops_history_mutation();

CREATE INDEX warehouse_tasks_issued_at_idx ON warehouse_tasks(issued_at) WHERE issued_at IS NOT NULL;
CREATE INDEX trips_started_at_idx ON trips(started_at) WHERE started_at IS NOT NULL;
CREATE INDEX delivery_attempts_reported_at_idx ON delivery_attempts(reported_at);

COMMIT;
