const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");
const { get, login, makeAccount, patch, post, rows, request, stock } =
  setup(after);

const code = () => "qa-" + randomUUID().slice(0, 10);
const warehouse = (co) =>
  post("/warehouses", co, {
    warehouse_code: code(),
    name: "Kho kiểm thử",
    address: "Hà Nội",
  });
const staffPath = (user) => "/fulfillment/staff/" + user.id;
const audit = (id, action) =>
  rows(
    "SELECT actor_id, reason FROM audit_logs WHERE entity_id=$1 AND action=$2",
    [id, action],
  );

test("TC-039: gán, chuyển và gỡ kho có nhật ký, từ chối kho ngừng hoạt động", async () => {
  const co = await login("coordinator01");
  const user = await makeAccount("warehouse01");
  const a = await warehouse(co),
    b = await warehouse(co),
    c = await warehouse(co);
  await rows("UPDATE warehouses SET active=false WHERE id=$1", [c.id]);
  for (const warehouse_id of [a.id, b.id, null]) {
    await patch(staffPath(user), co, { warehouse_id });
    assert.deepEqual(
      await rows("SELECT warehouse_id FROM users WHERE id=$1", [user.id]),
      [{ warehouse_id }],
    );
  }
  assert.equal(
    (await patch(staffPath(user), co, { warehouse_id: c.id }, 409)).code,
    "WAREHOUSE_INACTIVE",
  );
  const events = await audit(user.id, "WAREHOUSE_STAFF_ASSIGNED");
  assert.equal(events.length, 3);
  assert.ok(events.every((row) => row.actor_id === co.id));
});

async function heldOrder(co) {
  const wh = await warehouse(co);
  const product = await post("/products", co, {
    product_code: code(),
    name: "Áo",
    unit: "cai",
    current_unit_price_vnd: "150000",
  });
  await request("/warehouses/" + wh.id + "/inventory/" + product.id, 200, {
    session: co,
    method: "PUT",
    body: { quantity: 100, reason: "Kiểm kê đầu kỳ" },
  });
  const order = await post("/orders", co, {
    order_code: code(),
    recipient_name: "Khách mẫu",
    recipient_phone: "0900000014",
    delivery_address: "Hà Nội",
    items: [{ product_id: product.id, quantity: 10 }],
  });
  await post(
    "/orders/" + order.id + "/confirm",
    co,
    { warehouse_id: wh.id },
    200,
  );
  const [lot] = (await get("/fulfillment?order_id=" + order.id, co)).items;
  return { wh, product, order, lot, balance: () => stock(wh.id, product.id) };
}

test("TC-035: sau xác nhận, khóa dòng hàng và từ chối sửa lẫn liên hệ với số lượng", async () => {
  const co = await login("coordinator01");
  const { order, product } = await heldOrder(co);
  const path = "/orders/" + order.id;
  for (const data of [
    { items: [{ product_id: product.id, quantity: 3 }] },
    {
      recipient_phone: "0900000111",
      delivery_address: "Đà Nẵng",
      items: [{ product_id: product.id, quantity: 1 }],
    },
  ]) {
    await patch(path, co, { ...data, reason: "Thử đổi số lượng sau xác nhận" }, 409);
  }
  const saved = await get(path, co);
  assert.equal(saved.recipient_phone, "0900000014");
  assert.equal(saved.delivery_address, "Hà Nội");
  assert.equal(saved.items[0].quantity, 10);
});

test("TC-040..043: chặn chuyển kho khi còn việc, xử lý sai lệch và bàn giao nhiệm vụ", async () => {
  const co = await login("coordinator01");
  const { wh, lot, balance } = await heldOrder(co);
  const other = await warehouse(co);
  const staff = await makeAccount("warehouse01"),
    substitute = await makeAccount("warehouse01");
  const inactive = await makeAccount("warehouse01"),
    outside = await makeAccount("warehouse01");
  for (const user of [staff, substitute, inactive, outside]) {
    await patch(staffPath(user), co, {
      warehouse_id: user === outside ? other.id : wh.id,
    });
  }
  await rows("UPDATE users SET active=false WHERE id=$1", [inactive.id]);
  const path = "/fulfillment/tasks/" + lot.task.id;
  const assign = (user, status = 200) =>
    patch(
      path,
      co,
      {
        action: "assign",
        assignee_id: user.id,
        reason: "Bàn giao ca",
      },
      status,
    );
  const locked = async (expected) => {
    assert.equal(
      (
        await rows("SELECT status FROM warehouse_tasks WHERE id=$1", [
          lot.task.id,
        ])
      )[0].status,
      expected,
    );
    for (const warehouse_id of [null, other.id]) {
      assert.equal(
        (await patch(staffPath(staff), co, { warehouse_id }, 409)).code,
        "STAFF_HAS_ACTIVE_TASKS",
      );
    }
  };
  assert.equal(lot.task.status, "PENDING");
  for (const invalid of [outside, inactive]) {
    assert.equal(
      (await assign(invalid, 409)).code,
      "ASSIGNEE_WAREHOUSE_MISMATCH",
    );
  }
  const start = await balance();
  await assign(staff);
  await locked("ASSIGNED");
  await patch(path, staff, { action: "start" });
  await locked("IN_PROGRESS");
  await patch(path, staff, { action: "report", reason: "Thiếu một áo" });
  await locked("BLOCKED");
  assert.equal(
    (await audit(lot.id, "WAREHOUSE_TASK_REPORT"))[0].reason,
    "Thiếu một áo",
  );
  await patch(path, staff, { action: "ready" }, 409);
  await patch(path, co, { action: "resume", reason: "Đã tìm đủ" });
  await patch(path, staff, { action: "start" });
  await patch(path, staff, { action: "ready" });
  await locked("READY");
  await rows("UPDATE users SET active=false WHERE id=$1", [staff.id]);
  const transfer = { action: "transfer", assignee_id: substitute.id, reason: "Bàn giao ca" };
  await assign(substitute, 409);
  await patch(path, substitute, transfer, 403);
  await patch(path, co, { ...transfer, assignee_id: staff.id }, 409);
  for (const invalid of [outside, inactive]) {
    const error = await patch(path, co, { ...transfer, assignee_id: invalid.id }, 409);
    assert.equal(error.code, "ASSIGNEE_WAREHOUSE_MISMATCH");
  }
  const transferred = await patch(path, co, transfer);
  assert.equal(transferred.task.status, "READY");
  assert.equal(
    (
      await rows("SELECT assignee_id FROM warehouse_tasks WHERE id=$1", [
        lot.task.id,
      ])
    )[0].assignee_id,
    substitute.id,
  );
  assert.equal(
    (await audit(lot.id, "WAREHOUSE_TASK_TRANSFERRED")).filter(
      (r) => r.reason === "Bàn giao ca" && r.actor_id === co.id,
    ).length,
    1,
  );
  assert.deepEqual(await balance(), start);
});

test("TC-046, TC-042: sửa, hủy nháp giữ nguyên số dư và khóa thao tác sau bàn giao", async () => {
  const co = await login("coordinator01");
  const carriers = await rows(
    "INSERT INTO carriers(code,name) VALUES ($1,'A'),($2,'B') RETURNING id",
    [code().toUpperCase(), code().toUpperCase()],
  );
  const base = "/carrier-demo/shipments";
  for (const handover of [false, true]) {
    const { wh, lot, balance } = await heldOrder(co);
    const staff = await makeAccount("warehouse01");
    const task = "/fulfillment/tasks/" + lot.task.id;
    await patch(staffPath(staff), co, { warehouse_id: wh.id });
    await patch(task, co, { action: "assign", assignee_id: staff.id });
    await patch(task, staff, { action: "start" });
    await patch(task, staff, { action: "ready" });
    const due = new Date(Date.now() + 86400000).toISOString();
    const draft = await request(base, 201, {
      method: "POST",
      session: co,
      headers: { "Idempotency-Key": randomUUID() },
      body: {
        allocation_id: lot.id,
        carrier_id: carriers[0].id,
        handover_due_at: due,
      },
    });
    const path = base + "/" + draft.id;
    const edit = {
      carrier_id: carriers[1].id,
      handover_due_at: due,
      reason: "Đổi đối tác",
    };
    if (!handover) {
      const updated = await patch(path, co, {
        ...edit,
        expected_version: draft.version,
      });
      assert.equal(updated.carrier_id, carriers[1].id);
      await post(
        path + "/cancel",
        co,
        { expected_version: updated.version, reason: "Lập lại" },
        200,
      );
      for (const action of ["UPDATED", "CANCELLED"]) {
        assert.equal(
          (await audit(draft.id, "CARRIER_SHIPMENT_" + action))[0].actor_id,
          co.id,
        );
      }
      const saved = await balance();
      assert.deepEqual([saved.quantity, saved.reserved_quantity], [100, 10]);
    } else {
      const sent = await post(
        path + "/handover",
        co,
        {
          expected_version: draft.version,
          evidence: "BB-14",
          lines: draft.lines.map((line) => ({
            allocation_item_id: line.allocation_item_id,
            actual_quantity: line.quantity,
          })),
        },
        200,
      );
      assert.equal(sent.status, "HANDED_OVER");
      await patch(path, co, { ...edit, expected_version: sent.version }, 409);
      await post(
        path + "/cancel",
        co,
        { expected_version: sent.version, reason: "Lập lại" },
        409,
      );
      const replacement = await makeAccount("warehouse01");
      await patch(staffPath(replacement), co, { warehouse_id: wh.id });
      await patch(
        task,
        co,
        { action: "transfer", assignee_id: replacement.id, reason: "Đổi ca" },
        409,
      );
    }
  }
});

test("TC-002, TC-004: từ chối đăng nhập đồng nhất và chặn ghi với phiên không hợp lệ", async () => {
  const user = await makeAccount("coordinator01");
  const locked = await makeAccount("coordinator01");
  await rows("UPDATE users SET active=false WHERE id=$1", [locked.id]);
  const names = await rows(
    "SELECT username,active FROM users WHERE id IN ($1,$2) ORDER BY active DESC",
    [user.id, locked.id],
  );
  const sessions = () =>
    rows("SELECT id FROM sessions WHERE user_id IN ($1,$2) ORDER BY id", [
      user.id,
      locked.id,
    ]);
  const before = await sessions();
  const password =
    process.env.FULFILLOPS_DEMO_PASSWORD ?? "FulfillOps-Demo-2026!";
  const messages = new Set();
  for (const [name, pass] of [
    [code(), password],
    [names[0].username, "wrong"],
    [names[1].username, password],
  ]) {
    const denied = await post(
      "/auth/login",
      null,
      { username: name, password: pass },
      401,
    );
    assert.equal(denied.code, "INVALID_CREDENTIALS");
    messages.add(denied.message);
  }
  assert.equal(messages.size, 1);
  assert.deepEqual(await sessions(), before);
  const warehouse_code = code();
  const headers = {
    "content-type": "application/json",
    origin: "http://localhost:5173",
    cookie: user.cookie,
    "x-csrf-token": user.csrf,
  };
  const write = (h) =>
    fetch(process.env.AUTH_TEST_BASE_URL + "/api/warehouses", {
      method: "POST",
      headers: h,
      body: JSON.stringify({
        warehouse_code,
        name: "Kho bị chặn",
        address: "Hà Nội",
      }),
    });
  for (const key of ["origin", "x-csrf-token"]) {
    for (const value of [null, "invalid"]) {
      const h = { ...headers };
      if (value === null) delete h[key];
      else h[key] = value;
      const res = await write(h);
      assert.ok([400, 403].includes(res.status), String(res.status));
    }
  }
  await rows(
    "UPDATE sessions SET expires_at=now()-interval '1 minute',created_at=now()-interval '1 hour' WHERE user_id=$1",
    [user.id],
  );
  assert.equal((await write(headers)).status, 401);
  const fresh = await login(names[0].username);
  await rows("UPDATE sessions SET revoked_at=now() WHERE user_id=$1", [
    user.id,
  ]);
  assert.equal(
    (
      await write({
        ...headers,
        cookie: fresh.cookie,
        "x-csrf-token": fresh.csrf,
      })
    ).status,
    401,
  );
  assert.deepEqual(
    await rows("SELECT id FROM warehouses WHERE warehouse_code=$1", [
      warehouse_code,
    ]),
    [],
  );
});
