BEGIN;

CREATE TYPE trip_status AS ENUM ('DRAFT', 'READY', 'IN_TRANSIT', 'COMPLETED', 'CANCELLED');
CREATE TYPE delivery_outcome AS ENUM ('FULL', 'PARTIAL', 'FAILED');

CREATE TABLE driver_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  license_number VARCHAR(100), active BOOLEAN NOT NULL DEFAULT TRUE, version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE vehicles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), vehicle_code VARCHAR(50) NOT NULL UNIQUE, plate_number VARCHAR(30) NOT NULL UNIQUE,
  max_payload_grams BIGINT NOT NULL CHECK (max_payload_grams > 0), active BOOLEAN NOT NULL DEFAULT TRUE,
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0), created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE trips (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), trip_code VARCHAR(50) NOT NULL UNIQUE,
  warehouse_id UUID NOT NULL REFERENCES warehouses(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  driver_user_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  scheduled_start_at TIMESTAMPTZ(3) NOT NULL, scheduled_end_at TIMESTAMPTZ(3) NOT NULL,
  status trip_status NOT NULL DEFAULT 'DRAFT', version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  updated_by UUID REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  started_at TIMESTAMPTZ(3), completed_at TIMESTAMPTZ(3), cancelled_at TIMESTAMPTZ(3), cancel_reason VARCHAR(500),
  created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT trips_valid_interval CHECK (scheduled_start_at < scheduled_end_at)
);
CREATE TABLE trip_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  allocation_id UUID NOT NULL REFERENCES allocations(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  added_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  added_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  removed_at TIMESTAMPTZ(3), removed_by UUID REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  remove_reason VARCHAR(500)
);
CREATE TABLE delivery_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  allocation_id UUID NOT NULL REFERENCES allocations(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  idempotency_key VARCHAR(100) NOT NULL, payload_hash VARCHAR(64) NOT NULL, sequence INTEGER NOT NULL CHECK (sequence > 0),
  reported_by UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  reported_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT delivery_attempts_trip_key UNIQUE (trip_id, idempotency_key),
  CONSTRAINT delivery_attempts_trip_sequence_key UNIQUE (trip_id, sequence)
);
CREATE TABLE delivery_result_lines (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(), attempt_id UUID NOT NULL REFERENCES delivery_attempts(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  allocation_item_id UUID NOT NULL REFERENCES allocation_items(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  outcome delivery_outcome NOT NULL, delivered_quantity INTEGER NOT NULL CHECK (delivered_quantity >= 0),
  reason VARCHAR(500), created_at TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT delivery_result_lines_attempt_item_key UNIQUE (attempt_id, allocation_item_id)
);

CREATE INDEX trips_driver_status_start_idx ON trips(driver_user_id, status, scheduled_start_at);
CREATE INDEX trips_vehicle_status_start_idx ON trips(vehicle_id, status, scheduled_start_at);
CREATE INDEX trips_warehouse_status_start_idx ON trips(warehouse_id, status, scheduled_start_at);
CREATE INDEX trip_allocations_allocation_removed_idx ON trip_allocations(allocation_id, removed_at);
CREATE INDEX trip_allocations_trip_allocation_idx ON trip_allocations(trip_id, allocation_id);
CREATE UNIQUE INDEX trip_allocations_one_active_per_allocation_idx ON trip_allocations(allocation_id) WHERE removed_at IS NULL;
CREATE INDEX delivery_attempts_allocation_reported_idx ON delivery_attempts(allocation_id, reported_at);
CREATE INDEX delivery_result_lines_item_created_idx ON delivery_result_lines(allocation_item_id, created_at);

CREATE FUNCTION validate_delivery_attempt_membership()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM trip_allocations ta
    WHERE ta.trip_id = NEW.trip_id AND ta.allocation_id = NEW.allocation_id AND ta.removed_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Delivery attempt allocation is not an active trip member' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER delivery_attempt_membership_guard BEFORE INSERT ON delivery_attempts
FOR EACH ROW EXECUTE FUNCTION validate_delivery_attempt_membership();

CREATE FUNCTION validate_delivery_result_lineage()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM delivery_attempts da
    JOIN allocation_items ai ON ai.allocation_id = da.allocation_id
    WHERE da.id = NEW.attempt_id AND ai.id = NEW.allocation_item_id
  ) THEN
    RAISE EXCEPTION 'Delivery result line does not belong to attempt allocation' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER delivery_result_lineage_guard BEFORE INSERT ON delivery_result_lines
FOR EACH ROW EXECUTE FUNCTION validate_delivery_result_lineage();

CREATE TRIGGER delivery_attempts_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON delivery_attempts
FOR EACH STATEMENT EXECUTE FUNCTION reject_fulfillops_history_mutation();
CREATE TRIGGER delivery_result_lines_append_only BEFORE UPDATE OR DELETE OR TRUNCATE ON delivery_result_lines
FOR EACH STATEMENT EXECUTE FUNCTION reject_fulfillops_history_mutation();

COMMIT;
