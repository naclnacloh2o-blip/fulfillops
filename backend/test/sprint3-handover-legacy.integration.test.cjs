const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const api = setup(after);

async function carrierLot({ legacy = false } = {}) {
  const co = await api.login("coordinator01");
  const code = "s3-lot-" + randomUUID().slice(0, 10);
  const product = await api.post("/products", co, {
    product_code: code, name: "Hàng thử bàn giao", unit: "cai", current_unit_price_vnd: "1200",
  });
  const warehouse = await api.post("/warehouses", co, {
    warehouse_code: code, name: "Kho thử bàn giao", address: "Địa chỉ kiểm thử",
  });
  await api.request(`/warehouses/${warehouse.id}/inventory/${product.id}`, 200, {
    method: "PUT", session: co, body: { quantity: 10, reason: "Kiểm kê thử nghiệm" },
  });
  const order = await api.post("/orders", co, {
    order_code: code, recipient_name: "Người nhận thử", recipient_phone: "0900002211",
    delivery_address: "Địa chỉ giao kiểm thử", items: [{ product_id: product.id, quantity: 4 }],
  });
  await api.post(`/orders/${order.id}/confirm`, co, { warehouse_id: warehouse.id }, 200);
  const { items: [allocation] } = await api.get(`/fulfillment?order_id=${order.id}`, co);
  const staff = await api.makeAccount("warehouse01");
  const task = `/fulfillment/tasks/${allocation.task.id}`;
  await api.patch(`/fulfillment/staff/${staff.id}`, co, { warehouse_id: warehouse.id });
  await api.patch(task, co, { action: "assign", assignee_id: staff.id });
  await api.patch(task, staff, { action: "start" });
  await api.patch(task, staff, { action: "ready" });
  if (legacy) {
    // Reproduce the pre-Sprint 3 warehouse issue state without the retired write endpoint.
    await api.rows(
      "UPDATE inventories SET quantity=6,reserved_quantity=0,version=version+1 WHERE warehouse_id=$1 AND product_id=$2",
      [warehouse.id, product.id],
    );
    await api.rows("UPDATE allocations SET status='ISSUED',issued_at=now() WHERE id=$1", [allocation.id]);
    await api.rows("UPDATE warehouse_tasks SET status='ISSUED',issued_at=now() WHERE allocation_id=$1", [allocation.id]);
    await api.rows(
      `INSERT INTO inventory_movements (id,warehouse_id,product_id,movement_type,before_on_hand,delta_on_hand,
         after_on_hand,before_reserved,delta_reserved,after_reserved,reference_type,reference_id,actor_id)
       VALUES (gen_random_uuid(),$1,$2,'DEDUCT',10,-4,6,4,-4,0,'ALLOCATION',$3,$4)`,
      [warehouse.id, product.id, allocation.id, staff.id],
    );
  }
  const [{ id: carrierId }] = await api.rows(
    "INSERT INTO carriers (code,name) VALUES ($1,'Đối tác thử') RETURNING id", [code.toUpperCase()],
  );
  const shipment = await api.request("/carrier-demo/shipments", 201, {
    method: "POST", session: co, headers: { "Idempotency-Key": randomUUID() },
    body: { allocation_id: allocation.id, carrier_id: carrierId, handover_due_at: "2035-02-02T11:00:00Z" },
  });
  const shipmentPath = `/carrier-demo/shipments/${shipment.id}`;
  const payload = (version) => ({
    expected_version: version, evidence: "Biên bản thử",
    lines: shipment.lines.map((line) => ({ allocation_item_id: line.allocation_item_id, actual_quantity: line.quantity })),
  });
  const movement = (type) => api.rows(
    "SELECT delta_on_hand, delta_reserved FROM inventory_movements WHERE reference_id=$1 AND movement_type=$2",
    [allocation.id, type],
  );
  const stock = () => api.stock(warehouse.id, product.id);
  return { co, order, allocation, shipment, shipmentPath, payload, movement, stock };
}

test("TC-060: lô ISSUED trước nâng cấp có DEDUCT đi bàn giao mà tồn giữ nguyên", async () => {
  const lot = await carrierLot({ legacy: true });
  const before = await lot.stock();
  const result = await api.post(lot.shipmentPath + "/handover", lot.co, lot.payload(lot.shipment.version), 200);
  assert.equal(result.status, "HANDED_OVER");
  assert.deepEqual(await lot.stock(), before);
  assert.deepEqual(await lot.movement("DEDUCT"), [{ delta_on_hand: -4, delta_reserved: -4 }]);
});

test("TC-050: bàn giao đua hủy cùng đơn chỉ ghi DEDUCT hoặc RELEASE", async () => {
  const lot = await carrierLot();
  const [handover, cancel] = await Promise.all([
    api.send(lot.shipmentPath + "/handover", {
      method: "POST", session: lot.co, body: lot.payload(lot.shipment.version),
    }),
    api.send(`/orders/${lot.order.id}/cancel`, {
      method: "POST", session: lot.co, body: { reason: "Khách hủy trước khi bàn giao" },
    }),
  ]);
  assert.deepEqual([handover.status, cancel.status].sort(), [200, 409]);
  const handed = handover.status === 200;
  const balance = await lot.stock();
  assert.equal(balance.quantity, handed ? 6 : 10);
  assert.equal(balance.reserved_quantity, 0);
  assert.equal((await lot.movement("DEDUCT")).length, handed ? 1 : 0);
  assert.equal((await lot.movement("RELEASE")).length, handed ? 0 : 1);
  assert.equal((await api.get(lot.shipmentPath, lot.co)).status, handed ? "HANDED_OVER" : "CANCELLED");
});

test("TC-048: từ chối kiện đủ giữ READY, kiểm thiếu chuyển BLOCKED và tồn giữ nguyên", async () => {
  const lot = await carrierLot();
  const before = await lot.stock();
  const rejectPath = lot.shipmentPath + "/handover-rejections";
  const full = lot.payload(lot.shipment.version);
  const refused = await api.post(rejectPath, lot.co, {
    expected_version: full.expected_version, lines: full.lines, reason: "Đối tác từ chối kiện đủ",
  }, 200);
  const readTask = async () => (await api.get(`/fulfillment?order_id=${lot.order.id}`, lot.co)).items[0].task.status;
  assert.equal(await readTask(), "READY");
  const missing = await api.post(rejectPath, lot.co, {
    expected_version: refused.version, reason: "Kiểm đếm thiếu kiện",
    lines: full.lines.map((line) => ({ ...line, actual_quantity: line.actual_quantity - 1 })),
  }, 200);
  assert.equal(await readTask(), "BLOCKED");
  assert.equal(missing.status, "DRAFT");
  assert.deepEqual(await lot.stock(), before);
  assert.deepEqual(await lot.movement("DEDUCT"), []);
});

test("TC-050: lỗi ghi audit bàn giao hoàn tác DEDUCT và trạng thái", async () => {
  const lot = await carrierLot();
  const before = await lot.stock();
  const name = "qa_handover_abort_" + randomUUID().replaceAll("-", "");
  await api.rows(`CREATE FUNCTION ${name}() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.action = 'CARRIER_SHIPMENT_HANDED_OVER' AND NEW.entity_id = '${lot.shipment.id}'::uuid THEN
        RAISE EXCEPTION 'Sprint 3 injected handover audit failure';
      END IF;
      RETURN NEW;
    END
  $$`);
  try {
    await api.rows(`CREATE TRIGGER ${name} BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION ${name}()`);
    try {
      await api.post(lot.shipmentPath + "/handover", lot.co, lot.payload(lot.shipment.version), 500);
      assert.deepEqual(await lot.stock(), before);
      assert.deepEqual(await lot.movement("DEDUCT"), []);
      assert.equal((await api.get(lot.shipmentPath, lot.co)).status, "DRAFT");
      const { items: [allocation] } = await api.get(`/fulfillment?order_id=${lot.order.id}`, lot.co);
      assert.equal(allocation.status, "HELD");
      assert.equal(allocation.task.status, "READY");
    } finally {
      await api.rows(`DROP TRIGGER ${name} ON audit_logs`);
    }
  } finally {
    await api.rows(`DROP FUNCTION ${name}()`);
  }
});
