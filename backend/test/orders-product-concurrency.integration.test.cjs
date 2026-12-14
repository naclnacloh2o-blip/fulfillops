const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const { after, test } = require("node:test");
const { Client } = require("pg");

const rawUrl = process.env.AUTH_TEST_DATABASE_URL;
if (!rawUrl) {
  throw new Error(
    "Đặt AUTH_TEST_DATABASE_URL đến database test PostgreSQL local đã migrate và seed.",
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
serviceUrl.searchParams.set("application_name", "orders-race-service");
process.env.DATABASE_URL = serviceUrl.toString();

const { DatabaseService } = requireBuiltModule("database/database.service");
const { OrdersService } = requireBuiltModule("modules/orders/orders.service");

const database = new DatabaseService();
const ordersService = new OrdersService(database);
const observer = new Client({ connectionString: rawUrl });
const observerConnected = observer.connect();

after(async () => {
  await observerConnected;
  await observer.end();
  await database.$disconnect();
});

async function waitForOrdersServiceToBlockOnProduct() {
  await observerConnected;
  const deadline = Date.now() + 3_000;
  while (Date.now() < deadline) {
    const result = await observer.query(
      `
        SELECT wait_event_type, query
        FROM pg_stat_activity
        WHERE application_name = 'orders-race-service'
          AND wait_event_type = 'Lock'
          AND query LIKE '%FROM "products"%'
      `,
    );
    if (result.rowCount > 0) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error("Orders service không chờ row lock của Product.");
}

async function insertFixture(client, suffix) {
  const productId = randomUUID();
  const productCode = `race_p_${suffix}`;
  await client.query(
    `
      INSERT INTO products (
        id, product_code, name, unit, current_unit_price_vnd,
        active, created_at, updated_at
      ) VALUES ($1, $2, 'Sản phẩm race đơn', 'cai', 1, TRUE, NOW(), NOW())
    `,
    [productId, productCode],
  );
  const user = await client.query(
    "SELECT id FROM users WHERE role = 'COORDINATOR' ORDER BY username LIMIT 1",
  );
  if (user.rowCount !== 1) {
    throw new Error("Database test cần ít nhất một tài khoản COORDINATOR đã seed.");
  }
  return { productId, productCode, userId: user.rows[0].id };
}

async function assertOrderWasNotCreated(client, orderCode) {
  const saved = await client.query(
    "SELECT count(*)::int AS count FROM orders WHERE order_code = $1",
    [orderCode],
  );
  assert.equal(saved.rows[0].count, 0);
}

async function cleanupFixture(client, productId, orderCode) {
  const orders = await client.query(
    "SELECT id FROM orders WHERE order_code = $1",
    [orderCode],
  );
  for (const order of orders.rows) {
    await client.query("DELETE FROM order_items WHERE order_id = $1", [order.id]);
  }
  await client.query("DELETE FROM orders WHERE order_code = $1", [orderCode]);
  await client.query("DELETE FROM products WHERE id = $1", [productId]);
}

test("TC-019: tạo đơn thủ công từ chối Product vừa chuyển inactive khi đang chờ row lock", async () => {
  const blocker = new Client({ connectionString: rawUrl });
  await blocker.connect();
  const suffix = randomUUID().replaceAll("-", "");
  const orderCode = `race_manual_${suffix}`;
  const { productId, userId } = await insertFixture(blocker, suffix);
  try {
    await blocker.query("BEGIN");
    await blocker.query(
      "UPDATE products SET active = FALSE, updated_at = NOW() WHERE id = $1",
      [productId],
    );

    const createAttempt = ordersService.createOrder(userId, {
      order_code: orderCode,
      recipient_name: "Khách race test",
      delivery_address: "Địa chỉ race test",
      items: [{ product_id: productId, quantity: 1 }],
    });
    await waitForOrdersServiceToBlockOnProduct();
    await blocker.query("COMMIT");

    await assert.rejects(
      createAttempt,
      (error) =>
        error.getStatus() === 422 &&
        error.getResponse().code === "PRODUCT_INACTIVE",
    );
    await assertOrderWasNotCreated(blocker, orderCode);
  } finally {
    await blocker.query("ROLLBACK");
    await cleanupFixture(blocker, productId, orderCode);
    await blocker.end();
  }
});

test("TC-028: nhập CSV từ chối Product vừa chuyển inactive khi đang chờ row lock", async () => {
  const blocker = new Client({ connectionString: rawUrl });
  await blocker.connect();
  const suffix = randomUUID().replaceAll("-", "");
  const orderCode = `race_csv_${suffix}`;
  const { productId, productCode, userId } = await insertFixture(blocker, suffix);
  try {
    await blocker.query("BEGIN");
    await blocker.query(
      "UPDATE products SET active = FALSE, updated_at = NOW() WHERE id = $1",
      [productId],
    );

    const csv = Buffer.from(
      "order_code,recipient_name,delivery_address,product_code,quantity\n" +
        `${orderCode},Khach race test,Dia chi race test,${productCode},1\n`,
      "utf8",
    );
    const importAttempt = ordersService.importCsvOrders(userId, csv);
    await waitForOrdersServiceToBlockOnProduct();
    await blocker.query("COMMIT");

    await assert.rejects(
      importAttempt,
      (error) => {
        const response = error.getResponse();
        return (
          error.getStatus() === 422 &&
          response.code === "CSV_VALIDATION_FAILED" &&
          response.details.some(
            (detail) => detail.reason === "PRODUCT_INACTIVE",
          )
        );
      },
    );
    await assertOrderWasNotCreated(blocker, orderCode);
  } finally {
    await blocker.query("ROLLBACK");
    await cleanupFixture(blocker, productId, orderCode);
    await blocker.end();
  }
});
