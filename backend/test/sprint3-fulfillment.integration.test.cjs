const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const { login, makeAccount, send, patch, get, rows, stock } = setup(after);

test("TC-042 transfers an open task with a reason without changing its reservation", async () => {
  const coordinator = await login("coordinator01");
  const staff = await makeAccount("warehouse01");
  const replacement = await makeAccount("warehouse01");
  const suffix = `transfer-${randomUUID().slice(0, 8)}`;
  const product = await send("/products", {
    method: "POST",
    session: coordinator,
    body: {
      product_code: suffix,
      name: "Sản phẩm kiểm thử chuyển giao",
      unit: "cai",
      current_unit_price_vnd: "1000",
    },
  });
  assert.equal(product.status, 201);
  const warehouse = await send("/warehouses", {
    method: "POST",
    session: coordinator,
    body: {
      warehouse_code: suffix,
      name: "Kho kiểm thử chuyển giao",
      address: "Địa chỉ kiểm thử",
    },
  });
  assert.equal(warehouse.status, 201);
  const inventory = await send(
    `/warehouses/${warehouse.data.id}/inventory/${product.data.id}`,
    {
      method: "PUT",
      session: coordinator,
      body: { quantity: 10, reason: "Kiểm kê đầu kỳ" },
    },
  );
  assert.equal(inventory.status, 200);
  await patch(`/fulfillment/staff/${staff.id}`, coordinator, {
    warehouse_id: warehouse.data.id,
  });
  await patch(`/fulfillment/staff/${replacement.id}`, coordinator, {
    warehouse_id: warehouse.data.id,
  });

  const draft = await send("/orders", {
    method: "POST",
    session: coordinator,
    body: {
      order_code: `${suffix}-order`,
      recipient_name: "Khách kiểm thử",
      recipient_phone: "0900000000",
      delivery_address: "Địa chỉ nhận",
      items: [{ product_id: product.data.id, quantity: 4 }],
    },
  });
  assert.equal(draft.status, 201);
  const confirmed = await send(`/orders/${draft.data.id}/confirm`, {
    method: "POST",
    session: coordinator,
    body: { warehouse_id: warehouse.data.id },
  });
  assert.equal(confirmed.status, 200);
  const allocations = await get(
    `/fulfillment?order_id=${draft.data.id}`,
    coordinator,
  );
  const [allocation] = allocations.items;
  const savedOrder = draft.data;
  const taskPath = `/fulfillment/tasks/${allocation.task.id}`;
  await patch(taskPath, coordinator, {
    action: "assign",
    assignee_id: staff.id,
  });
  await patch(taskPath, staff, { action: "start" });
  const originalAssignedAt = "2026-01-15T04:00:00.000Z";
  await rows("UPDATE warehouse_tasks SET assigned_at=$2 WHERE id=$1", [
    allocation.task.id,
    originalAssignedAt,
  ]);

  await rows("UPDATE users SET active=false WHERE id=$1", [staff.id]);
  const staffUsername = (await rows("SELECT username FROM users WHERE id=$1", [staff.id]))[0].username;
  const replacementUsername = (await rows("SELECT username FROM users WHERE id=$1", [replacement.id]))[0].username;
  const lockedView = await get(`/fulfillment?order_id=${savedOrder.id}`, coordinator);
  assert.equal(lockedView.items[0].task.assignee_username, staffUsername);
  assert.equal(lockedView.items[0].task.assignee_active, false);
  const missingReason = await patch(
    taskPath,
    coordinator,
    { action: "transfer", assignee_id: replacement.id },
    400,
  );
  assert.equal(missingReason.code, "VALIDATION_FAILED");

  const transferred = await patch(taskPath, coordinator, {
    action: "transfer",
    assignee_id: replacement.id,
    reason: "Nhân viên hiện tại không thể tiếp tục",
  });
  assert.equal(transferred.task.status, "IN_PROGRESS");
  assert.equal(transferred.task.assignee_id, replacement.id);
  assert.equal(transferred.task.assignee_username, replacementUsername);
  assert.equal(transferred.task.assignee_active, true);
  assert.equal(
    (
      await rows("SELECT assigned_at FROM warehouse_tasks WHERE id=$1", [
        allocation.task.id,
      ])
    )[0].assigned_at.toISOString(),
    originalAssignedAt,
  );
  assert.deepEqual(
    await stock(warehouse.data.id, product.data.id),
    {
      quantity: 10,
      reserved_quantity: 4,
      version: 2,
    },
  );

  const event = (
    await get(`/orders/${savedOrder.id}/audit`, coordinator)
  ).items.find((item) => item.action === "WAREHOUSE_TASK_TRANSFERRED");
  assert.equal(event.actor_id, coordinator.id);
  assert.equal(event.before_state.task_id, allocation.task.id);
  assert.equal(event.before_state.task_status, "IN_PROGRESS");
  assert.equal(event.before_state.assignee_id, staff.id);
  assert.equal(event.before_state.assigned_at, originalAssignedAt);
  assert.equal(event.after_state.task_status, "IN_PROGRESS");
  assert.equal(event.after_state.assignee_id, replacement.id);
  assert.equal(event.after_state.assigned_at, originalAssignedAt);
  assert.ok(Date.parse(event.after_state.transferred_at));
  assert.equal(event.reason, "Nhân viên hiện tại không thể tiếp tục");

  await rows("UPDATE warehouse_tasks SET assigned_at=NULL WHERE id=$1", [
    allocation.task.id,
  ]);
  await rows("UPDATE users SET active=true WHERE id=$1", [staff.id]);
  await patch(taskPath, coordinator, {
    action: "transfer",
    assignee_id: staff.id,
    reason: "Dữ liệu cũ chưa có mốc phân công",
  });
  assert.equal(
    (
      await rows("SELECT assigned_at FROM warehouse_tasks WHERE id=$1", [
        allocation.task.id,
      ])
    )[0].assigned_at,
    null,
  );
  const legacyEvent = (
    await get(`/orders/${savedOrder.id}/audit`, coordinator)
  ).items.find(
    (item) =>
      item.action === "WAREHOUSE_TASK_TRANSFERRED" &&
      item.reason === "Dữ liệu cũ chưa có mốc phân công",
  );
  assert.equal(legacyEvent.before_state.assigned_at, null);
  assert.equal(legacyEvent.after_state.assigned_at, null);
  assert.ok(Date.parse(legacyEvent.after_state.transferred_at));

  const cancelled = await send(`/orders/${savedOrder.id}/cancel`, {
    method: "POST",
    session: coordinator,
    body: { reason: "Kết thúc dữ liệu kiểm thử" },
  });
  assert.equal(cancelled.status, 200);
  const endedTransfer = await patch(
    taskPath,
    coordinator,
    {
      action: "transfer",
      assignee_id: staff.id,
      reason: "Không được chuyển nhiệm vụ đã kết thúc",
    },
    409,
  );
  assert.equal(endedTransfer.code, "TASK_STATE_CONFLICT");
});

test("TC-V2-03: giữ hàng 1 kho cho đơn CONFIRMED lịch sử chưa có phân bổ và chặn các ca lỗi + duyệt lặp", async () => {
  const coordinator = await login("coordinator01");
  const staff = await login("warehouse01");
  const suffix = `legacy-${randomUUID().slice(0, 8)}`;

  const product = await send("/products", {
    method: "POST",
    session: coordinator,
    body: {
      product_code: suffix,
      name: "Sản phẩm kiểm thử đơn lịch sử",
      unit: "cai",
      current_unit_price_vnd: "10000",
    },
  });
  assert.equal(product.status, 201);

  const whEnough = await send("/warehouses", {
    method: "POST",
    session: coordinator,
    body: { warehouse_code: `${suffix}-a`, name: "Kho đủ hàng", address: "Hà Nội" },
  });
  const whShort = await send("/warehouses", {
    method: "POST",
    session: coordinator,
    body: { warehouse_code: `${suffix}-b`, name: "Kho thiếu hàng", address: "TP.HCM" },
  });
  assert.equal(whEnough.status, 201);
  assert.equal(whShort.status, 201);

  assert.equal(
    (await send(`/warehouses/${whEnough.data.id}/inventory/${product.data.id}`, {
      method: "PUT",
      session: coordinator,
      body: { quantity: 20, reason: "Khởi tạo tồn kiểm thử đơn lịch sử" },
    })).status,
    200,
  );
  assert.equal(
    (await send(`/warehouses/${whShort.data.id}/inventory/${product.data.id}`, {
      method: "PUT",
      session: coordinator,
      body: { quantity: 3, reason: "Khởi tạo tồn thiếu kiểm thử đơn lịch sử" },
    })).status,
    200,
  );

  // Tạo đơn DRAFT bình thường để kiểm 409 ORDER_STATE_CONFLICT
  const draftOrder = await send("/orders", {
    method: "POST",
    session: coordinator,
    body: {
      order_code: `${suffix}-draft`,
      recipient_name: "Khách nháp",
      recipient_phone: "0900111222",
      delivery_address: "Hà Nội",
      items: [{ product_id: product.data.id, quantity: 4 }],
    },
  });
  assert.equal(draftOrder.status, 201);

  // Chèn đơn lịch sử CONFIRMED chưa có phân bổ (mô phỏng DB nâng cấp trước Sprint 3)
  const legacyOrderId = randomUUID();
  const legacyItemId = randomUUID();
  await rows(
    `INSERT INTO orders(id,order_code,recipient_name,recipient_phone,delivery_address,status,created_by,confirmed_by,confirmed_at,source,updated_at,item_type_count,order_total_vnd)
     VALUES($1,$2,'Khách lịch sử S2','0900333444','Hà Nội','CONFIRMED',$3,$3,now(),NULL,now(),1,'80000')`,
    [legacyOrderId, `${suffix}-ord`, coordinator.id],
  );
  await rows(
    `INSERT INTO order_items(id,order_id,product_id,quantity,product_code_snapshot,product_name_snapshot,unit_snapshot,unit_price_vnd_snapshot)
     VALUES($1,$2,$3,8,$4,'Sản phẩm kiểm thử đơn lịch sử','cai',10000)`,
    [legacyItemId, legacyOrderId, product.data.id, suffix],
  );

  // 5 ca âm tính: Staff 403, chia 2 kho, thiếu dòng, kho thiếu tồn, đơn DRAFT
  const staffForbidden = await send(`/fulfillment/orders/${legacyOrderId}/approve`, {
    method: "POST",
    session: staff,
    body: { lines: [{ order_item_id: legacyItemId, warehouse_id: whEnough.data.id, quantity: 8 }] },
  });
  assert.equal(staffForbidden.status, 403);

  const splitTwoWarehouses = await send(`/fulfillment/orders/${legacyOrderId}/approve`, {
    method: "POST",
    session: coordinator,
    body: {
      lines: [
        { order_item_id: legacyItemId, warehouse_id: whEnough.data.id, quantity: 5 },
        { order_item_id: legacyItemId, warehouse_id: whShort.data.id, quantity: 3 },
      ],
    },
  });
  assert.equal(splitTwoWarehouses.status, 409);
  assert.equal(splitTwoWarehouses.data.code, "SINGLE_WAREHOUSE_REQUIRED");

  const mismatchCoverage = await send(`/fulfillment/orders/${legacyOrderId}/approve`, {
    method: "POST",
    session: coordinator,
    body: { lines: [{ order_item_id: legacyItemId, warehouse_id: whEnough.data.id, quantity: 4 }] },
  });
  assert.equal(mismatchCoverage.status, 409);
  assert.equal(mismatchCoverage.data.code, "ALLOCATION_COVERAGE_MISMATCH");

  const shortageStock = await send(`/fulfillment/orders/${legacyOrderId}/approve`, {
    method: "POST",
    session: coordinator,
    body: { lines: [{ order_item_id: legacyItemId, warehouse_id: whShort.data.id, quantity: 8 }] },
  });
  assert.equal(shortageStock.status, 409);
  assert.equal(shortageStock.data.code, "INSUFFICIENT_AVAILABLE_STOCK");

  const draftConflict = await send(`/fulfillment/orders/${draftOrder.data.id}/approve`, {
    method: "POST",
    session: coordinator,
    body: { lines: [{ order_item_id: draftOrder.data.items[0].id, warehouse_id: whEnough.data.id, quantity: 4 }] },
  });
  assert.equal(draftConflict.status, 409);
  assert.equal(draftConflict.data.code, "ORDER_STATE_CONFLICT");

  assert.deepEqual(await stock(whEnough.data.id, product.data.id), {
    quantity: 20,
    reserved_quantity: 0,
    version: 1,
  });
  assert.deepEqual(await rows("SELECT id FROM allocations WHERE order_id=$1", [legacyOrderId]), []);

  // Ca thành công: duyệt giữ đủ 1 kho
  const approved = await send(`/fulfillment/orders/${legacyOrderId}/approve`, {
    method: "POST",
    session: coordinator,
    body: { lines: [{ order_item_id: legacyItemId, warehouse_id: whEnough.data.id, quantity: 8 }] },
  });
  assert.equal(approved.status, 201, JSON.stringify(approved.data));
  assert.equal(approved.data.items.length, 1);
  assert.equal(approved.data.items[0].status, "HELD");
  assert.equal(approved.data.items[0].task.status, "PENDING");

  assert.deepEqual(await stock(whEnough.data.id, product.data.id), {
    quantity: 20,
    reserved_quantity: 8,
    version: 2,
  });
  const movements = await rows(
    "SELECT movement_type, before_reserved, delta_reserved, after_reserved, reason FROM inventory_movements WHERE reference_id=$1",
    [approved.data.items[0].id],
  );
  assert.deepEqual(movements, [
    {
      movement_type: "RESERVE",
      before_reserved: 0,
      delta_reserved: 8,
      after_reserved: 8,
      reason: "Duyệt phân bổ đơn hàng xác nhận lịch sử",
    },
  ]);
  const audits = await rows(
    "SELECT action, actor_id, reason FROM audit_logs WHERE entity_id=$1 AND action='ALLOCATION_RESERVED'",
    [legacyOrderId],
  );
  assert.equal(audits.length, 1);
  assert.equal(audits[0].actor_id, coordinator.id);
  assert.equal(audits[0].reason, "Duyệt phân bổ đơn hàng xác nhận lịch sử");

  // Chặn duyệt lặp lần 2 -> 409 ORDER_ALREADY_ALLOCATED, tồn giữ không đổi
  const duplicate = await send(`/fulfillment/orders/${legacyOrderId}/approve`, {
    method: "POST",
    session: coordinator,
    body: { lines: [{ order_item_id: legacyItemId, warehouse_id: whEnough.data.id, quantity: 8 }] },
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.data.code, "ORDER_ALREADY_ALLOCATED");
  assert.deepEqual(await stock(whEnough.data.id, product.data.id), {
    quantity: 20,
    reserved_quantity: 8,
    version: 2,
  });
});
