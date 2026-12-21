const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const { login, send, get, post, rows, stock } = setup(after);

async function makeHandedOverLot({ quantity, onHandAfterHandover }) {
  const coordinator = await login("coordinator01");
  const staff = await login("warehouse01");
  const suffix = randomUUID().slice(0, 8);
  const ids = Object.fromEntries(
    ["product", "warehouse", "inventory", "order", "orderItem", "allocation", "allocationItem", "task", "carrier", "shipment"].map(
      (name) => [name, randomUUID()],
    ),
  );
  await rows(
    `INSERT INTO products(id,product_code,name,unit,current_unit_price_vnd,active,updated_at)
     VALUES($1,$2,'Sản phẩm đối soát','cai',1000,true,now())`,
    [ids.product, `rc-${suffix}`],
  );
  await rows(
    `INSERT INTO warehouses(id,warehouse_code,name,address,active,updated_at)
     VALUES($1,$2,'Kho đối soát','Địa chỉ thử',true,now())`,
    [ids.warehouse, `wh-${suffix}`],
  );
  await rows(
    `UPDATE users SET warehouse_id=$1 WHERE id=$2`,
    [ids.warehouse, staff.id],
  );
  await rows(
    `INSERT INTO inventories(id,warehouse_id,product_id,quantity,reserved_quantity,version,updated_at)
     VALUES($1,$2,$3,$4,0,1,now())`,
    [ids.inventory, ids.warehouse, ids.product, onHandAfterHandover],
  );
  await rows(
    `INSERT INTO orders(id,order_code,recipient_name,delivery_address,status,item_type_count,order_total_vnd,version,created_by,confirmed_by,confirmed_at,updated_at)
     VALUES($1,$2,'Khách thử','Địa chỉ khách','CONFIRMED',1,$3,1,$4,$4,now(),now())`,
    [ids.order, `dh-${suffix}`, String(quantity * 1000), coordinator.id],
  );
  await rows(
    `INSERT INTO order_items(id,order_id,product_id,quantity,product_code_snapshot,product_name_snapshot,unit_snapshot,unit_price_vnd_snapshot,updated_at)
     VALUES($1,$2,$3,$4,$5,'Sản phẩm đối soát','cai',1000,now())`,
    [ids.orderItem, ids.order, ids.product, quantity, `rc-${suffix}`],
  );
  await rows(
    `INSERT INTO allocations(id,order_id,warehouse_id,generation,status,approved_by,issued_at,updated_at)
     VALUES($1,$2,$3,1,'ISSUED',$4,now(),now())`,
    [ids.allocation, ids.order, ids.warehouse, coordinator.id],
  );
  await rows(
    `INSERT INTO allocation_items(id,allocation_id,order_item_id,quantity)
     VALUES($1,$2,$3,$4)`,
    [ids.allocationItem, ids.allocation, ids.orderItem, quantity],
  );
  await rows(
    `INSERT INTO warehouse_tasks(id,allocation_id,status,assignee_id,ready_at,issued_at,updated_at)
     VALUES($1,$2,'ISSUED',$3,now(),now(),now())`,
    [ids.task, ids.allocation, staff.id],
  );
  await rows(
    `INSERT INTO carriers(id,code,name,active,updated_at) VALUES($1,$2,'Đối tác thử',true,now())`,
    [ids.carrier, `DT_${suffix.toUpperCase()}`],
  );
  await rows(
    `INSERT INTO carrier_shipments(id,tracking_code,allocation_id,carrier_id,status,handover_due_at,handed_over_at,updated_at)
     VALUES($1,$2,$3,$4,'HANDED_OVER',now(),now(),now())`,
    [ids.shipment, `DEMO-${suffix.toUpperCase()}`, ids.allocation, ids.carrier],
  );
  return { coordinator, staff, ids, quantity };
}

async function recordResult(context, delivered, session = context.coordinator) {
  return send(`/reconciliation/shipments/${context.ids.shipment}/results`, {
    method: "POST",
    session,
    headers: { "Idempotency-Key": `result-${randomUUID()}` },
    body: {
      lines: [
        {
          allocation_item_id: context.ids.allocationItem,
          delivered_quantity: delivered,
          ...(delivered < context.quantity ? { reason: "Khách chưa nhận đủ" } : {}),
        },
      ],
    },
  });
}

async function addHandedOverSupplement(context) {
  const ids = {
    allocation: randomUUID(),
    allocationItem: randomUUID(),
    task: randomUUID(),
    shipment: randomUUID(),
  };
  const suffix = randomUUID().replaceAll("-", "").slice(0, 12).toUpperCase();
  await rows(
    `INSERT INTO allocations(id,order_id,warehouse_id,generation,status,approved_by,origin_allocation_id,issued_at,updated_at)
     VALUES($1,$2,$3,2,'ISSUED',$4,$5,now(),now())`,
    [
      ids.allocation,
      context.ids.order,
      context.ids.warehouse,
      context.coordinator.id,
      context.ids.allocation,
    ],
  );
  await rows(
    `INSERT INTO allocation_items(id,allocation_id,order_item_id,quantity)
     VALUES($1,$2,$3,$4)`,
    [ids.allocationItem, ids.allocation, context.ids.orderItem, context.quantity],
  );
  await rows(
    `INSERT INTO warehouse_tasks(id,allocation_id,status,assignee_id,ready_at,issued_at,updated_at)
     VALUES($1,$2,'ISSUED',$3,now(),now(),now())`,
    [ids.task, ids.allocation, context.staff.id],
  );
  await rows(
    `INSERT INTO carrier_shipments(id,tracking_code,allocation_id,carrier_id,status,handover_due_at,handed_over_at,updated_at)
     VALUES($1,$2,$3,$4,'HANDED_OVER',now(),now(),now())`,
    [ids.shipment, `DEMO-${suffix}`, ids.allocation, context.ids.carrier],
  );
  return { ...context, ids: { ...context.ids, ...ids } };
}

async function recordReturn(context, attemptId, key, line) {
  return send("/reconciliation/returns", {
    method: "POST",
    session: context.staff,
    headers: { "Idempotency-Key": key },
    body: {
      delivery_attempt_id: attemptId,
      lines: [{ allocation_item_id: context.ids.allocationItem, ...line }],
    },
  });
}

async function createSupplement(context, quantity) {
  return send(`/reconciliation/orders/${context.ids.order}/supplements`, {
    method: "POST",
    session: context.coordinator,
    body: {
      warehouse_id: context.ids.warehouse,
      lines: [{ order_item_id: context.ids.orderItem, quantity }],
      reason: "Khách yêu cầu giao bù",
    },
  });
}

async function prepareSupplement(context) {
  const result = await recordResult(context, context.quantity - 2);
  assert.equal(result.status, 201);
  const receipt = await recordReturn(context, result.data.delivery_attempt_id, `return-${randomUUID()}`,
    { eligible_quantity: 2, damaged_quantity: 0 });
  assert.equal(receipt.status, 201);
  const supplement = await createSupplement(context, 2);
  assert.equal(supplement.status, 201);
  const allocation = supplement.data.allocation_id;
  await rows("UPDATE warehouse_tasks SET status='READY',assignee_id=$2,ready_at=now() WHERE allocation_id=$1",
    [allocation, context.staff.id]);
  const draft = await send("/carrier-demo/shipments", {
    method: "POST", session: context.coordinator,
    headers: { "Idempotency-Key": `supp-${randomUUID()}` },
    body: {
      allocation_id: allocation, carrier_id: context.ids.carrier,
      handover_due_at: new Date(Date.now() + 86_400_000).toISOString(),
    },
  });
  assert.equal(draft.status, 201, JSON.stringify(draft.data));
  const { id: shipment, lines, version } = draft.data;
  const allocationItem = lines[0].allocation_item_id;
  const handover = () => send(`/carrier-demo/shipments/${shipment}/handover`, {
    method: "POST", session: context.coordinator,
    body: { expected_version: version, evidence: "Biên bản giao bù",
      lines: [{ allocation_item_id: allocationItem, actual_quantity: 2 }] },
  });
  return { ...context, quantity: 2, ids: { ...context.ids, allocation, allocationItem, shipment }, handover };
}

test("TC-053/056/057: result is role-scoped and concurrent supplement stays below the per-line ceiling", async () => {
  const context = await makeHandedOverLot({ quantity: 4, onHandAfterHandover: 16 });
  const forbidden = await recordResult(context, 2, context.staff);
  assert.equal(forbidden.status, 403);
  assert.equal((await get("/reconciliation/returns/eligible", context.coordinator, 403)).code, "FORBIDDEN");

  const result = await recordResult(context, 2);
  assert.equal(result.status, 201);
  assert.equal(result.data.outcome, "PARTIAL");
  const duplicate = await recordResult(context, 2);
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.data.code, "DELIVERY_RESULT_EXISTS");

  const early = await send(
    `/reconciliation/orders/${context.ids.order}/supplements`,
    {
      method: "POST",
      session: context.coordinator,
      body: {
        warehouse_id: context.ids.warehouse,
        lines: [{ order_item_id: context.ids.orderItem, quantity: 2 }],
        reason: "Chưa nhận hoàn nhưng thử giao bù",
      },
    },
  );
  assert.equal(early.status, 409);
  assert.equal(early.data.code, "SUPPLEMENT_ORIGIN_RECONCILIATION_PENDING");
  const reconciled = await recordReturn(
    context,
    result.data.delivery_attempt_id,
    `return-${randomUUID()}`,
    {
      eligible_quantity: 0,
      damaged_quantity: 2,
      damage_reason: "Hư hỏng khi hoàn",
    },
  );
  assert.equal(reconciled.status, 201);

  const foreignWarehouse = randomUUID();
  await rows(
    `INSERT INTO warehouses(id,warehouse_code,name,address,active,updated_at)
     VALUES($1,$2,'Kho ngoài','Địa chỉ ngoài',true,now())`,
    [foreignWarehouse, `foreign-${randomUUID().slice(0, 8)}`],
  );
  const foreign = await send(
    `/reconciliation/orders/${context.ids.order}/supplements`,
    {
      method: "POST",
      session: context.coordinator,
      body: {
        warehouse_id: foreignWarehouse,
        lines: [{ order_item_id: context.ids.orderItem, quantity: 2 }],
        reason: "Thử chuyển sang kho khác",
      },
    },
  );
  assert.equal(foreign.status, 409);
  assert.equal(foreign.data.code, "SUPPLEMENT_WAREHOUSE_MISMATCH");

  const payload = {
    warehouse_id: context.ids.warehouse,
    lines: [{ order_item_id: context.ids.orderItem, quantity: 2 }],
    reason: "Khách yêu cầu giao bù",
  };
  const attempts = await Promise.all([
    send(`/reconciliation/orders/${context.ids.order}/supplements`, {
      method: "POST",
      session: context.coordinator,
      body: payload,
    }),
    send(`/reconciliation/orders/${context.ids.order}/supplements`, {
      method: "POST",
      session: context.coordinator,
      body: payload,
    }),
  ]);
  assert.equal(attempts.filter((entry) => entry.status === 201).length, 1);
  assert.equal(attempts.filter((entry) => entry.status === 409).length, 1);
  const progress = await get(`/reconciliation/orders/${context.ids.order}`, context.coordinator);
  assert.equal(progress.items[0].missing_quantity, 2);
  assert.equal(progress.items[0].supplemental_in_process_quantity, 2);
  assert.equal(progress.items[0].supplemental_available_quantity, 0);
});

test("TC-054/058/059: damaged return does not increase stock and physically reconciled failure can close short", async () => {
  const context = await makeHandedOverLot({ quantity: 2, onHandAfterHandover: 8 });
  const result = await recordResult(context, 0);
  assert.equal(result.status, 201);
  assert.equal(result.data.outcome, "FAILED");
  const before = await stock(context.ids.warehouse, context.ids.product);
  assert.equal(before.quantity, 8);

  const receipt = await send("/reconciliation/returns", {
    method: "POST",
    session: context.staff,
    headers: { "Idempotency-Key": `return-${randomUUID()}` },
    body: {
      delivery_attempt_id: result.data.delivery_attempt_id,
      lines: [
        {
          allocation_item_id: context.ids.allocationItem,
          eligible_quantity: 0,
          damaged_quantity: 2,
          damage_reason: "Vỡ hoàn toàn",
        },
      ],
    },
  });
  assert.equal(receipt.status, 201);
  assert.equal((await stock(context.ids.warehouse, context.ids.product)).quantity, 8);
  const returnProgress = await get(
    `/reconciliation/orders/${context.ids.order}`,
    context.coordinator,
  );
  const returnLine = returnProgress.lots[0].lines[0];
  assert.equal(returnLine.returned_eligible_quantity, 0);
  assert.equal(returnLine.returned_damaged_quantity, 2);
  assert.equal(returnLine.returned_total_quantity, 2);
  assert.deepEqual(returnLine.return_receipts.map((entry) => ({
    return_receipt_id: entry.return_receipt_id,
    eligible_quantity: entry.eligible_quantity,
    damaged_quantity: entry.damaged_quantity,
    damage_reason: entry.damage_reason,
    confirmed_at_is_string: typeof entry.confirmed_at === "string",
  })), [{
    return_receipt_id: receipt.data.return_receipt_id,
    eligible_quantity: 0,
    damaged_quantity: 2,
    damage_reason: "Vỡ hoàn toàn",
    confirmed_at_is_string: true,
  }]);

  const noLotOrder = randomUUID();
  const noLotItem = randomUUID();
  const suffix = randomUUID().slice(0, 8);
  await rows(
    `INSERT INTO orders(id,order_code,recipient_name,delivery_address,status,item_type_count,order_total_vnd,version,created_by,confirmed_by,confirmed_at,updated_at)
     VALUES($1,$2,'Khách chưa giao','Địa chỉ khách','CONFIRMED',1,1000,1,$3,$3,now(),now())`,
    [noLotOrder, `empty-${suffix}`, context.coordinator.id],
  );
  await rows(
    `INSERT INTO order_items(id,order_id,product_id,quantity,product_code_snapshot,product_name_snapshot,unit_snapshot,unit_price_vnd_snapshot,updated_at)
     VALUES($1,$2,$3,1,$4,'Sản phẩm đối soát','cai',1000,now())`,
    [noLotItem, noLotOrder, context.ids.product, `rc-${suffix}`],
  );
  const noEvidence = await send(
    `/reconciliation/orders/${noLotOrder}/close-short`,
    {
      method: "POST",
      session: context.coordinator,
      body: { reason: "Không có kết quả giao" },
    },
  );
  assert.equal(noEvidence.status, 409);
  assert.equal(noEvidence.data.code, "CLOSE_SHORT_BLOCKED");

  await rows("UPDATE warehouse_tasks SET status='BLOCKED' WHERE id=$1", [
    context.ids.task,
  ]);
  const openTask = await send(
    `/reconciliation/orders/${context.ids.order}/close-short`,
    {
      method: "POST",
      session: context.coordinator,
      body: { reason: "Tác vụ vẫn đang lỗi" },
    },
  );
  assert.equal(openTask.status, 409);
  assert.equal(openTask.data.code, "CLOSE_SHORT_BLOCKED");
  await rows("UPDATE warehouse_tasks SET status='ISSUED' WHERE id=$1", [
    context.ids.task,
  ]);

  const closed = await post(
    `/reconciliation/orders/${context.ids.order}/close-short`,
    context.coordinator,
    { reason: "Khách không nhận giao lại" },
  );
  assert.equal(closed.fulfillment_outcome, "CLOSED_SHORT");
  assert.ok(closed.closed_short_at);
  assert.equal(
    (await rows("SELECT action FROM audit_logs WHERE entity_id=$1", [context.ids.order])).some(
      (row) => row.action === "ORDER_CLOSED_SHORT",
    ),
    true,
  );
});

test("TC-054: mixed-condition return on one line only restores eligible stock", async () => {
  const context = await makeHandedOverLot({ quantity: 10, onHandAfterHandover: 90 });
  const { warehouse, product, order } = context.ids;
  const result = await recordResult(context, 6);
  assert.equal(result.status, 201);
  assert.equal(result.data.outcome, "PARTIAL");
  assert.equal((await stock(warehouse, product)).quantity, 90);

  const attemptId = result.data.delivery_attempt_id;
  const first = await recordReturn(context, attemptId, `return-${randomUUID()}`, {
    eligible_quantity: 2,
    damaged_quantity: 0,
  });
  assert.equal(first.status, 201, JSON.stringify(first.data));
  assert.equal((await stock(warehouse, product)).quantity, 92);

  const damageReason = "Vỡ bao bì";
  const second = await recordReturn(context, attemptId, `return-${randomUUID()}`, {
    eligible_quantity: 1,
    damaged_quantity: 1,
    damage_reason: damageReason,
  });
  assert.equal(second.status, 201, JSON.stringify(second.data));

  const finalStock = await stock(warehouse, product);
  assert.equal(finalStock.quantity, 93, "Damaged goods must not increase on-hand stock");
  assert.equal(finalStock.reserved_quantity, 0);
  assert.deepEqual(
    await rows(
      `SELECT reference_id, before_on_hand, delta_on_hand, after_on_hand, delta_reserved
       FROM inventory_movements
       WHERE warehouse_id=$1 AND product_id=$2 AND movement_type='RETURN'
       ORDER BY before_on_hand`,
      [warehouse, product],
    ),
    [
      { reference_id: first.data.return_receipt_id, before_on_hand: 90, delta_on_hand: 2, after_on_hand: 92, delta_reserved: 0 },
      { reference_id: second.data.return_receipt_id, before_on_hand: 92, delta_on_hand: 1, after_on_hand: 93, delta_reserved: 0 },
    ],
  );

  const progress = await get(`/reconciliation/orders/${order}`, context.coordinator);
  assert.equal(progress.items[0].delivered_quantity, 6);
  const line = progress.lots[0].lines[0];
  assert.equal(line.returned_total_quantity, 4);
  assert.equal(line.returned_eligible_quantity, 3);
  assert.equal(line.returned_damaged_quantity, 1);
  const mixedReceipt = line.return_receipts.find(
    (receipt) => receipt.return_receipt_id === second.data.return_receipt_id,
  );
  assert.equal(mixedReceipt?.eligible_quantity, 1);
  assert.equal(mixedReceipt?.damaged_quantity, 1);
  assert.equal(mixedReceipt?.damage_reason, damageReason);

  const returnAudits = await rows(
    `SELECT actor_id, reason FROM audit_logs
     WHERE action='RETURN_RECEIPT_CONFIRMED' AND entity_id=$1
     ORDER BY created_at`,
    [attemptId],
  );
  assert.equal(returnAudits.length, 2);
  assert.ok(returnAudits.every((entry) => entry.actor_id === context.staff.id && Boolean(entry.reason?.trim())));
});

test("TC-054/055: origin return stays open after supplemental delivery and remains idempotent under concurrent over-return", async () => {
  const origin = await makeHandedOverLot({ quantity: 4, onHandAfterHandover: 12 });
  const failed = await recordResult(origin, 0);
  assert.equal(failed.status, 201);

  const supplement = await addHandedOverSupplement(origin);
  const delivered = await recordResult(supplement, 4);
  assert.equal(delivered.status, 201);
  assert.equal(delivered.data.outcome, "DELIVERED");
  const progress = await get(
    `/reconciliation/orders/${origin.ids.order}`,
    origin.coordinator,
  );
  assert.equal(progress.fulfillment_outcome, "DELIVERED");
  assert.ok(
    (await get("/reconciliation/returns/eligible", origin.staff)).items.some(
      (item) => item.delivery_attempt_id === failed.data.delivery_attempt_id,
    ),
  );

  const otherWarehouse = randomUUID();
  await rows(
    `INSERT INTO warehouses(id,warehouse_code,name,address,active,updated_at)
     VALUES($1,$2,'Kho khác','Địa chỉ khác',true,now())`,
    [otherWarehouse, `other-${randomUUID().slice(0, 8)}`],
  );
  await rows("UPDATE users SET warehouse_id=$1 WHERE id=$2", [
    otherWarehouse,
    origin.staff.id,
  ]);
  const wrongWarehouse = await recordReturn(
    origin,
    failed.data.delivery_attempt_id,
    `wrong-${randomUUID()}`,
    { eligible_quantity: 1, damaged_quantity: 0 },
  );
  assert.equal(wrongWarehouse.status, 403);
  assert.equal(wrongWarehouse.data.code, "RETURN_WAREHOUSE_MISMATCH");
  await rows("UPDATE users SET warehouse_id=$1 WHERE id=$2", [
    origin.ids.warehouse,
    origin.staff.id,
  ]);

  const goodKey = `return-${randomUUID()}`;
  const goodPayload = { eligible_quantity: 1, damaged_quantity: 0 };
  const good = await recordReturn(
    origin,
    failed.data.delivery_attempt_id,
    goodKey,
    goodPayload,
  );
  assert.equal(good.status, 201);
  const replay = await recordReturn(
    origin,
    failed.data.delivery_attempt_id,
    goodKey,
    goodPayload,
  );
  assert.equal(replay.status, 201);
  assert.equal(replay.data.return_receipt_id, good.data.return_receipt_id);

  const damaged = await recordReturn(
    origin,
    failed.data.delivery_attempt_id,
    `return-${randomUUID()}`,
    {
      eligible_quantity: 0,
      damaged_quantity: 1,
      damage_reason: "Móp vỡ khi hoàn",
    },
  );
  assert.equal(damaged.status, 201);
  assert.equal((await stock(origin.ids.warehouse, origin.ids.product)).quantity, 13);

  const racePayload = {
    eligible_quantity: 0,
    damaged_quantity: 2,
    damage_reason: "Không còn sử dụng được",
  };
  const raced = await Promise.all([
    recordReturn(
      origin,
      failed.data.delivery_attempt_id,
      `return-${randomUUID()}`,
      racePayload,
    ),
    recordReturn(
      origin,
      failed.data.delivery_attempt_id,
      `return-${randomUUID()}`,
      racePayload,
    ),
  ]);
  assert.equal(raced.filter((entry) => entry.status === 201).length, 1);
  assert.equal(raced.filter((entry) => entry.status === 409).length, 1);
  assert.equal(
    raced.find((entry) => entry.status === 409)?.data.code,
    "RETURN_EXCEEDS_OUTSTANDING",
  );
  assert.equal((await stock(origin.ids.warehouse, origin.ids.product)).quantity, 13);
  assert.equal(
    (await get("/reconciliation/returns/eligible", origin.staff)).items.some(
      (item) => item.delivery_attempt_id === failed.data.delivery_attempt_id,
    ),
    false,
  );
});

test("QD-03: cancel only a held supplement, release once and cancel its task and draft", async () => {
  const context = await makeHandedOverLot({ quantity: 4, onHandAfterHandover: 16 });
  const lot = await prepareSupplement(context);
  const cancel = (id, body = { reason: "Khách dừng nhận bù" }, session = context.coordinator) =>
    send(`/reconciliation/orders/${context.ids.order}/supplements/${id}/cancel`, { method: "POST", session, body });
  assert.equal((await cancel(lot.ids.allocation, {})).status, 400);
  assert.equal((await cancel(lot.ids.allocation, undefined, context.staff)).status, 403);
  assert.equal((await cancel(context.ids.allocation)).status, 409);
  assert.equal((await cancel(randomUUID())).status, 409);
  const before = await stock(context.ids.warehouse, context.ids.product);
  assert.equal(before.reserved_quantity, 2);
  const race = await Promise.all([cancel(lot.ids.allocation), cancel(lot.ids.allocation)]);
  assert.deepEqual(race.map((r) => r.status).sort(), [201, 409]);
  const cancelled = race.find((r) => r.status === 201);
  assert.equal(cancelled.data.items[0].supplemental_in_process_quantity, 0);
  assert.equal(cancelled.data.items[0].supplemental_available_quantity, 2);
  assert.equal(cancelled.data.items[0].delivered_quantity, 2);
  const [item] = (await get(`/transport/orders/${context.ids.order}/progress`, context.coordinator)).items;
  assert.deepEqual([item.allocated_quantity, item.handed_over_quantity, item.delivered_quantity,
    item.supplemental_in_process_quantity, item.missing_quantity], [4,4,2,0,2]);
  assert.equal((await lot.handover()).status, 409);
  const after = await stock(context.ids.warehouse, context.ids.product);
  assert.equal(after.reserved_quantity, 0);
  assert.equal(after.quantity, before.quantity);
  assert.deepEqual(await rows(
    `SELECT a.status allocation,t.status task,s.status shipment FROM allocations a
     JOIN warehouse_tasks t ON t.allocation_id=a.id JOIN carrier_shipments s ON s.allocation_id=a.id
     WHERE a.id=$1`, [lot.ids.allocation]),
    [{ allocation: "CANCELLED", task: "CANCELLED", shipment: "CANCELLED" }]);
  assert.deepEqual(await rows(
    "SELECT delta_reserved FROM inventory_movements WHERE movement_type='RELEASE' AND reference_id=$1",
    [lot.ids.allocation]), [{ delta_reserved: -2 }]);
  assert.equal((await createSupplement(context, 2)).status, 201);
});

test("QD-03/04: handed-over supplement cannot be cancelled, next lot waits for its return", async () => {
  const context = await makeHandedOverLot({ quantity: 3, onHandAfterHandover: 12 });
  const lot = await prepareSupplement(context);
  const handover = await lot.handover();
  assert.equal(handover.status, 200, JSON.stringify(handover.data));
  const cancel = await send(`/reconciliation/orders/${context.ids.order}/supplements/${lot.ids.allocation}/cancel`,
    { method: "POST", session: context.coordinator, body: { reason: "Quá muộn" } });
  assert.equal(cancel.status, 409);
  const result = await recordResult(lot, 1);
  assert.equal(result.status, 201);
  const early = await createSupplement(context, 1);
  assert.equal(early.status, 409);
  assert.equal(early.data.code, "SUPPLEMENT_ORIGIN_RECONCILIATION_PENDING");
  const receipt = await recordReturn(lot, result.data.delivery_attempt_id, `return-${randomUUID()}`,
    { eligible_quantity: 1, damaged_quantity: 0 });
  assert.equal(receipt.status, 201);
  assert.equal((await createSupplement(context, 1)).status, 201);
});

test("QD-03: handover and cancellation cannot both change inventory", async () => {
  const context = await makeHandedOverLot({ quantity: 3, onHandAfterHandover: 12 });
  const lot = await prepareSupplement(context);
  const [handover, cancel] = await Promise.all([
    lot.handover(),
    send(`/reconciliation/orders/${context.ids.order}/supplements/${lot.ids.allocation}/cancel`,
      { method: "POST", session: context.coordinator, body: { reason: "Khách dừng nhận" } }),
  ]);
  const issued = handover.status === 200;
  assert.deepEqual([handover.status, cancel.status], issued ? [200, 409] : [409, 201]);
  const after = await stock(context.ids.warehouse, context.ids.product);
  assert.equal(after.quantity, issued ? 12 : 14);
  assert.equal(after.reserved_quantity, 0);
});

test("QD-05: close with exact loss evidence after a partial return, reject extra returns", async () => {
  const context = await makeHandedOverLot({ quantity: 10, onHandAfterHandover: 90 });
  const result = await recordResult(context, 7);
  assert.equal(result.status, 201);
  const receipt = await recordReturn(context, result.data.delivery_attempt_id, `return-${randomUUID()}`,
    { eligible_quantity: 2, damaged_quantity: 0 });
  assert.equal(receipt.status, 201);
  const url = `/reconciliation/orders/${context.ids.order}`;
  const close = (losses) => send(url + "/close-short", {
    method: "POST", session: context.coordinator, body: { reason: "Khách dừng nhận", losses },
  });
  const loss = { allocation_item_id: context.ids.allocationItem, quantity: 1,
    reason: "Hãng vận chuyển xác nhận thất lạc", evidence: "BB-MAT-01" };
  assert.equal((await close()).status, 409);
  assert.equal((await close([{ ...loss, evidence: " " }])).status, 400);
  assert.equal((await close([loss, loss])).status, 400);
  assert.equal((await close([{ ...loss, allocation_item_id: randomUUID() }])).status, 409);
  assert.equal((await close([{ ...loss, quantity: 2 }])).status, 409);
  const closed = await close([loss]);
  assert.equal(closed.status, 201);
  assert.equal(closed.data.fulfillment_outcome, "CLOSED_SHORT");
  assert.equal(closed.data.lots[0].lines[0].lost_quantity, 1);
  const projected = await get(url, context.coordinator);
  assert.equal(projected.lots[0].lines[0].lost_quantity, 1);
  assert.equal(projected.lots[0].lines[0].outside_warehouse_quantity, 0);
  assert.equal(projected.items[0].delivered_quantity, 7);
  assert.equal(projected.items[0].supplemental_available_quantity, 0);
  assert.equal((await createSupplement(context, 1)).status, 409);
  const audit = await rows("SELECT after_state FROM audit_logs WHERE entity_id=$1 AND action='ORDER_CLOSED_SHORT'",
    [context.ids.order]);
  assert.deepEqual(audit[0].after_state.losses, [loss]);
  assert.equal((await get("/reconciliation/returns/eligible", context.staff)).items.some(
    (item) => item.delivery_attempt_id === result.data.delivery_attempt_id), false);
  const late = await recordReturn(context, result.data.delivery_attempt_id, `return-${randomUUID()}`,
    { eligible_quantity: 1, damaged_quantity: 0 });
  assert.equal(late.status, 409);
  assert.equal((await stock(context.ids.warehouse, context.ids.product)).quantity, 92);
});
test("B14 TC-029: 5 đặt, 3 giao, 1 hoàn, 1 mất", async () => {
  const c = await makeHandedOverLot({ quantity: 5, onHandAfterHandover: 95 });
  const result = await recordResult(c, 3);
  const receipt = await recordReturn(c, result.data.delivery_attempt_id, randomUUID(),
    { eligible_quantity: 1, damaged_quantity: 0 });
  assert.equal(receipt.status, 201);
  const closed = await post(`/reconciliation/orders/${c.ids.order}/close-short`, c.coordinator, {
    reason: "Khách dừng nhận", losses: [{ allocation_item_id: c.ids.allocationItem,
      quantity: 1, reason: "Thất lạc", evidence: "BB-01" }],
  });
  const path = `/transport/orders/${c.ids.order}/progress`;
  await get(path, c.staff, 403);
  const progress = await get(path, c.coordinator);
  assert.equal(progress.fulfillment_status, "CLOSED_SHORT");
  const [i] = progress.items;
  assert.deepEqual([i.ordered_quantity, i.allocated_quantity, i.warehouse_held_quantity, i.handed_over_quantity,
    i.delivered_quantity, i.missing_quantity, i.supplemental_in_process_quantity, i.returned_total_quantity,
    i.lost_quantity, i.outside_warehouse_quantity], [5,5,0,5,3,2,0,1,1,0]);
  assert.equal(i.missing_quantity, closed.items[0].missing_quantity);
  assert.equal(i.lost_quantity, closed.lots[0].lines[0].lost_quantity);
});

test("B14 TC-029: lọc trước phân trang theo lô, kết quả và ngày Việt Nam", async () => {
  const batch = randomUUID();
  const ids = [];
  let session;
  for (const due of ["2030-08-13T16:59:59Z", "2030-08-13T17:00:00Z", null]) {
    const c = await makeHandedOverLot({ quantity: 5, onHandAfterHandover: 95 });
    session = c.coordinator;
    ids.push(c.ids.order);
    await rows("UPDATE orders SET import_batch_id=$1, expected_delivery_at=$2 WHERE id=$3", [batch,due,c.ids.order]);
    if (ids.length === 2) assert.equal((await recordResult(c, 5)).status, 201);
    if (!due) await get("/orders?fulfillment_status=DELIVERED", c.staff, 403);
  }
  const base = "/orders?status=CONFIRMED&import_batch_id=" + batch;
  const list = async (extra, total) => {
    const data = await get(base + extra, session);
    assert.equal(data.pagination.total_items, total);
    return data.items.map((o) => o.id);
  };
  assert.deepEqual(await list("&expected_delivery_at=2030-08-13",1), [ids[0]]);
  assert.deepEqual(await list("&expected_delivery_at=2030-08-14&fulfillment_status=DELIVERED",1), [ids[1]]);
  const filter = "&fulfillment_status=IN_TRANSIT&page_size=1&page=";
  assert.deepEqual(new Set([...await list(filter+1,2), ...await list(filter+2,2)]), new Set([ids[0],ids[2]]));
  await list("",3);
  await get(base+"&expected_delivery_at=2030-02-30",session,400);
});

test("Lịch sử đơn chỉ nhận page và page_size", async () => {
  const session = await login("coordinator01");
  const code = "audit-" + randomUUID().slice(0, 8);
  const product = await post("/products", session, {
    product_code: code, name: "Sản phẩm thử", unit: "cai", current_unit_price_vnd: "1200",
  });
  const order = await post("/orders", session, {
    order_code: code, recipient_name: "Khách thử", recipient_phone: "0900002211",
    delivery_address: "Địa chỉ thử", items: [{ product_id: product.id, quantity: 1 }],
  });
  const path = `/orders/${order.id}/audit?page=1&page_size=1`;
  const page = await get(path, session);
  assert.equal(page.items.length, 1);
  assert.equal(page.pagination.page_size, 1);
  for (const filter of ["status=CONFIRMED", "fulfillment_status=DELIVERED", "expected_delivery_at=2030-08-13"]) {
    const result = await send(path + "&" + filter, { session });
    assert.equal(result.status, 400, filter);
    assert.equal(result.data.code, "INVALID_QUERY", filter);
  }
});
