const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const api = setup(after);

async function fixture(stockLevels) {
  const co = await api.login("coordinator01");
  const code = "s3-order-" + randomUUID().slice(0, 12);
  const product = await api.post("/products", co, {
    product_code: code, name: "Hàng thử xác nhận", unit: "cai", current_unit_price_vnd: "1200",
  });
  const warehouses = [];
  for (const [index, quantity] of stockLevels.entries()) {
    const warehouse = await api.post("/warehouses", co, {
      warehouse_code: code + "-" + index, name: "Kho thử " + index, address: "Kho thử Sprint 3",
    });
    warehouses.push(warehouse);
    await api.request(`/warehouses/${warehouse.id}/inventory/${product.id}`, 200, {
      method: "PUT", session: co, body: { quantity, reason: "Số dư kiểm thử" },
    });
  }
  const create = (quantity) => api.post("/orders", co, {
    order_code: code + "-" + randomUUID().slice(0, 6),
    recipient_name: "Người nhận mẫu",
    recipient_phone: "0900000000",
    delivery_address: "Địa chỉ thử nghiệm",
    items: [{ product_id: product.id, quantity, unit_price_vnd: "1350" }],
  });
  const confirm = (order, warehouse, status = 200) =>
    api.post(`/orders/${order.id}/confirm`, co, { warehouse_id: warehouse.id }, status);
  return { co, product, warehouses, create, confirm };
}

test("TC-025/026/030/031/032/033: kiểm tra chỉ đọc, trọn đơn tại một kho và khóa snapshot", async () => {
  const { co, warehouses: [a, b, c], create, confirm, product } = await fixture([3, 2, 0]);
  const missingPhone = await api.post("/orders", co, {
    order_code: "no-phone-" + randomUUID().slice(0, 8),
    recipient_name: "Người nhận thử",
    delivery_address: "Địa chỉ thử",
    items: [{ product_id: product.id, quantity: 5 }],
  }, 422);
  assert.ok(missingPhone.details.some((detail) => detail.field === "recipient_phone"));
  const order = await create(5);
  assert.equal(order.order_total_vnd, "6750");
  const edited = await api.patch(`/orders/${order.id}`, co, {
    reason: "Điều chỉnh đơn giá dòng hàng",
    items: [{ product_id: product.id, quantity: 5, unit_price_vnd: "1375" }],
  });
  assert.equal(edited.order_total_vnd, "6875");
  assert.equal(edited.items[0].id, order.items[0].id);
  const availability = await api.get(`/orders/${order.id}/availability`, co);
  assert.equal(availability.reservation_created, false);
  assert.equal(availability.can_confirm, false);
  assert.equal(availability.warehouses.find((row) => row.warehouse_id === a.id).status, "SHORTAGE");
  assert.equal(availability.warehouses.find((row) => row.warehouse_id === b.id).status, "SHORTAGE");
  assert.deepEqual(await api.rows("SELECT id FROM allocations WHERE order_id=$1", [order.id]), []);
  await confirm(order, a, 409);
  await confirm(order, b, 409);
  assert.equal((await api.get(`/orders/${order.id}`, co)).status, "DRAFT");
  assert.equal((await api.stock(a.id, product.id)).reserved_quantity, 0);
  assert.equal((await api.stock(b.id, product.id)).reserved_quantity, 0);
  await api.request(`/warehouses/${c.id}/inventory/${product.id}`, 200, {
    method: "PUT", session: co, body: {
      quantity: 5, expected_version: (await api.stock(c.id, product.id)).version, reason: "Kho thử có đủ hàng",
    },
  });
  const saved = await confirm(order, c);
  assert.equal(saved.status, "CONFIRMED");
  assert.equal(saved.order_total_vnd, "6875");
  assert.equal(saved.can_edit_contact, true);
  const updated = await api.patch(`/orders/${order.id}`, co, {
    expected_version: saved.version, delivery_address: "Địa chỉ trước khi tạo vận đơn",
    reason: "Cập nhật địa chỉ trước vận đơn",
  });
  assert.equal(updated.recipient_phone, saved.recipient_phone);
  assert.equal(updated.delivery_address, "Địa chỉ trước khi tạo vận đơn");
  const { items: [allocation] } = await api.get(`/fulfillment?order_id=${order.id}`, co);
  assert.equal(allocation.task.status, "PENDING");
  assert.equal(allocation.warehouse_id, c.id);
  assert.equal((await api.stock(c.id, product.id)).reserved_quantity, 5);
  assert.equal((await api.stock(c.id, product.id)).quantity, 5);
  await api.patch(`/orders/${order.id}`, co, {
    items: [{ product_id: product.id, quantity: 3 }],
    reason: "Thử sửa dòng hàng sau xác nhận",
  }, 409);
});

test("TC-031: điều phối viên chọn kho thứ hai đủ hàng, bỏ qua kho ngừng hoạt động", async () => {
  const { co, warehouses: [a, b, c, d], create, confirm, product } = await fixture([3, 8, 5, 10]);
  await api.rows("UPDATE warehouses SET active=false WHERE id=$1", [d.id]);
  const order = await create(5);
  const availability = await api.get(`/orders/${order.id}/availability`, co);
  assert.equal(availability.warehouses.find((w) => w.warehouse_id === a.id).status, "SHORTAGE");
  assert.equal(availability.warehouses.some((w) => w.warehouse_id === d.id), false);
  assert.deepEqual(availability.warehouses.filter((w) => w.status === "ENOUGH").map((w) => w.warehouse_id), [b.id, c.id]);
  assert.equal(availability.reservation_created, false);
  assert.deepEqual(await api.rows("SELECT id FROM allocations WHERE order_id=$1", [order.id]), []);
  assert.equal((await api.stock(c.id, product.id)).reserved_quantity, 0);
  await confirm(order, c);
  assert.equal((await api.stock(c.id, product.id)).reserved_quantity, 5);
  assert.equal((await api.stock(b.id, product.id)).reserved_quantity, 0);
});

test("TC-034: hai đơn tranh tồn và lỗi ghi audit rollback xác nhận, lô, tác vụ và sổ tồn", async () => {
  const { co, warehouses: [warehouse], create, product } = await fixture([5]);
  const [first, second] = await Promise.all([create(5), create(5)]);
  const results = await Promise.all([first, second].map((order) => api.send(`/orders/${order.id}/confirm`, {
    method: "POST", session: co, body: { warehouse_id: warehouse.id },
  })));
  assert.deepEqual(results.map((result) => result.status).sort(), [200, 409], JSON.stringify(results.map((r) => r.data)));
  const failed = results[0].status === 409 ? first : second;
  assert.equal((await api.get(`/orders/${failed.id}`, co)).status, "DRAFT");
  assert.equal((await api.stock(warehouse.id, product.id)).reserved_quantity, 5);

  const rollback = await fixture([7]);
  const pending = await rollback.create(7);
  const [otherWarehouse] = rollback.warehouses;
  const name = "test_abort_" + randomUUID().replaceAll("-", "");
  await api.rows(`CREATE FUNCTION ${name}() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.action = 'ORDER_CONFIRMED' AND NEW.entity_id = '${pending.id}'::uuid THEN
        RAISE EXCEPTION 'Sprint 3 injected audit write failure';
      END IF;
      RETURN NEW;
    END
  $$`);
  try {
    await api.rows(`CREATE TRIGGER ${name} BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION ${name}()`);
    try {
      await rollback.confirm(pending, otherWarehouse, 500);
      assert.equal((await api.get(`/orders/${pending.id}`, co)).status, "DRAFT");
      assert.deepEqual(await api.rows("SELECT id FROM allocations WHERE order_id=$1", [pending.id]), []);
      assert.equal((await api.stock(otherWarehouse.id, rollback.product.id)).reserved_quantity, 0);
      assert.deepEqual(await api.rows("SELECT id FROM inventory_movements WHERE product_id=$1 AND movement_type='RESERVE'", [rollback.product.id]), []);
    } finally {
      await api.rows(`DROP TRIGGER ${name} ON audit_logs`);
    }
  } finally {
    await api.rows(`DROP FUNCTION ${name}()`);
  }
});

test("TC-005/006/007/029/036/037/038: truy cập theo nhiệm vụ, phân bổ lại và hủy đồng bộ", async () => {
  const { co, warehouses: [a, b, c], create, confirm, product } = await fixture([10, 10, 4]);
  const order = await create(10);
  await confirm(order, a);
  const { items: [original] } = await api.get(`/fulfillment?order_id=${order.id}`, co);
  const [staff, peer] = await Promise.all([api.makeAccount("warehouse01"), api.makeAccount("warehouse01")]);
  await Promise.all([staff, peer].map((member) => api.patch(`/fulfillment/staff/${member.id}`, co, { warehouse_id: a.id })));
  await api.patch(`/fulfillment/tasks/${original.task.id}`, co, { action: "assign", assignee_id: staff.id });
  assert.equal((await api.get(`/fulfillment?order_id=${order.id}`, staff)).items.length, 1);
  assert.deepEqual((await api.get(`/fulfillment?order_id=${order.id}`, peer)).items, []);
  const scoped = await api.get(`/orders/${order.id}`, staff);
  assert.equal(scoped.items[0].quantity, 10);
  assert.equal("recipient_name" in scoped, false);
  assert.equal("order_total_vnd" in scoped, false);
  assert.equal("unit_price_vnd_snapshot" in scoped.items[0], false);
  await api.get(`/orders/${order.id}`, peer, 404);
  await api.get(`/orders/${order.id}/availability`, staff, 403);
  await api.get(`/orders/${order.id}/audit`, staff, 403);

  const carrierId = randomUUID();
  await api.rows("INSERT INTO carriers (id,code,name,updated_at) VALUES ($1,$2,'Đối tác thử',now())", [
    carrierId, "S3-CO-" + carrierId.slice(0, 8).toUpperCase(),
  ]);
  const draft = await api.request("/carrier-demo/shipments", 201, {
    method: "POST", session: co, headers: { "Idempotency-Key": randomUUID() },
    body: { allocation_id: original.id, carrier_id: carrierId, handover_due_at: "2035-02-01T11:00:00Z" },
  });
  const reallocate = (warehouse, status) => api.post(`/orders/${order.id}/reallocate`, co, {
    allocation_id: original.id, warehouse_id: warehouse.id, reason: "Đổi kho do điều phối",
  }, status);
  await reallocate(c, 409);
  assert.equal((await api.stock(a.id, product.id)).reserved_quantity, 10);
  assert.equal((await api.get(`/carrier-demo/shipments/${draft.id}`, co)).status, "DRAFT");
  const replacement = await reallocate(b, 200);
  assert.notEqual(replacement.allocation_id, original.id);
  assert.equal((await api.get(`/carrier-demo/shipments/${draft.id}`, co)).status, "CANCELLED");
  assert.equal((await api.stock(a.id, product.id)).reserved_quantity, 0);
  assert.equal((await api.stock(b.id, product.id)).reserved_quantity, 10);
  await api.get(`/orders/${order.id}`, staff, 404);
  await api.post(`/orders/${order.id}/cancel`, co, { reason: "Khách hủy đơn" }, 200);
  assert.equal((await api.stock(b.id, product.id)).reserved_quantity, 0);
  assert.equal((await api.stock(b.id, product.id)).quantity, 10);
  const rows = await api.rows("SELECT status FROM warehouse_tasks WHERE allocation_id IN ($1,$2)", [original.id, replacement.allocation_id]);
  assert.deepEqual(rows.map((row) => row.status), ["CANCELLED", "CANCELLED"]);
});

test("TC-060: p95 đánh giá khả năng đáp ứng trên 12 kho và 24 dòng hàng", async (context) => {
  const co = await api.login("coordinator01");
  const prefix = "qa-p95-" + randomUUID().slice(0, 8);
  const warehouses = await api.rows(
    `INSERT INTO warehouses (id,warehouse_code,name,address,updated_at)
     SELECT gen_random_uuid(),$1 || '-w' || n,'Kho thử p95','Địa chỉ thử',now() FROM generate_series(1,12) n
     RETURNING id`, [prefix],
  );
  const products = await api.rows(
    `INSERT INTO products (id,product_code,name,unit,current_unit_price_vnd,updated_at)
     SELECT gen_random_uuid(),$1 || '-p' || n,'Sản phẩm thử p95','cai',1000,now() FROM generate_series(1,24) n
     RETURNING id`, [prefix],
  );
  await api.rows(
    `INSERT INTO inventories (id,warehouse_id,product_id,quantity,updated_at)
     SELECT gen_random_uuid(),wh.id,sku.id,30,now()
     FROM unnest($1::uuid[]) wh(id) CROSS JOIN unnest($2::uuid[]) sku(id)`,
    [warehouses.map((row) => row.id), products.map((row) => row.id)],
  );
  const order = await api.post("/orders", co, {
    order_code: prefix,
    recipient_name: "Người nhận mẫu",
    recipient_phone: "0900000012",
    delivery_address: "Địa chỉ thử nghiệm",
    items: products.map((product) => ({ product_id: product.id, quantity: 5 })),
  });
  const path = `/orders/${order.id}/availability`;
  const warm = await api.get(path, co);
  assert.equal(warm.warehouses.filter((row) => row.status === "ENOUGH").length, 12);
  const times = [];
  for (let sample = 0; sample < 30; sample += 1) {
    const start = performance.now();
    const result = await api.get(path, co);
    times.push(performance.now() - start);
    assert.equal(result.reservation_created, false);
    assert.equal(result.can_confirm, true);
  }
  times.sort((left, right) => left - right);
  const p95 = times[Math.ceil(times.length * 0.95) - 1];
  context.diagnostic(`availability HTTP p95=${p95.toFixed(1)}ms (30 requests, 12 fixture warehouses × 24 items)`);
  assert.ok(p95 <= 5000, `p95 ${p95.toFixed(1)}ms exceeds 5000ms`);
});

test("TC-035 QD-01: cho phép sửa liên hệ khi lập và hủy vận đơn nháp", async () => {
  const { co, warehouses: [warehouse], create, confirm, product } = await fixture([12]);
  const carrierCode = "QD01" + randomUUID().slice(0, 8).toUpperCase();
  const [carrier] = await api.rows(
    "INSERT INTO carriers (code,name,active,daily_lot_limit) VALUES ($1,$2,true,10) RETURNING id",
    [carrierCode, "Đối tác QD-01"],
  );
  const due = new Date(Date.now() + 2 * 86_400_000).toISOString();
  const shipmentBody = (allocationId) => ({
    allocation_id: allocationId,
    carrier_id: carrier.id,
    handover_due_at: due,
  });
  const makeShipment = (allocationId) => api.send("/carrier-demo/shipments", {
    method: "POST", session: co,
    headers: { "Idempotency-Key": `qd01-${randomUUID()}` },
    body: shipmentBody(allocationId),
  });

  const draft = await create(2);
  const confirmed = await confirm(draft, warehouse);
  const path = `/orders/${draft.id}`;
  const [{ id: allocationId }] = await api.rows(
    "SELECT id FROM allocations WHERE order_id=$1",
    [draft.id],
  );
  for (const forbidden of [
    { order_code: draft.order_code + "-changed" },
    { recipient_name: "Tên mới" },
    { expected_delivery_at: due },
    { items: [{ product_id: product.id, quantity: 2, unit_price_vnd: "1400" }] },
  ]) {
    const error = await api.patch(path, co, {
      ...forbidden,
      reason: "Thử sửa trường đã khóa",
    }, 409);
    assert.equal(error.code, "ORDER_FULFILLMENT_LOCKED");
  }
  const before = await api.get(path, co);
  const changed = await api.patch(path, co, {
    expected_version: before.version,
    recipient_phone: "0912345678",
    delivery_address: "Địa chỉ QD-01 trước vận đơn",
    reason: "Cập nhật liên hệ trước vận đơn",
  });
  assert.equal(changed.version, before.version + 1);
  assert.equal(changed.order_total_vnd, confirmed.order_total_vnd);
  assert.deepEqual(changed.items, confirmed.items);
  const created = await makeShipment(allocationId);
  assert.equal(created.status, 201, JSON.stringify(created.data));
  assert.equal(created.data.status, "DRAFT");
  const afterDraft = await api.patch(path, co, {
    expected_version: changed.version, delivery_address: "Sau khi lập vận đơn nháp",
    reason: "Đồng bộ địa chỉ sang vận đơn nháp",
  });
  const shipmentPath = `/carrier-demo/shipments/${created.data.id}`;
  const current = await api.get(shipmentPath, co);
  assert.equal(current.delivery_address, afterDraft.delivery_address);
  await api.post(shipmentPath + "/cancel", co, {
    expected_version: current.version, reason: "Kiểm tra mốc khóa",
  }, 200);
  const afterCancel = await api.patch(path, co, {
    expected_version: afterDraft.version, recipient_phone: "0987654321",
    reason: "Cập nhật điện thoại sau hủy vận đơn",
  });
  assert.equal(afterCancel.recipient_phone, "0987654321");
  assert.deepEqual(afterCancel.items, confirmed.items);

  const racingDraft = await create(2);
  await confirm(racingDraft, warehouse);
  const [{ id: racingAllocationId }] = await api.rows(
    "SELECT id FROM allocations WHERE order_id=$1", [racingDraft.id],
  );
  const racePath = `/orders/${racingDraft.id}`;
  const raceBefore = await api.get(racePath, co);
  const raceAddress = "Địa chỉ QD-01 thắng trước vận đơn";
  const [edit, shipment] = await Promise.all([
    api.send(racePath, { method: "PATCH", session: co,
      body: {
        expected_version: raceBefore.version,
        delivery_address: raceAddress,
        reason: "Cập nhật địa chỉ đồng thời lập vận đơn",
      } }),
    makeShipment(racingAllocationId),
  ]);
  assert.equal(shipment.status, 201, JSON.stringify(shipment.data));
  assert.equal(edit.status, 200, JSON.stringify(edit.data));
  const finalOrder = await api.get(racePath, co);
  assert.equal(finalOrder.delivery_address, raceAddress);
  assert.equal(finalOrder.version, raceBefore.version + 1);
  assert.equal((await api.get(`/carrier-demo/shipments/${shipment.data.id}`, co)).delivery_address, raceAddress);
  const audit = (await api.get(path + "/audit", co)).items;
  assert.equal(audit.filter((event) => event.action === "ORDER_UPDATED" && event.after_state.delivery_address === changed.delivery_address).length, 1);
});

test("TC-V2-02: GET /api/orders/suggest-code kiểm quyền, giữ mã nhập tay trong DB và tăng tuần tự theo ngày VN", async () => {
  const { co, product } = await fixture([5]);
  const staff = await api.login("warehouse01");

  const staffDenied = await api.get("/orders/suggest-code", staff, 403);
  assert.equal(staffDenied.code, "FORBIDDEN");

  const first = await api.get("/orders/suggest-code", co);
  const vnNow = new Date(Date.now() + 7 * 60 * 60 * 1000);
  const expectedPrefix = `dh-${vnNow.getUTCFullYear()}${String(vnNow.getUTCMonth() + 1).padStart(2, "0")}${String(vnNow.getUTCDate()).padStart(2, "0")}-`;
  assert.ok(first.order_code.startsWith(expectedPrefix), `Expected prefix ${expectedPrefix}, got ${first.order_code}`);
  const firstSeq = Number(first.order_code.slice(expectedPrefix.length));
  assert.ok(Number.isSafeInteger(firstSeq) && firstSeq >= 1);

  const manualCode = `dh-tu-nhap-${randomUUID().slice(0, 8)}`;
  const manualOrder = await api.post("/orders", co, {
    order_code: manualCode,
    recipient_name: "Khách nhập tay tích hợp",
    recipient_phone: "0909123456",
    delivery_address: "123 Cầu Giấy, Hà Nội",
    items: [{ product_id: product.id, quantity: 1 }],
  });
  const [savedManual] = await api.rows(
    "SELECT order_code, status, source FROM orders WHERE id=$1",
    [manualOrder.id],
  );
  assert.deepEqual(savedManual, {
    order_code: manualCode,
    status: "DRAFT",
    source: "MANUAL",
  });

  // Mã nhập tay không khớp tiền tố ngày hôm nay không làm nhảy số thứ tự gợi ý
  const afterManual = await api.get("/orders/suggest-code", co);
  assert.equal(afterManual.order_code, first.order_code);

  // Tạo đơn bằng đúng mã gợi ý -> lần gọi kế tiếp phải tăng tuần tự +1
  await api.post("/orders", co, {
    order_code: first.order_code,
    recipient_name: "Khách dùng mã gợi ý",
    recipient_phone: "0909123457",
    delivery_address: "124 Cầu Giấy, Hà Nội",
    items: [{ product_id: product.id, quantity: 1 }],
  });
  const next = await api.get("/orders/suggest-code", co);
  assert.equal(
    next.order_code,
    `${expectedPrefix}${String(firstSeq + 1).padStart(3, "0")}`,
  );
});
