BEGIN;

ALTER TABLE orders ADD COLUMN closed_short_at TIMESTAMPTZ(3);

ALTER TABLE delivery_attempts
  ALTER COLUMN trip_id DROP NOT NULL,
  ADD COLUMN carrier_shipment_id UUID UNIQUE REFERENCES carrier_shipments(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT delivery_attempts_exactly_one_parent CHECK (
    (trip_id IS NULL) <> (carrier_shipment_id IS NULL)
  );

CREATE OR REPLACE FUNCTION validate_delivery_attempt_membership()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.carrier_shipment_id IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM carrier_shipments cs
      WHERE cs.id = NEW.carrier_shipment_id AND cs.allocation_id = NEW.allocation_id
        AND cs.status = 'HANDED_OVER'
    ) THEN
      RAISE EXCEPTION 'Delivery attempt allocation does not match a handed-over shipment' USING ERRCODE = '23514';
    END IF;
  ELSIF NOT EXISTS (
    SELECT 1 FROM trip_allocations ta
    WHERE ta.trip_id = NEW.trip_id AND ta.allocation_id = NEW.allocation_id AND ta.removed_at IS NULL
  ) THEN
    RAISE EXCEPTION 'Delivery attempt allocation is not an active trip member' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

ALTER TABLE return_receipts ADD COLUMN delivery_attempt_id UUID
  REFERENCES delivery_attempts(id) ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX return_receipts_delivery_attempt_id_idx ON return_receipts(delivery_attempt_id);

CREATE FUNCTION validate_return_receipt_attempt()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.delivery_attempt_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM delivery_attempts da JOIN allocations a ON a.id = da.allocation_id
    WHERE da.id = NEW.delivery_attempt_id AND a.id = NEW.allocation_id AND a.warehouse_id = NEW.warehouse_id
  ) THEN
    RAISE EXCEPTION 'Return receipt does not match the result allocation and its warehouse' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER return_receipt_attempt_guard BEFORE INSERT ON return_receipts
FOR EACH ROW EXECUTE FUNCTION validate_return_receipt_attempt();

ALTER TABLE return_receipt_lines
  ADD COLUMN not_eligible_quantity INTEGER NOT NULL DEFAULT 0 CHECK (not_eligible_quantity >= 0),
  ADD COLUMN condition_reason VARCHAR(500),
  DROP CONSTRAINT return_receipt_lines_quantity_check,
  ADD CONSTRAINT return_receipt_lines_classification_check CHECK (
    quantity >= 0 AND (quantity > 0 OR not_eligible_quantity > 0)
    AND (not_eligible_quantity = 0 OR nullif(btrim(condition_reason), '') IS NOT NULL)
  );

COMMIT;
