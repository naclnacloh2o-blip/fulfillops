ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'ADMIN';

BEGIN;

ALTER TABLE users ADD COLUMN version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0);
ALTER TABLE orders ADD COLUMN closed_short_at TIMESTAMPTZ(3);
ALTER TABLE allocations ADD COLUMN retry_no INTEGER CHECK (retry_no IS NULL OR (retry_no BETWEEN 1 AND 10 AND origin_allocation_id IS NOT NULL));
CREATE UNIQUE INDEX allocations_active_retry_idx ON allocations(origin_allocation_id, retry_no)
WHERE retry_no IS NOT NULL AND status <> 'CANCELLED';

CREATE TYPE carrier_shipment_status AS ENUM ('DRAFT', 'HANDED_OVER', 'RESULT_RECORDED', 'CANCELLED');

CREATE TABLE carriers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(30) NOT NULL UNIQUE CHECK (code ~ '^[A-Z0-9_-]{2,30}$'),
  name VARCHAR(200) NOT NULL CHECK (length(trim(name)) > 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  daily_lot_limit INTEGER CHECK (daily_lot_limit BETWEEN 1 AND 10000),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE carrier_shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tracking_code VARCHAR(60) NOT NULL UNIQUE CHECK (tracking_code LIKE 'DEMO-%'),
  allocation_id UUID NOT NULL REFERENCES allocations(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  carrier_id UUID NOT NULL REFERENCES carriers(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  status carrier_shipment_status NOT NULL DEFAULT 'DRAFT',
  handover_due_at TIMESTAMPTZ(3) NOT NULL,
  delivery_note VARCHAR(500),
  handed_over_at TIMESTAMPTZ(3),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK ((status IN ('HANDED_OVER','RESULT_RECORDED')) = (handed_over_at IS NOT NULL))
);
CREATE INDEX carrier_shipments_carrier_id_handover_due_at_status_idx ON carrier_shipments(carrier_id,handover_due_at,status);
CREATE INDEX carrier_shipments_allocation_id_idx ON carrier_shipments(allocation_id);
CREATE UNIQUE INDEX carrier_shipments_one_claim_idx ON carrier_shipments(allocation_id) WHERE status <> 'CANCELLED';

CREATE TABLE carrier_command_replays (
  actor_id UUID NOT NULL,
  command VARCHAR(60) NOT NULL,
  key VARCHAR(100) NOT NULL,
  payload_hash VARCHAR(64) NOT NULL,
  response JSONB NOT NULL,
  PRIMARY KEY(actor_id, command, key)
);

ALTER TABLE delivery_attempts ALTER COLUMN trip_id DROP NOT NULL,
  ADD COLUMN carrier_shipment_id UUID UNIQUE REFERENCES carrier_shipments(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD COLUMN source VARCHAR(30),
  ADD CONSTRAINT delivery_attempts_exactly_one_parent CHECK (
    (trip_id IS NOT NULL AND carrier_shipment_id IS NULL AND source IS NULL) OR
    (trip_id IS NULL AND carrier_shipment_id IS NOT NULL AND source IS NOT DISTINCT FROM 'DEMO_SERVICE')
  );

CREATE OR REPLACE FUNCTION validate_delivery_attempt_membership()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.carrier_shipment_id IS NOT NULL THEN
    IF EXISTS (
      SELECT 1 FROM carrier_shipments cs WHERE cs.id = NEW.carrier_shipment_id
        AND cs.allocation_id = NEW.allocation_id AND cs.status = 'HANDED_OVER'
    ) THEN RETURN NEW; END IF;
  ELSIF EXISTS (
    SELECT 1 FROM trip_allocations ta WHERE ta.trip_id = NEW.trip_id
      AND ta.allocation_id = NEW.allocation_id AND ta.removed_at IS NULL
  ) THEN RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Delivery attempt does not match a shipment or active trip member' USING ERRCODE = '23514';
END;
$$;

ALTER TABLE return_receipts ADD COLUMN delivery_attempt_id UUID REFERENCES delivery_attempts(id) ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX return_receipts_delivery_attempt_id_idx ON return_receipts(delivery_attempt_id);
ALTER TABLE return_receipt_lines ADD COLUMN not_eligible_quantity INTEGER NOT NULL DEFAULT 0 CHECK (not_eligible_quantity >= 0),
  ADD COLUMN condition_reason VARCHAR(500);

ALTER TABLE return_receipt_lines DROP CONSTRAINT return_receipt_lines_quantity_check;
ALTER TABLE return_receipt_lines ADD CONSTRAINT return_lines_quantity_check CHECK (
  quantity >= 0 AND (quantity > 0 OR not_eligible_quantity > 0)
  AND (not_eligible_quantity = 0 OR nullif(trim(condition_reason), '') IS NOT NULL)
);

COMMIT;
