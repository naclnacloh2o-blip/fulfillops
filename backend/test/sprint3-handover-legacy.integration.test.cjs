const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const api = setup(after);

async function carrierLot({ legacy = false, initial = 10, quantity = 4, multi = false } = {}) {
  const co = await api.login("coordinator01");
  const code = "s3-lot-" + randomUUID().slice(0, 10);
  const product = await api.post("/products", co, {
    product_code: code, name: "Hàng thử bàn giao", unit: "cai", current_unit_price_vnd: "1200",
  });
  const warehouse = await api.post("/warehouses", co, {
    warehouse_code: code, name: "Kho thử bàn giao", address: "Địa chỉ kiểm thử",
  });
  await api.request(`/warehouses/${warehouse.id}/inventory/${product.id}`, 200, {
    method: "PUT", session: co, body: { quantity: initial, reason: "Kiểm kê thử nghiệm" },
  });
  const items = [{ product_id: product.id, quantity }];
  if (multi) {
    const extra = await api.post("/products", co, {
      product_code: code + "-b", name: "Sản phẩm thứ hai", unit: "cai", current_unit_price_vnd: "500",
    });
    await api.request(`/warehouses/${warehouse.id}/inventory/${extra.id}`, 200, {
      method: "PUT", session: co, body: { quantity: 8, reason: "Kiểm kê thử nghiệm" },
    });
    items.push({ product_id: extra.id, quantity: 2 });
  }
  const order = await api.post("/orders", co, {
    order_code: code, recipient_name: "Người nhận thử", recipient_phone: "0900002211",
    delivery_address: "Địa chỉ giao kiểm thử", items,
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
  return { product, warehouse, co, staff, order, allocation, shipment, shipmentPath, payload, movement, stock };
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

test("TC-035: hai người sửa cùng phiên bản khi có vận đơn nháp, chỉ một người lưu được", async () => {
  const lot = await carrierLot();
  const path = "/orders/" + lot.order.id;
  const before = await api.get(path, lot.co);
  const attempts = await Promise.all(["Địa chỉ A", "Địa chỉ B"].map((delivery_address) =>
    api.send(path, { method: "PATCH", session: lot.co,
      body: { expected_version: before.version, delivery_address, reason: "Khách đổi điểm nhận" } }),
  ));
  assert.deepEqual(attempts.map((response) => response.status).sort(), [200, 409]);
  const winner = attempts.find((response) => response.status === 200).data;
  const draft = await api.get(lot.shipmentPath, lot.co);
  assert.equal(draft.status, "DRAFT");
  assert.equal(draft.version, lot.shipment.version + 1);
  assert.equal(draft.delivery_address, winner.delivery_address);
  assert.equal((await api.get(path, lot.co)).version, before.version + 1);
});

test("TC-035: sửa liên hệ sau khi đối tác từ chối, khóa sau bàn giao thành công", async () => {
  const lot = await carrierLot();
  const path = "/orders/" + lot.order.id;
  const before = await api.get(path, lot.co);
  const balance = await lot.stock();
  assert.equal(before.can_edit_contact, true);
  const full = lot.payload(lot.shipment.version);
  const refused = await api.post(lot.shipmentPath + "/handover-rejections", lot.co, {
    expected_version: full.expected_version, lines: full.lines, reason: "Đối tác hẹn nhận lại",
  }, 200);
  const change = {
    reason: "Khách cập nhật thông tin liên hệ", expected_version: before.version, recipient_phone: "0912345678", delivery_address: "Địa chỉ mới",
  };
  await api.patch(path, lot.staff, change, 403);
  await api.patch(path, lot.co, { reason: "Đổi điểm nhận", delivery_address: "Thiếu phiên bản" }, 422);
  await api.patch(path, lot.co, { ...change, recipient_phone: null }, 422);
  for (const forbidden of [
    { recipient_name: "Tên khác" }, { order_code: "DH-OTHER" }, { expected_delivery_at: null },
    { items: [{ product_id: before.items[0].product_id, quantity: 1, unit_price_vnd: "2000" }] },
  ]) await api.patch(path, lot.co, { ...change, ...forbidden }, 409);
  const saved = await api.patch(path, lot.co, change);
  assert.equal(saved.can_edit_contact, true);
  assert.equal(saved.version, before.version + 1);
  assert.equal(saved.recipient_phone, change.recipient_phone);
  assert.equal(saved.delivery_address, change.delivery_address);
  assert.equal(saved.order_total_vnd, before.order_total_vnd);
  assert.deepEqual(saved.items, before.items);
  assert.deepEqual(await lot.stock(), balance);
  await api.patch(path, lot.co, change, 409);
  const audit = await api.get(path + "/audit", lot.co);
  const edits = audit.items.filter((row) => row.action === "ORDER_UPDATED");
  assert.equal(edits.length, 1);
  assert.equal(edits[0].before_state.delivery_address, before.delivery_address);
  assert.equal(edits[0].after_state.recipient_phone, change.recipient_phone);
  const refreshed = await api.get(lot.shipmentPath, lot.co);
  assert.equal(refreshed.delivery_address, change.delivery_address);
  assert.equal(refreshed.recipient_phone, change.recipient_phone);
  assert.equal(refreshed.version, refused.version + 1);
  await api.post(lot.shipmentPath + "/handover", lot.co, lot.payload(refused.version), 409);
  await api.post(lot.shipmentPath + "/handover", lot.co, lot.payload(refreshed.version), 200);
  const locked = await api.get(path, lot.co);
  assert.equal(locked.can_edit_contact, false);
  await api.patch(path, lot.co, { reason: "Khách đổi địa chỉ", expected_version: locked.version, delivery_address: "Quá muộn" }, 409);
  assert.equal((await api.get(path, lot.co)).delivery_address, change.delivery_address);
});

test("TC-035: sửa liên hệ và bàn giao cùng lúc không thể cùng thành công với dữ liệu cũ", async () => {
  const lot = await carrierLot();
  const path = "/orders/" + lot.order.id;
  const before = await api.get(path, lot.co);
  const [edit, handover] = await Promise.all([
    api.send(path, { method: "PATCH", session: lot.co,
      body: { reason: "Khách đổi số", expected_version: before.version, recipient_phone: "0911002222" } }),
    api.send(lot.shipmentPath + "/handover", {
      method: "POST", session: lot.co, body: lot.payload(lot.shipment.version),
    }),
  ]);
  assert.deepEqual([edit.status, handover.status].sort(), [200, 409]);
  const after = await api.get(path, lot.co);
  assert.equal(after.can_edit_contact, edit.status === 200);
  assert.equal(after.recipient_phone, edit.status === 200 ? "0911002222" : before.recipient_phone);
  assert.equal((await lot.movement("DEDUCT")).length, handover.status === 200 ? 1 : 0);
});

async function snapshot() {
  const tables = ["inventories", "orders", "order_items", "allocations", "allocation_items",
    "warehouse_tasks", "carrier_shipments", "inventory_movements", "audit_logs"];
  return Promise.all(tables.map(table =>
    api.rows(`SELECT md5(jsonb_agg(t ORDER BY id)::text) AS digest FROM ${table} t`)));
}

// Only called with a generated UUID or a generated CSV code on the disposable test database.
async function rejectInsert(table, condition, attempt) {
  const name = "b14_" + randomUUID().replaceAll("-", "");
  await api.rows(`CREATE FUNCTION ${name}() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN IF ${condition} THEN RAISE EXCEPTION 'b14 injected failure'; END IF; RETURN NEW; END $$`);
  try {
    await api.rows(`CREATE TRIGGER ${name} BEFORE INSERT ON ${table} FOR EACH ROW EXECUTE FUNCTION ${name}()`);
    await attempt();
  } finally {
    await api.rows(`DROP TRIGGER IF EXISTS ${name} ON ${table}`);
    await api.rows(`DROP FUNCTION ${name}()`);
  }
}

test("B14 TC-035: lỗi audit hoàn tác sửa đơn và vận đơn nháp", async () => {
  const lot = await carrierLot();
  const path = "/orders/" + lot.order.id;
  const { version } = await api.get(path, lot.co);
  const before = await snapshot();
  await rejectInsert("audit_logs", `NEW.action='ORDER_UPDATED' AND NEW.entity_id='${lot.order.id}'`, async () => {
    await api.patch(path, lot.co, { reason: "Khách đổi địa chỉ", expected_version: version, delivery_address: "Địa chỉ thử lỗi" }, 500);
  });
  assert.deepEqual(await snapshot(), before);
});

test("B14 TC-037: 409 giữ nguyên cả hai kho, phân bổ, nhiệm vụ và sổ", async () => {
  const lot = await carrierLot({ initial: 100, quantity: 10 });
  const target = await api.post("/warehouses", lot.co, {
    warehouse_code: "b14-" + randomUUID().slice(0,8), name: "Kho đích", address: "Địa chỉ thử",
  });
  await api.request(`/warehouses/${target.id}/inventory/${lot.product.id}`, 200, {
    method: "PUT", session: lot.co, body: { quantity: 4, reason: "Thử thiếu hàng" },
  });
  async function denied(code, expected) {
    const before = await snapshot();
    const balance = await lot.stock();
    assert.deepEqual([balance.quantity, balance.reserved_quantity, (await lot.movement("DEDUCT")).length], expected);
    const error = await api.post(`/orders/${lot.order.id}/reallocate`, lot.co, {
      warehouse_id: target.id, allocation_id: lot.allocation.id, reason: "Đổi kho thử",
    }, 409);
    assert.equal(error.code, code);
    assert.deepEqual(await snapshot(), before);
  }
  await denied("INSUFFICIENT_AVAILABLE_STOCK", [100,10,0]);
  await api.rows("UPDATE inventories SET quantity=20 WHERE warehouse_id=$1", [target.id]);
  await api.rows("UPDATE warehouses SET active=false WHERE id=$1", [target.id]);
  await denied("WAREHOUSE_INACTIVE", [100,10,0]);
  await api.rows("UPDATE warehouses SET active=true WHERE id=$1", [target.id]);
  await api.post(lot.shipmentPath + "/handover", lot.co, lot.payload(lot.shipment.version), 200);
  await denied("ORDER_ALREADY_HANDED_OVER", [90,0,1]);
});

test("B14 TC-028: lỗi ghi đơn hai, SKU dòng ba và hai nháp hợp lệ", async () => {
  const co = await api.login("coordinator01");
  const code = "b14-" + randomUUID().slice(0, 10);
  await api.post("/products", co, {
    product_code: code, name: "Hàng CSV", unit: "cai", current_unit_price_vnd: "1200",
  });
  const upload = (sku) => {
    const form = new FormData();
    const csv = "order_code,recipient_name,delivery_address,product_code,quantity\n" +
      `${code}-1,Khach,Ha Noi,${code},1\n${code}-2,Khach,Ha Noi,${sku},1\n`;
    form.append("file", new Blob([csv], { type: "text/csv" }), "test.csv");
    return api.send("/order-imports/csv", { method: "POST", session: co, form });
  };
  const before = await snapshot();
  await rejectInsert("orders", `NEW.order_code='${code}-2'`, async () => {
    const failure = await upload(code);
    assert.equal(failure.status, 500);
    assert.equal(failure.data.code, "INTERNAL_ERROR");
    assert.deepEqual(failure.data.details, []);
    assert.ok(failure.response.headers.get("X-Request-Id"));
    assert.doesNotMatch(JSON.stringify(failure.data), /injected|prisma|postgres/i);
  });
  assert.deepEqual(await snapshot(), before);
  const invalid = await upload(code + "-unknown");
  assert.equal(invalid.status, 422);
  assert.deepEqual(invalid.data.details, [{ row: 3, field: "product_code", reason: "PRODUCT_NOT_FOUND" }]);
  assert.deepEqual(await snapshot(), before);
  const valid = await upload(code);
  assert.equal(valid.status, 201);
  assert.deepEqual(await api.rows("SELECT status FROM orders WHERE import_batch_id=$1", [valid.data.import_batch_id]),
    [{ status: "DRAFT" }, { status: "DRAFT" }]);
});

test("B14 NFR-06: kiểm người, giờ và lý do của sáu sự kiện mới", async (t) => {
  const lots = [await carrierLot(), await carrierLot({ multi: true })];
  for (const lot of lots) {
    const path = "/orders/" + lot.order.id;
    const { version } = await api.get(path, lot.co);
    const change = { expected_version: version, delivery_address: "Địa chỉ mới" };
    const before = await snapshot();
    for (const reason of [undefined, "  ", "x".repeat(501)]) {
      const error = await api.patch(path, lot.co, { ...change, reason }, 422);
      assert.deepEqual(error.details, [{ field: "reason", reason: "invalid_reason" }]);
    }
    assert.deepEqual(await snapshot(), before);
    await api.patch(path, lot.co, { ...change, reason: `  Khách đổi điểm nhận đơn ${lot.order.order_code}  ` });
    const refreshed = await api.get(lot.shipmentPath, lot.co);
    await api.post(lot.shipmentPath + "/handover", lot.co, lot.payload(refreshed.version), 200);
  }
  for (const action of ["ORDER_UPDATED", "ORDER_CONFIRMED", "CARRIER_SHIPMENT_HANDED_OVER"]) {
    const ids = lots.map(lot => action.startsWith("ORDER") ? lot.order.id : lot.shipment.id);
    const logs = await api.rows("SELECT * FROM audit_logs WHERE entity_id=ANY($1::uuid[]) AND action=$2", [ids,action]);
    assert.equal(logs.length, 2);
    assert.deepEqual(new Set(logs.map(row => row.entity_id)), new Set(ids));
    assert.ok(logs.every(row => row.actor_id === lots[0].co.id && row.created_at && row.after_state));
    for (const [index, lot] of lots.entries()) {
      const expected = {
        ORDER_UPDATED: `Khách đổi điểm nhận đơn ${lot.order.order_code}`,
        ORDER_CONFIRMED: `Kho ${lot.warehouse.id} đã giữ đủ hàng cho toàn bộ đơn.`,
        CARRIER_SHIPMENT_HANDED_OVER: `Kiểm đếm khớp số lượng phân bổ trên cả ${lot.shipment.lines.length} dòng hàng.`,
      };
      assert.equal(logs.find(row => row.entity_id === ids[index]).reason, expected[action]);
    }
    t.diagnostic(action + " có lý do đúng: 2/2");
  }
});

test("B14 TC-029: hai SKU từ kho đến bàn giao, xem tiến độ không ghi dữ liệu", async () => {
  const lot = await carrierLot({ multi: true });
  const path = `/transport/orders/${lot.order.id}/progress`;
  for (const handed of [false, true]) {
    if (handed) await api.post(lot.shipmentPath + "/handover", lot.co, lot.payload(lot.shipment.version), 200);
    const before = await snapshot();
    const { items } = await api.get(path, lot.co);
    const db = await api.rows("SELECT id, quantity FROM order_items WHERE order_id=$1", [lot.order.id]);
    assert.equal(items.length, 2);
    for (const row of db) {
      const line = items.find(i => i.order_item_id === row.id);
      assert.equal(line.allocated_quantity, row.quantity);
      assert.equal(line.warehouse_held_quantity, handed ? 0 : row.quantity);
      assert.equal(line.handed_over_quantity, handed ? row.quantity : 0);
    }
    assert.deepEqual(await snapshot(), before);
  }
});
