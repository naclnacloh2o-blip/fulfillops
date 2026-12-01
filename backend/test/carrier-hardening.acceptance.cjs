const assert = require("node:assert/strict");
const { execFile } = require("node:child_process");
const { randomUUID } = require("node:crypto");
const { resolve } = require("node:path");
const { promisify } = require("node:util");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const run = promisify(execFile);
const {
  fixture,
  request,
  send,
  post,
  get,
  patch,
  rows,
  login,
  issue,
  makeAccount,
} = setup(after);

const shipmentsPath = "/carrier-demo/shipments";
const suffix = () => randomUUID().replaceAll("-", "").slice(0, 12);
const dueToday = () => {
  const date = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  return date + "T23:59:59.999+07:00";
};
const command = (path, session, body, status = 201, key = randomUUID()) =>
  request(path, status, {
    method: "POST",
    session,
    body,
    headers: { "idempotency-key": key },
  });

test("FR050-FR051: bootstrap lặp an toàn, last Admin, RBAC và thu hồi session", async () => {
  const admin = await login("admin01");
  const adminBefore = await get("/admin/users/" + admin.id, admin);
  const activeAdmins = await rows(
    "SELECT id FROM users WHERE role='ADMIN' AND active=true ORDER BY id",
  );
  assert.deepEqual(
    activeAdmins.map(({ id }) => id),
    [admin.id],
    "Last-Admin scenario requires the disposable database to start with only admin01 active",
  );

  const bootstrapUsername = "qa-bootstrap-" + suffix();
  const beforeCounts = (
    await rows(
      "SELECT (SELECT count(*)::int FROM users) AS users, (SELECT count(*)::int FROM audit_logs WHERE action='ADMIN_BOOTSTRAPPED') AS markers",
    )
  )[0];
  const bootstrap = await run(
    process.execPath,
    [resolve(__dirname, "../prisma/bootstrap-admin.cjs")],
    {
      cwd: resolve(__dirname, ".."),
      env: {
        ...process.env,
        DATABASE_URL: process.env.AUTH_TEST_DATABASE_URL,
        DEMO_ADMIN_USERNAME: bootstrapUsername,
        DEMO_ADMIN_PASSWORD: "Do-Not-Create-This-2026!",
      },
    },
  );
  assert.match(bootstrap.stdout, /already completed; no account changed/i);
  assert.doesNotMatch(
    bootstrap.stdout + bootstrap.stderr,
    /Do-Not-Create-This-2026!/,
  );
  assert.equal(
    (
      await rows("SELECT count(*)::int AS total FROM users WHERE username=$1", [
        bootstrapUsername,
      ])
    )[0].total,
    0,
  );
  const afterCounts = (
    await rows(
      "SELECT (SELECT count(*)::int FROM users) AS users, (SELECT count(*)::int FROM audit_logs WHERE action='ADMIN_BOOTSTRAPPED') AS markers",
    )
  )[0];
  assert.deepEqual(afterCounts, beforeCounts);

  const password =
    process.env.FULFILLOPS_DEMO_PASSWORD ?? "FulfillOps-Demo-2026!";
  const backupUsername = "qa-admin-" + suffix();
  let backup;
  try {
    backup = await post("/admin/users", admin, {
      username: backupUsername,
      full_name: "Admin dự phòng QA",
      password,
      role: "ADMIN",
    });
    assert.doesNotMatch(JSON.stringify(backup), /password|session|csrf/i);
    const backupSession = await login(backupUsername);

    const disabledOriginal = await patch(
      "/admin/users/" + admin.id,
      backupSession,
      { expected_version: adminBefore.version, active: false },
    );
    await get("/auth/me", admin, 401);
    const lastAdmin = await patch(
      "/admin/users/" + backup.id,
      backupSession,
      { expected_version: backup.version, active: false },
      409,
    );
    assert.equal(lastAdmin.code, "LAST_ACTIVE_ADMIN_REQUIRED");

    await patch("/admin/users/" + admin.id, backupSession, {
      expected_version: disabledOriginal.version,
      active: true,
    });
    const restoredAdmin = await login("admin01");
    backup = await patch("/admin/users/" + backup.id, restoredAdmin, {
      expected_version: backup.version,
      active: false,
    });
  } finally {
    // Safety net for the shared seed identity if an assertion or HTTP call fails.
    await rows(
      "UPDATE users SET role='ADMIN', active=true, version=version+1, updated_at=now() WHERE id=$1 AND (role<>'ADMIN' OR active=false)",
      [admin.id],
    );
  }

  const currentAdmin = await login("admin01");
  const username = "qa-role-" + suffix();
  const account = await post("/admin/users", currentAdmin, {
    username,
    full_name: "Điều phối QA",
    password,
    role: "COORDINATOR",
  });
  const accountSession = await login(username);
  const listed = await get(
    "/admin/users?q=" +
      username +
      "&role=COORDINATOR&active=true&page=1&page_size=1&sort=username_asc",
    currentAdmin,
  );
  assert.deepEqual(
    listed.items.map(({ id }) => id),
    [account.id],
  );
  assert.equal(listed.pagination.total_items, 1);
  assert.doesNotMatch(JSON.stringify(listed), /password|session|csrf/i);

  const changed = await patch("/admin/users/" + account.id, currentAdmin, {
    expected_version: account.version,
    role: "WAREHOUSE_STAFF",
  });
  assert.equal(changed.warehouse_id, null);
  await get("/auth/me", accountSession, 401);
  assert.equal(
    (
      await post(
        "/admin/users",
        currentAdmin,
        { username: username.toUpperCase(), password, role: "COORDINATOR" },
        409,
      )
    ).code,
    "USERNAME_ALREADY_EXISTS",
  );
  assert.equal(
    (
      await post(
        "/admin/users",
        currentAdmin,
        {
          username: "qa-driver-" + suffix(),
          password,
          role: "DRIVER",
        },
        409,
      )
    ).code,
    "LEGACY_DRIVER_GRANT_DISABLED",
  );
});

test("FR052-FR057: directory/race Carrier, đổi quota và chống trùng/lọc vận đơn", async () => {
  const context = await fixture([12]);
  const admin = await login("admin01");
  const staff = await makeAccount("warehouse01");
  const code = "qa-hard-" + suffix();
  let carrier = await post("/admin/carriers", admin, {
    code,
    name: "Carrier hardening QA",
    daily_lot_limit: 2,
  });
  assert.equal(carrier.code, code.toUpperCase());
  await post(
    "/admin/carriers",
    admin,
    { code: code.toUpperCase(), name: "Trùng mã", daily_lot_limit: 1 },
    409,
  );
  const directory = await get(
    "/admin/carriers?q=" +
      code.slice(-8) +
      "&active=true&capacity_configured=true&page=1&page_size=1&sort=name_asc",
    admin,
  );
  assert.deepEqual(
    directory.items.map(({ id }) => id),
    [carrier.id],
  );
  assert.equal(directory.total, 1);

  const race = (name) =>
    send("/admin/carriers/" + carrier.id, {
      method: "PATCH",
      session: admin,
      body: { expected_version: carrier.version, name },
    });
  const raceResults = await Promise.all([
    race("Carrier hardening A"),
    race("Carrier hardening B"),
  ]);
  assert.deepEqual(raceResults.map(({ status }) => status).sort(), [200, 409]);
  assert.equal(
    raceResults.find(({ status }) => status === 409).data.code,
    "CONCURRENT_UPDATE",
  );
  carrier = await get("/admin/carriers/" + carrier.id, admin);

  const lots = [];
  const orders = [];
  for (let index = 0; index < 3; index += 1) {
    const order = await context.order(2);
    const lot = (
      await context.approve(order, [
        context.line(order, context.warehouses[0], 2),
      ])
    ).items[0];
    await issue(context.co, staff, lot);
    orders.push(order);
    lots.push(lot);
  }
  const createBody = (lot) => ({
    allocation_id: lot.id,
    carrier_id: carrier.id,
    handover_due_at: dueToday(),
  });
  const first = await command(shipmentsPath, context.co, createBody(lots[0]));
  const second = await command(shipmentsPath, context.co, createBody(lots[1]));
  const belowCommitted = await patch(
    "/admin/carriers/" + carrier.id,
    admin,
    {
      expected_version: carrier.version,
      daily_lot_limit: 1,
      reason: "Kiểm tra không hạ dưới số chỗ đã giữ",
    },
    409,
  );
  assert.equal(belowCommitted.code, "CARRIER_LIMIT_BELOW_COMMITTED");
  const noCapacity = await patch(
    "/admin/carriers/" + carrier.id,
    admin,
    {
      expected_version: carrier.version,
      daily_lot_limit: null,
      reason: "Kiểm tra không bỏ cấu hình khi còn chỗ giữ",
    },
    409,
  );
  assert.equal(noCapacity.code, "CARRIER_LIMIT_BELOW_COMMITTED");

  await post(
    shipmentsPath + "/" + second.id + "/cancel",
    context.co,
    {
      expected_version: second.version,
      reason: "Giải phóng một chỗ để đổi quota",
    },
    200,
  );
  carrier = await patch("/admin/carriers/" + carrier.id, admin, {
    expected_version: carrier.version,
    daily_lot_limit: 1,
    reason: "Quota mới bằng đúng số đã giữ",
  });
  await post(
    shipmentsPath + "/" + first.id + "/cancel",
    context.co,
    {
      expected_version: first.version,
      reason: "Giải phóng chỗ cho ca tranh ghi",
    },
    200,
  );

  const duplicateCreate = () =>
    send(shipmentsPath, {
      method: "POST",
      session: context.co,
      body: createBody(lots[2]),
      headers: { "idempotency-key": randomUUID() },
    });
  const duplicates = await Promise.all([duplicateCreate(), duplicateCreate()]);
  assert.deepEqual(duplicates.map(({ status }) => status).sort(), [201, 409]);
  assert.equal(
    duplicates.find(({ status }) => status === 409).data.code,
    "SHIPMENT_ALREADY_EXISTS",
  );
  const draft = duplicates.find(({ status }) => status === 201).data;
  assert.equal(
    (
      await rows(
        "SELECT count(*)::int AS total FROM carrier_shipments WHERE allocation_id=$1 AND status<>'CANCELLED'",
        [lots[2].id],
      )
    )[0].total,
    1,
  );

  const from = new Date(Date.now() - 60_000).toISOString();
  const to = new Date(Date.now() + 2 * 86_400_000).toISOString();
  const filtered = await get(
    shipmentsPath +
      "?q=" +
      draft.tracking_code +
      "&status=DRAFT&carrier_id=" +
      carrier.id +
      "&warehouse_id=" +
      context.warehouses[0].id +
      "&order_id=" +
      orders[2].id +
      "&handover_due_from=" +
      encodeURIComponent(from) +
      "&handover_due_to=" +
      encodeURIComponent(to) +
      "&handover_overdue=false&page=1&page_size=1&sort=handover_due_at_asc",
    context.co,
  );
  assert.deepEqual(
    filtered.items.map(({ id }) => id),
    [draft.id],
  );
  assert.equal(filtered.total, 1);
  const detail = await get(shipmentsPath + "/" + draft.id, context.co);
  assert.equal(
    detail.audit.some(({ action }) => action === "CARRIER_SHIPMENT_CREATED"),
    true,
  );

  carrier = await patch("/admin/carriers/" + carrier.id, admin, {
    expected_version: carrier.version,
    active: false,
    reason: "Ngừng tiếp nhận để kiểm tra chặn lệnh mới",
  });
  const accept = (item) => ({
    expected_version: item.version,
    evidence: "Biên bản nghiệm thu",
    lines: item.lines.map((line) => ({
      allocation_item_id: line.allocation_item_id,
      actual_quantity: line.quantity,
    })),
  });
  assert.equal(
    (
      await post(
        shipmentsPath + "/" + draft.id + "/handover",
        context.co,
        accept(draft),
        409,
      )
    ).code,
    "CARRIER_INACTIVE",
  );
  const inactiveCreate = await command(
    shipmentsPath,
    context.co,
    createBody(lots[0]),
    409,
  );
  assert.equal(inactiveCreate.code, "CARRIER_INACTIVE");
  const inactiveUpdate = await patch(
    shipmentsPath + "/" + draft.id,
    context.co,
    {
      expected_version: draft.version,
      delivery_note: "Không được sửa khi ngừng",
    },
    409,
  );
  assert.equal(inactiveUpdate.code, "CARRIER_INACTIVE");
  const cancelled = await post(
    shipmentsPath + "/" + draft.id + "/cancel",
    context.co,
    {
      expected_version: draft.version,
      reason: "Thu hồi kế hoạch chưa bàn giao",
    },
    200,
  );
  assert.equal(cancelled.status, "CANCELLED");
});

test("TC-103: hai Admin tranh hạ vai trò nhau, chỉ một thay đổi commit", async () => {
  const seed = await login("admin01");
  const initial = await get("/admin/users/" + seed.id, seed);
  const name = "qa-admin-race-" + suffix();
  const second = await post("/admin/users", seed, {
    username: name,
    role: "ADMIN",
    password: process.env.FULFILLOPS_DEMO_PASSWORD ?? "FulfillOps-Demo-2026!",
  });
  try {
    const other = await login(name);
    const attempts = await Promise.all([
      send("/admin/users/" + second.id, {
        method: "PATCH",
        session: seed,
        body: { expected_version: second.version, role: "COORDINATOR" },
      }),
      send("/admin/users/" + seed.id, {
        method: "PATCH",
        session: other,
        body: { expected_version: initial.version, role: "COORDINATOR" },
      }),
    ]);
    assert.equal(attempts.filter((reply) => reply.status === 200).length, 1);
    assert.ok(
      [401, 403, 409].includes(
        attempts.find((reply) => reply.status !== 200).status,
      ),
    );
    const [{ total }] = await rows(
      "SELECT count(*)::int AS total FROM users WHERE active AND role='ADMIN'",
    );
    assert.equal(total, 1);
    if (attempts[1].status === 200) {
      const changedSeed = attempts[1].data;
      await patch("/admin/users/" + seed.id, other, {
        expected_version: changedSeed.version,
        role: "ADMIN",
      });
    }
    const restored = await login("admin01");
    const secondary = await get("/admin/users/" + second.id, restored);
    await patch("/admin/users/" + second.id, restored, {
      expected_version: secondary.version,
      active: false,
    });
  } finally {
    // Only the two synthetic identities owned by this test can be restored.
    await rows(
      "UPDATE users SET active=true,role='ADMIN',version=version+1,updated_at=now() WHERE id=$1 AND (NOT active OR role<>'ADMIN')",
      [seed.id],
    );
    await rows(
      "UPDATE users SET active=false,version=version+1,updated_at=now() WHERE id=$1 AND active",
      [second.id],
    );
  }
});
