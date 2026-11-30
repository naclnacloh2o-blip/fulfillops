import { randomUUID } from "node:crypto";
import { resolve } from "node:path";

const { config } = require("dotenv");
const { Client } = require("pg");

config({ path: resolve(__dirname, "../../.env"), quiet: true });

const warehouses = [
  {
    code: "kho-hn-01",
    name: "Kho Trung tâm Hà Nội",
    address: "Số 1 Đại Cồ Việt, Hai Bà Trưng, Hà Nội",
    active: true,
  },
  {
    code: "kho-hcm-01",
    name: "Kho Phân phối TP.HCM",
    address: "Quận 1, TP. Hồ Chí Minh",
    active: true,
  },
  {
    code: "kho-cu-01",
    name: "Kho mẫu ngừng hoạt động",
    address: "Địa chỉ hư cấu dùng cho kiểm thử",
    active: false,
  },
] as const;

const products = [
  {
    code: "sp-keyboard-k2",
    name: "Bàn phím cơ Keychron K2",
    unit: "cai",
    price: "1500000",
    weight: "0.800",
    active: true,
  },
  {
    code: "sp-mouse-mx3",
    name: "Chuột không dây Logitech MX Master 3",
    unit: "cai",
    price: "2200000",
    weight: "0.200",
    active: true,
  },
  {
    code: "sp-monitor-24",
    name: "Màn hình mẫu 24 inch",
    unit: "cai",
    price: "3200000",
    weight: "3.500",
    active: true,
  },
  {
    code: "sp-headset-legacy",
    name: "Tai nghe mẫu ngừng hoạt động",
    unit: "cai",
    price: "500000",
    weight: "0.300",
    active: false,
  },
] as const;

async function main(): Promise<void> {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Catalog demo seed is disabled when NODE_ENV=production.");
  }

  const connectionString =
    process.env.DATABASE_URL ??
    "postgresql://fulfillops:fulfillops_local@127.0.0.1:5432/fulfillops";
  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 3000,
  });
  await client.connect();

  try {
    await client.query("BEGIN");
    const insertedWarehouses = new Set<string>();
    const insertedProducts = new Set<string>();

    for (const warehouse of warehouses) {
      const result = await client.query(
        `
          INSERT INTO warehouses (
            id, warehouse_code, name, address, active, created_at, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, NOW(), NOW())
          ON CONFLICT (warehouse_code) DO NOTHING
          RETURNING id
        `,
        [
          randomUUID(),
          warehouse.code,
          warehouse.name,
          warehouse.address,
          warehouse.active,
        ],
      );
      if (result.rowCount === 1) insertedWarehouses.add(warehouse.code);
    }

    for (const product of products) {
      const result = await client.query(
        `
          INSERT INTO products (
            id, product_code, name, unit, current_unit_price_vnd,
            unit_weight_kg, active, created_at, updated_at
          )
          VALUES ($1, $2, $3, $4::product_unit, $5, $6, $7, NOW(), NOW())
          ON CONFLICT (product_code) DO NOTHING
          RETURNING id
        `,
        [
          randomUUID(),
          product.code,
          product.name,
          product.unit,
          product.price,
          product.weight,
          product.active,
        ],
      );
      if (result.rowCount === 1) insertedProducts.add(product.code);
    }

    const warehouseRows = await client.query(
      "SELECT id, warehouse_code FROM warehouses WHERE warehouse_code = ANY($1)",
      [warehouses.map((warehouse) => warehouse.code)],
    );
    const productRows = await client.query(
      "SELECT id, product_code FROM products WHERE product_code = ANY($1)",
      [products.map((product) => product.code)],
    );
    const warehouseIds = new Map(
      warehouseRows.rows.map((row: { id: string; warehouse_code: string }) => [
        row.warehouse_code,
        row.id,
      ]),
    );
    const productIds = new Map(
      productRows.rows.map((row: { id: string; product_code: string }) => [
        row.product_code,
        row.id,
      ]),
    );

    const inventories = [
      ["kho-hn-01", "sp-keyboard-k2", 50],
      ["kho-hn-01", "sp-mouse-mx3", 20],
      ["kho-hn-01", "sp-monitor-24", 10],
      ["kho-hcm-01", "sp-keyboard-k2", 0],
      ["kho-hcm-01", "sp-monitor-24", 3],
    ] as const;

    for (const [warehouseCode, productCode, quantity] of inventories) {
      if (!insertedWarehouses.has(warehouseCode) || !insertedProducts.has(productCode)) continue;
      const warehouseId = warehouseIds.get(warehouseCode);
      const productId = productIds.get(productCode);
      if (!warehouseId || !productId) {
        throw new Error("Could not resolve demo catalog identifiers.");
      }
      await client.query(
        `
          WITH seeded AS (
            INSERT INTO inventories (id, warehouse_id, product_id, quantity, updated_at)
            VALUES ($1, $2, $3, $4, NOW())
            ON CONFLICT (warehouse_id, product_id) DO NOTHING
            RETURNING id, warehouse_id, product_id, quantity
          )
          INSERT INTO inventory_movements (
            id, warehouse_id, product_id, movement_type,
            before_on_hand, delta_on_hand, after_on_hand,
            reference_type, reference_id, reason
          )
          SELECT gen_random_uuid(), warehouse_id, product_id, 'INIT',
                 0, quantity, quantity, 'DEMO_SEED', id, 'Số dư dữ liệu demo'
          FROM seeded
        `,
        [randomUUID(), warehouseId, productId, quantity],
      );
    }

    await client.query("COMMIT");
    console.log(
      "Catalog demo seed completed without replacing existing catalog or inventory data.",
    );
    console.log(
      "On a clean database, kho-hcm-01 + sp-keyboard-k2 is known zero and kho-hcm-01 + sp-mouse-mx3 remains UNKNOWN.",
    );
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error("Catalog demo seed failed:", message);
  process.exitCode = 1;
});
