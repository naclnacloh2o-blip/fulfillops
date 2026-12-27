const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");
const { DatabaseService } = require("../dist/src/database/database.service.js");
const { AlertsService } = require("../dist/src/modules/control/alerts.service.js");

const { get, login, send, rows } = setup(after);

test("alert inbox exposes only the read-only Coordinator alert feed", async () => {
  const coordinator = await login("coordinator01");
  const page = await get("/control/alerts?page=1&page_size=20", coordinator);
  assert.deepEqual(Object.keys(page).sort(), [
    "items",
    "page",
    "page_size",
    "total",
  ]);
  assert.equal(Array.isArray(page.items), true);

  const warehouseStaff = await login("warehouse01");
  assert.equal(
    (await get("/control/alerts", warehouseStaff, 403)).code,
    "FORBIDDEN",
  );
  assert.equal(
    (
      await send("/control/alerts/evaluate", {
        method: "POST",
        session: coordinator,
        body: {},
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await send("/control/recommendations", {
        session: coordinator,
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await send("/control/returns/eligible", {
        session: warehouseStaff,
      })
    ).status,
    404,
  );
});

let sharedAlertCarrierId = null;
async function getAlertTestCarrier() {
  if (sharedAlertCarrierId) return sharedAlertCarrierId;
  const existing = await rows("SELECT id FROM carriers WHERE active = true ORDER BY code ASC LIMIT 1");
  if (existing.length > 0) {
    sharedAlertCarrierId = existing[0].id;
    return sharedAlertCarrierId;
  }
  const id = randomUUID();
  await rows(
    `INSERT INTO carriers(id,code,name,active,updated_at) VALUES($1,$2,'Đối tác cảnh báo',true,now())`,
    [id, `ZZ_AL_${id.slice(0, 8).toUpperCase()}`],
  );
  sharedAlertCarrierId = id;
  return id;
}

async function seedOverdueHandedOverOrder({ coordinator, staff, deliveredQty, closedShort = false }) {
  const suffix = randomUUID().slice(0, 8);
  const ids = Object.fromEntries(
    ["product", "warehouse", "inventory", "order", "orderItem", "allocation", "allocationItem", "task", "shipment"].map(
      (name) => [name, randomUUID()],
    ),
  );
  ids.carrier = await getAlertTestCarrier();
  await rows(
    `INSERT INTO products(id,product_code,name,unit,current_unit_price_vnd,active,updated_at)
     VALUES($1,$2,'Hàng kiểm cảnh báo quá hạn','cai',1000,true,now())`,
    [ids.product, `al-${suffix}`],
  );
  await rows(
    `INSERT INTO warehouses(id,warehouse_code,name,address,active,updated_at)
     VALUES($1,$2,'Kho kiểm cảnh báo','Địa chỉ thử',true,now())`,
    [ids.warehouse, `wh-al-${suffix}`],
  );
  await rows(`UPDATE users SET warehouse_id=$1 WHERE id=$2`, [ids.warehouse, staff.id]);
  await rows(
    `INSERT INTO inventories(id,warehouse_id,product_id,quantity,reserved_quantity,version,updated_at)
     VALUES($1,$2,$3,20,0,1,now())`,
    [ids.inventory, ids.warehouse, ids.product],
  );
  await rows(
    `INSERT INTO orders(id,order_code,recipient_name,delivery_address,status,item_type_count,order_total_vnd,version,created_by,confirmed_by,created_at,confirmed_at,expected_delivery_at,closed_short_at,updated_at)
     VALUES($1,$2,'Khách cảnh báo','Hà Nội','CONFIRMED',1,'5000',1,$3,$3,now() - interval '3 days',now() - interval '2 days',now() - interval '1 day',$4,now())`,
    [ids.order, `dh-al-${suffix}`, coordinator.id, closedShort ? new Date(Date.now() - 3600 * 1000) : null],
  );
  await rows(
    `INSERT INTO order_items(id,order_id,product_id,quantity,product_code_snapshot,product_name_snapshot,unit_snapshot,unit_price_vnd_snapshot,updated_at)
     VALUES($1,$2,$3,5,$4,'Hàng kiểm cảnh báo quá hạn','cai',1000,now())`,
    [ids.orderItem, ids.order, ids.product, `al-${suffix}`],
  );
  await rows(
    `INSERT INTO allocations(id,order_id,warehouse_id,generation,status,approved_by,issued_at,updated_at)
     VALUES($1,$2,$3,1,'ISSUED',$4,now() - interval '2 days',now())`,
    [ids.allocation, ids.order, ids.warehouse, coordinator.id],
  );
  await rows(
    `INSERT INTO allocation_items(id,allocation_id,order_item_id,quantity)
     VALUES($1,$2,$3,5)`,
    [ids.allocationItem, ids.allocation, ids.orderItem],
  );
  await rows(
    `INSERT INTO warehouse_tasks(id,allocation_id,status,assignee_id,ready_at,issued_at,updated_at)
     VALUES($1,$2,'ISSUED',$3,now() - interval '2 days',now() - interval '2 days',now())`,
    [ids.task, ids.allocation, staff.id],
  );
  await rows(
    `INSERT INTO carrier_shipments(id,tracking_code,allocation_id,carrier_id,status,handover_due_at,handed_over_at,updated_at)
     VALUES($1,$2,$3,$4,'HANDED_OVER',now() - interval '2 days',now() - interval '2 days',now())`,
    [ids.shipment, `DEMO-${suffix.toUpperCase()}`, ids.allocation, ids.carrier],
  );

  if (deliveredQty !== null) {
    const rec = await send(`/reconciliation/shipments/${ids.shipment}/results`, {
      method: "POST",
      session: coordinator,
      headers: { "Idempotency-Key": `al-res-${randomUUID()}` },
      body: {
        lines: [{ allocation_item_id: ids.allocationItem, delivered_quantity: deliveredQty, reason: "Giao thiếu" }],
      },
    });
    assert.equal(rec.status, 201, JSON.stringify(rec.data));
    const ret = await send("/reconciliation/returns", {
      method: "POST",
      session: staff,
      headers: { "Idempotency-Key": `al-ret-${randomUUID()}` },
      body: {
        delivery_attempt_id: rec.data.delivery_attempt_id,
        lines: [{ allocation_item_id: ids.allocationItem, eligible_quantity: 5 - deliveredQty, damaged_quantity: 0 }],
      },
    });
    assert.equal(ret.status, 201, JSON.stringify(ret.data));
  }
  return ids;
}

test("CLOSED_SHORT không sinh ORDER_DELIVERY_OVERDUE, tự đóng cảnh báo đã mở và đơn quá hạn thực vẫn cảnh báo", async () => {
  const coordinator = await login("coordinator01");
  const staff = await login("warehouse01");

  const previousDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = process.env.AUTH_TEST_DATABASE_URL;
  const database = new DatabaseService();
  const alertsService = new AlertsService(database);
  try {
    // 1. Đơn A: quá hạn giao thực sự, vẫn đang mở (chưa đóng thiếu, chưa giao đủ)
    const openOverdue = await seedOverdueHandedOverOrder({ coordinator, staff, deliveredQty: null });
    // 2. Đơn B: quá hạn giao, đã nhận hoàn đủ phần thiếu -> sẽ có cảnh báo OPEN trước rồi đóng thiếu qua API thật
    const toBeClosedShort = await seedOverdueHandedOverOrder({ coordinator, staff, deliveredQty: 3 });
    // 3. Đơn C: đã CLOSED_SHORT từ trước khi chạy đánh giá
    const alreadyClosedShort = await seedOverdueHandedOverOrder({ coordinator, staff, deliveredQty: null, closedShort: true });

    await alertsService.evaluate({}, null);

    // Đơn A thực sự quá hạn -> phải có cảnh báo OPEN
    const openA = await get(`/control/alerts?status=OPEN&rule_code=ORDER_DELIVERY_OVERDUE&entity_id=${openOverdue.order}`, coordinator);
    assert.equal(openA.items.length, 1);
    assert.equal(openA.items[0].status, "OPEN");

    // Đơn B chưa đóng thiếu -> ban đầu phải có cảnh báo OPEN
    const openB = await get(`/control/alerts?status=OPEN&rule_code=ORDER_DELIVERY_OVERDUE&entity_id=${toBeClosedShort.order}`, coordinator);
    assert.equal(openB.items.length, 1);
    const existingAlertId = openB.items[0].id;

    // Đơn C đã CLOSED_SHORT từ trước -> tuyệt đối không được sinh cảnh báo ORDER_DELIVERY_OVERDUE
    const alertsC = await get(`/control/alerts?rule_code=ORDER_DELIVERY_OVERDUE&entity_id=${alreadyClosedShort.order}`, coordinator);
    assert.equal(alertsC.items.length, 0);

    // Đóng đơn giao thiếu thật qua API cho Đơn B, sau đó chạy lại bộ đánh giá
    const closeRes = await send(`/reconciliation/orders/${toBeClosedShort.order}/close-short`, {
      method: "POST",
      session: coordinator,
      body: { reason: "Khách đồng ý kết thúc đơn giao thiếu" },
    });
    assert.equal(closeRes.status, 201, JSON.stringify(closeRes.data));

    await alertsService.evaluate({}, null);

    // Cảnh báo đã tồn tại trên Đơn B phải tự chuyển sang RESOLVED (AUTO_RESOLVED_RULE_NOT_DETECTED)
    const openBAfter = await get(`/control/alerts?status=OPEN&rule_code=ORDER_DELIVERY_OVERDUE&entity_id=${toBeClosedShort.order}`, coordinator);
    assert.equal(openBAfter.items.length, 0);
    const resolvedB = await get(`/control/alerts?status=RESOLVED&rule_code=ORDER_DELIVERY_OVERDUE&entity_id=${toBeClosedShort.order}`, coordinator);
    assert.equal(resolvedB.items.length, 1);
    assert.equal(resolvedB.items[0].id, existingAlertId);
    assert.equal(resolvedB.items[0].resolved_by, null);
    assert.equal(resolvedB.items[0].resolution_reason, "AUTO_RESOLVED_RULE_NOT_DETECTED");

    const autoResolveAudit = await rows(
      "SELECT action, actor_id, reason FROM audit_logs WHERE entity_type='OPERATIONAL_ALERT' AND entity_id=$1 AND action='ALERT_AUTO_RESOLVED'",
      [existingAlertId],
    );
    assert.equal(autoResolveAudit.length, 1);
    assert.equal(autoResolveAudit[0].actor_id, null);
    assert.equal(autoResolveAudit[0].reason, "AUTO_RESOLVED_RULE_NOT_DETECTED");

    // Đơn A thực sự quá hạn vẫn phải giữ nguyên trạng thái cảnh báo OPEN
    const openAAfter = await get(`/control/alerts?status=OPEN&rule_code=ORDER_DELIVERY_OVERDUE&entity_id=${openOverdue.order}`, coordinator);
    assert.equal(openAAfter.items.length, 1);
    assert.equal(openAAfter.items[0].status, "OPEN");

    // 4. Đơn A giao đủ 100% (DELIVERED) qua API -> ORDER_DELIVERY_OVERDUE tự chuyển sang RESOLVED
    const fullRes = await send(`/reconciliation/shipments/${openOverdue.shipment}/results`, {
      method: "POST",
      session: coordinator,
      headers: { "Idempotency-Key": `al-full-${randomUUID()}` },
      body: {
        lines: [{ allocation_item_id: openOverdue.allocationItem, delivered_quantity: 5 }],
      },
    });
    assert.equal(fullRes.status, 201, JSON.stringify(fullRes.data));
    await alertsService.evaluate({}, null);
    const openADelivered = await get(`/control/alerts?status=OPEN&rule_code=ORDER_DELIVERY_OVERDUE&entity_id=${openOverdue.order}`, coordinator);
    assert.equal(openADelivered.items.length, 0);
    const resolvedADelivered = await get(`/control/alerts?status=RESOLVED&rule_code=ORDER_DELIVERY_OVERDUE&entity_id=${openOverdue.order}`, coordinator);
    assert.equal(resolvedADelivered.items.length, 1);
    assert.equal(resolvedADelivered.items[0].resolution_reason, "AUTO_RESOLVED_RULE_NOT_DETECTED");

    // 5. Đơn quá hạn đang giữ hàng (HELD) bị hủy (CANCELLED) -> ORDER_DELIVERY_OVERDUE tự chuyển RESOLVED
    const cancelledOverdue = await seedHeldOrder({
      coordinator,
      staff,
      expectedDeliveryAt: new Date(Date.now() - 24 * 3600 * 1000),
    });
    await alertsService.evaluate({}, null);
    const openCancelledBefore = await get(`/control/alerts?status=OPEN&rule_code=ORDER_DELIVERY_OVERDUE&entity_id=${cancelledOverdue.order}`, coordinator);
    assert.equal(openCancelledBefore.items.length, 1);
    const cancelRes = await send(`/orders/${cancelledOverdue.order}/cancel`, {
      method: "POST",
      session: coordinator,
      body: { reason: "Khách hủy đơn quá hạn trước bàn giao" },
    });
    assert.equal(cancelRes.status, 200, JSON.stringify(cancelRes.data));
    await alertsService.evaluate({}, null);
    const openCancelledAfter = await get(`/control/alerts?status=OPEN&rule_code=ORDER_DELIVERY_OVERDUE&entity_id=${cancelledOverdue.order}`, coordinator);
    assert.equal(openCancelledAfter.items.length, 0);
    const resolvedCancelled = await get(`/control/alerts?status=RESOLVED&rule_code=ORDER_DELIVERY_OVERDUE&entity_id=${cancelledOverdue.order}`, coordinator);
    assert.equal(resolvedCancelled.items.length, 1);
    assert.equal(resolvedCancelled.items[0].resolution_reason, "AUTO_RESOLVED_RULE_NOT_DETECTED");
  } finally {
    await database.$disconnect();
    if (previousDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDbUrl;
  }
});

async function seedHeldOrder({ coordinator, staff, deliveryAddress = "Hà Nội", expectedDeliveryAt = null }) {
  const suffix = randomUUID().slice(0, 8);
  const ids = Object.fromEntries(
    ["product", "warehouse", "inventory", "order", "orderItem", "allocation", "allocationItem", "task"].map(
      (name) => [name, randomUUID()],
    ),
  );
  await rows(
    `INSERT INTO products(id,product_code,name,unit,current_unit_price_vnd,unit_weight_kg,active,updated_at)
     VALUES($1,$2,'Hàng không cần khối lượng','cai',1000,NULL,true,now())`,
    [ids.product, `alh-${suffix}`],
  );
  await rows(
    `INSERT INTO warehouses(id,warehouse_code,name,address,active,updated_at)
     VALUES($1,$2,'Kho kiểm cảnh báo giữ','Địa chỉ kho',true,now())`,
    [ids.warehouse, `wh-alh-${suffix}`],
  );
  await rows(`UPDATE users SET warehouse_id=$1 WHERE id=$2`, [ids.warehouse, staff.id]);
  await rows(
    `INSERT INTO inventories(id,warehouse_id,product_id,quantity,reserved_quantity,version,updated_at)
     VALUES($1,$2,$3,20,5,1,now())`,
    [ids.inventory, ids.warehouse, ids.product],
  );
  await rows(
    `INSERT INTO orders(id,order_code,recipient_name,delivery_address,status,item_type_count,order_total_vnd,version,created_by,confirmed_by,created_at,confirmed_at,expected_delivery_at,updated_at)
     VALUES($1,$2,'Khách giữ hàng',$3,'CONFIRMED',1,'5000',1,$4,$4,now() - interval '2 days',now() - interval '2 days',$5,now())`,
    [ids.order, `dh-alh-${suffix}`, deliveryAddress, coordinator.id, expectedDeliveryAt],
  );
  await rows(
    `INSERT INTO order_items(id,order_id,product_id,quantity,product_code_snapshot,product_name_snapshot,unit_snapshot,unit_price_vnd_snapshot,unit_weight_kg_snapshot,updated_at)
     VALUES($1,$2,$3,5,$4,'Hàng không cần khối lượng','cai',1000,NULL,now())`,
    [ids.orderItem, ids.order, ids.product, `alh-${suffix}`],
  );
  await rows(
    `INSERT INTO allocations(id,order_id,warehouse_id,generation,status,approved_by,updated_at)
     VALUES($1,$2,$3,1,'HELD',$4,now())`,
    [ids.allocation, ids.order, ids.warehouse, coordinator.id],
  );
  await rows(
    `INSERT INTO allocation_items(id,allocation_id,order_item_id,quantity)
     VALUES($1,$2,$3,5)`,
    [ids.allocationItem, ids.allocation, ids.orderItem],
  );
  await rows(
    `INSERT INTO warehouse_tasks(id,allocation_id,status,assignee_id,updated_at)
     VALUES($1,$2,'PENDING',NULL,now())`,
    [ids.task, ids.allocation],
  );
  return ids;
}

test("DELIVERY_FAILED_OR_PARTIAL bám carrier_shipments: cảnh báo PARTIAL/FAILED, không cảnh báo FULL và tự đóng khi CLOSED_SHORT hoặc giao bù đủ", async () => {
  const coordinator = await login("coordinator01");
  const staff = await login("warehouse01");

  const previousDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = process.env.AUTH_TEST_DATABASE_URL;
  const database = new DatabaseService();
  const alertsService = new AlertsService(database);
  try {
    // Đơn 1: HANDED_OVER chưa có kết quả -> không được cảnh báo; sau đó ghi FULL -> vẫn không cảnh báo
    const fullOrder = await seedOverdueHandedOverOrder({ coordinator, staff, deliveredQty: null });
    await rows("UPDATE orders SET expected_delivery_at=NULL WHERE id=$1", [fullOrder.order]);

    // Đơn 2: PARTIAL (giao 3/5) -> phải cảnh báo -> nhận hoàn 2 (vẫn thiếu khách -> vẫn OPEN) -> đóng thiếu -> tự RESOLVED
    const partialOrder = await seedOverdueHandedOverOrder({ coordinator, staff, deliveredQty: null });
    await rows("UPDATE orders SET expected_delivery_at=NULL WHERE id=$1", [partialOrder.order]);

    // Đơn 3: FAILED (giao 0/5) -> phải cảnh báo -> nhận hoàn 5 -> giao bù 5/5 thành công -> tự RESOLVED
    const failedOrder = await seedOverdueHandedOverOrder({ coordinator, staff, deliveredQty: null });
    await rows("UPDATE orders SET expected_delivery_at=NULL WHERE id=$1", [failedOrder.order]);

    // Trước khi ghi kết quả giao: không có cảnh báo DELIVERY_FAILED_OR_PARTIAL
    await alertsService.evaluate({}, null);
    for (const lot of [fullOrder, partialOrder, failedOrder]) {
      const before = await get(`/control/alerts?rule_code=DELIVERY_FAILED_OR_PARTIAL&entity_id=${lot.allocation}`, coordinator);
      assert.equal(before.items.length, 0);
    }

    // Ghi kết quả FULL (5/5) cho Đơn 1, PARTIAL (3/5) cho Đơn 2, FAILED (0/5) cho Đơn 3
    assert.equal(
      (await send(`/reconciliation/shipments/${fullOrder.shipment}/results`, {
        method: "POST",
        session: coordinator,
        headers: { "Idempotency-Key": `dfp-full-${randomUUID()}` },
        body: { lines: [{ allocation_item_id: fullOrder.allocationItem, delivered_quantity: 5 }] },
      })).status,
      201,
    );
    const partialRes = await send(`/reconciliation/shipments/${partialOrder.shipment}/results`, {
      method: "POST",
      session: coordinator,
      headers: { "Idempotency-Key": `dfp-part-${randomUUID()}` },
      body: { lines: [{ allocation_item_id: partialOrder.allocationItem, delivered_quantity: 3, reason: "Khách nhận một phần" }] },
    });
    assert.equal(partialRes.status, 201, JSON.stringify(partialRes.data));
    const failedRes = await send(`/reconciliation/shipments/${failedOrder.shipment}/results`, {
      method: "POST",
      session: coordinator,
      headers: { "Idempotency-Key": `dfp-fail-${randomUUID()}` },
      body: { lines: [{ allocation_item_id: failedOrder.allocationItem, delivered_quantity: 0, reason: "Khách không nghe máy" }] },
    });
    assert.equal(failedRes.status, 201, JSON.stringify(failedRes.data));

    await alertsService.evaluate({}, null);

    // Đơn 1 FULL -> tuyệt đối không cảnh báo
    assert.equal(
      (await get(`/control/alerts?rule_code=DELIVERY_FAILED_OR_PARTIAL&entity_id=${fullOrder.allocation}`, coordinator)).items.length,
      0,
    );

    // Đơn 2 PARTIAL -> phải mở cảnh báo gắn carrier_shipment_id
    const partialAlerts = await get(`/control/alerts?status=OPEN&rule_code=DELIVERY_FAILED_OR_PARTIAL&entity_id=${partialOrder.allocation}`, coordinator);
    assert.equal(partialAlerts.items.length, 1);
    assert.equal(partialAlerts.items[0].severity, "HIGH");
    assert.equal(partialAlerts.items[0].evidence.carrier_shipment_id, partialOrder.shipment);
    assert.equal(partialAlerts.items[0].evidence.outside_warehouse_quantity, 2);

    // Đơn 3 FAILED -> phải mở cảnh báo có latest_failed_line_count = 1 và lý do
    const failedAlerts = await get(`/control/alerts?status=OPEN&rule_code=DELIVERY_FAILED_OR_PARTIAL&entity_id=${failedOrder.allocation}`, coordinator);
    assert.equal(failedAlerts.items.length, 1);
    assert.equal(failedAlerts.items[0].evidence.carrier_shipment_id, failedOrder.shipment);
    assert.equal(failedAlerts.items[0].evidence.latest_failed_line_count, 1);
    assert.equal(failedAlerts.items[0].evidence.latest_failure_reason, "Khách không nghe máy");

    // Kho gốc nhận hoàn đủ 2 chiếc cho Đơn 2, nhưng đơn chưa đóng thiếu và chưa giao bù -> cảnh báo vẫn OPEN
    await rows("UPDATE users SET warehouse_id=$1 WHERE id=$2", [partialOrder.warehouse, staff.id]);
    assert.equal(
      (await send("/reconciliation/returns", {
        method: "POST",
        session: staff,
        headers: { "Idempotency-Key": `dfp-ret2-${randomUUID()}` },
        body: {
          delivery_attempt_id: partialRes.data.delivery_attempt_id,
          lines: [{ allocation_item_id: partialOrder.allocationItem, eligible_quantity: 2, damaged_quantity: 0 }],
        },
      })).status,
      201,
    );
    await alertsService.evaluate({}, null);
    const partialStillOpen = await get(`/control/alerts?status=OPEN&rule_code=DELIVERY_FAILED_OR_PARTIAL&entity_id=${partialOrder.allocation}`, coordinator);
    assert.equal(partialStillOpen.items.length, 1);
    assert.equal(partialStillOpen.items[0].evidence.outside_warehouse_quantity, 0);

    // Đóng thiếu Đơn 2 -> cảnh báo DELIVERY_FAILED_OR_PARTIAL tự chuyển sang RESOLVED
    assert.equal(
      (await send(`/reconciliation/orders/${partialOrder.order}/close-short`, {
        method: "POST",
        session: coordinator,
        body: { reason: "Khách đồng ý kết thúc phần thiếu" },
      })).status,
      201,
    );
    await alertsService.evaluate({}, null);
    assert.equal(
      (await get(`/control/alerts?status=OPEN&rule_code=DELIVERY_FAILED_OR_PARTIAL&entity_id=${partialOrder.allocation}`, coordinator)).items.length,
      0,
    );
    const partialResolved = await get(`/control/alerts?status=RESOLVED&rule_code=DELIVERY_FAILED_OR_PARTIAL&entity_id=${partialOrder.allocation}`, coordinator);
    assert.equal(partialResolved.items.length, 1);
    assert.equal(partialResolved.items[0].resolution_reason, "AUTO_RESOLVED_RULE_NOT_DETECTED");

    // Đơn 3: nhận hoàn đủ 5 chiếc tại kho gốc, tạo lô bù, soạn, bàn giao và giao FULL 5/5 -> tự RESOLVED
    await rows("UPDATE users SET warehouse_id=$1 WHERE id=$2", [failedOrder.warehouse, staff.id]);
    assert.equal(
      (await send("/reconciliation/returns", {
        method: "POST",
        session: staff,
        headers: { "Idempotency-Key": `dfp-ret3-${randomUUID()}` },
        body: {
          delivery_attempt_id: failedRes.data.delivery_attempt_id,
          lines: [{ allocation_item_id: failedOrder.allocationItem, eligible_quantity: 5, damaged_quantity: 0 }],
        },
      })).status,
      201,
    );
    const supp = await send(`/reconciliation/orders/${failedOrder.order}/supplements`, {
      method: "POST",
      session: coordinator,
      body: {
        warehouse_id: failedOrder.warehouse,
        reason: "Giao bù toàn bộ đơn thất bại",
        lines: [{ order_item_id: failedOrder.orderItem, quantity: 5 }],
      },
    });
    assert.equal(supp.status, 201, JSON.stringify(supp.data));
    const suppAllocId = supp.data.allocation_id;
    const suppTasks = await rows("SELECT id FROM warehouse_tasks WHERE allocation_id=$1", [suppAllocId]);
    const suppItems = await rows("SELECT id FROM allocation_items WHERE allocation_id=$1", [suppAllocId]);
    assert.equal((await send(`/fulfillment/tasks/${suppTasks[0].id}`, { method: "PATCH", session: coordinator, body: { action: "assign", assignee_id: staff.id } })).status, 200);
    assert.equal((await send(`/fulfillment/tasks/${suppTasks[0].id}`, { method: "PATCH", session: staff, body: { action: "start" } })).status, 200);
    assert.equal((await send(`/fulfillment/tasks/${suppTasks[0].id}`, { method: "PATCH", session: staff, body: { action: "ready" } })).status, 200);
    const suppShip = await send("/carrier-demo/shipments", {
      method: "POST",
      session: coordinator,
      headers: { "Idempotency-Key": `dfp-ship-${randomUUID()}` },
      body: {
        allocation_id: suppAllocId,
        carrier_id: failedOrder.carrier,
        handover_due_at: new Date(Date.now() + 2 * 3600 * 1000).toISOString(),
      },
    });
    assert.equal(suppShip.status, 201, JSON.stringify(suppShip.data));
    assert.equal(
      (await send(`/carrier-demo/shipments/${suppShip.data.id}/handover`, {
        method: "POST",
        session: coordinator,
        body: {
          expected_version: suppShip.data.version,
          evidence: "BB-GIAO-BU",
          lines: [{ allocation_item_id: suppItems[0].id, actual_quantity: 5 }],
        },
      })).status,
      200,
    );
    assert.equal(
      (await send(`/reconciliation/shipments/${suppShip.data.id}/results`, {
        method: "POST",
        session: coordinator,
        headers: { "Idempotency-Key": `dfp-supp-full-${randomUUID()}` },
        body: { lines: [{ allocation_item_id: suppItems[0].id, delivered_quantity: 5 }] },
      })).status,
      201,
    );

    await alertsService.evaluate({}, null);
    assert.equal(
      (await get(`/control/alerts?status=OPEN&rule_code=DELIVERY_FAILED_OR_PARTIAL&entity_id=${failedOrder.allocation}`, coordinator)).items.length,
      0,
    );
    const failedResolved = await get(`/control/alerts?status=RESOLVED&rule_code=DELIVERY_FAILED_OR_PARTIAL&entity_id=${failedOrder.allocation}`, coordinator);
    assert.equal(failedResolved.items.length, 1);
    assert.equal(failedResolved.items[0].resolution_reason, "AUTO_RESOLVED_RULE_NOT_DETECTED");
    const autoAudit = await rows(
      "SELECT action, actor_id, reason FROM audit_logs WHERE entity_type='OPERATIONAL_ALERT' AND entity_id=$1 AND action='ALERT_AUTO_RESOLVED'",
      [failedResolved.items[0].id],
    );
    assert.equal(autoAudit.length, 1);
    assert.equal(autoAudit[0].actor_id, null);
  } finally {
    await database.$disconnect();
    if (previousDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDbUrl;
  }
});

test("TRANSPORT_DATA_MISSING không báo động giả thiếu khối lượng tùy chọn ở Sprint 3 và tự đóng cảnh báo tồn dư cũ", async () => {
  const coordinator = await login("coordinator01");
  const staff = await login("warehouse01");

  const previousDbUrl = process.env.DATABASE_URL;
  process.env.DATABASE_URL = process.env.AUTH_TEST_DATABASE_URL;
  const database = new DatabaseService();
  const alertsService = new AlertsService(database);
  try {
    // 1. Đơn Sprint 3 hợp lệ có unit_weight_kg = NULL, địa chỉ hợp lệ:
    //    (a) đang giữ hàng HELD
    const weightlessHeld = await seedHeldOrder({ coordinator, staff, deliveryAddress: "123 Cầu Giấy, Hà Nội" });
    //    (b) đã bàn giao cho đối tác vận chuyển (ISSUED / HANDED_OVER)
    const weightlessIssued = await seedOverdueHandedOverOrder({ coordinator, staff, deliveredQty: null });
    await rows("UPDATE orders SET expected_delivery_at=NULL WHERE id=$1", [weightlessIssued.order]);
    //    (c) đã giao đủ (DELIVERED)
    const weightlessDelivered = await seedOverdueHandedOverOrder({ coordinator, staff, deliveredQty: null });
    await rows("UPDATE orders SET expected_delivery_at=NULL WHERE id=$1", [weightlessDelivered.order]);
    assert.equal(
      (await send(`/reconciliation/shipments/${weightlessDelivered.shipment}/results`, {
        method: "POST",
        session: coordinator,
        headers: { "Idempotency-Key": `tdm-deliv-${randomUUID()}` },
        body: { lines: [{ allocation_item_id: weightlessDelivered.allocationItem, delivered_quantity: 5 }] },
      })).status,
      201,
    );
    //    (d) đã đóng thiếu (CLOSED_SHORT)
    const weightlessClosedShort = await seedOverdueHandedOverOrder({ coordinator, staff, deliveredQty: null, closedShort: true });
    await rows("UPDATE orders SET expected_delivery_at=NULL WHERE id=$1", [weightlessClosedShort.order]);

    // 2. Giả lập một cảnh báo TRANSPORT_DATA_MISSING OPEN đã tồn tại sẵn từ bản cũ (do thiếu khối lượng tùy chọn)
    const legacyAlertId = randomUUID();
    await rows(
      `INSERT INTO operational_alerts(id, rule_code, entity_type, entity_id, severity, status, evidence, first_detected_at, last_detected_at)
       VALUES($1, 'TRANSPORT_DATA_MISSING', 'ALLOCATION', $2, 'MEDIUM', 'OPEN', $3::jsonb, now() - interval '1 hour', now() - interval '1 hour')`,
      [
        legacyAlertId,
        weightlessIssued.allocation,
        JSON.stringify({
          allocation_id: weightlessIssued.allocation,
          order_id: weightlessIssued.order,
          missing_weight_snapshot: true,
          missing_delivery_address: false,
          allocation_status: "ISSUED",
        }),
      ],
    );

    await alertsService.evaluate({}, null);

    // Tuyệt đối không sinh mới cảnh báo TRANSPORT_DATA_MISSING trên bất kỳ đơn Sprint 3 hợp lệ nào
    for (const lot of [weightlessHeld, weightlessDelivered, weightlessClosedShort]) {
      assert.equal(
        (await get(`/control/alerts?rule_code=TRANSPORT_DATA_MISSING&entity_id=${lot.allocation}`, coordinator)).items.length,
        0,
      );
    }

    // Cảnh báo tồn dư cũ trên weightlessIssued phải tự chuyển sang RESOLVED (AUTO_RESOLVED_RULE_NOT_DETECTED)
    assert.equal(
      (await get(`/control/alerts?status=OPEN&rule_code=TRANSPORT_DATA_MISSING&entity_id=${weightlessIssued.allocation}`, coordinator)).items.length,
      0,
    );
    const resolvedLegacy = await get(`/control/alerts?status=RESOLVED&rule_code=TRANSPORT_DATA_MISSING&entity_id=${weightlessIssued.allocation}`, coordinator);
    assert.equal(resolvedLegacy.items.length, 1);
    assert.equal(resolvedLegacy.items[0].id, legacyAlertId);
    assert.equal(resolvedLegacy.items[0].resolution_reason, "AUTO_RESOLVED_RULE_NOT_DETECTED");
    const autoAudit = await rows(
      "SELECT action, actor_id, reason FROM audit_logs WHERE entity_type='OPERATIONAL_ALERT' AND entity_id=$1 AND action='ALERT_AUTO_RESOLVED'",
      [legacyAlertId],
    );
    assert.equal(autoAudit.length, 1);
    assert.equal(autoAudit[0].actor_id, null);
  } finally {
    await database.$disconnect();
    if (previousDbUrl === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previousDbUrl;
  }
});
