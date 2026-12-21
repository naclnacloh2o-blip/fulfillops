const assert = require("node:assert/strict");
const { createHash, randomUUID } = require("node:crypto");
const { spawn } = require("node:child_process");
const { after, test } = require("node:test");
const { once } = require("node:events");
const { createServer } = require("node:net");
const path = require("node:path");
const { Client } = require("pg");

const base = process.env.AUTH_TEST_BASE_URL;
const rawDatabase = process.env.AUTH_TEST_DATABASE_URL;
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base || "") || !rawDatabase ||
    !/^postgres(?:ql)?:\/\//.test(rawDatabase)) {
  throw new Error("Release acceptance requires a local API and disposable PostgreSQL.");
}
const database = new URL(rawDatabase);
if (!["127.0.0.1", "localhost"].includes(database.hostname) ||
    !database.pathname.startsWith("/fulfillops_test")) {
  throw new Error("Release acceptance requires a local fulfillops_test database.");
}
const origin = "http://localhost:5173";
const password = process.env.FULFILLOPS_DEMO_PASSWORD ?? "FulfillOps-Demo-2026!";
const db = new Client({ connectionString: rawDatabase });
const connected = db.connect();
after(async () => { await connected; await db.end(); });

async function login(username, submittedPassword = password) {
  const result = await request("/auth/login", 200, {
    method: "POST", body: { username, password: submittedPassword },
    headers: { "user-agent": "FulfillOps acceptance test" },
  });
  const cookie = result.response.headers.getSetCookie().map((value) => value.split(";", 1)[0]);
  const session = cookie.find((value) => value.startsWith("fulfillops_session="));
  const csrf = cookie.find((value) => value.startsWith("fulfillops_csrf="));
  return { cookie: cookie.join("; "), csrf: decodeURIComponent(csrf.split("=")[1]),
    raw: decodeURIComponent(session.split("=")[1]), data: result.data };
}

async function request(path, status, { session, method = "GET", body, form, headers = {} } = {}) {
  const effective = { ...headers };
  if (method !== "GET") effective.origin = origin;
  if (session) {
    effective.cookie = session.cookie;
    if (method !== "GET") effective["x-csrf-token"] = session.csrf;
  }
  if (body !== undefined) effective["content-type"] = "application/json";
  const response = await fetch(base + "/api" + path, {
    method, headers: effective, body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
  });
  const data = response.status === 204 ? null : await response.json();
  assert.equal(response.status, status, method + " " + path + " " + JSON.stringify(data));
  return { response, data };
}

async function unusedLocalPort() {
  const listener = createServer();
  listener.listen(0, "127.0.0.1");
  await once(listener, "listening");
  const { port } = listener.address();
  listener.close();
  await once(listener, "close");
  return port;
}

const create = (path, session, body, status = 201) => request(path, status, { method: "POST", session, body });
const patch = (path, session, body, status = 200) => request(path, status, { method: "PATCH", session, body });
const put = (path, session, body, status = 200) => request(path, status, { method: "PUT", session, body });

test("TC-038: readiness reflects healthy and unavailable PostgreSQL without exposing connection settings", async () => {
  let start = performance.now();
  assert.deepEqual((await request("/health", 200)).data, { status: "ok" });
  assert.ok(performance.now() - start < 1000);
  start = performance.now();
  assert.deepEqual((await request("/health/database", 200)).data, { status: "ok" });
  assert.ok(performance.now() - start < 1000);

  const [apiPort, closedDatabasePort] = await Promise.all([unusedLocalPort(), unusedLocalPort()]);
  const unavailable = new URL(database);
  unavailable.port = String(closedDatabasePort);
  const server = spawn(process.execPath, [path.join(__dirname, "../dist/src/main.js")], {
    cwd: path.join(__dirname, ".."),
    env: { ...process.env, PORT: String(apiPort), HOST: "127.0.0.1", DATABASE_URL: unavailable.toString() },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let log = "";
  for (const stream of [server.stdout, server.stderr]) stream.on("data", (data) => { log += data; });
  try {
    const local = "http://127.0.0.1:" + apiPort + "/api/health";
    let ready = false;
    for (let i = 0; i < 40 && server.exitCode === null; i++) {
      if ((await fetch(local).catch(() => null))?.ok) { ready = true; break; }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.ok(ready, log);
    start = performance.now();
    const response = await fetch(local + "/database");
    const body = await response.text();
    assert.equal(response.status, 503);
    assert.ok(performance.now() - start < 4000);
    assert.equal(JSON.parse(body).code, "DATABASE_UNAVAILABLE");
    assert.ok(!body.includes(unavailable.toString()));
    assert.ok(!log.includes(unavailable.toString()));
  } finally {
    if (server.exitCode === null) {
      server.kill();
      await once(server, "exit");
    }
  }
});

test("TC-001 TC-002 TC-039: normalized login, negative credential parity and session metadata in PostgreSQL", async () => {
  await connected;
  const co = await login(" COORDINATOR01 ");
  const tokenHash = createHash("sha256").update(co.raw).digest("hex");
  const row = (await db.query(
    "SELECT s.*, u.last_login_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1", [tokenHash],
  )).rows[0];
  assert.ok(row);
  assert.equal(row.user_id, co.data.user.id);
  assert.equal(row.expires_at.getTime(), Date.parse(co.data.session_expires_at));
  assert.equal(row.expires_at - row.created_at, 8 * 60 * 60_000);
  assert.equal(row.last_login_at.getTime(), row.created_at.getTime());
  const resumed = (await request("/auth/me", 200, { session: co })).data;
  assert.equal(resumed.session_expires_at, co.data.session_expires_at);
  assert.equal(row.user_agent, "FulfillOps acceptance test");
  assert.ok(row.ip_address);
  assert.equal(row.last_used_at, null);
  assert.deepEqual(Object.keys(co.data).sort(), ["session_expires_at", "user"]);
  const inactiveId = randomUUID();
  const inactive = "inactive-" + inactiveId.slice(0, 8);
  await db.query(
    "INSERT INTO users(id,username,password_hash,role,active,updated_at) SELECT $1,$2,password_hash,role,false,now() FROM users WHERE id=$3",
    [inactiveId, inactive, co.data.user.id],
  );
  const before = (await db.query("SELECT count(*)::int AS n FROM sessions")).rows[0].n;
  const responses = [];
  for (const body of [{ username: "unknown-" + inactive, password }, { username: inactive, password },
    { username: "coordinator01", password: "wrong-password" }]) {
    responses.push((await create("/auth/login", undefined, body, 401)).data);
  }
  assert.equal(responses[0].code, "INVALID_CREDENTIALS");
  assert.deepEqual(responses[0], responses[1]);
  assert.deepEqual(responses[1], responses[2]);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM sessions")).rows[0].n, before);
});

test("TC-004 TC-007 TC-008 TC-009 TC-010 TC-011: real catalog constraints and the complete read-role matrix", async () => {
  await connected;
  const [co, wh, dr] = await Promise.all([login("coordinator01"), login("warehouse01"), login("driver01")]);
  const suffix = randomUUID().slice(0, 8);
  const product = { product_code: "audit-" + suffix, name: "Sản phẩm thử", unit: "cai", current_unit_price_vnd: "0", unit_weight_kg: null };
  const warehouse = { warehouse_code: "audit-" + suffix, name: "Kho thử", address: "Địa chỉ thử" };
  await request("/products", 401);
  for (const session of [wh, dr]) {
    assert.equal((await create("/products", session, product, 403)).data.code, "FORBIDDEN");
  }
  for (const data of [
    { current_unit_price_vnd: "-1" }, { current_unit_price_vnd: "10.5" },
    { unit: "kg" }, { unit_weight_kg: "0" }, { unit_weight_kg: "100000.001" }, { unit_weight_kg: "1.2345" },
  ]) {
    assert.equal((await create("/products", co, { ...product, ...data }, 422)).data.code, "VALIDATION_FAILED");
  }
  assert.equal((await db.query("SELECT count(*)::int AS n FROM products WHERE product_code=$1", [product.product_code])).rows[0].n, 0);
  const saved = (await create("/products", co, { ...product, product_code: " " + product.product_code.toUpperCase() + " " })).data;
  assert.equal(saved.product_code, product.product_code);
  assert.equal(saved.current_unit_price_vnd, "0");
  assert.equal(saved.unit_weight_kg, null);
  assert.equal((await create("/products", co, product, 409)).data.code, "PRODUCT_CODE_DUPLICATE");
  assert.equal((await patch("/products/" + saved.id, co, { active: false })).data.active, false);
  assert.equal((await request("/products/" + saved.id, 200, { session: wh })).data.active, false);
  await request("/products/" + saved.id, 404, { session: co, method: "DELETE" });
  assert.equal((await db.query("SELECT active FROM products WHERE id=$1", [saved.id])).rows[0].active, false);
  for (const address of ["   ", "a".repeat(501)]) {
    assert.equal((await create("/warehouses", co, { ...warehouse, address }, 422)).data.code, "VALIDATION_FAILED");
  }
  assert.equal((await db.query("SELECT count(*)::int AS n FROM warehouses WHERE warehouse_code=$1", [warehouse.warehouse_code])).rows[0].n, 0);
  const stored = (await create("/warehouses", co, warehouse)).data;
  assert.equal((await create("/warehouses", co, warehouse, 409)).data.code, "WAREHOUSE_CODE_DUPLICATE");
  for (const path of ["/warehouses", "/warehouses/" + stored.id, "/products", "/products/" + saved.id]) {
    await request(path, 200, { session: wh });
    assert.equal((await request(path, 403, { session: dr })).data.code, "FORBIDDEN");
  }
});

test("TC-013 TC-014 TC-016 TC-033 TC-034: inventory concurrency, role checks and atomic ledger", async () => {
  await connected;
  const co = await login("coordinator01");
  const wh = await login("warehouse01");
  const dr = await login("driver01");
  const key = "stock-" + randomUUID().slice(0, 8);
  const { id: product } = (await create("/products", co, { product_code: key, name: "Hàng thử", unit: "cai", current_unit_price_vnd: "0" })).data;
  const { id: warehouse } = (await create("/warehouses", co, { warehouse_code: key, name: "Kho thử", address: "Địa chỉ thử" })).data;
  const path = "/warehouses/" + warehouse + "/inventory/" + product;
  const write = (quantity, version) => fetch(base + "/api" + path, {
    method: "PUT",
    headers: { origin, cookie: co.cookie, "x-csrf-token": co.csrf, "content-type": "application/json" },
    body: JSON.stringify({ quantity, expected_version: version, reason: "Kiểm kê mẫu" }),
  });
  const starts = await Promise.all([write(10, 0), write(10, 0)]);
  assert.deepEqual(starts.map((r) => r.status).sort(), [200, 409]);
  const competing = await Promise.all([write(25, 1), write(30, 1)]);
  assert.deepEqual(competing.map((r) => r.status).sort(), [200, 409]);
  const winner = await competing.find((r) => r.ok).json();
  assert.equal(winner.version, 2);
  assert.equal(await competing.find((r) => !r.ok).json().then((r) => r.code), "CONCURRENT_UPDATE");
  await put(path, co, { quantity: 8 }, 409);
  await put(path, co, { quantity: 8, expected_version: 1 }, 409);
  for (const body of [{ quantity: -1 }, { quantity: 1.5 }, { quantity: "0" }, { quantity: 1, extra: true }]) {
    await put(path, co, body, 422);
  }
  await put(path, wh, { quantity: 8, expected_version: 2 }, 403);
  await request(path + "/movements", 403, { session: wh });
  await request(path + "/movements", 403, { session: dr });
  const history = (await request(path + "/movements?page=1&page_size=1", 200, { session: co })).data;
  assert.equal(history.pagination.total_items, 2);
  assert.equal(history.items[0].movement_type, "ADJUST");
  assert.equal(history.items[0].before_on_hand, 10);
  assert.equal(history.items[0].after_on_hand, winner.quantity);
  assert.equal(history.items[0].actor_id, co.data.user.id);
  const initial = (await request(path + "/movements?page=2&page_size=1", 200, { session: co })).data.items[0];
  assert.equal(initial.movement_type, "INIT");
  assert.equal(initial.after_on_hand, 10);

  const stateSql = "SELECT quantity, version, updated_by FROM inventories WHERE warehouse_id=$1 AND product_id=$2";
  const keys = [warehouse, product];
  const originalState = { quantity: winner.quantity, version: 2, updated_by: co.data.user.id };
  assert.deepEqual((await db.query(stateSql, keys)).rows[0], originalState);
  const constraint = "tc034_ledger_" + key.slice(-8);
  await db.query("ALTER TABLE inventory_movements ADD CONSTRAINT " + constraint +
    " CHECK (reason IS DISTINCT FROM '" + constraint + "')");
  try {
    await put(path, co, { quantity: 11, expected_version: 2, reason: constraint }, 500);
  } finally {
    await db.query("ALTER TABLE inventory_movements DROP CONSTRAINT " + constraint);
  }
  assert.deepEqual((await db.query(stateSql, keys)).rows[0], originalState);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM inventory_movements WHERE warehouse_id=$1 AND product_id=$2", keys)).rows[0].n, 2);
});

test("TC-017 TC-018 TC-021 TC-022 TC-023 TC-024 TC-025 TC-030 TC-031 TC-032 TC-035: order lifecycle, snapshots, role views and persisted history", async () => {
  await connected;
  const [co, wh, dr] = await Promise.all([login("coordinator01"), login("warehouse01"), login("driver01")]);
  const key = "order-" + randomUUID().slice(0, 8);
  async function makeProduct(label, price) {
    return (await create("/products", co, { product_code: key + label, name: "Hàng " + label, unit: "cai", current_unit_price_vnd: price, unit_weight_kg: "0.500" })).data;
  }
  const [p1, p2, p3] = await Promise.all([makeProduct("-a", "9223372036854775807"), makeProduct("-b", "0"), makeProduct("-c", "1")]);
  const quantity = 2_147_483_647;
  const exactTotal = (9223372036854775807n * BigInt(quantity)).toString();
  const orderBody = { order_code: key, recipient_name: "Khách thử", delivery_address: "Địa chỉ trước",
    items: [{ product_id: p1.id, quantity }, { product_id: p2.id, quantity: 1 }] };
  const created = (await create("/orders", co, orderBody)).data;
  const path = "/orders/" + created.id;
  assert.equal(created.status, "DRAFT");
  assert.equal(created.order_total_vnd, exactTotal);
  assert.equal((await request("/orders?q=" + key, 200, { session: co })).data.items[0].order_total_vnd, exactTotal);
  const stored = (await db.query("SELECT status,source,item_type_count,order_total_vnd FROM orders WHERE id=$1", [created.id])).rows[0];
  assert.deepEqual(stored, { status: "DRAFT", source: "MANUAL", item_type_count: 2, order_total_vnd: created.order_total_vnd });
  const savedItem = (await db.query(
    "SELECT id,product_code_snapshot,product_name_snapshot,unit_snapshot,unit_price_vnd_snapshot,unit_weight_kg_snapshot FROM order_items WHERE order_id=$1 AND product_id=$2", [created.id, p1.id],
  )).rows[0];
  assert.deepEqual(savedItem, { id: created.items[0].id, product_code_snapshot: p1.product_code,
    product_name_snapshot: p1.name, unit_snapshot: "cai", unit_price_vnd_snapshot: "9223372036854775807", unit_weight_kg_snapshot: "0.500" });
  assert.equal((await create("/orders", co, orderBody, 409)).data.code, "ORDER_CODE_DUPLICATE");
  const badOrder = key + "-bad";
  assert.equal((await create("/orders", co, { ...orderBody, order_code: badOrder,
    items: [{ product_id: p1.id, quantity: 1 }, { product_id: p1.id.toUpperCase(), quantity: 1 }] }, 422)).data.code, "DUPLICATE_ORDER_PRODUCT");
  await create("/orders", co, { ...orderBody, order_code: badOrder, delivery_address: "" }, 422);
  await create("/orders", co, { ...orderBody, order_code: badOrder, items: [{ product_id: p1.id, quantity: 0 }] }, 422);
  assert.equal((await create("/orders", co, { ...orderBody, order_code: badOrder,
    items: [{ product_id: randomUUID(), quantity: 1 }] }, 404)).data.code, "PRODUCT_NOT_FOUND");
  for (const session of [wh, dr]) await create("/orders", session, { ...orderBody, order_code: badOrder }, 403);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM orders WHERE order_code=ANY($1)", [[badOrder, key]])).rows[0].n, 1);
  for (const session of [wh, dr]) {
    for (const response of [(await request(path, 200, { session })).data, (await request("/orders?q=" + key, 200, { session })).data.items[0]]) {
      for (const forbidden of ["recipient_name", "delivery_address", "order_total_vnd", "cancel_reason", "import_batch_id"]) {
        assert.equal(forbidden in response, false);
      }
    }
    await request(path + "/audit", 403, { session });
  }
  const confirm = () => fetch(base + "/api" + path + "/confirm", {
    method: "POST", headers: { origin, cookie: co.cookie, "x-csrf-token": co.csrf },
  });
  assert.deepEqual((await Promise.all([confirm(), confirm()])).map((r) => r.status).sort(), [200, 409]);
  const confirmed = (await db.query("SELECT version,confirmed_by,confirmed_at FROM orders WHERE id=$1", [created.id])).rows[0];
  assert.equal(confirmed.confirmed_by, co.data.user.id);
  assert.ok(confirmed.confirmed_at);
  await patch("/products/" + p1.id, co, { active: false, current_unit_price_vnd: "45" });
  await patch("/products/" + p3.id, co, { active: false });
  // Lower the historical line once, then verify attempting to raise it is blocked.
  await patch(path, co, {
    items: [{ product_id: p1.id, quantity: 2 }, { product_id: p2.id, quantity: 1 }],
    reason: "Giảm số lượng sản phẩm lịch sử",
  });
  const beforeEdit = (await db.query("SELECT version FROM orders WHERE id=$1", [created.id])).rows[0].version;
  assert.equal((await patch(path, co, {
    items: [{ product_id: p1.id, quantity: 3 }], reason: "Thử tăng sản phẩm ngừng hoạt động",
  }, 422)).data.code, "PRODUCT_INACTIVE");
  assert.equal((await patch(path, co, {
    items: [{ product_id: p3.id, quantity: 1 }], reason: "Thử thêm sản phẩm ngừng hoạt động",
  }, 422)).data.code, "PRODUCT_INACTIVE");
  const decrease = await patch(path, co, { expected_version: beforeEdit, delivery_address: "Địa chỉ sau",
    items: [{ product_id: p1.id, quantity: 1 }, { product_id: p2.id, quantity: 1 }],
    reason: "Giảm hàng và cập nhật địa chỉ" });
  assert.equal(decrease.data.status, "CONFIRMED");
  assert.equal(decrease.data.items[0].id, savedItem.id);
  assert.equal(decrease.data.items[0].unit_price_vnd_snapshot, savedItem.unit_price_vnd_snapshot);
  assert.equal((await patch(path, co, {
    expected_version: beforeEdit, delivery_address: "Dữ liệu cũ", reason: "Thử ghi bằng phiên bản cũ",
  }, 409)).data.code, "CONCURRENT_UPDATE");
  assert.equal((await db.query("SELECT delivery_address,version,updated_by FROM orders WHERE id=$1", [created.id])).rows[0].delivery_address, "Địa chỉ sau");
  const auditConstraint = "tc035_audit_" + key.slice(-8);
  await db.query("ALTER TABLE audit_logs ADD CONSTRAINT " + auditConstraint +
    " CHECK ((after_state->>'delivery_address') IS DISTINCT FROM '" + auditConstraint + "')");
  try {
    await patch(path, co, {
      expected_version: decrease.data.version,
      delivery_address: auditConstraint,
      reason: "Kiểm tra rollback khi audit lỗi",
    }, 500);
  } finally {
    await db.query("ALTER TABLE audit_logs DROP CONSTRAINT " + auditConstraint);
  }
  assert.deepEqual(
    (await db.query("SELECT delivery_address,version FROM orders WHERE id=$1", [created.id])).rows[0],
    { delivery_address: "Địa chỉ sau", version: decrease.data.version },
  );
  const cancelled = await create(path + "/cancel", co, { reason: "Đổi lịch thử" }, 200);
  assert.equal(cancelled.data.cancel_reason, "Đổi lịch thử");
  assert.equal(cancelled.data.cancelled_by, co.data.user.id);
  await patch(path, co, { delivery_address: "Sai", reason: "Thử sửa đơn đã hủy" }, 409);
  await create(path + "/confirm", co, undefined, 409);
  await create(path + "/cancel", co, { reason: "Lần hai" }, 409);
  const log = (await request(path + "/audit", 200, { session: co })).data.items;
  assert.equal(log.length, 5);
  assert.equal(log.find((row) => row.action === "ORDER_CREATED").actor_id, co.data.user.id);
  const edit = log.find((row) => row.action === "ORDER_UPDATED" && row.after_state.delivery_address === "Địa chỉ sau");
  assert.equal(edit.actor_id, co.data.user.id);
  assert.equal(edit.before_state.delivery_address, "Địa chỉ trước");
  assert.equal(edit.after_state.delivery_address, "Địa chỉ sau");
  assert.equal(log.find((row) => row.action === "ORDER_CANCELLED").reason, "Đổi lịch thử");
  assert.equal(log.filter((row) => row.action === "ORDER_CONFIRMED").length, 1);

  const inactive = (await create("/warehouses", co, { warehouse_code: key + "-inactive", name: "Kho dừng", address: "Địa chỉ" })).data;
  const active = (await create("/warehouses", co, { warehouse_code: key + "-active", name: "Kho dùng", address: "Địa chỉ" })).data;
  await patch("/warehouses/" + inactive.id, co, { active: false });
  await put("/warehouses/" + active.id + "/inventory/" + p2.id, co, { quantity: 0 });
  const availability = (await request(path + "/availability", 200, { session: wh })).data;
  const tested = availability.warehouses.find((item) => item.warehouse_id === active.id);
  assert.equal(tested.status, "SHORTAGE");
  assert.ok(tested.items.some((item) => item.status === "UNKNOWN" && item.available_quantity === null));
  assert.ok(!availability.warehouses.some((item) => item.warehouse_id === inactive.id));
  assert.equal(availability.reservation_created, false);
  await request(path + "/availability", 403, { session: dr });
  assert.deepEqual((await db.query("SELECT quantity, reserved_quantity,version FROM inventories WHERE warehouse_id=$1 AND product_id=$2", [active.id, p2.id])).rows[0], { quantity: 0, reserved_quantity: 0, version: 1 });
  await put("/warehouses/" + active.id + "/inventory/" + p2.id, co, { quantity: 1, expected_version: 1 });
  const reread = async () => (await request(path + "/availability", 200, { session: wh }))
    .data.warehouses.find((item) => item.warehouse_id === active.id);
  assert.equal((await reread()).status, "UNKNOWN");
  await patch("/products/" + p1.id, co, { active: true });
  await put("/warehouses/" + active.id + "/inventory/" + p1.id, co, { quantity: 1 });
  const enough = await reread();
  assert.equal(enough.status, "ENOUGH");
  assert.ok(enough.items.every((line) => line.shortage_quantity === 0));
  // SPEC-004 BR-020 activates net availability once Sprint 2 reservations exist.
  await db.query("UPDATE inventories SET reserved_quantity=1 WHERE warehouse_id=$1 AND product_id=$2", [active.id, p2.id]);
  const afterHold = await reread();
  assert.equal(afterHold.status, "SHORTAGE");
  assert.equal(afterHold.items.find((line) => line.product_code === p2.product_code).available_quantity, 0);
  assert.deepEqual((await db.query("SELECT quantity, reserved_quantity,version FROM inventories WHERE warehouse_id=$1 AND product_id=$2", [active.id, p2.id])).rows[0], { quantity: 1, reserved_quantity: 1, version: 2 });
  assert.equal((await db.query("SELECT status FROM orders WHERE id=$1", [created.id])).rows[0].status, "CANCELLED");
});

function csvForm(text) {
  const form = new FormData();
  form.append("file", new Blob([text], { type: "text/csv" }), "acceptance.csv");
  return form;
}

test("TC-026 TC-027 TC-028 TC-035 TC-038: real 5,000-line CSV import, batch isolation, history and local latency", async (t) => {
  await connected;
  const co = await login("coordinator01");
  const wh = await login("warehouse01");
  const key = "csv-" + randomUUID().slice(0, 8);
  for (const suffix of ["-a", "-b"]) {
    await create("/products", co, { product_code: key + suffix, name: "Hàng thử", unit: "cai", current_unit_price_vnd: "1" });
  }
  const header = "\ufeffquantity,product_code,delivery_address,recipient_name,order_code\r\n";
  const address = '"Kho thử,\r\nHà Nội"';
  const records = ["2," + key + "-a," + address + ",Khách thử," + key,
    "1," + key + "-b," + address + ",Khách thử," + key];
  const small = await request("/order-imports/csv", 201, { session: co, method: "POST", form: csvForm(header + records.join("\r\n")) });
  assert.equal(small.data.created_order_count, 1);
  assert.equal(small.data.created_item_count, 2);

  const large = Array.from({ length: 5000 }, (_, i) => "1," + key + "-a,Địa chỉ,Khách thử," + key + "-" + i);
  const started = performance.now();
  const imported = await request("/order-imports/csv", 201, { session: co, method: "POST", form: csvForm(header + large.join("\r\n")) });
  const elapsed = performance.now() - started;
  assert.equal(imported.data.created_order_count, 5000);
  assert.equal(imported.data.created_item_count, 5000);
  assert.ok(elapsed <= 30_000, "CSV exceeded 30 s: " + elapsed.toFixed(0));
  t.diagnostic("CSV 5,000 records via HTTP and PostgreSQL: " + elapsed.toFixed(0) + " ms");

  const rows = (await db.query(
    "SELECT count(*)::int AS orders, sum(item_type_count)::int AS items FROM orders WHERE import_batch_id=$1 AND source='CSV_IMPORT' AND status='DRAFT'", [imported.data.import_batch_id],
  )).rows[0];
  assert.deepEqual(rows, { orders: 5000, items: 5000 });
  const duplicate = await request("/order-imports/csv", 409, {
    session: co, method: "POST", form: csvForm(header + large.slice(0, 101).join("\r\n")),
  });
  assert.equal(duplicate.data.code, "ORDER_CODE_DUPLICATE");
  assert.equal(duplicate.data.details.length, 100);
  assert.equal(duplicate.data.error_count_total, 101);
  assert.equal(duplicate.data.has_more_errors, true);
  assert.equal(duplicate.data.details[0].row, 2);
  const missing = Array.from({ length: 101 }, (_, i) =>
    "1,missing-product,Địa chỉ,Khách thử," + key + "-missing-" + i);
  const invalid = await request("/order-imports/csv", 422, {
    session: co, method: "POST", form: csvForm(header + missing.join("\r\n")),
  });
  assert.equal(invalid.data.code, "CSV_VALIDATION_FAILED");
  assert.equal(invalid.data.details.length, 100);
  assert.equal(invalid.data.error_count_total, 101);
  assert.equal(invalid.data.has_more_errors, true);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM orders WHERE order_code LIKE $1", [key + "-missing-%"])).rows[0].n, 0);
  const tooMany = await request("/order-imports/csv", 422, {
    session: co, method: "POST", form: csvForm(header + [...large, large[0]].join("\r\n")),
  });
  assert.equal(tooMany.data.details[0].reason, "MAX_RECORDS_EXCEEDED");
  await request("/order-imports/csv", 413, {
    session: co, method: "POST", form: csvForm("a".repeat(5 * 1024 * 1024 + 1)),
  });
  for (const [batch, count] of [[small.data.import_batch_id, 1], [imported.data.import_batch_id, 5000]]) {
    const path = "/orders?import_batch_id=" + batch;
    const fetched = (await request(path, 200, { session: co })).data;
    assert.equal(fetched.pagination.total_items, count);
    const orderPath = "/orders/" + fetched.items[0].id;
    const order = (await request(orderPath, 200, { session: co })).data;
    assert.equal(order.source, "CSV_IMPORT");
    assert.equal(order.import_batch_id, batch);
    const logs = (await request(orderPath + "/audit", 200, { session: co })).data.items;
    assert.equal(logs.filter((row) => row.action === "CSV_IMPORT_COMPLETED").length, 1);
    assert.equal(logs[0].actor_id, co.data.user.id);
    await request(path, 403, { session: wh });
  }
  const availabilityId = (await db.query("SELECT id FROM orders WHERE import_batch_id=$1 LIMIT 1", [small.data.import_batch_id])).rows[0].id;
  const timings = [];
  for (let i = 0; i < 30; i++) {
    const from = performance.now();
    await request("/orders/" + availabilityId + "/availability", 200, { session: co });
    timings.push(performance.now() - from);
  }
  timings.sort((a, b) => a - b);
  const p95 = timings[Math.ceil(timings.length * 0.95) - 1];
  assert.ok(p95 <= 5000, "Availability p95 exceeded 5 s: " + p95.toFixed(0));
  t.diagnostic("Availability local p95, 30 sequential requests and two products per order: " + p95.toFixed(0) + " ms");
});
