BEGIN;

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
  CHECK ((status IN ('HANDED_OVER', 'RESULT_RECORDED')) = (handed_over_at IS NOT NULL))
);

CREATE INDEX carrier_shipments_carrier_id_handover_due_at_status_idx
  ON carrier_shipments(carrier_id, handover_due_at, status);
CREATE INDEX carrier_shipments_allocation_id_idx
  ON carrier_shipments(allocation_id);
CREATE UNIQUE INDEX carrier_shipments_one_claim_idx
  ON carrier_shipments(allocation_id) WHERE status <> 'CANCELLED';

CREATE TABLE carrier_command_replays (
  actor_id UUID NOT NULL,
  command VARCHAR(60) NOT NULL,
  key VARCHAR(100) NOT NULL,
  payload_hash VARCHAR(64) NOT NULL,
  response JSONB NOT NULL,
  PRIMARY KEY (actor_id, command, key)
);

COMMIT;
