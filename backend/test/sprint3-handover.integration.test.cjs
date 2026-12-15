const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const { db, get, login, makeAccount, patch, post, rows, send, stock } =
  setup(after);

test("TC-044 TC-045 TC-047 TC-049 TC-050: READY keeps stock and handover deducts exactly once", async () => {
  const coordinator = await login("coordinator01");
  const staff = await makeAccount("warehouse01");
  const key = randomUUID().replaceAll("-", "").slice(0, 12);
  const product = await post("/products", coordinator, {
    product_code: `S3_${key}`,
    name: "Sản phẩm bàn giao Sprint 3",
    unit: "cai",
    current_unit_price_vnd: "1000",
    unit_weight_kg: "0.500",
  });
  const warehouse = await post("/warehouses", coordinator, {
    warehouse_code: `S3_${key}`,
    name: "Kho bàn giao Sprint 3",
    address: "Địa chỉ kiểm thử",
  });
  await send(`/warehouses/${warehouse.id}/inventory/${product.id}`, {
    method: "PUT",
    session: coordinator,
    body: { quantity: 20, reason: "Khởi tạo tồn kiểm thử Sprint 3" },
  });
  const draft = await post("/orders", coordinator, {
    order_code: `S3O_${key}`,
    recipient_name: "Người nhận kiểm thử",
    recipient_phone: "0900000421",
    delivery_address: "Địa chỉ giao kiểm thử",
    items: [{ product_id: product.id, quantity: 6 }],
  });
  await post(
    `/orders/${draft.id}/confirm`,
    coordinator,
    { warehouse_id: warehouse.id },
    200,
  );
  const fulfillment = await get(
    `/fulfillment?order_id=${draft.id}`,
    coordinator,
  );
  assert.equal(fulfillment.items.length, 1);
  const allocation = fulfillment.items[0];
  await patch(`/fulfillment/staff/${staff.id}`, coordinator, {
    warehouse_id: warehouse.id,
  });
  await patch(`/fulfillment/tasks/${allocation.task.id}`, coordinator, {
    action: "assign",
    assignee_id: staff.id,
  });
  await patch(`/fulfillment/tasks/${allocation.task.id}`, staff, {
    action: "start",
  });
  const beforeReady = await stock(warehouse.id, product.id);
  const ready = await patch(`/fulfillment/tasks/${allocation.task.id}`, staff, {
    action: "ready",
  });
  assert.equal(ready.status, "HELD");
  assert.equal(ready.task.status, "READY");
  assert.deepEqual(await stock(warehouse.id, product.id), beforeReady);

  const carrier = (
    await db.query(
      `INSERT INTO carriers(code,name,active) VALUES($1,$2,true) RETURNING id`,
      [`S3_${key.toUpperCase()}`, "Đối tác Sprint 3"],
    )
  ).rows[0];
  const shipmentResult = await send("/carrier-demo/shipments", {
    method: "POST",
    session: coordinator,
    headers: { "Idempotency-Key": `s3-${randomUUID()}` },
    body: {
      allocation_id: allocation.id,
      carrier_id: carrier.id,
      handover_due_at: new Date(Date.now() + 86_400_000).toISOString(),
    },
  });
  assert.equal(shipmentResult.status, 201, JSON.stringify(shipmentResult.data));
  const shipment = shipmentResult.data;
  const payload = {
    expected_version: shipment.version,
    evidence: "Biên bản bàn giao Sprint 3",
    lines: shipment.lines.map((line) => ({
      allocation_item_id: line.allocation_item_id,
      actual_quantity: line.quantity,
    })),
  };
  const attempts = await Promise.all([
    send(`/carrier-demo/shipments/${shipment.id}/handover`, {
      method: "POST",
      session: coordinator,
      body: payload,
    }),
    send(`/carrier-demo/shipments/${shipment.id}/handover`, {
      method: "POST",
      session: coordinator,
      body: payload,
    }),
  ]);
  assert.deepEqual(
    attempts.map((result) => result.status).sort(),
    [200, 409],
  );
  const inventory = await stock(warehouse.id, product.id);
  assert.equal(inventory.quantity, 14);
  assert.equal(inventory.reserved_quantity, 0);
  const deducts = await rows(
    `SELECT delta_on_hand,delta_reserved FROM inventory_movements
     WHERE reference_type='ALLOCATION' AND reference_id=$1 AND movement_type='DEDUCT'`,
    [allocation.id],
  );
  assert.deepEqual(deducts, [{ delta_on_hand: -6, delta_reserved: -6 }]);
});

test("TC-048 AC-21.2: rejectHandover separates carrier refusal (keeps READY) from count discrepancy (blocks task) without changing stock", async () => {
  const coordinator = await login("coordinator01");
  const staff = await makeAccount("warehouse01");
  const key = randomUUID().replaceAll("-", "").slice(0, 12);
  const product = await post("/products", coordinator, {
    product_code: `S3R_${key}`,
    name: "Sản phẩm kiểm thử từ chối bàn giao",
    unit: "cai",
    current_unit_price_vnd: "1000",
    unit_weight_kg: "0.500",
  });
  const warehouse = await post("/warehouses", coordinator, {
    warehouse_code: `S3R_${key}`,
    name: "Kho kiểm thử từ chối",
    address: "Địa chỉ kiểm thử",
  });
  await send(`/warehouses/${warehouse.id}/inventory/${product.id}`, {
    method: "PUT",
    session: coordinator,
    body: { quantity: 15, reason: "Khởi tạo tồn kiểm thử AC-21.2" },
  });
  const draft = await post("/orders", coordinator, {
    order_code: `S3RO_${key}`,
    recipient_name: "Người nhận AC-21.2",
    recipient_phone: "0900000422",
    delivery_address: "Địa chỉ giao kiểm thử",
    items: [{ product_id: product.id, quantity: 5 }],
  });
  await post(
    `/orders/${draft.id}/confirm`,
    coordinator,
    { warehouse_id: warehouse.id },
    200,
  );
  const fulfillment = await get(
    `/fulfillment?order_id=${draft.id}`,
    coordinator,
  );
  const allocation = fulfillment.items[0];
  await patch(`/fulfillment/staff/${staff.id}`, coordinator, {
    warehouse_id: warehouse.id,
  });
  await patch(`/fulfillment/tasks/${allocation.task.id}`, coordinator, {
    action: "assign",
    assignee_id: staff.id,
  });
  await patch(`/fulfillment/tasks/${allocation.task.id}`, staff, {
    action: "start",
  });
  await patch(`/fulfillment/tasks/${allocation.task.id}`, staff, {
    action: "ready",
  });

  const carrier = (
    await db.query(
      `INSERT INTO carriers(code,name,active) VALUES($1,$2,true) RETURNING id`,
      [`S3R_${key.toUpperCase()}`, "Đối tác kiểm thử AC-21.2"],
    )
  ).rows[0];
  const shipmentResult = await send("/carrier-demo/shipments", {
    method: "POST",
    session: coordinator,
    headers: { "Idempotency-Key": `s3r-${randomUUID()}` },
    body: {
      allocation_id: allocation.id,
      carrier_id: carrier.id,
      handover_due_at: new Date(Date.now() + 86_400_000).toISOString(),
    },
  });
  assert.equal(shipmentResult.status, 201, JSON.stringify(shipmentResult.data));
  const shipment = shipmentResult.data;

  const beforeStock = await stock(warehouse.id, product.id);

  // 1. Carrier refuses shipment while cargo at warehouse is intact -> stays DRAFT and task remains READY
  const refusal = await post(
    `/carrier-demo/shipments/${shipment.id}/handover-rejections`,
    coordinator,
    {
      expected_version: shipment.version,
      reason: "Đối tác từ chối nhận chuyến này",
      lines: [],
    },
    200,
  );
  assert.equal(refusal.status, "DRAFT");
  const taskAfterRefusal = (
    await rows(`SELECT status,reason FROM warehouse_tasks WHERE id=$1`, [
      allocation.task.id,
    ])
  )[0];
  assert.equal(taskAfterRefusal.status, "READY");
  assert.deepEqual(await stock(warehouse.id, product.id), beforeStock);

  const audits = await rows(
    `SELECT action,reason FROM audit_logs WHERE entity_type='CARRIER_SHIPMENT' AND entity_id=$1 AND action='CARRIER_HANDOVER_REJECTED'`,
    [shipment.id],
  );
  assert.equal(audits.length, 1);

  // 2. Count discrepancy during handover check -> stays DRAFT and task becomes BLOCKED without stock change
  const discrepancy = await post(
    `/carrier-demo/shipments/${shipment.id}/handover-rejections`,
    coordinator,
    {
      expected_version: shipment.version,
      reason: "Đếm thiếu 1 sản phẩm khi bàn giao",
      lines: [
        {
          allocation_item_id: shipment.lines[0].allocation_item_id,
          actual_quantity: 4,
        },
      ],
    },
    200,
  );
  assert.equal(discrepancy.status, "DRAFT");
  const taskAfterDiscrepancy = (
    await rows(`SELECT status,reason FROM warehouse_tasks WHERE id=$1`, [
      allocation.task.id,
    ])
  )[0];
  assert.equal(taskAfterDiscrepancy.status, "BLOCKED");
  assert.equal(
    taskAfterDiscrepancy.reason,
    "Đếm thiếu 1 sản phẩm khi bàn giao",
  );
  assert.deepEqual(await stock(warehouse.id, product.id), beforeStock);

  const deducts = await rows(
    `SELECT id FROM inventory_movements WHERE reference_type='ALLOCATION' AND reference_id=$1 AND movement_type='DEDUCT'`,
    [allocation.id],
  );
  assert.equal(deducts.length, 0);
});
