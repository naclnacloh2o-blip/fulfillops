const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const { get, login, makeAccount, patch, post, request, rows, send, stock } =
  setup(after);

const token = () => randomUUID().replaceAll("-", "").slice(0, 12);
const futureDue = () => new Date(Date.now() + 86_400_000).toISOString();

async function adminSession() {
  const id = randomUUID();
  const username = `qa-admin-${token()}`;
  await rows(
    `INSERT INTO users(id,username,password_hash,role,active,version,updated_at)
     SELECT $1,$2,password_hash,'ADMIN',true,1,now()
     FROM users WHERE username='coordinator01'`,
    [id, username],
  );
  return login(username);
}

async function catalog(coordinator, quantity = 30) {
  const suffix = token();
  const product = await post("/products", coordinator, {
    product_code: `inactive-p-${suffix}`,
    name: "Sản phẩm kiểm thử inactive",
    unit: "cai",
    current_unit_price_vnd: "1000",
  });
  const warehouse = await post("/warehouses", coordinator, {
    warehouse_code: `inactive-w-${suffix}`,
    name: "Kho kiểm thử inactive",
    address: "Hà Nội",
  });
  await request(`/warehouses/${warehouse.id}/inventory/${product.id}`, 200, {
    method: "PUT",
    session: coordinator,
    body: { quantity, reason: "Khởi tạo dữ liệu inactive" },
  });
  return { product, warehouse };
}

async function readyLot({ coordinator, staff, product, warehouse, quantity }) {
  const order = await post("/orders", coordinator, {
    order_code: `inactive-o-${token()}`,
    recipient_name: "Khách kiểm thử",
    recipient_phone: "0900000014",
    delivery_address: "Hà Nội",
    items: [{ product_id: product.id, quantity }],
  });
  await post(
    `/orders/${order.id}/confirm`,
    coordinator,
    { warehouse_id: warehouse.id },
    200,
  );
  const allocation = (
    await get(`/fulfillment?order_id=${order.id}`, coordinator)
  ).items[0];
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
  return { order, allocation };
}

async function draftShipment(coordinator, allocationId, carrierId) {
  return request("/carrier-demo/shipments", 201, {
    method: "POST",
    session: coordinator,
    headers: { "Idempotency-Key": `inactive-${randomUUID()}` },
    body: {
      allocation_id: allocationId,
      carrier_id: carrierId,
      handover_due_at: futureDue(),
    },
  });
}

async function handover(coordinator, shipment, status = 200) {
  return request(`/carrier-demo/shipments/${shipment.id}/handover`, status, {
    method: "POST",
    session: coordinator,
    body: {
      expected_version: shipment.version,
      evidence: "Biên bản bàn giao inactive",
      lines: shipment.lines.map((line) => ({
        allocation_item_id: line.allocation_item_id,
        actual_quantity: line.quantity,
      })),
    },
  });
}

test("TC-013: ngừng đối tác chặn nghiệp vụ mới, cho đổi nháp và không cản trở đối soát cũ", async () => {
  const coordinator = await login("coordinator01");
  const staff = await makeAccount("warehouse01");
  const admin = await adminSession();
  const { product, warehouse } = await catalog(coordinator, 30);
  const carrierA = await post("/admin/carriers", admin, {
    code: `CA_${token().toUpperCase()}`,
    name: "Đối tác sẽ ngừng",
  });
  const carrierB = await post("/admin/carriers", admin, {
    code: `CB_${token().toUpperCase()}`,
    name: "Đối tác thay thế",
  });

  const handedLot = await readyLot({
    coordinator,
    staff,
    product,
    warehouse,
    quantity: 5,
  });
  const handedDraft = await draftShipment(
    coordinator,
    handedLot.allocation.id,
    carrierA.id,
  );
  const handed = await handover(coordinator, handedDraft);
  assert.equal(handed.status, "HANDED_OVER");

  const pendingLot = await readyLot({
    coordinator,
    staff,
    product,
    warehouse,
    quantity: 4,
  });
  const pendingDraft = await draftShipment(
    coordinator,
    pendingLot.allocation.id,
    carrierA.id,
  );
  const newLot = await readyLot({
    coordinator,
    staff,
    product,
    warehouse,
    quantity: 3,
  });

  await patch(
    `/admin/carriers/${carrierA.id}`,
    coordinator,
    {
      active: false,
      expected_version: carrierA.version,
    },
    403,
  );
  const inactive = await patch(`/admin/carriers/${carrierA.id}`, admin, {
    active: false,
    expected_version: carrierA.version,
  });
  assert.equal(inactive.active, false);

  const choices = await get(
    `/carrier-demo/carriers/eligible?handover_due_at=${encodeURIComponent(futureDue())}`,
    coordinator,
  );
  assert.deepEqual(
    choices.items.find((item) => item.id === carrierA.id).exclusion_reasons,
    ["CARRIER_INACTIVE"],
  );
  const blockedNew = await send("/carrier-demo/shipments", {
    method: "POST",
    session: coordinator,
    headers: { "Idempotency-Key": `inactive-new-${randomUUID()}` },
    body: {
      allocation_id: newLot.allocation.id,
      carrier_id: carrierA.id,
      handover_due_at: futureDue(),
    },
  });
  assert.equal(blockedNew.status, 409);
  assert.equal(blockedNew.data.code, "CARRIER_INACTIVE");
  assert.equal(
    (await handover(coordinator, pendingDraft, 409)).code,
    "CARRIER_INACTIVE",
  );

  const reassigned = await patch(
    `/carrier-demo/shipments/${pendingDraft.id}`,
    coordinator,
    {
      expected_version: pendingDraft.version,
      carrier_id: carrierB.id,
      reason: "Đổi do đối tác cũ ngừng hoạt động",
    },
  );
  assert.equal(reassigned.carrier_id, carrierB.id);

  const result = await request(
    `/reconciliation/shipments/${handed.id}/results`,
    201,
    {
      method: "POST",
      session: coordinator,
      headers: { "Idempotency-Key": `result-${randomUUID()}` },
      body: {
        lines: [
          {
            allocation_item_id: handed.lines[0].allocation_item_id,
            delivered_quantity: 4,
            reason: "Khách chưa nhận đủ",
          },
        ],
      },
    },
  );
  assert.equal(result.outcome, "PARTIAL");
  await get("/reconciliation/returns/eligible", coordinator, 403);
  const beforeReturn = await stock(warehouse.id, product.id);
  const receipt = await request("/reconciliation/returns", 201, {
    method: "POST",
    session: staff,
    headers: { "Idempotency-Key": `return-${randomUUID()}` },
    body: {
      delivery_attempt_id: result.delivery_attempt_id,
      lines: [
        {
          allocation_item_id: handed.lines[0].allocation_item_id,
          eligible_quantity: 1,
          damaged_quantity: 0,
        },
      ],
    },
  });
  assert.ok(receipt.return_receipt_id);
  const afterReturn = await stock(warehouse.id, product.id);
  assert.equal(afterReturn.quantity, beforeReturn.quantity + 1);

  const actions = (
    await rows(
      `SELECT action FROM audit_logs
       WHERE entity_id=ANY($1::uuid[]) ORDER BY created_at,id`,
      [[carrierA.id, pendingDraft.id, handed.id]],
    )
  ).map((row) => row.action);
  assert.ok(actions.includes("CARRIER_UPDATED"));
  assert.ok(actions.includes("CARRIER_SHIPMENT_UPDATED"));
  assert.ok(actions.includes("DELIVERY_RESULT_RECORDED"));
});

test("TC-018: kho và sản phẩm inactive chặn luồng mới nhưng nhiệm vụ cũ vẫn hoàn tất", async () => {
  const coordinator = await login("coordinator01");
  const staff = await makeAccount("warehouse01");
  const { product, warehouse } = await catalog(coordinator, 20);
  const carrier = (
    await rows(
      `INSERT INTO carriers(code,name,active)
       VALUES($1,'Đối tác TC-018',true) RETURNING id`,
      [`TC18_${token().toUpperCase()}`],
    )
  )[0];

  const order = await post("/orders", coordinator, {
    order_code: `tc18-old-${token()}`,
    recipient_name: "Khách cũ",
    recipient_phone: "0900000018",
    delivery_address: "Hà Nội",
    items: [{ product_id: product.id, quantity: 5 }],
  });
  await post(
    `/orders/${order.id}/confirm`,
    coordinator,
    { warehouse_id: warehouse.id },
    200,
  );
  const allocation = (
    await get(`/fulfillment?order_id=${order.id}`, coordinator)
  ).items[0];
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
  await patch(`/warehouses/${warehouse.id}`, staff, { active: false }, 403);
  await patch(`/products/${product.id}`, staff, { active: false }, 403);
  const held = await stock(warehouse.id, product.id);
  assert.deepEqual([held.quantity, held.reserved_quantity], [20, 5]);

  assert.equal(
    (
      await patch(
        `/warehouses/${warehouse.id}`,
        coordinator,
        { active: false },
        409,
      )
    ).code,
    "CATALOG_CONFIRMATION_REQUIRED",
  );
  await patch(`/warehouses/${warehouse.id}`, coordinator, {
    active: false,
    acknowledge_warnings: true,
  });
  await patch(`/products/${product.id}`, coordinator, {
    active: false,
    acknowledge_warnings: true,
  });

  assert.equal(
    (
      await post(
        "/orders",
        coordinator,
        {
          order_code: `tc18-new-${token()}`,
          recipient_name: "Khách mới",
          recipient_phone: "0900000019",
          delivery_address: "Hà Nội",
          items: [{ product_id: product.id, quantity: 1 }],
        },
        422,
      )
    ).code,
    "PRODUCT_INACTIVE",
  );

  const activeProduct = await post("/products", coordinator, {
    product_code: `tc18-active-${token()}`,
    name: "Sản phẩm còn hoạt động",
    unit: "cai",
    current_unit_price_vnd: "1000",
  });
  await request(
    `/warehouses/${warehouse.id}/inventory/${activeProduct.id}`,
    200,
    {
      method: "PUT",
      session: coordinator,
      body: { quantity: 10, reason: "Tồn tại kho inactive" },
    },
  );
  const newOrder = await post("/orders", coordinator, {
    order_code: `tc18-wh-${token()}`,
    recipient_name: "Khách kho inactive",
    recipient_phone: "0900000020",
    delivery_address: "Hà Nội",
    items: [{ product_id: activeProduct.id, quantity: 1 }],
  });
  assert.equal(
    (
      await post(
        `/orders/${newOrder.id}/confirm`,
        coordinator,
        { warehouse_id: warehouse.id },
        409,
      )
    ).code,
    "WAREHOUSE_INACTIVE",
  );

  await patch(`/fulfillment/tasks/${allocation.task.id}`, staff, {
    action: "ready",
  });
  const shipment = await draftShipment(coordinator, allocation.id, carrier.id);
  const completed = await handover(coordinator, shipment);
  assert.equal(completed.status, "HANDED_OVER");
  const [task] = await rows("SELECT status FROM warehouse_tasks WHERE id=$1", [
    allocation.task.id,
  ]);
  assert.equal(task.status, "ISSUED");
  const finalBalance = await stock(warehouse.id, product.id);
  assert.deepEqual(
    [finalBalance.quantity, finalBalance.reserved_quantity],
    [15, 0],
  );

  const history = await get(
    `/warehouses/${warehouse.id}/inventory/${product.id}/movements`,
    coordinator,
  );
  assert.equal(history.items[0].movement_type, "DEDUCT");
  assert.equal(history.items[0].reference_id, allocation.id);
  const saved = await get(`/orders/${order.id}`, coordinator);
  assert.equal(saved.id, order.id);
  const auditActions = (
    await rows(
      `SELECT action FROM audit_logs
       WHERE entity_id=ANY($1::uuid[]) ORDER BY created_at,id`,
      [[product.id, warehouse.id, shipment.id]],
    )
  ).map((row) => row.action);
  assert.ok(auditActions.includes("PRODUCT_UPDATED"));
  assert.ok(auditActions.includes("WAREHOUSE_UPDATED"));
  assert.ok(auditActions.includes("CARRIER_SHIPMENT_HANDED_OVER"));
});
