-- Initial Sprint 1 data foundation. This migration only creates new types,
-- tables, indexes and constraints; it does not delete or rewrite existing data.

CREATE TYPE "user_role" AS ENUM ('COORDINATOR', 'WAREHOUSE_STAFF', 'DRIVER');
CREATE TYPE "product_unit" AS ENUM ('cai', 'hop', 'thung', 'chai', 'tui', 'goi');
CREATE TYPE "order_status" AS ENUM ('DRAFT', 'CONFIRMED', 'CANCELLED');

CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "username" VARCHAR(50) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "role" "user_role" NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "users_username_normalized_check"
      CHECK (username = lower(btrim(username)) AND char_length(username) BETWEEN 3 AND 50),
    CONSTRAINT "users_password_hash_not_blank_check"
      CHECK (char_length(btrim(password_hash)) > 0)
);

CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" VARCHAR(64) NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "revoked_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "sessions_token_hash_format_check"
      CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    CONSTRAINT "sessions_expiry_after_creation_check"
      CHECK (expires_at > created_at),
    CONSTRAINT "sessions_revocation_after_creation_check"
      CHECK (revoked_at IS NULL OR revoked_at >= created_at)
);

CREATE TABLE "products" (
    "id" UUID NOT NULL,
    "product_code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "unit" "product_unit" NOT NULL,
    "current_unit_price_vnd" BIGINT NOT NULL,
    "unit_weight_kg" DECIMAL(9,3),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "products_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "products_code_normalized_check"
      CHECK (product_code = lower(btrim(product_code)) AND product_code ~ '^[a-z0-9_-]{1,50}$'),
    CONSTRAINT "products_name_trimmed_check"
      CHECK (name = btrim(name) AND char_length(name) BETWEEN 1 AND 200),
    CONSTRAINT "products_price_nonnegative_check"
      CHECK (current_unit_price_vnd >= 0),
    CONSTRAINT "products_weight_range_check"
      CHECK (unit_weight_kg IS NULL OR (unit_weight_kg > 0 AND unit_weight_kg <= 100000.000))
);

CREATE TABLE "warehouses" (
    "id" UUID NOT NULL,
    "warehouse_code" VARCHAR(50) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "address" VARCHAR(500) NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "warehouses_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "warehouses_code_normalized_check"
      CHECK (warehouse_code = lower(btrim(warehouse_code)) AND warehouse_code ~ '^[a-z0-9_-]{1,50}$'),
    CONSTRAINT "warehouses_name_trimmed_check"
      CHECK (name = btrim(name) AND char_length(name) BETWEEN 1 AND 200),
    CONSTRAINT "warehouses_address_trimmed_check"
      CHECK (address = btrim(address) AND char_length(address) BETWEEN 1 AND 500)
);

CREATE TABLE "inventories" (
    "id" UUID NOT NULL,
    "warehouse_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "inventories_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "inventories_quantity_nonnegative_check" CHECK (quantity >= 0)
);

CREATE TABLE "orders" (
    "id" UUID NOT NULL,
    "order_code" VARCHAR(50) NOT NULL,
    "recipient_name" VARCHAR(200) NOT NULL,
    "delivery_address" VARCHAR(500) NOT NULL,
    "status" "order_status" NOT NULL DEFAULT 'DRAFT',
    "created_by" UUID NOT NULL,
    "confirmed_at" TIMESTAMPTZ(3),
    "cancelled_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "orders_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "orders_code_normalized_check"
      CHECK (order_code = lower(btrim(order_code)) AND order_code ~ '^[a-z0-9_-]{1,50}$'),
    CONSTRAINT "orders_recipient_name_trimmed_check"
      CHECK (recipient_name = btrim(recipient_name) AND char_length(recipient_name) BETWEEN 1 AND 200),
    CONSTRAINT "orders_delivery_address_trimmed_check"
      CHECK (delivery_address = btrim(delivery_address) AND char_length(delivery_address) BETWEEN 1 AND 500),
    CONSTRAINT "orders_status_timestamps_check" CHECK (
      (status = 'DRAFT' AND confirmed_at IS NULL AND cancelled_at IS NULL)
      OR (status = 'CONFIRMED' AND confirmed_at IS NOT NULL AND cancelled_at IS NULL)
      OR (status = 'CANCELLED' AND cancelled_at IS NOT NULL)
    ),
    CONSTRAINT "orders_confirmed_after_creation_check"
      CHECK (confirmed_at IS NULL OR confirmed_at >= created_at),
    CONSTRAINT "orders_cancelled_after_creation_check"
      CHECK (cancelled_at IS NULL OR cancelled_at >= created_at)
);

CREATE TABLE "order_items" (
    "id" UUID NOT NULL,
    "order_id" UUID NOT NULL,
    "product_id" UUID NOT NULL,
    "quantity" INTEGER NOT NULL,
    "product_code_snapshot" VARCHAR(50) NOT NULL,
    "product_name_snapshot" VARCHAR(200) NOT NULL,
    "unit_snapshot" "product_unit" NOT NULL,
    "unit_price_vnd_snapshot" BIGINT NOT NULL,
    "unit_weight_kg_snapshot" DECIMAL(9,3),

    CONSTRAINT "order_items_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "order_items_quantity_positive_check" CHECK (quantity > 0),
    CONSTRAINT "order_items_code_snapshot_normalized_check"
      CHECK (product_code_snapshot = lower(btrim(product_code_snapshot)) AND product_code_snapshot ~ '^[a-z0-9_-]{1,50}$'),
    CONSTRAINT "order_items_name_snapshot_trimmed_check"
      CHECK (product_name_snapshot = btrim(product_name_snapshot) AND char_length(product_name_snapshot) BETWEEN 1 AND 200),
    CONSTRAINT "order_items_price_snapshot_nonnegative_check"
      CHECK (unit_price_vnd_snapshot >= 0),
    CONSTRAINT "order_items_weight_snapshot_range_check"
      CHECK (unit_weight_kg_snapshot IS NULL OR (unit_weight_kg_snapshot > 0 AND unit_weight_kg_snapshot <= 100000.000))
);

CREATE UNIQUE INDEX "users_username_key" ON "users"("username");
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");
CREATE UNIQUE INDEX "products_product_code_key" ON "products"("product_code");
CREATE UNIQUE INDEX "warehouses_warehouse_code_key" ON "warehouses"("warehouse_code");
CREATE INDEX "inventories_product_id_idx" ON "inventories"("product_id");
CREATE UNIQUE INDEX "inventories_warehouse_id_product_id_key" ON "inventories"("warehouse_id", "product_id");
CREATE UNIQUE INDEX "orders_order_code_key" ON "orders"("order_code");
CREATE INDEX "orders_created_by_idx" ON "orders"("created_by");
CREATE INDEX "orders_status_created_at_idx" ON "orders"("status", "created_at");
CREATE INDEX "order_items_product_id_idx" ON "order_items"("product_id");
CREATE UNIQUE INDEX "order_items_order_id_product_id_key" ON "order_items"("order_id", "product_id");

ALTER TABLE "sessions"
  ADD CONSTRAINT "sessions_user_id_fkey"
  FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "inventories"
  ADD CONSTRAINT "inventories_warehouse_id_fkey"
  FOREIGN KEY ("warehouse_id") REFERENCES "warehouses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "inventories"
  ADD CONSTRAINT "inventories_product_id_fkey"
  FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "orders"
  ADD CONSTRAINT "orders_created_by_fkey"
  FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order_items"
  ADD CONSTRAINT "order_items_order_id_fkey"
  FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "order_items"
  ADD CONSTRAINT "order_items_product_id_fkey"
  FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
