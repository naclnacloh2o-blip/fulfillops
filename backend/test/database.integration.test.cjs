const { test, after } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { Client } = require("pg");
const url = process.env.AUTH_TEST_DATABASE_URL;
if (!url)
  throw new Error(
    "Đặt AUTH_TEST_DATABASE_URL đến database test local đã migrate và seed.",
  );
const parsed = new URL(url);
if (
  !["127.0.0.1", "localhost", "::1", "[::1]"].includes(parsed.hostname) ||
  !/^\/fulfillops_(test|db_lane)/.test(parsed.pathname)
) {
  throw new Error(
    "Chỉ chạy trên database test local có tên bắt đầu fulfillops_test hoặc fulfillops_db_lane.",
  );
}
const db = new Client({ connectionString: url });
const connected = db.connect();
after(async () => {
  await connected;
  await db.end();
});

test("migration tạo đủ chín bảng nghiệp vụ, index production và ba tài khoản demo", async () => {
  await connected;
  const result = await db.query(
    "SELECT tablename FROM pg_tables WHERE schemaname='public' AND tablename = ANY($1)",
    [
      [
        "users",
        "sessions",
        "products",
        "warehouses",
        "inventories",
        "orders",
        "order_items",
        "inventory_movements",
        "audit_logs",
      ],
    ],
  );
  assert.equal(result.rowCount, 9);
  const indexes = await db.query(
    "SELECT indexname FROM pg_indexes WHERE schemaname='public' AND indexname = ANY($1)",
    [
      [
        "orders_created_at_desc_id_asc_idx",
        "orders_import_batch_id_idx",
        "inv_movements_wh_prod_created_idx",
        "audit_logs_entity_created_idx",
      ],
    ],
  );
  assert.equal(indexes.rowCount, 4);
  const users = await db.query(
    "SELECT username,role FROM users WHERE username=ANY($1) ORDER BY username",
    [["coordinator01", "warehouse01", "driver01"]],
  );
  assert.deepEqual(users.rows.map((row) => row.role).sort(), [
    "COORDINATOR",
    "DRIVER",
    "WAREHOUSE_STAFF",
  ]);
});

test("constraint chặn giá âm, mã trùng và khóa ngoại sai trong transaction rollback", async () => {
  await connected;
  await db.query("BEGIN");
  try {
    const id = randomUUID();
    const code = `test_${id.replaceAll("-", "")}`;
    await db.query(
      `INSERT INTO products (id,product_code,name,unit,current_unit_price_vnd,active,created_at,updated_at)
      VALUES ($1,$2,'Hang thu nghiem','cai',1,true,now(),now())`,
      [id, code],
    );
    for (const [query, params, expected] of [
      [
        "INSERT INTO products (id,product_code,name,unit,current_unit_price_vnd,active,created_at,updated_at) VALUES ($1,$2,'Hang','cai',-1,true,now(),now())",
        [randomUUID(), `${code}_b`],
        "23514",
      ],
      [
        "INSERT INTO products (id,product_code,name,unit,current_unit_price_vnd,active,created_at,updated_at) VALUES ($1,$2,'Hang','cai',1,true,now(),now())",
        [randomUUID(), code],
        "23505",
      ],
      [
        "INSERT INTO inventories (id,warehouse_id,product_id,quantity,updated_at) VALUES ($1,$2,$3,1,now())",
        [randomUUID(), randomUUID(), id],
        "23503",
      ],
      [
        "INSERT INTO audit_logs (id,action,entity_type,entity_id) VALUES ($1,'   ','ORDER',$2)",
        [randomUUID(), randomUUID()],
        "23514",
      ],
    ]) {
      await db.query("SAVEPOINT check_case");
      try {
        await db.query(query, params);
        assert.fail("Database chấp nhận dữ liệu không hợp lệ");
      } catch (error) {
        assert.equal(error.code, expected);
      } finally {
        await db.query("ROLLBACK TO SAVEPOINT check_case");
      }
    }
  } finally {
    await db.query("ROLLBACK");
  }
});
