const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const { db, send, request, login, get, post, patch, rows, stock, fixture } =
  setup(after);
const taskPath = (allocation) => "/fulfillment/tasks/" + allocation.task.id;

test("TC-040: mixed allocation preserves snapshots, updates availability, ledger and audit", async () => {
  const {
    co,
    product,
    warehouses: [first, second],
    order,
    line,
    approve,
  } = await fixture([10, 6]);
  const saved = await order(8);
  const result = await approve(saved, [
    line(saved, first, 5),
    line(saved, second, 3),
  ]);
  assert.equal(result.items.length, 2);
  for (const [warehouse, onHand, held] of [
    [first, 10, 5],
    [second, 6, 3],
  ]) {
    const allocation = result.items.find(
      (item) => item.warehouse_id === warehouse.id,
    );
    assert.equal(allocation.order_id, saved.id);
    assert.equal(allocation.status, "HELD");
    assert.equal(allocation.task.status, "PENDING");
    assert.deepEqual(
      allocation.items.map(
        ({ order_item_id, product_code, product_name, quantity, unit }) => [
          order_item_id,
          product_code,
          product_name,
          quantity,
          unit,
        ],
      ),
      [[saved.items[0].id, product.product_code, product.name, held, "cai"]],
    );
    assert.deepEqual(await stock(warehouse.id, product.id), {
      quantity: onHand,
      reserved_quantity: held,
      version: 2,
    });
    const movements = await rows(
      "SELECT movement_type,before_on_hand,after_on_hand,before_reserved,after_reserved,actor_id FROM inventory_movements WHERE warehouse_id=$1 AND product_id=$2 AND movement_type='RESERVE'",
      [warehouse.id, product.id],
    );
    assert.deepEqual(movements, [
      {
        movement_type: "RESERVE",
        before_on_hand: onHand,
        after_on_hand: onHand,
        before_reserved: 0,
        after_reserved: held,
        actor_id: co.id,
      },
    ]);
  }
  const persisted = await rows(
    "SELECT ai.quantity,wt.status FROM allocation_items ai JOIN allocations a ON a.id=ai.allocation_id JOIN warehouse_tasks wt ON wt.allocation_id=a.id WHERE a.order_id=$1 ORDER BY ai.quantity",
    [saved.id],
  );
  assert.deepEqual(persisted, [
    { quantity: 3, status: "PENDING" },
    { quantity: 5, status: "PENDING" },
  ]);
  const availability = await get("/orders/" + saved.id + "/availability", co);
  const atFirst = availability.warehouses.find(
    (warehouse) => warehouse.warehouse_id === first.id,
  );
  assert.equal(atFirst.items[0].available_quantity, 5);
  assert.equal(atFirst.items[0].shortage_quantity, 3);
  const records = await get("/orders/" + saved.id + "/audit", co);
  assert.ok(
    records.items.some(
      (record) =>
        record.actor_id === co.id && /ALLOC|RESERV/.test(record.action),
    ),
  );
  await patch(
    "/orders/" + saved.id,
    co,
    { delivery_address: "Địa chỉ mới" },
    409,
  );
  const belowHeld = await request(
    "/warehouses/" + first.id + "/inventory/" + product.id,
    422,
    {
      method: "PUT",
      session: co,
      body: { quantity: 4, expected_version: 2, reason: "Dưới lượng giữ" },
    },
  );
  assert.deepEqual(belowHeld.details, [
    { field: "quantity", reason: "below_reserved" },
  ]);
  assert.deepEqual(await stock(first.id, product.id), {
    quantity: 10,
    reserved_quantity: 5,
    version: 2,
  });
});

test("TC-041: invalid lines, insufficient stock and a failed ledger write leave no allocations", async () => {
  const {
    co,
    product,
    warehouses: [first, second],
    order,
    line,
    approve,
    approvalPath,
  } = await fixture([10, 2]);
  const saved = await order(6);
  assert.equal(
    (await approve(saved, [line(saved, first, 3)], 409)).code,
    "ALLOCATION_COVERAGE_MISMATCH",
  );
  assert.equal(
    (await approve(saved, [line(saved, first, 3), line(saved, first, 3)], 409))
      .code,
    "DUPLICATE_ALLOCATION_LINE",
  );
  assert.equal(
    (
      await approve(
        saved,
        [{ ...line(saved, first, 6), order_item_id: randomUUID() }],
        409,
      )
    ).code,
    "ALLOCATION_COVERAGE_MISMATCH",
  );
  // The transport limit must allow the S1 manual order maximum in a split plan.
  const duplicatePlan = Array.from({ length: 1000 }, () =>
    line(saved, first, 1),
  );
  assert.equal(
    (await approve(saved, duplicatePlan, 409)).code,
    "DUPLICATE_ALLOCATION_LINE",
  );
  const shortage = await approve(
    saved,
    [line(saved, first, 3), line(saved, second, 3)],
    409,
  );
  assert.equal(shortage.code, "INSUFFICIENT_AVAILABLE_STOCK");
  assert.equal(shortage.details[0].available, 2);
  assert.deepEqual(
    (await approve(saved, [line(saved, first, 0)], 400)).details,
    [{ field: "lines[0].quantity", reason: "positive_integer_required" }],
  );
  assert.equal(
    (await post(approvalPath(saved), co, undefined, 415)).code,
    "UNSUPPORTED_MEDIA_TYPE",
  );
  await patch("/warehouses/" + second.id, co, { active: false });
  assert.equal(
    (await approve(saved, [line(saved, first, 4), line(saved, second, 2)], 409))
      .code,
    "WAREHOUSE_INACTIVE",
  );
  await patch("/warehouses/" + second.id, co, { active: true });
  const constraint = "tc041_" + randomUUID().slice(0, 8);
  await db.query(
    "ALTER TABLE inventory_movements ADD CONSTRAINT " +
      constraint +
      " CHECK (movement_type <> 'RESERVE' OR warehouse_id <> '" +
      second.id +
      "')",
  );
  try {
    await approve(saved, [line(saved, first, 4), line(saved, second, 2)], 500);
  } finally {
    await db.query(
      "ALTER TABLE inventory_movements DROP CONSTRAINT " + constraint,
    );
  }
  assert.deepEqual(await stock(first.id, product.id), {
    quantity: 10,
    reserved_quantity: 0,
    version: 1,
  });
  assert.deepEqual(await stock(second.id, product.id), {
    quantity: 2,
    reserved_quantity: 0,
    version: 1,
  });
  assert.deepEqual(
    await rows("SELECT id FROM allocations WHERE order_id=$1", [saved.id]),
    [],
  );
  assert.deepEqual(
    await rows(
      "SELECT id FROM inventory_movements WHERE product_id=$1 AND movement_type='RESERVE'",
      [product.id],
    ),
    [],
  );
});

test("TC-042: concurrent approvals cannot reserve more than physical stock", async () => {
  const {
    co,
    product,
    warehouses: [warehouse],
    order,
    line,
    approvalPath,
  } = await fixture([6]);
  const first = await order(5);
  const second = await order(5);
  const approve = (saved) =>
    send(approvalPath(saved), {
      method: "POST",
      session: co,
      body: { lines: [line(saved, warehouse, 5)] },
    });
  const responses = await Promise.all([approve(first), approve(second)]);
  assert.deepEqual(responses.map(({ status }) => status).sort(), [201, 409]);
  assert.equal(
    responses.find(({ status }) => status === 409).data.code,
    "INSUFFICIENT_AVAILABLE_STOCK",
  );
  assert.deepEqual(await stock(warehouse.id, product.id), {
    quantity: 6,
    reserved_quantity: 5,
    version: 2,
  });
  assert.equal(
    (
      await rows(
        "SELECT count(*)::int AS total FROM allocations WHERE order_id=ANY($1)",
        [[first.id, second.id]],
      )
    )[0].total,
    1,
  );
});

test("TC-043 TC-044 TC-045: roles, discrepancy, one-time issue, release on cancel and refusal after issue", async () => {
  const {
    co,
    product,
    warehouses: [first, second],
    order,
    line,
    approve,
  } = await fixture([10, 10]);
  const staff = await login("warehouse01");
  const driver = await login("driver01");
  const saved = await order(6);
  const cancellable = await order(2);
  const { items } = await approve(saved, [
    line(saved, first, 4),
    line(saved, second, 2),
  ]);
  const {
    items: [toCancel],
  } = await approve(cancellable, [line(cancellable, second, 2)]);
  const a = items.find((item) => item.warehouse_id === first.id);
  const b = items.find((item) => item.warehouse_id === second.id);
  const task = taskPath(a);
  const staffPath = "/fulfillment/staff/" + staff.id;
  assert.deepEqual(
    (await get("/fulfillment/staff?q=warehouse01", co)).items.map(
      (item) => item.id,
    ),
    [staff.id],
  );
  assert.equal(
    (await get("/fulfillment?order_id=invalid", co, 400)).code,
    "VALIDATION_FAILED",
  );
  assert.deepEqual(await get("/fulfillment?order_id=" + randomUUID(), co), {
    items: [],
  });
  await get("/fulfillment", driver, 403);
  await get("/fulfillment", undefined, 401);
  await patch(staffPath, co, { warehouse_id: second.id });
  assert.equal(
    (await patch(task, staff, { action: "start" }, 404)).code,
    "TASK_NOT_FOUND",
  );
  assert.equal(
    (await patch(task, co, { action: "assign", assignee_id: staff.id }, 409))
      .code,
    "ASSIGNEE_WAREHOUSE_MISMATCH",
  );
  await patch(staffPath, co, { warehouse_id: first.id });
  assert.deepEqual(
    (await get("/fulfillment?order_id=" + saved.id, staff)).items.map(
      (item) => item.id,
    ),
    [a.id],
  );
  await patch(task, staff, { action: "assign", assignee_id: staff.id }, 403);
  await patch(task, co, { action: "assign", assignee_id: staff.id });
  assert.equal(
    (await patch(staffPath, co, { warehouse_id: second.id }, 409)).code,
    "STAFF_HAS_ACTIVE_TASKS",
  );
  assert.equal(
    (await patch(staffPath, co, { warehouse_id: null }, 409)).code,
    "STAFF_HAS_ACTIVE_TASKS",
  );
  assert.equal(
    (await rows("SELECT warehouse_id FROM users WHERE id=$1", [staff.id]))[0]
      .warehouse_id,
    first.id,
  );
  const warehouseChange = (
    await rows(
      "SELECT actor_id, before_state, after_state FROM audit_logs WHERE entity_type='USER' AND entity_id=$1 AND action='WAREHOUSE_STAFF_ASSIGNED' AND after_state->>'warehouse_id'=$2",
      [staff.id, first.id],
    )
  )[0];
  assert.deepEqual(warehouseChange, {
    actor_id: co.id,
    before_state: { warehouse_id: second.id },
    after_state: { warehouse_id: first.id },
  });
  await patch(task, staff, { action: "issue" }, 409);
  assert.equal(
    (await patch(task, staff, { action: "start" })).task.status,
    "IN_PROGRESS",
  );
  await patch(task, staff, { action: "report" }, 400);
  const report = await patch(task, staff, {
    action: "report",
    reason: "Sai lệch khi soạn",
  });
  assert.equal(report.task.status, "BLOCKED");
  assert.equal(report.task.reason, "Sai lệch khi soạn");
  await patch(task, staff, { action: "resume", reason: "Kiểm lại" }, 403);
  await patch(task, co, { action: "resume", reason: "Đã kiểm đếm" });
  await patch(task, staff, { action: "start" });
  await patch(task, staff, { action: "ready" });
  const issues = await Promise.all(
    [1, 2].map(() =>
      send(task, {
        method: "PATCH",
        session: staff,
        body: { action: "issue" },
      }),
    ),
  );
  assert.deepEqual(issues.map(({ status }) => status).sort(), [200, 409]);
  assert.equal(
    issues.find(({ status }) => status === 200).data.status,
    "ISSUED",
  );
  const unassigned = await patch(staffPath, co, { warehouse_id: null });
  assert.equal(unassigned.warehouse_id, null);
  assert.deepEqual(
    (
      await rows(
        "SELECT actor_id, before_state, after_state FROM audit_logs WHERE entity_type='USER' AND entity_id=$1 AND action='WAREHOUSE_STAFF_ASSIGNED' AND after_state->>'warehouse_id' IS NULL ORDER BY created_at DESC LIMIT 1",
        [staff.id],
      )
    )[0],
    {
      actor_id: co.id,
      before_state: { warehouse_id: first.id },
      after_state: { warehouse_id: null },
    },
  );
  assert.deepEqual(await stock(first.id, product.id), {
    quantity: 6,
    reserved_quantity: 0,
    version: 3,
  });
  assert.equal(
    (
      await rows(
        "SELECT count(*)::int AS total FROM inventory_movements WHERE warehouse_id=$1 AND product_id=$2 AND movement_type='DEDUCT'",
        [first.id, product.id],
      )
    )[0].total,
    1,
  );
  const history = (await get("/orders/" + saved.id + "/audit", co)).items;
  const expectTaskEvent = (action, actor, before, after, reason = null) => {
    const event = history.find(
      (item) =>
        item.action === "WAREHOUSE_TASK_" + action &&
        item.after_state.task_id === a.task.id,
    );
    assert.equal(event.actor_id, actor);
    assert.equal(event.before_state.task_status, before);
    assert.equal(event.after_state.task_status, after);
    assert.equal(event.reason, reason);
  };
  expectTaskEvent("ASSIGN", co.id, "PENDING", "ASSIGNED");
  expectTaskEvent(
    "REPORT",
    staff.id,
    "IN_PROGRESS",
    "BLOCKED",
    "Sai lệch khi soạn",
  );
  expectTaskEvent("RESUME", co.id, "BLOCKED", "ASSIGNED", "Đã kiểm đếm");
  expectTaskEvent("READY", staff.id, "IN_PROGRESS", "READY");
  expectTaskEvent("ISSUE", staff.id, "READY", "ISSUED");
  await post(
    "/orders/" + saved.id + "/cancel",
    co,
    { reason: "Cố hủy sau xuất" },
    409,
  );
  assert.deepEqual(await stock(second.id, product.id), {
    quantity: 10,
    reserved_quantity: 4,
    version: 3,
  });
  await post(
    "/orders/" + cancellable.id + "/cancel",
    co,
    { reason: "Hủy trước xuất" },
    200,
  );
  const result = await rows(
    "SELECT a.status,wt.status AS task_status,o.status AS order_status FROM allocations a JOIN warehouse_tasks wt ON wt.allocation_id=a.id JOIN orders o ON o.id=a.order_id WHERE a.id=ANY($1) ORDER BY a.status",
    [[b.id, toCancel.id]],
  );
  assert.deepEqual(result, [
    { status: "HELD", task_status: "PENDING", order_status: "CONFIRMED" },
    {
      status: "CANCELLED",
      task_status: "CANCELLED",
      order_status: "CANCELLED",
    },
  ]);
  assert.deepEqual(await stock(second.id, product.id), {
    quantity: 10,
    reserved_quantity: 2,
    version: 4,
  });
  assert.ok(
    (await get("/orders/" + cancellable.id + "/audit", co)).items.some(
      (event) =>
        event.action === "FULFILLMENT_CANCELLED" &&
        event.actor_id === co.id &&
        event.before_state.status === "HELD" &&
        event.after_state.status === "CANCELLED" &&
        event.reason === "Hủy trước xuất",
    ),
  );
  assert.deepEqual(
    await rows(
      "SELECT before_reserved,after_reserved FROM inventory_movements WHERE warehouse_id=$1 AND product_id=$2 AND movement_type='RELEASE'",
      [second.id, product.id],
    ),
    [{ before_reserved: 4, after_reserved: 2 }],
  );
});

test("TC-048: warehouse deactivation winning the row lock prevents reservation", async () => {
  const { Client } = require("pg");
  const {
    co,
    product,
    warehouses: [warehouse],
    order,
    line,
    approvalPath,
  } = await fixture([6]);
  const saved = await order(5);
  const blocker = new Client({
    connectionString: process.env.AUTH_TEST_DATABASE_URL,
  });
  await blocker.connect();
  let pending;
  try {
    const blockerId = (await blocker.query("SELECT pg_backend_pid() AS id"))
      .rows[0].id;
    await blocker.query("BEGIN");
    await blocker.query("UPDATE warehouses SET active=false WHERE id=$1", [
      warehouse.id,
    ]);
    pending = send(approvalPath(saved), {
      method: "POST",
      session: co,
      body: { lines: [line(saved, warehouse, 5)] },
    });
    let waiting = false;
    const end = Date.now() + 2500;
    while (Date.now() < end) {
      const blocked = await rows(
        "SELECT pid FROM pg_stat_activity WHERE wait_event_type='Lock' AND $1 = ANY(pg_blocking_pids(pid))",
        [blockerId],
      );
      if (blocked.length > 0) {
        waiting = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.ok(
      waiting,
      "Approval must wait until the warehouse active flag is stable",
    );
    await blocker.query("COMMIT");
    const outcome = await pending;
    assert.equal(outcome.status, 409);
    assert.equal(outcome.data.code, "WAREHOUSE_INACTIVE");
    assert.deepEqual(await stock(warehouse.id, product.id), {
      quantity: 6,
      reserved_quantity: 0,
      version: 1,
    });
    assert.deepEqual(
      await rows("SELECT id FROM allocations WHERE order_id=$1", [saved.id]),
      [],
    );
  } finally {
    await blocker.query("ROLLBACK");
    await pending?.catch(() => {});
    await blocker.end();
  }
});
