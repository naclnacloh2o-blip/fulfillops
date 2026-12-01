BEGIN;

ALTER TABLE allocations
  ADD COLUMN recall_requested_at TIMESTAMPTZ(3),
  ADD COLUMN recall_completed_at TIMESTAMPTZ(3),
  ADD CONSTRAINT allocations_recall_status_check CHECK (
    (recall_requested_at IS NULL AND recall_completed_at IS NULL)
    OR (recall_requested_at IS NOT NULL AND status = 'ISSUED'
      AND (recall_completed_at IS NULL OR recall_completed_at >= recall_requested_at))
  );

ALTER TABLE return_receipts
  ADD COLUMN pre_handover_recall BOOLEAN NOT NULL DEFAULT FALSE,
  ADD CONSTRAINT return_receipts_recall_source_check
    CHECK (NOT pre_handover_recall OR delivery_attempt_id IS NULL);

ALTER TABLE return_receipt_lines
  ADD COLUMN missing_quantity INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN evidence VARCHAR(500),
  DROP CONSTRAINT return_lines_quantity_check;

ALTER TABLE return_receipt_lines ADD CONSTRAINT return_lines_quantity_check CHECK (
  quantity >= 0 AND missing_quantity >= 0
  AND (quantity > 0 OR not_eligible_quantity > 0 OR missing_quantity > 0)
  AND ((not_eligible_quantity = 0 AND missing_quantity = 0)
    OR nullif(trim(condition_reason), '') IS NOT NULL)
  AND (missing_quantity = 0 OR nullif(trim(evidence), '') IS NOT NULL)
);

COMMIT;
