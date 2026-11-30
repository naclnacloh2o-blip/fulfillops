const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { after, test } = require("node:test");
const { Client } = require("pg");

const rawUrl = process.env.AUTH_TEST_DATABASE_URL;
if (!rawUrl) {
  throw new Error(
    "Đặt AUTH_TEST_DATABASE_URL đến database test PostgreSQL local đã migrate.",
  );
}
const parsedUrl = new URL(rawUrl);
if (
  !["127.0.0.1", "localhost", "::1", "[::1]"].includes(
    parsedUrl.hostname,
  ) ||
  !/^\/fulfillops_(test|db_lane)/.test(parsedUrl.pathname)
) {
  throw new Error(
    "Chỉ chạy trên database test local có tên bắt đầu fulfillops_test hoặc fulfillops_db_lane.",
  );
}

function requireBuiltModule(relativePath) {
  const candidates = [
    path.resolve(__dirname, "../dist/src", `${relativePath}.js`),
    path.resolve(__dirname, "../dist", `${relativePath}.js`),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return require(candidate);
  }
  throw new Error(
    `Không tìm thấy file build cho ${relativePath}. Hãy chạy backend build trước.`,
  );
}

const serviceUrl = new URL(rawUrl);
serviceUrl.searchParams.set("application_name", "inventory-race-service");
process.env.DATABASE_URL = serviceUrl.toString();

const { DatabaseService } = requireBuiltModule("database/database.service");
const { InventoryService } = requireBuiltModule(
  "modules/inventory/inventory.service",
);

const database = new DatabaseService();
const inventoryService = new InventoryService(database);
const observer = new Client({ connectionString: rawUrl });
const observerConnected = observer.connect();

after(async () => {
  await observerConnected;
  await observer.end();
  await database.$disconnect();
});

async function waitForInventoryServiceToBlock(tableName) {
  await observerConnected;
  const deadline = Date.now() + 3_000;
  while (Date.now() < deadline) {
    const result = await observer.query(
      `
        SELECT wait_event_type, query
        FROM pg_stat_activity
        WHERE application_name = 'inventory-race-service'
          AND wait_event_type = 'Lock'
          AND query LIKE $1
      `,
      [`%FROM "${tableName}"%`],
    );
    if (result.rowCount > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error(`Inventory service không chờ row lock của ${tableName}.`);
}

async function insertFixture(client, suffix) {
  const warehouseId = randomUUID();
  const productId = randomUUID();
  await client.query(
    `
      INSERT INTO warehouses (
        id, warehouse_code, name, address, active, created_at, updated_at
      ) VALUES ($1, $2, 'Kho race test', 'Địa chỉ test', TRUE, NOW(), NOW())
    `,
    [warehouseId, `race_wh_${suffix}`],
  );
  await client.query(
    `
      INSERT INTO products (
        id, product_code, name, unit, current_unit_price_vnd,
        active, created_at, updated_at
      ) VALUES ($1, $2, 'Sản phẩm race test', 'cai', 1, TRUE, NOW(), NOW())
    `,
    [productId, `race_product_${suffix}`],
  );
  return { warehouseId, productId };
}

async function cleanupFixture(client, warehouseId, productId) {
  await client.query(
    "DELETE FROM inventories WHERE warehouse_id = $1 AND product_id = $2",
    [warehouseId, productId],
  );
  await client.query("DELETE FROM products WHERE id = $1", [productId]);
  await client.query("DELETE FROM warehouses WHERE id = $1", [warehouseId]);
}

test("TC-015: không ghi tồn nếu Product chuyển inactive trước lúc lấy được row lock", async () => {
  const blocker = new Client({ connectionString: rawUrl });
  await blocker.connect();
  const suffix = randomUUID().replaceAll("-", "");
  const { warehouseId, productId } = await insertFixture(blocker, suffix);
  try {
    await blocker.query("BEGIN");
    await blocker.query(
      "UPDATE products SET active = FALSE, updated_at = NOW() WHERE id = $1",
      [productId],
    );

    const writeAttempt = inventoryService.setInventory(warehouseId, productId, {
      quantity: 7,
    });
    await waitForInventoryServiceToBlock("products");
    await blocker.query("COMMIT");

    await assert.rejects(
      writeAttempt,
      (error) =>
        error.getStatus() === 422 &&
        error.getResponse().code === "PRODUCT_INACTIVE",
    );
    const saved = await blocker.query(
      "SELECT count(*)::int AS count FROM inventories WHERE warehouse_id = $1 AND product_id = $2",
      [warehouseId, productId],
    );
    assert.equal(saved.rows[0].count, 0);
  } finally {
    await blocker.query("ROLLBACK");
    await cleanupFixture(blocker, warehouseId, productId);
    await blocker.end();
  }
});

test("TC-015: không ghi tồn nếu Warehouse chuyển inactive trước lúc lấy được row lock", async () => {
  const blocker = new Client({ connectionString: rawUrl });
  await blocker.connect();
  const suffix = randomUUID().replaceAll("-", "");
  const { warehouseId, productId } = await insertFixture(blocker, suffix);
  try {
    await blocker.query("BEGIN");
    await blocker.query(
      "UPDATE warehouses SET active = FALSE, updated_at = NOW() WHERE id = $1",
      [warehouseId],
    );

    const writeAttempt = inventoryService.setInventory(warehouseId, productId, {
      quantity: 9,
    });
    await waitForInventoryServiceToBlock("warehouses");
    await blocker.query("COMMIT");

    await assert.rejects(
      writeAttempt,
      (error) =>
        error.getStatus() === 422 &&
        error.getResponse().code === "WAREHOUSE_INACTIVE",
    );
    const saved = await blocker.query(
      "SELECT count(*)::int AS count FROM inventories WHERE warehouse_id = $1 AND product_id = $2",
      [warehouseId, productId],
    );
    assert.equal(saved.rows[0].count, 0);
  } finally {
    await blocker.query("ROLLBACK");
    await cleanupFixture(blocker, warehouseId, productId);
    await blocker.end();
  }
});
