const assert = require("node:assert/strict");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const { randomUUID } = require("node:crypto");
const { readdir, readFile } = require("node:fs/promises");
const path = require("node:path");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");
const {
  inspectCarrierReadiness,
} = require("../dist/src/database/carrier-preflight.js");

const { db } = setup(after);
const root = path.join(__dirname, "../prisma/migrations");
const carrierMigration = "20261201160000_carrier_demo";
const recallMigration = "20261201214000_pre_handover_recall";
const SQL = (folder) =>
  readFile(path.join(root, folder, "migration.sql"), "utf8");
const query = (text, values) => db.query(text, values);
const inspect = () =>
  inspectCarrierReadiness({
    $queryRaw: async (parts) => (await query(parts[0])).rows,
  });

test("TC-128–131: preflight có chuyến mở, phần đang đi và phần chưa đối soát, migration giữ lịch sử cũ", async () => {
  const schema = "cutover_" + randomUUID().replaceAll("-", "");
  await query("CREATE SCHEMA " + schema);
  try {
    await query("SET search_path TO " + schema + ", public");
    for (const folder of (await readdir(root))
      .sort()
      .filter((name) => /^\d/.test(name) && name < carrierMigration))
      await query(await SQL(folder));

    const [
      staff,
      driver,
      warehouse,
      product,
      stock,
      order,
      item,
      allocation,
      line,
      vehicle,
      trip,
      attempt,
      result,
      receipt,
    ] = Array.from({ length: 14 }, randomUUID);
    await query(
      "INSERT INTO users (id,username,password_hash,role,updated_at) VALUES ($1,'legacy-co','fixture','COORDINATOR',now()),($2,'legacy-driver','fixture','DRIVER',now())",
      [staff, driver],
    );
    await query(
      "INSERT INTO warehouses (id,warehouse_code,name,address,updated_at) VALUES ($1,'legacy-wh','Kho','Địa chỉ',now())",
      [warehouse],
    );
    await query(
      "INSERT INTO products (id,product_code,name,unit,current_unit_price_vnd,updated_at) VALUES ($1,'legacy-product','Hàng','cai',100,now())",
      [product],
    );
    await query(
      "INSERT INTO inventories (id,warehouse_id,product_id,quantity,reserved_quantity,updated_at) VALUES ($1,$2,$3,12,0,now())",
      [stock, warehouse, product],
    );
    await query(
      "INSERT INTO orders (id,order_code,recipient_name,delivery_address,created_by,updated_at,status,confirmed_at) VALUES ($1,'legacy-order','Khách','Địa chỉ',$2,now(),'CONFIRMED',now())",
      [order, staff],
    );
    await query(
      "INSERT INTO order_items (id,order_id,product_id,quantity,product_code_snapshot,product_name_snapshot,unit_snapshot,unit_price_vnd_snapshot) VALUES ($1,$2,$3,4,'legacy-product','Hàng','cai',100)",
      [item, order, product],
    );
    await query(
      "INSERT INTO allocations (id,order_id,warehouse_id,status,approved_by,issued_at) VALUES ($1,$2,$3,'ISSUED',$4,now())",
      [allocation, order, warehouse, staff],
    );
    await query(
      "INSERT INTO allocation_items (id,allocation_id,order_item_id,quantity) VALUES ($1,$2,$3,4)",
      [line, allocation, item],
    );
    await query(
      "INSERT INTO vehicles (id,vehicle_code,plate_number,max_payload_grams) VALUES ($1,'legacy-van','TEST-LEGACY',1000)",
      [vehicle],
    );
    await query(
      "INSERT INTO trips(id,trip_code,warehouse_id,driver_user_id,vehicle_id,scheduled_start_at,scheduled_end_at,created_by) VALUES ($1,'legacy-trip',$2,$3,$4,now(),now()+interval '1 hour',$5)",
      [trip, warehouse, driver, vehicle, staff],
    );
    await query(
      "INSERT INTO trip_allocations (trip_id,allocation_id,added_by) VALUES ($1,$2,$3)",
      [trip, allocation, staff],
    );
    assert.deepEqual(
      (await inspect()).openTrips.map((r) => r.status),
      ["DRAFT"],
    );
    await query("UPDATE trips SET status='READY' WHERE id=$1", [trip]);
    assert.deepEqual(
      (await inspect()).openTrips.map((r) => r.status),
      ["READY"],
    );
    await query(
      "UPDATE trips SET status='IN_TRANSIT',started_at=now() WHERE id=$1",
      [trip],
    );
    assert.equal((await inspect()).unreconciled[0].quantity, 4);
    await query(
      "INSERT INTO delivery_attempts(id,trip_id,allocation_id,idempotency_key,payload_hash,sequence,reported_by) VALUES ($1,$2,$3,'legacy-result','fixture',1,$4)",
      [attempt, trip, allocation, driver],
    );
    await query(
      "INSERT INTO delivery_result_lines(id,attempt_id,allocation_item_id,outcome,delivered_quantity,reason) VALUES ($1,$2,$3,'PARTIAL',3,'Đối soát cũ')",
      [result, attempt, line],
    );
    await query(
      "UPDATE trips SET status='COMPLETED',completed_at=now() WHERE id=$1",
      [trip],
    );
    const outstanding = await inspect();
    assert.equal(outstanding.trips, 0);
    assert.equal(outstanding.ready, false);
    assert.deepEqual(outstanding.unreconciled, [
      {
        allocation_item_id: line,
        allocation_id: allocation,
        order_item_id: item,
        quantity: 1,
      },
    ]);

    await query(
      "INSERT INTO return_receipts(id,allocation_id,warehouse_id,idempotency_key,payload_hash,status,confirmed_by) VALUES ($1,$2,$3,'legacy-return','fixture','CONFIRMED',$4)",
      [receipt, allocation, warehouse, staff],
    );
    await query(
      "INSERT INTO return_receipt_lines(receipt_id,allocation_item_id,quantity) VALUES ($1,$2,1)",
      [receipt, line],
    );
    assert.equal((await inspect()).ready, true);
    const checkpoint = async () => {
      const checks = [];
      for (const table of [
        "trips",
        "vehicles",
        "inventories",
        "delivery_result_lines",
        "inventory_movements",
        "audit_logs",
      ])
        checks.push(
          (await query("SELECT * FROM " + table + " ORDER BY id")).rows,
        );
      checks.push(
        (
          await query(
            "SELECT id,trip_id,allocation_id,reported_by FROM delivery_attempts",
          )
        ).rows,
      );
      checks.push(
        (
          await query(
            "SELECT id,receipt_id,allocation_item_id,quantity FROM return_receipt_lines",
          )
        ).rows,
      );
      return checks;
    };
    const before = await checkpoint();
    await query(await SQL(carrierMigration));
    assert.deepEqual(await checkpoint(), before);
    await query(await SQL(recallMigration));
    assert.deepEqual(await checkpoint(), before);
    assert.deepEqual(
      (
        await query(
          "SELECT recall_requested_at, recall_completed_at FROM allocations WHERE id=$1",
          [allocation],
        )
      ).rows,
      [{ recall_requested_at: null, recall_completed_at: null }],
    );
    assert.deepEqual(
      (
        await query(
          "SELECT missing_quantity, evidence FROM return_receipt_lines WHERE receipt_id=$1",
          [receipt],
        )
      ).rows,
      [{ missing_quantity: 0, evidence: null }],
    );
    assert.equal((await inspect()).ready, true);
    assert.deepEqual(
      (
        await query(
          "SELECT carrier_shipment_id,source FROM delivery_attempts WHERE id=$1",
          [attempt],
        )
      ).rows,
      [{ carrier_shipment_id: null, source: null }],
    );
    const schemaUrl = new URL(process.env.AUTH_TEST_DATABASE_URL);
    schemaUrl.searchParams.set("options", "-c search_path=" + schema);
    const bootstrap = () =>
      promisify(execFile)(
        process.execPath,
        [path.join(__dirname, "../prisma/bootstrap-admin.cjs")],
        {
          env: {
            ...process.env,
            DATABASE_URL: schemaUrl.toString(),
            DEMO_ADMIN_USERNAME: "upgraded-demo-admin",
            DEMO_ADMIN_PASSWORD: "Fixture-Admin-Only-2026!",
          },
        },
      );
    const created = await bootstrap();
    assert.match(created.stdout, /Bootstrapped Admin account/);
    const repeated = await bootstrap();
    assert.match(repeated.stdout, /already completed/);
    assert.doesNotMatch(
      created.stdout + repeated.stdout,
      /Fixture-Admin-Only-2026!/,
    );
    assert.deepEqual(
      (await query("SELECT username, role::text FROM users ORDER BY username"))
        .rows,
      [
        { username: "legacy-co", role: "COORDINATOR" },
        { username: "legacy-driver", role: "DRIVER" },
        { username: "upgraded-demo-admin", role: "ADMIN" },
      ],
    );
    await assert.rejects(
      query("UPDATE delivery_attempts SET reported_at=now()"),
      { code: "55000" },
    );
  } finally {
    await query("ROLLBACK");
    await query("RESET search_path");
    await query("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
  }
});
