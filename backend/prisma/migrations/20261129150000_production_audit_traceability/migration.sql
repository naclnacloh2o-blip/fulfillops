-- Additive production-readiness migration:
-- Adds audit trail (audit_logs), immutable stock ledger (inventory_movements),
-- lineage/actor/optimistic-lock fields, and query-aligned production indexes.
-- Does not delete or rewrite existing business records.

CREATE TYPE "order_source" AS ENUM ('MANUAL', 'CSV_IMPORT');
CREATE TYPE "inventory_movement_type" AS ENUM ('INIT', 'ADJUST', 'RESERVE', 'RELEASE', 'DEDUCT');

-- 1. Users: full_name, optional warehouse assignment (for Sprint 2 staff scoping), last_login_at
ALTER TABLE "users"
  ADD COLUMN "full_name" VARCHAR(200),
  ADD COLUMN "warehouse_id" UUID,
  ADD COLUMN "last_login_at" TIMESTAMPTZ(3);

ALTER TABLE "users"
  ADD CONSTRAINT "users_warehouse_id_fkey"
  FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "users_warehouse_id_idx" ON "users"("warehouse_id");

-- 2. Sessions: security observability metadata
ALTER TABLE "sessions"
  ADD COLUMN "ip_address" VARCHAR(64),
  ADD COLUMN "user_agent" VARCHAR(500),
  ADD COLUMN "last_used_at" TIMESTAMPTZ(3);

-- 3. Inventories: reserved_quantity (Sprint 2 ready), optimistic lock version, updated_by, created_at
ALTER TABLE "inventories"
  ADD COLUMN "reserved_quantity" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "updated_by" UUID,
  ADD COLUMN "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "inventories"
  ADD CONSTRAINT "inventories_reserved_range_check"
    CHECK ("reserved_quantity" >= 0 AND "reserved_quantity" <= "quantity"),
  ADD CONSTRAINT "inventories_version_positive_check"
    CHECK ("version" >= 1),
  ADD CONSTRAINT "inventories_updated_by_fkey"
    FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "inventories_updated_by_idx" ON "inventories"("updated_by");

-- 4. Orders: lineage, actor audit columns, cancel reason, SLA/contact metadata, denormalized summary & version
ALTER TABLE "orders"
  ADD COLUMN "recipient_phone" VARCHAR(30),
  ADD COLUMN "expected_delivery_at" TIMESTAMPTZ(3),
  ADD COLUMN "source" "order_source" NOT NULL DEFAULT 'MANUAL',
  ADD COLUMN "import_batch_id" UUID,
  ADD COLUMN "item_type_count" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "order_total_vnd" DECIMAL(38,0) NOT NULL DEFAULT 0,
  ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "updated_by" UUID,
  ADD COLUMN "confirmed_by" UUID,
  ADD COLUMN "cancelled_by" UUID,
  ADD COLUMN "cancel_reason" VARCHAR(500);

-- Backfill denormalized counts/totals for any pre-existing orders safely
UPDATE "orders" o
SET
  "item_type_count" = sub.cnt,
  "order_total_vnd" = sub.total_vnd
FROM (
  SELECT
    "order_id",
    COUNT(*)::INTEGER AS cnt,
    COALESCE(SUM("unit_price_vnd_snapshot"::NUMERIC * "quantity"::NUMERIC), 0) AS total_vnd
  FROM "order_items"
  GROUP BY "order_id"
) sub
WHERE o."id" = sub."order_id";

ALTER TABLE "orders"
  ADD CONSTRAINT "orders_item_type_count_nonnegative_check"
    CHECK ("item_type_count" >= 0),
  ADD CONSTRAINT "orders_total_vnd_nonnegative_check"
    CHECK ("order_total_vnd" >= 0),
  ADD CONSTRAINT "orders_version_positive_check"
    CHECK ("version" >= 1),
  ADD CONSTRAINT "orders_updated_by_fkey"
    FOREIGN KEY ("updated_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "orders_confirmed_by_fkey"
    FOREIGN KEY ("confirmed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "orders_cancelled_by_fkey"
    FOREIGN KEY ("cancelled_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "orders_created_at_desc_id_asc_idx" ON "orders"("created_at" DESC, "id" ASC);
CREATE INDEX "orders_import_batch_id_idx" ON "orders"("import_batch_id");
CREATE INDEX "orders_expected_delivery_at_idx" ON "orders"("expected_delivery_at");

-- 5. Order items: audit timestamps (PK id preserved across PATCH updates)
ALTER TABLE "order_items"
  ADD COLUMN "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- 6. Immutable Inventory Movement Ledger (BP-001, BR-005, BR-012)
CREATE TABLE "inventory_movements" (
    "id" UUID NOT NULL,
    "warehouse_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "movement_type" "inventory_movement_type" NOT NULL,
    "before_on_hand" INTEGER NOT NULL,
    "delta_on_hand" INTEGER NOT NULL,
    "after_on_hand" INTEGER NOT NULL,
    "before_reserved" INTEGER NOT NULL DEFAULT 0,
    "delta_reserved" INTEGER NOT NULL DEFAULT 0,
    "after_reserved" INTEGER NOT NULL DEFAULT 0,
    "reference_type" VARCHAR(50),
    "reference_id" UUID,
    "reason" VARCHAR(500),
    "actor_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inventory_movements_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "inv_movements_on_hand_math_check"
      CHECK ("before_on_hand" >= 0 AND "after_on_hand" >= 0 AND "after_on_hand" = "before_on_hand" + "delta_on_hand"),
    CONSTRAINT "inv_movements_reserved_math_check"
      CHECK ("before_reserved" >= 0 AND "after_reserved" >= 0 AND "after_reserved" = "before_reserved" + "delta_reserved")
);

CREATE INDEX "inv_movements_wh_prod_created_idx"
  ON "inventory_movements"("warehouse_id", "product_id", "created_at" DESC);
CREATE INDEX "inv_movements_actor_created_idx"
  ON "inventory_movements"("actor_id", "created_at" DESC);
CREATE INDEX "inv_movements_reference_idx"
  ON "inventory_movements"("reference_type", "reference_id");

ALTER TABLE "inventory_movements"
  ADD CONSTRAINT "inventory_movements_warehouse_id_fkey"
    FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "inventory_movements_product_id_fkey"
    FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "inventory_movements_actor_id_fkey"
    FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 7. General Business Audit Log (BO-04, BR-012)
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL,
    "actor_id" UUID,
    "action" VARCHAR(80) NOT NULL,
    "entity_type" VARCHAR(50) NOT NULL,
    "entity_id" UUID NOT NULL,
    "before_state" JSONB,
    "after_state" JSONB,
    "reason" VARCHAR(500),
    "request_id" VARCHAR(100),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "audit_logs_action_not_blank_check" CHECK (char_length(btrim("action")) > 0),
    CONSTRAINT "audit_logs_entity_type_not_blank_check" CHECK (char_length(btrim("entity_type")) > 0)
);

CREATE INDEX "audit_logs_entity_created_idx"
  ON "audit_logs"("entity_type", "entity_id", "created_at" DESC);
CREATE INDEX "audit_logs_actor_created_idx"
  ON "audit_logs"("actor_id", "created_at" DESC);
CREATE INDEX "audit_logs_action_created_idx"
  ON "audit_logs"("action", "created_at" DESC);

ALTER TABLE "audit_logs"
  ADD CONSTRAINT "audit_logs_actor_id_fkey"
    FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
