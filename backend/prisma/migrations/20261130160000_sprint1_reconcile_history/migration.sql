BEGIN;

-- The previous default labeled every pre-existing order MANUAL, including
-- those imported before provenance existed. Preserve only documented sources.
ALTER TABLE orders ALTER COLUMN source DROP DEFAULT, ALTER COLUMN source DROP NOT NULL;

UPDATE orders AS o
SET source = NULL
WHERE o.source = 'MANUAL'
  AND NOT EXISTS (
    SELECT 1
    FROM audit_logs AS a
    WHERE a.entity_type = 'ORDER'
      AND a.entity_id = o.id
      AND a.action = 'ORDER_CREATED'
  );

-- Capture known present balances whose movement history has not started.
-- Rows with movements already have their first known balance in before_on_hand.
LOCK TABLE inventories IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO inventory_movements (
  id, warehouse_id, product_id, movement_type,
  before_on_hand, delta_on_hand, after_on_hand,
  before_reserved, delta_reserved, after_reserved,
  reference_type, reference_id, reason
)
SELECT gen_random_uuid(), i.warehouse_id, i.product_id, 'INIT',
       0, i.quantity, i.quantity, 0, i.reserved_quantity, i.reserved_quantity,
       'OPENING_BALANCE', i.id, 'Số dư tại thời điểm bắt đầu ghi sổ'
FROM inventories AS i
WHERE NOT EXISTS (
  SELECT 1 FROM inventory_movements AS m
  WHERE m.warehouse_id = i.warehouse_id AND m.product_id = i.product_id
);

CREATE FUNCTION reject_fulfillops_history_mutation()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'FulfillOps history is append-only' USING ERRCODE = '55000';
END;
$$;

CREATE TRIGGER inventory_movements_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON inventory_movements
FOR EACH STATEMENT EXECUTE FUNCTION reject_fulfillops_history_mutation();

CREATE TRIGGER audit_logs_append_only
BEFORE UPDATE OR DELETE OR TRUNCATE ON audit_logs
FOR EACH STATEMENT EXECUTE FUNCTION reject_fulfillops_history_mutation();

COMMIT;
