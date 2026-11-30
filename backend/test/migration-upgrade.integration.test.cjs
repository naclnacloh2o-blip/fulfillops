const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { readFile } = require("node:fs/promises");
const path = require("node:path");
const { test } = require("node:test");
const { Client } = require("pg");

const url = new URL(process.env.AUTH_TEST_DATABASE_URL ?? "about:blank");
if (!["postgresql:", "postgres:"].includes(url.protocol) ||
    !["127.0.0.1", "localhost"].includes(url.hostname) ||
    !url.pathname.startsWith("/fulfillops_test")) {
  throw new Error("Use a disposable local fulfillops_test database.");
}

const migrations = [
  "20261031190000_sprint_1_foundation",
  "20261129150000_production_audit_traceability",
  "20261130160000_sprint1_reconcile_history",
  "20261130200000_sprint2_warehouse_fulfillment",
  "20261130220000_sprint3_transport",
  "20261201010000_sprint4_control",
].map((folder) => path.join(__dirname, "../prisma/migrations", folder, "migration.sql"));

test("TC-034 TC-047 TC-102: legacy provenance, balance, snapshot and append-only history survive migration", async () => {
  const db = new Client({ connectionString: url.toString() });
  const scope = "tc034_" + randomUUID().replaceAll("-", "");
  await db.connect();
  try {
    await db.query("CREATE SCHEMA " + scope);
    await db.query("SET search_path TO " + scope + ", public");
    await db.query(await readFile(migrations[0], "utf8"));
    const [userId, warehouseId, productId, balanceId, legacyId, lineId, manualId, importedId, batchId] =
      Array.from({ length: 9 }, () => randomUUID());
    await db.query("INSERT INTO users(id,username,password_hash,role,updated_at) VALUES($1,'tester','fixture','COORDINATOR',now())", [userId]);
    await db.query("INSERT INTO warehouses(id,warehouse_code,name,address,updated_at) VALUES($1,'test-warehouse','Kho thử','Địa chỉ',now())", [warehouseId]);
    await db.query("INSERT INTO products(id,product_code,name,unit,current_unit_price_vnd,updated_at) VALUES($1,'test-product','Hàng thử','cai',9223372036854775807,now())", [productId]);
    await db.query("INSERT INTO inventories(id,warehouse_id,product_id,quantity,updated_at) VALUES($1,$2,$3,12,now())", [balanceId, warehouseId, productId]);
    await db.query("INSERT INTO orders(id,order_code,recipient_name,delivery_address,created_by,updated_at) VALUES($1,'legacy-csv','Khách thử','Địa chỉ',$2,now())", [legacyId, userId]);
    await db.query("INSERT INTO order_items(id,order_id,product_id,quantity,product_code_snapshot,product_name_snapshot,unit_snapshot,unit_price_vnd_snapshot) VALUES($1,$2,$3,2,'test-product','Hàng thử','cai',9223372036854775807)", [lineId, legacyId, productId]);
    await db.query(await readFile(migrations[1], "utf8"));
    await db.query("INSERT INTO orders(id,order_code,recipient_name,delivery_address,created_by,updated_at,source,import_batch_id) VALUES($1,'known-manual','Khách thử','Địa chỉ',$3,now(),'MANUAL',null),($2,'known-import','Khách thử','Địa chỉ',$3,now(),'CSV_IMPORT',$4)", [manualId, importedId, userId, batchId]);
    await db.query("INSERT INTO audit_logs(id,actor_id,action,entity_type,entity_id) VALUES(gen_random_uuid(),$1,'ORDER_CREATED','ORDER',$2)", [userId, manualId]);
    await db.query(await readFile(migrations[2], "utf8"));
    const original = (await db.query("SELECT id,quantity,reserved_quantity,version FROM inventories")).rows;
    await db.query(await readFile(migrations[3], "utf8"));
    assert.deepEqual((await db.query("SELECT id,quantity,reserved_quantity,version FROM inventories")).rows, original);
    assert.deepEqual((await db.query("SELECT id FROM allocations")).rows, []);
    assert.deepEqual((await db.query("SELECT id FROM warehouse_tasks")).rows, []);
    for (const migration of migrations.slice(4)) await db.query(await readFile(migration, "utf8"));
    assert.deepEqual((await db.query("SELECT id,quantity,reserved_quantity,version FROM inventories")).rows, original);
    assert.deepEqual((await db.query("SELECT id FROM trips")).rows, []);
    assert.deepEqual((await db.query("SELECT id FROM return_receipts")).rows, []);
    assert.deepEqual((await db.query("SELECT id FROM operational_alerts")).rows, []);
    const rows = (await db.query("SELECT id, source, import_batch_id FROM orders ORDER BY order_code")).rows;
    assert.deepEqual(rows, [
      { id: importedId, source: "CSV_IMPORT", import_batch_id: batchId },
      { id: manualId, source: "MANUAL", import_batch_id: null },
      { id: legacyId, source: null, import_batch_id: null },
    ]);
    const data = (await db.query("SELECT oi.id, o.order_total_vnd, o.item_type_count FROM orders o JOIN order_items oi ON oi.order_id=o.id WHERE o.id=$1", [legacyId])).rows[0];
    assert.deepEqual(data, { id: lineId, order_total_vnd: "18446744073709551614", item_type_count: 1 });
    const ledger = (await db.query("SELECT movement_type,before_on_hand,delta_on_hand,after_on_hand,actor_id,reference_id,reference_type FROM inventory_movements")).rows;
    assert.deepEqual(ledger, [{ movement_type: "INIT", before_on_hand: 0, delta_on_hand: 12, after_on_hand: 12,
      actor_id: null, reference_id: balanceId, reference_type: "OPENING_BALANCE" }]);
    await assert.rejects(db.query("UPDATE inventory_movements SET reason='cannot change'"), { code: "55000" });
    await assert.rejects(db.query("DELETE FROM audit_logs"), { code: "55000" });
  } finally {
    await db.query("ROLLBACK");
    await db.query("RESET search_path");
    await db.query("DROP SCHEMA IF EXISTS " + scope + " CASCADE");
    await db.end();
  }
});
