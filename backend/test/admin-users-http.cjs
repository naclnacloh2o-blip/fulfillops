const assert = require("node:assert/strict");
const { execFileSync } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { after, before, test } = require("node:test");
const { join } = require("node:path");
const { setup } = require("./fulfillment-fixture.cjs");

const { login, get, post, patch, request, send, rows } = setup(after);
const pass = `QA-${randomUUID()}!`;
const username = () => `qa-${randomUUID().slice(0, 12)}`;
const firstName = username();
const account = (id) => `/admin/users/${id}`;
let admin;

function bootstrap() {
  execFileSync(process.execPath, [join(__dirname, "../prisma/bootstrap-admin.cjs")], {
    env: {
      ...process.env,
      DATABASE_URL: process.env.AUTH_TEST_DATABASE_URL,
      ADMIN_BOOTSTRAP_USERNAME: firstName,
      ADMIN_BOOTSTRAP_PASSWORD: pass,
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
}

before(async () => {
  assert.equal((await rows("SELECT id FROM users WHERE role = 'ADMIN'")).length, 0,
    "Use a fresh disposable test database without existing Admin accounts.");
  bootstrap();
  admin = await login(firstName, pass);
});

async function create(role) {
  return post("/admin/users", admin, {
    username: username(), full_name: "Tài khoản kiểm thử", password: pass, role,
  });
}

test("TC-008: bootstrap is idempotent, account operations are Admin-only and auditable", async () => {
  const before = await get(account(admin.id), admin);
  bootstrap();
  assert.deepEqual(await get(account(admin.id), admin), before);
  const coordinator = await login("coordinator01");
  await get("/admin/users", coordinator, 403);
  await get("/products", admin, 403);

  const staff = await create("WAREHOUSE_STAFF");
  const saved = await patch(account(staff.id), admin, {
    expected_version: staff.version, full_name: "Tên đã cập nhật",
  });
  assert.equal(saved.full_name, "Tên đã cập nhật");
  assert.equal(saved.version, 2);
  assert.equal((await get(`/admin/users?q=${staff.username}`, admin)).items[0].id, staff.id);
  assert.equal("password_hash" in saved, false);
  assert.equal((await post("/admin/users", admin, {
    username: staff.username.toUpperCase(), password: pass, role: "COORDINATOR",
  }, 409)).code, "USERNAME_ALREADY_EXISTS");
  assert.equal((await patch(account(staff.id), admin, {
    expected_version: 1, full_name: "Bản cũ",
  }, 409)).code, "CONCURRENT_UPDATE");
  assert.equal((await send(account(staff.id), { method: "DELETE", session: admin })).status, 404);
  assert.deepEqual((await rows("SELECT action FROM audit_logs WHERE entity_id = $1 ORDER BY created_at", [staff.id])).map((row) => row.action),
    ["ADMIN_USER_CREATED", "ADMIN_USER_UPDATED"]);
});

test("TC-001/003: Admin can restore its session and log out only the current device", async () => {
  const second = await login(firstName, pass);
  const before = await get("/auth/me", admin);
  assert.equal(before.user.role, "ADMIN");
  assert.equal((await get("/auth/me", admin)).session_expires_at, before.session_expires_at);
  assert.equal((await send("/auth/logout", { method: "POST", session: second })).status, 204);
  await get("/auth/me", second, 401);
  assert.equal((await get("/auth/me", admin)).user.id, admin.id);
});

test("TC-006: warehouse staff can read products but price is omitted from list and detail", async () => {
  const co = await login("coordinator01");
  const product = await post("/products", co, {
    product_code: username(), name: "Hàng thử phạm vi", unit: "cai", current_unit_price_vnd: "1000",
  });
  const staff = await login("warehouse01");
  const detail = await get(`/products/${product.id}`, staff);
  const filtered = await get(`/products?q=${product.product_code}`, staff);
  assert.equal(detail.id, product.id);
  assert.equal(filtered.items[0].id, product.id);
  assert.equal("current_unit_price_vnd" in detail, false);
  assert.equal("current_unit_price_vnd" in filtered.items[0], false);
  assert.equal((await get(`/products/${product.id}`, co)).current_unit_price_vnd, "1000");
});

test("TC-010: password reset, role change and disable each revoke every prior session", async () => {
  let user = await create("COORDINATOR");
  const newPass = `QA-${randomUUID()}!`;
  for (const [password, update] of [
    [pass, { new_password: newPass }],
    [newPass, { role: "WAREHOUSE_STAFF" }],
    [newPass, { active: false }],
  ]) {
    const sessions = await Promise.all([login(user.username, password), login(user.username, password)]);
    user = await patch(account(user.id), admin, { expected_version: user.version, ...update });
    if (update.active === false) {
      user = await patch(account(user.id), admin, { expected_version: user.version, active: true });
    }
    await Promise.all(sessions.map((session) => get("/auth/me", session, 401)));
    const [{ count }] = await rows("SELECT count(*)::int AS count FROM sessions WHERE user_id = $1 AND revoked_at IS NULL", [user.id]);
    assert.equal(count, 0);
  }
  assert.equal((await login(user.username, newPass)).id, user.id);
});

test("TC-011: staff with open work can be disabled and must hand off before changing role", async () => {
  const staff = await create("WAREHOUSE_STAFF");
  const replacement = await create("WAREHOUSE_STAFF");
  const co = await login("coordinator01");
  const code = username();
  const warehouse = await post("/warehouses", co, { warehouse_code: code, name: "Kho thử quyền", address: "Địa chỉ thử" });
  const product = await post("/products", co, { product_code: code, name: "Hàng thử quyền", unit: "cai", current_unit_price_vnd: "1000" });
  await request(`/warehouses/${warehouse.id}/inventory/${product.id}`, 200, {
    method: "PUT", session: co, body: { quantity: 10, reason: "Tồn thử nghiệm" },
  });
  for (const user of [staff, replacement]) {
    await patch(`/fulfillment/staff/${user.id}`, co, { warehouse_id: warehouse.id });
  }
  async function assignOrder(orderCode) {
    const saved = await post("/orders", co, {
      order_code: orderCode, recipient_name: "Người nhận thử", recipient_phone: "0900000104",
      delivery_address: "Địa chỉ thử", items: [{ product_id: product.id, quantity: 4 }],
    });
    await post(`/orders/${saved.id}/confirm`, co, { warehouse_id: warehouse.id }, 200);
    const { items: [allocation] } = await get(`/fulfillment?order_id=${saved.id}`, co);
    await patch(`/fulfillment/tasks/${allocation.task.id}`, co, { action: "assign", assignee_id: staff.id });
    return allocation.task.id;
  }
  const first = await assignOrder(code);
  const second = await assignOrder(`${code}-2`);
  const existing = await get(account(staff.id), admin);
  assert.equal(existing.active_nonterminal_task_count, 2);
  assert.equal((await patch(account(staff.id), admin, {
    expected_version: existing.version, role: "COORDINATOR",
  }, 409)).code, "ACTIVE_TASK_HANDOFF_REQUIRED");
  const staffSession = await login(staff.username, pass);
  const disabled = await patch(account(staff.id), admin, { expected_version: existing.version, active: false });
  await get("/auth/me", staffSession, 401);
  const handoff = { action: "transfer", assignee_id: replacement.id, reason: "Người phụ trách đã bị khóa tài khoản" };
  assert.equal(disabled.active_nonterminal_task_count, 2);
  await patch(`/fulfillment/tasks/${second}`, co, handoff);
  assert.equal((await get(account(staff.id), admin)).active_nonterminal_task_count, 1);
  assert.equal((await get(account(replacement.id), admin)).active_nonterminal_task_count, 1);
  assert.deepEqual(await rows("SELECT assignee_id, status FROM warehouse_tasks WHERE id = $1", [first]),
    [{ assignee_id: staff.id, status: "ASSIGNED" }]);
  assert.equal((await patch(account(staff.id), admin, {
    expected_version: disabled.version, role: "COORDINATOR",
  }, 409)).code, "ACTIVE_TASK_HANDOFF_REQUIRED");
  await patch(`/fulfillment/tasks/${first}`, co, handoff);
  assert.equal((await get(account(staff.id), admin)).active_nonterminal_task_count, 0);
  assert.equal((await get(account(replacement.id), admin)).active_nonterminal_task_count, 2);
  const changed = await patch(account(staff.id), admin, { expected_version: disabled.version, role: "COORDINATOR" });
  assert.equal(changed.role, "COORDINATOR");
  assert.equal(changed.warehouse_id, null);
});

test("TC-009: the last active Admin is protected even during simultaneous changes", async () => {
  const first = await get(account(admin.id), admin);
  assert.equal((await patch(account(admin.id), admin, {
    expected_version: first.version, active: false,
  }, 409)).code, "LAST_ACTIVE_ADMIN_REQUIRED");
  const second = await create("ADMIN");
  const otherSession = await login(second.username, pass);
  const results = await Promise.all([
    send(account(second.id), { method: "PATCH", session: admin, body: { expected_version: second.version, active: false } }),
    send(account(admin.id), { method: "PATCH", session: otherSession, body: { expected_version: first.version, role: "COORDINATOR" } }),
  ]);
  assert.equal(results.filter(({ status }) => status === 200).length, 1);
  const refusal = results.find(({ status }) => status !== 200);
  assert.ok([401, 403, 409].includes(refusal.status));
  assert.equal((await rows("SELECT id FROM users WHERE role = 'ADMIN' AND active")).length, 1);
});
