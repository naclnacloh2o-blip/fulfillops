const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const {
  fixture,
  request,
  send,
  post,
  get,
  patch,
  stock,
  rows,
  login,
  issue,
  makeAccount,
} = setup(after);
const prefix = "/carrier-demo/shipments";
const cmd = (path, session, body, status = 201, key = randomUUID()) =>
  request(path, status, {
    method: "POST",
    session,
    body,
    headers: { "idempotency-key": key },
  });

const id = () => randomUUID().slice(0, 8);
const carrier = (admin, limit) =>
  post("/admin/carriers", admin, {
    code: "QA-" + id(),
    name: "Đối tác kiểm thử",
    daily_lot_limit: limit,
  });
const dueToday = () => {
  const d = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  return d + "T23:59:59.999+07:00";
};
async function shipment(c, allocation, partner, due = dueToday(), key) {
  return cmd(
    prefix,
    c.co,
    {
      allocation_id: allocation.id,
      carrier_id: partner.id,
      handover_due_at: due,
    },
    201,
    key,
  );
}
function handover(c, draft, status = 200) {
  return post(
    prefix + "/" + draft.id + "/handover",
    c.co,
    {
      expected_version: draft.version,
      evidence: "Biên bản nhận lô giả lập",
      lines: draft.lines.map((l) => ({
        allocation_item_id: l.allocation_item_id,
        actual_quantity: l.quantity,
      })),
    },
    status,
  );
}
function result(c, handed, scenario, status = 201, key) {
  return cmd(
    prefix + "/" + handed.id + "/simulator/result",
    c.co,
    { expected_version: handed.version, scenario },
    status,
    key,
  );
}
function receive(staff, attempt, eligible, ineligible = 0, status = 201, key) {
  const line = attempt.lines.find((l) => l.outcome !== "FULL");
  return cmd(
    "/control/returns",
    staff,
    {
      delivery_attempt_id: attempt.id,
      lines: [
        {
          allocation_item_id: line.allocation_item_id,
          eligible_quantity: eligible,
          not_eligible_quantity: ineligible,
          ...(ineligible ? { condition_reason: "Bao bì hỏng" } : {}),
        },
      ],
    },
    status,
    key,
  );
}
function retry(c, root, line, quantity, status = 201) {
  return cmd(
    "/control/carrier-retries",
    c.co,
    {
      root_allocation_id: root.id,
      lines: [{ order_item_id: line.id, quantity }],
      reason: "Giao lại phần đã về kho",
    },
    status,
  );
}
function close(c, order, status, unrecoverable = []) {
  return cmd(
    "/control/orders/" + order.id + "/close-short",
    c.co,
    {
      expected_version: order.version,
      reason: "Kết thúc phần thiếu",
      evidence: "Biên bản đối soát DEMO",
      unrecoverable,
    },
    status,
  );
}
function progress(order) {
  return order.items.map(({ delivery_progress: p }) => [
    p.delivered_quantity,
    p.missing_quantity,
    p.failed_quantity,
  ]);
}

test("TC-111, 115, 118, 119, 121, 123–125, 141–145: hai kho, tín hiệu hoàn, thực nhận và giao đủ qua lô con", async () => {
  assert.deepEqual(await get("/carrier-demo/mode"), { enabled: true });
  const c = await fixture([6, 4]);
  const [a, b] = c.warehouses;
  const x = c.product;
  const y = await post("/products", c.co, {
    product_code: x.product_code + "-y",
    name: "Hàng Y",
    unit: "cai",
    current_unit_price_vnd: "2000",
    unit_weight_kg: "0.5",
  });
  await request("/warehouses/" + a.id + "/inventory/" + y.id, 200, {
    method: "PUT",
    session: c.co,
    body: { quantity: 4 },
  });
  const order = await c.order(10, {
    items: [
      { product_id: x.id, quantity: 10 },
      { product_id: y.id, quantity: 4 },
    ],
  });
  const [ix, iy] = order.items;
  const held = await c.approve(order, [
    c.line(order, a, 6),
    c.line(order, b, 4),
    { order_item_id: iy.id, warehouse_id: a.id, quantity: 4 },
  ]);
  const lotA = held.items.find((l) => l.warehouse_id === a.id);
  const lotB = held.items.find((l) => l.warehouse_id === b.id);
  const [staffA, staffB, admin] = await Promise.all([
    makeAccount("warehouse01"),
    makeAccount("warehouse01"),
    login("admin01"),
  ]);
  const partner = await carrier(admin, 10);
  const createA = {
    allocation_id: lotA.id,
    carrier_id: partner.id,
    handover_due_at: dueToday(),
  };
  await cmd(prefix, c.co, createA, 409);
  await issue(c.co, staffA, lotA);
  await issue(c.co, staffB, lotB);
  assert.equal((await stock(a.id, y.id)).quantity, 0);
  const draft = await shipment(c, lotA, partner);
  assert.equal(draft.status, "DRAFT");
  const handed = await handover(c, draft);
  const key = randomUUID();
  const first = await result(c, handed, "DEMO_SPLIT_A", 201, key);
  assert.deepEqual(await result(c, handed, "DEMO_SPLIT_A", 201, key), first);
  assert.equal(first.attempt.source, "DEMO_SERVICE");
  assert.deepEqual(progress(await get("/orders/" + order.id, c.co)), [
    [6, 4, 0],
    [2, 2, 2],
  ]);
  assert.equal(
    (await get("/orders?q=" + order.order_code, c.co)).items[0]
      .short_item_count,
    2,
  );
  const receiptCount = (
    await rows(
      "SELECT count(*)::int AS total FROM return_receipts WHERE allocation_id=$1",
      [lotA.id],
    )
  )[0].total;
  const signal = await cmd(
    prefix + "/" + draft.id + "/simulator/return-expected",
    c.co,
    { expected_version: first.shipment.version },
  );
  assert.equal(signal.lines[0].expected_quantity, 2);
  assert.equal(
    (
      await rows(
        "SELECT count(*)::int AS total FROM return_receipts WHERE allocation_id=$1",
        [lotA.id],
      )
    )[0].total,
    receiptCount,
  );
  assert.equal((await stock(a.id, y.id)).quantity, 0);
  await receive(staffB, first.attempt, 2, 0, 403);
  const receiptKey = randomUUID();
  const receipt = await receive(staffA, first.attempt, 2, 0, 201, receiptKey);
  assert.deepEqual(
    await receive(staffA, first.attempt, 2, 0, 201, receiptKey),
    receipt,
  );
  assert.equal((await stock(a.id, y.id)).quantity, 2);
  assert.deepEqual(progress(await get("/orders/" + order.id, c.co)), [
    [6, 4, 0],
    [2, 2, 0],
  ]);
  await retry(c, lotA, iy, 3, 409);
  const child = await retry(c, lotA, iy, 2);
  assert.equal(child.retry_no, 1);
  await issue(c.co, staffA, {
    warehouse_id: a.id,
    task: { id: child.task_id },
  });
  await result(c, await handover(c, await shipment(c, child, partner)), "FULL");
  await result(c, await handover(c, await shipment(c, lotB, partner)), "FULL");
  const done = await get("/orders/" + order.id, c.co);
  assert.deepEqual(progress(done), [
    [10, 0, 0],
    [4, 0, 0],
  ]);
  assert.equal(done.fulfillment_outcome, "DELIVERED");
  assert.equal((await stock(a.id, y.id)).quantity, 0);
  assert.equal((await stock(a.id, y.id)).reserved_quantity, 0);
  assert.equal(
    done.allocations.find((l) => l.id === child.id).root_allocation_id,
    lotA.id,
  );
  console.log("DEMO completed order", order.order_code);
});

test("TC-124, 126, 146–152: race nhận hoàn/giao lại, dùng đủ hai lượt xuất và đóng thiếu có chứng cứ", async () => {
  const c = await fixture([5]);
  const [warehouse] = c.warehouses;
  const order = await c.order(5);
  const held = await c.approve(order, [c.line(order, warehouse, 5)]);
  const root = held.items[0];
  const staff = await makeAccount("warehouse01");
  const admin = await login("admin01");
  const partner = await carrier(admin, 10);
  await close(c, order, 409);
  await issue(c.co, staff, root);
  await close(c, order, 409);
  const hand = await handover(c, await shipment(c, root, partner));
  await close(c, order, 409);
  const first = await result(c, hand, "FAILED");
  await close(c, order, 409);
  const raced = await Promise.all([
    receive(staff, first.attempt, 3, 1)
      .then(() => 201)
      .catch(() => 409),
    receive(staff, first.attempt, 3, 1)
      .then(() => 201)
      .catch(() => 409),
  ]);
  assert.deepEqual(raced.sort(), [201, 409]);
  assert.equal((await stock(warehouse.id, c.product.id)).quantity, 3);
  await receive(staff, first.attempt, 1);
  const line = order.items[0];
  const approve = () =>
    send("/control/carrier-retries", {
      method: "POST",
      session: c.co,
      headers: { "idempotency-key": randomUUID() },
      body: {
        root_allocation_id: root.id,
        lines: [{ order_item_id: line.id, quantity: 3 }],
        reason: "QA race",
      },
    });
  const approvals = await Promise.all([approve(), approve()]);
  assert.deepEqual(approvals.map((r) => r.status).sort(), [201, 409]);
  const abandoned = approvals.find((r) => r.status === 201).data;
  await cmd(
    "/control/carrier-retries/" + abandoned.id + "/cancel",
    c.co,
    { reason: "Đổi lô trước xuất" },
    200,
  );
  assert.equal((await stock(warehouse.id, c.product.id)).reserved_quantity, 0);

  for (let n = 1; n <= 2; n++) {
    const child = await retry(c, root, line, 3);
    assert.equal(child.retry_no, n);
    assert.equal(child.root_allocation_id, root.id);
    await issue(c.co, staff, {
      warehouse_id: warehouse.id,
      task: { id: child.task_id },
    });
    const failed = await result(
      c,
      await handover(c, await shipment(c, child, partner)),
      "FAILED",
    );
    await receive(staff, failed.attempt, n === 1 ? 3 : 2);
  }
  const capped = await retry(c, root, line, 1, 409);
  assert.equal(capped.code, "REISSUE_LIMIT_EXCEEDED");
  const beforeClose = await get("/orders/" + order.id, c.co);
  assert.deepEqual(progress(beforeClose), [[0, 5, 1]]);
  const failedLine = beforeClose.allocations
    .flatMap((l) => l.lines)
    .find((line) => line.unreconciled_quantity === 1);
  const before = await stock(warehouse.id, c.product.id);
  const completed = await close(c, beforeClose, 200, [
    {
      allocation_item_id: failedLine.allocation_item_id,
      quantity: 1,
      evidence: "Đối soát xác nhận không thể thu hồi",
    },
  ]);
  assert.equal(completed.fulfillment_outcome, "CLOSED_SHORT");
  assert.equal(completed.status, "CONFIRMED");
  assert.deepEqual(progress(completed), [[0, 5, 0]]);
  assert.deepEqual(await stock(warehouse.id, c.product.id), before);
  assert.equal(
    (
      await rows(
        "SELECT count(*)::int AS total FROM audit_logs WHERE entity_id=$1 AND action='ORDER_CLOSED_SHORT'",
        [order.id],
      )
    )[0].total,
    1,
  );
});

test("TC-108–110, 112, 114, 116–117, 133–137: quyền, tranh suất, nháp chuyển/hủy và bàn giao nguyên lô", async () => {
  const c = await fixture([5, 5]);
  const admin = await login("admin01");
  const empty = await carrier(admin, null);
  const one = await carrier(admin, 1);
  const two = await carrier(admin, 2);
  await get("/admin/carriers", c.co, 403);
  await get(prefix, admin, 403);
  const order = await c.order(10, {
    expected_delivery_at: new Date(Date.now() + 2 * 86_400_000).toISOString(),
  });
  const held = await c.approve(
    order,
    c.warehouses.map((w) => c.line(order, w, 5)),
  );
  const staff = await makeAccount("warehouse01");
  for (const lot of held.items) await issue(c.co, staff, lot);
  const due = dueToday();
  const lookup = () =>
    get(
      "/carrier-demo/carriers/eligible?handover_due_at=" +
        encodeURIComponent(due) +
        "&page_size=100",
      c.co,
    );
  assert.equal(
    (await lookup()).items.find((r) => r.id === empty.id).eligible,
    false,
  );
  const make = (lot) => ({
    allocation_id: lot.id,
    carrier_id: one.id,
    handover_due_at: due,
  });
  const keys = [randomUUID(), randomUUID()];
  const results = await Promise.all(
    held.items.map((lot, index) =>
      send(prefix, {
        method: "POST",
        session: c.co,
        body: make(lot),
        headers: { "idempotency-key": keys[index] },
      }),
    ),
  );
  assert.deepEqual(results.map((v) => v.status).sort(), [201, 409]);
  const index = results.findIndex((v) => v.status === 201);
  const draft = results[index].data;
  assert.equal(results[1 - index].data.code, "CARRIER_DAILY_CAPACITY_EXCEEDED");
  assert.deepEqual(
    await cmd(prefix, c.co, make(held.items[index]), 201, keys[index]),
    draft,
  );
  assert.equal(
    (await lookup()).items.find((r) => r.id === one.id).remaining_capacity,
    0,
  );
  const moved = await patch(prefix + "/" + draft.id, c.co, {
    expected_version: draft.version,
    carrier_id: two.id,
    reason: "Chuyển chỗ",
  });
  assert.equal(
    (await lookup()).items.find((r) => r.id === one.id).remaining_capacity,
    1,
  );
  await patch(
    "/admin/carriers/" + two.id,
    admin,
    {
      expected_version: two.version,
      daily_lot_limit: null,
      reason: "Đổi hạn mức",
    },
    409,
  );
  await post(
    prefix + "/" + draft.id + "/cancel",
    c.co,
    { expected_version: moved.version, reason: "Bỏ kế hoạch" },
    200,
  );
  assert.equal(
    (await lookup()).items.find((r) => r.id === two.id).remaining_capacity,
    2,
  );
  const replacement = await shipment(c, held.items[index], one);
  await post(
    prefix + "/" + replacement.id + "/handover",
    c.co,
    { expected_version: replacement.version, evidence: "Đếm thiếu", lines: [] },
    400,
  );
  await post(
    prefix + "/" + replacement.id + "/handover-rejections",
    c.co,
    {
      expected_version: replacement.version,
      reason: "Carrier từ chối giả lập",
      lines: [],
    },
    200,
  );
  const checks = await Promise.all([
    handover(c, replacement)
      .then(() => 200)
      .catch(() => 409),
    handover(c, replacement)
      .then(() => 200)
      .catch(() => 409),
  ]);
  assert.deepEqual(checks.sort(), [200, 409]);
  await patch("/admin/carriers/" + one.id, admin, {
    expected_version: one.version,
    active: false,
    reason: "Ngừng tiếp nhận",
  });
  const saved = await get(prefix + "/" + replacement.id, c.co);
  const delivery = await result(c, saved, "FULL");
  assert.equal(delivery.shipment.status, "RESULT_RECORDED");
  console.log("DEMO browser allocation", held.items[1 - index].id);
  assert.equal((await get(prefix + "/" + draft.id, c.co)).status, "CANCELLED");
});

test("TC-104–107: Admin role scope, versions, session revoke and task reassignment", async () => {
  const c = await fixture([4]);
  const [warehouse] = c.warehouses;
  const admin = await login("admin01");
  const staff = await makeAccount("warehouse01");
  const replacement = await makeAccount("warehouse01");
  const saved = await c.order(4);
  const lot = (await c.approve(saved, [c.line(saved, warehouse, 4)])).items[0];
  const path = "/fulfillment/tasks/" + lot.task.id;
  const activeAdmin = await get("/admin/users/" + admin.id, admin);
  await patch(
    "/admin/users/" + admin.id,
    admin,
    { expected_version: activeAdmin.version, role: "COORDINATOR" },
    409,
  );
  await get("/admin/users", c.co, 403);
  await get("/admin/users", staff, 403);
  const loginName = "qa-admin-" + id();
  const account = await post("/admin/users", admin, {
    username: loginName,
    full_name: "QA quản trị",
    role: "WAREHOUSE_STAFF",
    password: "Demo-Testing-123!",
  });
  assert.equal(account.warehouse_id, null);
  assert.equal(
    (await get("/admin/users?role=WAREHOUSE_STAFF&q=" + loginName, admin))
      .items[0].id,
    account.id,
  );
  assert.equal("password_hash" in account, false);
  await post(
    "/admin/users",
    admin,
    {
      username: loginName,
      role: "WAREHOUSE_STAFF",
      password: "Demo-Testing-123!",
    },
    409,
  );
  const edit = (name) =>
    send("/admin/users/" + account.id, {
      method: "PATCH",
      session: admin,
      body: { expected_version: account.version, full_name: name },
    });
  assert.deepEqual(
    (await Promise.all([edit("Một"), edit("Hai")])).map((r) => r.status).sort(),
    [200, 409],
  );
  await patch("/fulfillment/staff/" + staff.id, c.co, {
    warehouse_id: warehouse.id,
  });
  await patch(path, c.co, { action: "assign", assignee_id: staff.id });
  const activeTask = (await patch(path, staff, { action: "start" })).task;
  const s = await get("/admin/users/" + staff.id, admin);
  assert.equal(
    (
      await patch(
        "/admin/users/" + staff.id,
        admin,
        { expected_version: s.version, role: "COORDINATOR" },
        409,
      )
    ).code,
    "ACTIVE_TASK_HANDOFF_REQUIRED",
  );
  const locked = await patch("/admin/users/" + staff.id, admin, {
    expected_version: s.version,
    active: false,
  });
  await get("/auth/me", staff, 401);
  const handoff = {
    expected_version: activeTask.version,
    assignee_id: replacement.id,
    reason: "Tài khoản cũ đã khóa",
  };
  await post(path + "/reassign", c.co, handoff, 409);
  await patch("/fulfillment/staff/" + replacement.id, c.co, {
    warehouse_id: warehouse.id,
  });
  const before = await stock(warehouse.id, c.product.id);
  const reassigned = await post(path + "/reassign", c.co, handoff, 201);
  assert.equal(reassigned.status, "ASSIGNED");
  assert.deepEqual(await stock(warehouse.id, c.product.id), before);
  await patch("/admin/users/" + staff.id, admin, {
    expected_version: locked.version,
    active: true,
    role: "COORDINATOR",
  });
  await get("/auth/me", staff, 401);
  await patch(path, replacement, { action: "start" });
});

test("TC-113, 127, 137–140: tra vận đơn, lọc quá hạn và audit sửa hạn giao đủ", async () => {
  const c = await fixture([3]);
  const admin = await login("admin01");
  const [warehouse] = c.warehouses;
  const staff = await makeAccount("warehouse01");
  const partner = await carrier(admin, 10);
  const future = new Date(Date.now() + 3 * 86_400_000).toISOString();
  const saved = await c.order(3, { expected_delivery_at: future });
  const lot = (await c.approve(saved, [c.line(saved, warehouse, 3)])).items[0];
  await issue(c.co, staff, lot);
  const create = {
    allocation_id: lot.id,
    carrier_id: partner.id,
    handover_due_at: future,
  };
  await cmd(prefix, c.co, create, 409);
  const draft = await shipment(c, lot, partner);
  const path = "/orders/" + saved.id + "/delivery-deadline";
  const reason = "Gia hạn để đối soát phần giao thiếu";
  const current = await get("/orders/" + saved.id, c.co);
  await patch(
    path,
    c.co,
    { expected_version: current.version, expected_delivery_at: null, reason },
    409,
  );
  await patch(
    path,
    c.co,
    {
      expected_version: current.version,
      expected_delivery_at: draft.handover_due_at,
      reason,
    },
    409,
  );
  await patch(
    path,
    staff,
    { expected_version: current.version, expected_delivery_at: future, reason },
    403,
  );
  const revised = await patch(path, c.co, {
    expected_version: current.version,
    expected_delivery_at: new Date(Date.now() + 4 * 86_400_000).toISOString(),
    reason,
  });
  assert.equal(revised.version, current.version + 1);
  await patch(
    path,
    c.co,
    { expected_version: current.version, expected_delivery_at: future, reason },
    409,
  );
  const past = new Date(Date.now() - 2 * 86_400_000).toISOString();
  const justBefore = new Date(Date.now() - 1000).toISOString();
  // Move test fixture clocks without sleeping across business-date boundaries.
  await rows("UPDATE carrier_shipments SET handover_due_at=$1 WHERE id=$2", [
    past,
    draft.id,
  ]);
  const overdue = await get(
    prefix +
      "?q=" +
      draft.tracking_code +
      "&handover_overdue=true&order_id=" +
      saved.id,
    c.co,
  );
  assert.equal(overdue.items[0].id, draft.id);
  assert.equal(overdue.items[0].handover_overdue, true);
  await handover(c, draft, 409);
  await rows("UPDATE carrier_shipments SET handover_due_at=$1 WHERE id=$2", [
    draft.handover_due_at,
    draft.id,
  ]);
  const hand = await handover(c, draft);
  await result(c, hand, "PARTIAL");
  await rows("UPDATE orders SET expected_delivery_at=$1 WHERE id=$2", [
    justBefore,
    saved.id,
  ]);
  const list = await get(
    "/orders?q=" +
      saved.order_code +
      "&delivery_deadline_status=OVERDUE&sort=expected_delivery_at_asc",
    c.co,
  );
  assert.equal(list.items[0].delivery_overdue, true);
  assert.equal(list.items[0].has_unresolved_failure, true);
  const detail = await get("/orders/" + saved.id, c.co);
  assert.equal(detail.delivery_deadline_status, "OVERDUE");
  assert.equal(
    (await get("/orders/" + saved.id + "/audit", c.co)).items.some(
      (a) => a.action === "ORDER_DELIVERY_DEADLINE_CHANGED",
    ),
    true,
  );
  assert.equal(
    (
      await rows(
        "SELECT count(*)::int AS total FROM operational_alerts WHERE entity_id=$1 AND rule_code='ORDER_DELIVERY_OVERDUE'",
        [saved.id],
      )
    )[0].total,
    0,
  );
});

test("TC-112, 119–120: tranh ghi cùng lô, replay đổi payload và rollback kết quả khi audit lỗi", async () => {
  const c = await fixture([4]);
  const admin = await login("admin01");
  const staff = await makeAccount("warehouse01");
  const [warehouse] = c.warehouses;
  const saved = await c.order(4);
  const lot = (await c.approve(saved, [c.line(saved, warehouse, 4)])).items[0];
  await issue(c.co, staff, lot);
  const partner = await carrier(admin, 10);
  const payload = {
    allocation_id: lot.id,
    carrier_id: partner.id,
    handover_due_at: dueToday(),
  };
  const key = randomUUID();
  const repeat = () => cmd(prefix, c.co, payload, 201, key);
  const [draft, duplicate] = await Promise.all([repeat(), repeat()]);
  assert.deepEqual(draft, duplicate);
  assert.equal(
    (await cmd(prefix, c.co, payload, 409)).code,
    "SHIPMENT_ALREADY_EXISTS",
  );
  assert.equal(
    (
      await cmd(
        prefix,
        c.co,
        { ...payload, delivery_note: "Đổi payload" },
        409,
        key,
      )
    ).code,
    "IDEMPOTENCY_CONFLICT",
  );
  await result(c, draft, "FULL", 409);
  const rejectedDraft = await post(
    prefix + "/" + draft.id + "/cancel",
    c.co,
    {
      expected_version: draft.version,
      reason: "Kiểm trạng thái hủy trước kết quả",
    },
    200,
  );
  await result(c, rejectedDraft, "FULL", 409);
  const newDraft = await cmd(prefix, c.co, payload);
  const handed = await handover(c, newDraft);

  const guard = "qa_simulator_" + id().replaceAll("-", "");
  await rows(`
    CREATE FUNCTION ${guard}() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN
      IF NEW.entity_id = '${newDraft.id}'::uuid AND NEW.action = 'CARRIER_SIMULATOR_RESULT_RECORDED' THEN
        RAISE EXCEPTION 'Audit failure fixture';
      END IF;
      RETURN NEW;
    END;
    $$;
    CREATE TRIGGER ${guard} BEFORE INSERT ON audit_logs FOR EACH ROW EXECUTE FUNCTION ${guard}();
  `);
  const simulatorKey = randomUUID();
  try {
    await result(c, handed, "FULL", 500, simulatorKey);
    const afterError = await get(prefix + "/" + newDraft.id, c.co);
    assert.equal(afterError.status, "HANDED_OVER");
    assert.equal(afterError.result, null);
    assert.deepEqual(
      await rows(
        "SELECT id FROM delivery_attempts WHERE carrier_shipment_id=$1",
        [newDraft.id],
      ),
      [],
    );
  } finally {
    await rows(
      `DROP TRIGGER ${guard} ON audit_logs; DROP FUNCTION ${guard}();`,
    );
  }
  const simulatePath = prefix + "/" + handed.id + "/simulator/result";
  const resultKeys = [simulatorKey, randomUUID()];
  const race = await Promise.all(
    resultKeys.map((key) =>
      send(simulatePath, {
        method: "POST",
        session: c.co,
        body: { expected_version: handed.version, scenario: "FULL" },
        headers: { "idempotency-key": key },
      }),
    ),
  );
  assert.deepEqual(race.map((reply) => reply.status).sort(), [201, 409]);
  const winner = race.findIndex((reply) => reply.status === 201);
  const replayKey = resultKeys[winner];
  const success = race[winner].data;
  assert.deepEqual(await result(c, handed, "FULL", 201, replayKey), success);
  assert.equal(
    (await result(c, handed, "FAILED", 409, replayKey)).code,
    "IDEMPOTENCY_CONFLICT",
  );
  assert.equal(success.attempt.lines.length, 1);
  assert.equal(success.attempt.lines[0].delivered_quantity, 4);
  assert.equal(
    (
      await rows(
        "SELECT count(*)::int AS total FROM delivery_attempts WHERE carrier_shipment_id=$1",
        [newDraft.id],
      )
    )[0].total,
    1,
  );
});
