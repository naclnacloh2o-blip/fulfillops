const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { createServer } = require("node:net");
const path = require("node:path");
const { after, test } = require("node:test");
const { operationalFixture } = require("./operational-fixture.cjs");

const {
  db,
  send,
  get,
  post,
  patch,
  rows,
  stock,
  fixture,
  scenario,
  hold,
  block,
  makeAccount,
  issueOrder,
  deliver,
  trip,
  transition,
  getAlert,
  evaluate,
} = operationalFixture(after);
const HOURS = 3600_000;
const at = (offset) =>
  new Date(Date.UTC(2067, 8, 20, 10) + offset * HOURS).toISOString();

test("TC-080 TC-081 TC-083: alerts reflect real workflow, exact instants, nullable metadata and shortages", async () => {
  const context = await scenario([20]);
  const {
    co,
    product,
    warehouses: [warehouse],
  } = context;
  const blocked = await hold([warehouse, 2], context);
  await block(context, blocked.allocation);
  await db.query(
    "UPDATE warehouse_tasks SET assigned_at=$2,created_at=$2 WHERE id=$1",
    [blocked.allocation.task.id, at(-4)],
  );
  const returned = await issueOrder(context, 3);
  const failedTrip = await deliver(
    context,
    returned.allocation,
    "FAILED",
    0,
    "Không gặp người nhận",
  );
  const another = await issueOrder(context, 3);
  const waiting = await trip(context, [another.allocation], {
    scheduled_start_at: at(0),
    scheduled_end_at: at(1),
  });
  const ready = await transition(waiting, co, "ready");
  const late = await context.order(2, {
    expected_delivery_at: "2067-09-20T16:00:00+07:00",
    recipient_phone: "0900000420",
  });
  const missing = await context.order(2);
  const future = await context.order(2, { expected_delivery_at: at(2) });
  const shortage = await context.order(9999);
  const noWeight = await scenario([2], { unit_weight_kg: null });
  const weightless = await issueOrder(noWeight, 1);
  const netBefore = await stock(warehouse.id, product.id);

  await evaluate(co, at(0));
  for (const [rule, id] of [
    ["TASK_OVERDUE", blocked.allocation.task.id],
    ["TRIP_DEPARTURE_OVERDUE", ready.id],
    ["ORDER_DELIVERY_OVERDUE", missing.id],
    ["ORDER_DELIVERY_OVERDUE", future.id],
    ["TASK_OVERDUE", another.allocation.task.id],
    ["TRIP_DEPARTURE_OVERDUE", failedTrip.id],
  ])
    assert.deepEqual(await getAlert(co, rule, id), [], rule + " " + id);
  assert.equal(
    (await getAlert(co, "ORDER_DELIVERY_OVERDUE", late.id))[0].severity,
    "CRITICAL",
  );
  await evaluate(co, at(0.5));
  const expected = [
    ["TASK_BLOCKED", blocked.allocation.task.id, "HIGH"],
    ["TASK_OVERDUE", blocked.allocation.task.id, "HIGH"],
    ["TRIP_DEPARTURE_OVERDUE", ready.id, "HIGH"],
    ["ORDER_DELIVERY_OVERDUE", late.id, "CRITICAL"],
    ["DELIVERY_FAILED_OR_PARTIAL", returned.allocation.id, "HIGH"],
    ["TRANSPORT_DATA_MISSING", weightless.allocation.id, "MEDIUM"],
    ["ORDER_ALLOCATION_SHORTAGE", shortage.id, "HIGH"],
  ];
  for (const [rule, id, severity] of expected) {
    const [alert] = await getAlert(co, rule, id);
    assert.ok(alert, rule + " " + id);
    assert.equal(alert.entity_id, id);
    assert.equal(alert.severity, severity);
    assert.equal(alert.status, "OPEN");
    assert.ok(
      Date.parse(alert.first_detected_at) <= Date.parse(alert.last_detected_at),
    );
    assert.ok(!JSON.stringify(alert.evidence).includes("0900000420"));
  }
  const [taskAlert] = await getAlert(
    co,
    "TASK_OVERDUE",
    blocked.allocation.task.id,
  );
  assert.equal(
    Date.parse(taskAlert.evidence.effective_task_due_at),
    Date.parse(at(0)),
  );
  assert.deepEqual(await stock(warehouse.id, product.id), netBefore);
  assert.equal(
    (
      await rows("SELECT expected_delivery_at FROM orders WHERE id=$1", [
        missing.id,
      ])
    )[0].expected_delivery_at,
    null,
  );
  await post(
    "/orders/" + shortage.id + "/cancel",
    co,
    { reason: "Đơn kiểm tra thiếu hàng" },
    200,
  );
  await evaluate(co, at(1));
  assert.equal(
    (await getAlert(co, "ORDER_ALLOCATION_SHORTAGE", shortage.id))[0].status,
    "RESOLVED",
  );
});

test("TC-082 TC-084 TC-085: alert occurrences are atomic, scoped, audited and reopen when unresolved", async () => {
  const context = await scenario([7]);
  const {
    co,
    driver,
    staff,
    warehouses: [warehouse],
  } = context;
  const { allocation } = await hold([warehouse, 2], context);
  await block(context, allocation, "Có sai lệch kiểm đếm");
  const body = { evaluation_instant: at(2) };
  const outcomes = await Promise.all(
    [1, 2].map(() =>
      send("/control/alerts/evaluate", {
        method: "POST",
        session: co,
        body,
      }),
    ),
  );
  assert.deepEqual(
    outcomes.map((item) => item.status),
    [200, 200],
  );
  const [original] = await getAlert(co, "TASK_BLOCKED", allocation.task.id);
  await evaluate(co, at(3));
  const [live] = await getAlert(co, "TASK_BLOCKED", allocation.task.id);
  assert.equal(live.id, original.id);
  assert.equal(live.first_detected_at, original.first_detected_at);
  assert.equal(live.last_detected_at, at(3));
  const path = "/control/alerts/" + live.id;
  const acknowledge = {
    expected_version: live.version,
    action: "ACKNOWLEDGE",
    reason: "Đã nhận xử lý",
  };
  for (const viewer of [staff, driver]) {
    await get("/control/alerts", viewer, 403);
    await patch(path, viewer, acknowledge, 403);
  }
  const known = await patch(path, co, acknowledge);
  assert.equal(known.status, "ACKNOWLEDGED");
  assert.equal(known.acknowledged_by, co.id);
  assert.equal(
    (
      await patch(
        path,
        co,
        {
          expected_version: live.version,
          action: "RESOLVE",
          reason: "Version cũ",
        },
        409,
      )
    ).code,
    "CONCURRENT_UPDATE",
  );
  const resolved = await patch(path, co, {
    expected_version: known.version,
    action: "RESOLVE",
    reason: "Kiểm tra đóng cảnh báo",
  });
  assert.equal(resolved.status, "RESOLVED");
  assert.equal(resolved.resolved_by, co.id);
  assert.equal(resolved.resolution_reason, "Kiểm tra đóng cảnh báo");
  await evaluate(co, at(4));
  const active = (
    await getAlert(co, "TASK_BLOCKED", allocation.task.id)
  ).filter((item) => item.status !== "RESOLVED");
  assert.equal(active.length, 1);
  assert.notEqual(active[0].id, resolved.id);
  assert.equal(active[0].previous_occurrence_id, resolved.id);
  assert.equal(
    (
      await rows("SELECT status FROM warehouse_tasks WHERE id=$1", [
        allocation.task.id,
      ])
    )[0].status,
    "BLOCKED",
  );
  const history = await rows(
    "SELECT actor_id,before_state,after_state,reason FROM audit_logs WHERE entity_id=$1 AND actor_id=$2 ORDER BY created_at",
    [original.id, co.id],
  );
  assert.ok(
    history.some(
      (event) =>
        event.before_state?.status === "OPEN" &&
        event.after_state.status === "ACKNOWLEDGED",
    ),
  );
  assert.ok(
    history.some(
      (event) =>
        event.before_state?.status === "ACKNOWLEDGED" &&
        event.after_state.status === "RESOLVED" &&
        event.reason === "Kiểm tra đóng cảnh báo",
    ),
  );
});

test("notifications fan out once per new alert to active coordinators and keep read state private", async () => {
  const context = await fixture([7]);
  context.staff = await makeAccount("warehouse01");
  const {
    co,
    staff,
    product,
    warehouses: [warehouse],
  } = context;
  const peerCoordinator = await makeAccount("coordinator01");
  const order = await post("/orders", co, {
    order_code: "qa-" + randomUUID().slice(0, 8),
    recipient_name: "Người nhận QA",
    recipient_phone: "0900000420",
    delivery_address: "Địa chỉ thử nghiệm",
    items: [{ product_id: product.id, quantity: 2 }],
  });
  await post(
    "/orders/" + order.id + "/confirm",
    co,
    { warehouse_id: warehouse.id },
    200,
  );
  const {
    items: [allocation],
  } = await get("/fulfillment?order_id=" + order.id, co);
  await block(context, allocation);
  await evaluate(co, at(5));

  const [alert] = await getAlert(co, "TASK_BLOCKED", allocation.task.id);
  assert.ok(alert);
  const recipients = await rows(
    "SELECT user_id FROM user_notifications WHERE alert_id=$1 ORDER BY user_id",
    [alert.id],
  );
  const activeCoordinators = await rows(
    "SELECT id FROM users WHERE role='COORDINATOR' AND active=true ORDER BY id",
  );
  assert.deepEqual(
    recipients.map((row) => row.user_id),
    activeCoordinators.map((row) => row.id),
  );

  const ownNotifications = await get(
    "/control/notifications?page=1&page_size=100",
    co,
  );
  const peerNotifications = await get(
    "/control/notifications?page=1&page_size=100",
    peerCoordinator,
  );
  const ownNotification = ownNotifications.items.find(
    (item) => item.alert.id === alert.id,
  );
  const peerNotification = peerNotifications.items.find(
    (item) => item.alert.id === alert.id,
  );
  assert.ok(ownNotification);
  assert.ok(peerNotification);
  assert.equal(ownNotification.read_at, null);
  assert.equal(peerNotification.read_at, null);
  assert.equal(ownNotifications.unread_count >= 1, true);

  await evaluate(co, at(6));
  assert.equal(
    (
      await rows(
        "SELECT id FROM user_notifications WHERE alert_id=$1",
        [alert.id],
      )
    ).length,
    activeCoordinators.length,
  );

  const read = await patch(
    `/control/notifications/${ownNotification.id}/read`,
    co,
    {},
  );
  assert.ok(read.read_at);
  const peerAfterRead = await get(
    "/control/notifications?page=1&page_size=100",
    peerCoordinator,
  );
  assert.equal(
    peerAfterRead.items.find((item) => item.alert.id === alert.id).read_at,
    null,
  );
  assert.equal(
    (await get("/control/notifications/unread-count", staff, 403)).code,
    "FORBIDDEN",
  );
  const peerReadAll = await post(
    "/control/notifications/read-all",
    peerCoordinator,
    {},
    200,
  );
  assert.ok(peerReadAll.updated_count >= 1);
  assert.equal(
    (await get("/control/notifications/unread-count", peerCoordinator))
      .unread_count,
    0,
  );
});

test("TC-097 TC-098 TC-099: eight UTC metrics reconcile with source records and exact window edges", async () => {
  const context = await scenario([20]);
  const { co, staff, driver, alternate } = context;
  const uniqueMinute =
    Number.parseInt(randomUUID().slice(0, 8), 16) % (100 * 365 * 24 * 60);
  const timezoneOffset = Date.UTC(2080, 7, 1, 0) + uniqueMinute * 60_000;
  const t = (seconds) =>
    new Date(timezoneOffset + 1000 * seconds).toISOString();
  const a = await issueOrder(context, 4, {
    expected_delivery_at: t(7200),
    recipient_phone: "0900000123",
  });
  const b = await issueOrder(context, 2);
  const c = await context.order(1);
  const draftA = await trip(context, [a.allocation], {
    scheduled_start_at: t(3600),
    scheduled_end_at: t(7200),
  });
  const draftB = await trip(context, [b.allocation], {
    driver: alternate,
    scheduled_start_at: t(7200),
    scheduled_end_at: t(10000),
  });
  const aTrip = await transition(
    await transition(draftA, co, "ready"),
    driver,
    "start",
  );
  const bTrip = await transition(
    await transition(draftB, co, "ready"),
    alternate,
    "start",
  );

  for (const [source, seconds] of [
    [a.saved, 0],
    [b.saved, 1],
    [c, 7200],
  ]) {
    await db.query("UPDATE orders SET confirmed_at=$2 WHERE id=$1", [
      source.id,
      t(seconds),
    ]);
  }
  await db.query("UPDATE allocations SET approved_at=$2 WHERE id=$1", [
    a.allocation.id,
    t(10),
  ]);
  await db.query("UPDATE allocations SET approved_at=$2 WHERE id=$1", [
    b.allocation.id,
    t(31),
  ]);
  for (const [allocation, assigned] of [
    [a.allocation, -20000],
    [b.allocation, 0],
  ]) {
    await db.query(
      "UPDATE warehouse_tasks SET assigned_at=$2,issued_at=$3 WHERE allocation_id=$1",
      [allocation.id, t(assigned), t(40)],
    );
  }
  await db.query(
    "UPDATE trips SET started_at=$2,scheduled_start_at=$3 WHERE id=$1",
    [aTrip.id, t(20), t(15)],
  );
  await db.query(
    "UPDATE trips SET started_at=$2,scheduled_start_at=$3 WHERE id=$1",
    [bTrip.id, t(25), t(25)],
  );
  // Valid source rows at controlled times exercise the reporting window without
  // altering append-only attempts or exceeding the allocated quantities.
  const aAttempt = randomUUID();
  const bAttempt = randomUUID();
  for (const [
    id,
    shipped,
    vehicleTrip,
    operator,
    result,
    delivered,
    source,
  ] of [
    [aAttempt, a.allocation, aTrip, driver, "PARTIAL", 2, t(100)],
    [bAttempt, b.allocation, bTrip, alternate, "FULL", 2, t(110)],
  ]) {
    await db.query(
      "INSERT INTO delivery_attempts(id,trip_id,allocation_id,idempotency_key,payload_hash,sequence,reported_by,reported_at) VALUES($1,$2,$3,$4,'metric-fixture',$5,$6,$7)",
      [
        id,
        vehicleTrip.id,
        shipped.id,
        randomUUID(),
        vehicleTrip.version,
        operator.id,
        source,
      ],
    );
    await db.query(
      "INSERT INTO delivery_result_lines(attempt_id,allocation_item_id,outcome,delivered_quantity,reason) VALUES($1,$2,$3,$4,'Fixture đo KPI')",
      [id, shipped.items[0].id, result, delivered],
    );
  }
  const alertId = randomUUID();
  await db.query(
    "INSERT INTO operational_alerts(id,rule_code,entity_type,entity_id,severity,status,evidence,first_detected_at,last_detected_at) VALUES($1,'ORDER_DELIVERY_OVERDUE','ORDER',$2,'CRITICAL','OPEN','{}',$3,$3)",
    [alertId, a.saved.id, t(7000)],
  );
  const query = (from, to) => "?" + new URLSearchParams({ from, to });
  const path = "/control/dashboard" + query(t(0), t(7200));
  const dashboard = await get(path, co);
  assert.equal(dashboard.timezone, "UTC");
  assert.equal(dashboard.from, t(0));
  assert.equal(dashboard.to, t(7200));
  assert.equal(dashboard.metrics.length, 8);
  const metrics = Object.fromEntries(
    dashboard.metrics.map((metric) => [metric.code, metric]),
  );
  const expected = {
    confirmed_order_count: 2,
    allocation_lead_time_seconds_avg: 20,
    warehouse_task_on_time_rate: 0.5,
    trip_on_time_departure_rate: 0.5,
    deadline_data_completeness_rate: 0.5,
  };
  for (const [code, quantity] of Object.entries(expected))
    assert.equal(Number(metrics[code].value), quantity, code);
  assert.equal(Number(metrics.first_attempt_full_delivery_rate.value), 0.5);
  assert.equal(Number(metrics.delivery_line_fill_rate.value), 0.75);
  const active = await rows(
    "SELECT id,first_detected_at FROM operational_alerts WHERE first_detected_at < $1 AND (resolved_at IS NULL OR resolved_at >= $1)",
    [t(7200)],
  );
  const oldest = Math.min(
    ...active.map((item) => item.first_detected_at.getTime()),
  );
  assert.equal(
    Number(metrics.active_alert_age_seconds_max.value),
    (Date.parse(t(7200)) - oldest) / 1000,
  );
  const countSource = await get(
    metrics.confirmed_order_count.drill_down_url.slice(4),
    co,
  );
  assert.deepEqual(
    [...countSource.denominator_ids].sort(),
    [a.saved.id, b.saved.id].sort(),
  );
  const deadlineSources = await get(
    metrics.deadline_data_completeness_rate.drill_down_url.slice(4),
    co,
  );
  assert.deepEqual(deadlineSources.numerator_ids, [a.saved.id]);
  assert.ok(!deadlineSources.denominator_ids.includes(c.id));
  const empty = await get(
    "/control/dashboard" +
      query("2001-01-01T00:00:00Z", "2001-01-02T00:00:00Z"),
    co,
  );
  assert.equal(
    empty.metrics.find(
      (item) => item.code === "deadline_data_completeness_rate",
    ).value,
    null,
  );
  await get(path, staff, 403);
  await get(path, driver, 403);
  assert.equal(
    (await get("/control/dashboard" + query(t(7200), t(0)), co, 400)).code,
    "INVALID_TIME_WINDOW",
  );
});

test("TC-101: scheduled evaluator opens a system-authored alert without operator request", async () => {
  const context = await scenario([6]);
  const {
    co,
    warehouses: [warehouse],
  } = context;
  const { allocation } = await hold([warehouse, 2], context);
  await block(context, allocation, "Cảnh báo tự động kiểm thử");
  const listener = createServer();
  listener.listen(0, "127.0.0.1");
  await once(listener, "listening");
  const { port } = listener.address();
  listener.close();
  await once(listener, "close");
  const server = spawn(
    process.execPath,
    [path.join(__dirname, "../dist/src/main.js")],
    {
      cwd: path.join(__dirname, ".."),
      env: {
        ...process.env,
        HOST: "127.0.0.1",
        PORT: String(port),
        FULFILLOPS_ALERT_INTERVAL_MS: "250",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let logs = "";
  for (const stream of [server.stdout, server.stderr])
    stream.on("data", (chunk) => {
      logs += chunk;
    });
  const exit = once(server, "exit");
  try {
    let triggered;
    const deadline = Date.now() + 6000;
    while (server.exitCode === null && Date.now() < deadline) {
      [triggered] = await getAlert(co, "TASK_BLOCKED", allocation.task.id);
      if (triggered) break;
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    assert.ok(triggered, logs);
    assert.equal(triggered.status, "OPEN");
    assert.deepEqual(
      await rows(
        "SELECT actor_id FROM audit_logs WHERE entity_id=$1 AND action='ALERT_OPENED'",
        [triggered.id],
      ),
      [{ actor_id: null }],
    );
  } finally {
    if (server.exitCode === null) server.kill();
    await exit;
  }
});
