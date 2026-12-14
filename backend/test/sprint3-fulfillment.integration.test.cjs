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

  await rows("UPDATE users SET active=false WHERE id=$1", [staff.id]);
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
  assert.equal(event.after_state.task_status, "IN_PROGRESS");
  assert.equal(event.after_state.assignee_id, replacement.id);
  assert.equal(event.reason, "Nhân viên hiện tại không thể tiếp tục");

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
