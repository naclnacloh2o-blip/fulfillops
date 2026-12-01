const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { randomBytes, randomUUID } = require("node:crypto");
const { once } = require("node:events");
const { createServer } = require("node:net");
const path = require("node:path");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");
const {
  CarrierService,
} = require("../dist/src/modules/transport/carrier.service.js");
const {
  allocationShortages,
  carrierProgress,
} = require("../dist/src/modules/orders/carrier-progress.js");
const {
  deliveryRetryLimit,
} = require("../dist/src/modules/shared/carrier-mode.js");

const {
  fixture,
  request,
  post,
  get,
  patch,
  rows,
  stock,
  login,
  issue,
  makeAccount,
} = setup(after);

const shipmentPrefix = "/carrier-demo/shipments";
const command = (path, session, body, status = 201, key = randomUUID()) =>
  request(path, status, {
    method: "POST",
    session,
    body,
    headers: { "idempotency-key": key },
  });

const identifier = () => randomUUID().slice(0, 8);
const dueToday = () => {
  const date = new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10);
  return date + "T23:59:59.999+07:00";
};

async function createCarrier(admin, limit = 20) {
  return post("/admin/carriers", admin, {
    code: "FINAL-" + identifier(),
    name: "Đối tác nghiệm thu cuối",
    daily_lot_limit: limit,
  });
}

async function createShipment(context, allocation, carrier) {
  return command(shipmentPrefix, context.co, {
    allocation_id: allocation.id,
    carrier_id: carrier.id,
    handover_due_at: dueToday(),
  });
}

async function handover(context, draft) {
  return post(
    shipmentPrefix + "/" + draft.id + "/handover",
    context.co,
    {
      expected_version: draft.version,
      evidence: "Biên bản bàn giao nghiệm thu",
      lines: draft.lines.map((line) => ({
        allocation_item_id: line.allocation_item_id,
        actual_quantity: line.quantity,
      })),
    },
    200,
  );
}

function simulate(context, handed, scenario, status = 201, key = randomUUID()) {
  return command(
    shipmentPrefix + "/" + handed.id + "/simulator/result",
    context.co,
    { expected_version: handed.version, scenario },
    status,
    key,
  );
}

function receive(staff, attempt, quantity) {
  const line = attempt.lines.find((item) => item.outcome !== "FULL");
  return command("/control/returns", staff, {
    delivery_attempt_id: attempt.id,
    lines: [
      {
        allocation_item_id: line.allocation_item_id,
        eligible_quantity: quantity,
        not_eligible_quantity: 0,
      },
    ],
  });
}

function retry(context, root, orderItem, quantity) {
  return command("/control/carrier-retries", context.co, {
    root_allocation_id: root.id,
    lines: [{ order_item_id: orderItem.id, quantity }],
    reason: "Kiểm tra cap tại thời điểm xuất",
  });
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

async function childLogin(base, username) {
  const response = await fetch(base + "/api/auth/login", {
    method: "POST",
    headers: {
      origin: "http://localhost:5173",
      "content-type": "application/json",
    },
    body: JSON.stringify({
      username,
      password: process.env.FULFILLOPS_DEMO_PASSWORD ?? "FulfillOps-Demo-2026!",
    }),
  });
  const data = await response.json();
  assert.equal(response.status, 200, JSON.stringify(data));
  const cookies = response.headers
    .getSetCookie()
    .map((header) => header.split(";", 1)[0]);
  const csrf = cookies.find((cookie) => cookie.startsWith("fulfillops_csrf="));
  return {
    cookie: cookies.join("; "),
    csrf: decodeURIComponent(csrf.split("=")[1]),
  };
}

async function childPatch(base, requestPath, session, body, status) {
  const response = await fetch(base + "/api" + requestPath, {
    method: "PATCH",
    headers: {
      origin: "http://localhost:5173",
      "content-type": "application/json",
      cookie: session.cookie,
      "x-csrf-token": session.csrf,
    },
    body: JSON.stringify(body),
  });
  const data = await response.json();
  assert.equal(response.status, status, JSON.stringify(data));
  return data;
}

async function issuedLot(quantity) {
  const context = await fixture([quantity]);
  const [warehouse] = context.warehouses;
  const staff = await makeAccount("warehouse01");
  const order = await context.order(quantity);
  const lot = (
    await context.approve(order, [context.line(order, warehouse, quantity)])
  ).items[0];
  await issue(context.co, staff, lot);
  return { context, warehouse, order, lot };
}

function withEnvironment(name, value, run) {
  const previous = process.env[name];
  const restore = () => {
    if (previous === undefined) delete process.env[name];
    else process.env[name] = previous;
  };
  if (value === undefined) delete process.env[name];
  else process.env[name] = value;
  try {
    const result = run();
    if (result && typeof result.finally === "function")
      return result.finally(restore);
    restore();
    return result;
  } catch (error) {
    restore();
    throw error;
  }
}

function shipmentRow(dueAt) {
  const allocationItem = randomUUID();
  return {
    id: randomUUID(),
    trackingCode: "DEMO-BOUNDARY",
    allocationId: randomUUID(),
    carrierId: randomUUID(),
    status: "DRAFT",
    deliveryNote: null,
    version: 1,
    createdAt: new Date("2026-12-01T00:00:00.000Z"),
    handoverDueAt: dueAt,
    handedOverAt: null,
    carrier: { code: "DEMO", name: "Demo" },
    allocation: {
      warehouse: { id: randomUUID(), warehouseCode: "WH-DEMO" },
      order: {
        id: randomUUID(),
        orderCode: "ORDER-DEMO",
        expectedDeliveryAt: null,
        closedShortAt: null,
      },
      items: [
        {
          id: allocationItem,
          orderItemId: randomUUID(),
          quantity: 1,
          orderItem: {
            productCodeSnapshot: "SKU",
            productNameSnapshot: "Hàng",
            unitSnapshot: "cai",
          },
        },
      ],
    },
    deliveryAttempt: null,
  };
}

function progressOrder({ expectedDeliveryAt, delivered = 0, source = null }) {
  const orderItemId = randomUUID();
  const allocationItemId = randomUUID();
  const tripId = randomUUID();
  return {
    id: randomUUID(),
    status: "CONFIRMED",
    closedShortAt: null,
    expectedDeliveryAt,
    items: [{ id: orderItemId, quantity: 1 }],
    allocations: [
      {
        id: randomUUID(),
        warehouseId: randomUUID(),
        warehouse: { warehouseCode: "LEGACY-WH" },
        status: "ISSUED",
        originAllocationId: null,
        retryNo: 0,
        task: null,
        items: [
          {
            id: allocationItemId,
            orderItemId,
            quantity: 1,
          },
        ],
        shipments: [],
        tripMemberships: [
          {
            addedAt: new Date("2026-01-01T00:00:00.000Z"),
            removedAt: null,
            trip: {
              id: tripId,
              tripCode: "LEGACY-TRIP",
              startedAt: new Date("2026-01-01T01:00:00.000Z"),
              status: "COMPLETED",
            },
          },
        ],
        deliveryAttempts: [
          {
            id: randomUUID(),
            tripId,
            carrierShipmentId: null,
            source,
            reportedAt: new Date("2026-01-01T02:00:00.000Z"),
            lines: [
              {
                allocationItemId,
                outcome: delivered === 1 ? "FULL" : "FAILED",
                deliveredQuantity: delivered,
                reason: delivered === 1 ? null : "Lịch sử cũ",
              },
            ],
          },
        ],
        returnReceipts: [],
      },
    ],
  };
}

test("TC-118/120/122: simulator sinh kết quả xác định, giữ source/actor và rollback fixture sai", async () => {
  const admin = await login("admin01");
  const carrier = await createCarrier(admin);

  for (const expected of [
    { scenario: "FULL", quantity: 4, delivered: 4, outcome: "FULL" },
    { scenario: "FAILED", quantity: 4, delivered: 0, outcome: "FAILED" },
    { scenario: "PARTIAL", quantity: 5, delivered: 2, outcome: "PARTIAL" },
  ]) {
    const { context, lot } = await issuedLot(expected.quantity);
    const handed = await handover(
      context,
      await createShipment(context, lot, carrier),
    );
    const result = await simulate(context, handed, expected.scenario);
    assert.equal(result.shipment.status, "RESULT_RECORDED");
    assert.equal(result.attempt.source, "DEMO_SERVICE");
    assert.equal(result.attempt.actor_id, context.co.id);
    assert.deepEqual(
      result.attempt.lines.map((line) => ({
        delivered: line.delivered_quantity,
        outcome: line.outcome,
        has_reason: line.reason !== null,
      })),
      [
        {
          delivered: expected.delivered,
          outcome: expected.outcome,
          has_reason: expected.outcome !== "FULL",
        },
      ],
    );
  }

  const { context, lot } = await issuedLot(1);
  const handed = await handover(
    context,
    await createShipment(context, lot, carrier),
  );
  const wrongBody = await command(
    shipmentPrefix + "/" + handed.id + "/simulator/result",
    context.co,
    {
      expected_version: handed.version,
      scenario: "FULL",
      lines: [{ allocated_item_id: lot.items[0].id, delivered_quantity: 999 }],
    },
    400,
  );
  assert.ok(wrongBody.code);
  await post(
    shipmentPrefix + "/" + handed.id + "/cancel",
    context.co,
    {
      expected_version: handed.version,
      reason: "Không thể hủy sau bàn giao",
    },
    409,
  );
  await patch(
    shipmentPrefix + "/" + handed.id,
    context.co,
    {
      expected_version: handed.version,
      carrier_id: carrier.id,
      reason: "Không thể sửa sau bàn giao",
    },
    409,
  );
  assert.equal(
    (await simulate(context, handed, "PARTIAL", 409)).code,
    "SIMULATOR_SCENARIO_NOT_APPLICABLE",
  );
  assert.equal(
    (await simulate(context, handed, "DEMO_SPLIT_A", 409)).code,
    "SIMULATOR_FIXTURE_MISMATCH",
  );
  const unchanged = await get(shipmentPrefix + "/" + handed.id, context.co);
  assert.equal(unchanged.status, "HANDED_OVER");
  assert.equal(unchanged.result, null);
  assert.deepEqual(
    await rows(
      "SELECT id FROM delivery_attempts WHERE carrier_shipment_id=$1",
      [handed.id],
    ),
    [],
  );
});

test("TC-127/131/132: cutover chặn legacy writer nhưng giữ đường đọc và không làm đổi dữ liệu", async () => {
  const coordinator = await login("coordinator01");
  const before = (
    await rows(
      "SELECT (SELECT count(*) FROM trips)::int AS trips, (SELECT count(*) FROM vehicles)::int AS vehicles, (SELECT count(*) FROM audit_logs)::int AS audits",
    )
  )[0];
  const history = await get("/transport/trips", coordinator);
  assert.ok(Array.isArray(history.items));

  for (const path of ["/transport/vehicles", "/transport/trips"]) {
    const rejected = await post(path, coordinator, {}, 409);
    assert.equal(rejected.code, "LEGACY_READ_ONLY");
  }
  await get("/transport/resources", coordinator, 409);

  const afterRejectedWrites = (
    await rows(
      "SELECT (SELECT count(*) FROM trips)::int AS trips, (SELECT count(*) FROM vehicles)::int AS vehicles, (SELECT count(*) FROM audit_logs)::int AS audits",
    )
  )[0];
  assert.deepEqual(afterRejectedWrites, before);

  const driverId = randomUUID();
  const driverName = "legacy-driver-" + identifier();
  await rows(
    "INSERT INTO users(id,username,password_hash,role,active,updated_at) SELECT $1,$2,password_hash,'DRIVER',true,now() FROM users WHERE username='coordinator01'",
    [driverId, driverName],
  );
  const denied = await request("/auth/login", 401, {
    method: "POST",
    body: {
      username: driverName,
      password: process.env.FULFILLOPS_DEMO_PASSWORD ?? "FulfillOps-Demo-2026!",
    },
  });
  assert.equal(denied.code, "INVALID_CREDENTIALS");
});

test("TC-137/138: deadline bằng evaluation instant chưa quá hạn, chỉ 1 ms trước mới quá hạn", async () => {
  const fixed = Date.parse("2026-12-01T10:00:00.000Z");
  const NativeDate = global.Date;
  class FixedDate extends NativeDate {
    constructor(...args) {
      super(...(args.length ? args : [fixed]));
    }
    static now() {
      return fixed;
    }
  }

  const equal = shipmentRow(new NativeDate(fixed));
  const prior = shipmentRow(new NativeDate(fixed - 1));
  let current = equal;
  let capturedWhere;
  const service = new CarrierService({
    carrierShipment: {
      findMany: async ({ where }) => {
        capturedWhere = where;
        return [current];
      },
      count: async () => 1,
    },
  });
  try {
    global.Date = FixedDate;
    await withEnvironment("FULFILLOPS_CARRIER_MODE", "1", async () => {
      const atBoundary = await service.listShipments({
        handover_overdue: "false",
      });
      assert.equal(atBoundary.items[0].handover_overdue, false);
      assert.equal(
        capturedWhere.AND[0].OR[1].handoverDueAt.gte.toISOString(),
        new NativeDate(fixed).toISOString(),
      );

      current = prior;
      const afterBoundary = await service.listShipments({
        handover_overdue: "true",
      });
      assert.equal(afterBoundary.items[0].handover_overdue, true);
      assert.equal(
        capturedWhere.AND[0].handoverDueAt.lt.toISOString(),
        new NativeDate(fixed).toISOString(),
      );
    });
  } finally {
    global.Date = NativeDate;
  }

  const exactlyDue = carrierProgress(
    progressOrder({ expectedDeliveryAt: new NativeDate(fixed) }),
    new NativeDate(fixed),
  );
  assert.equal(exactlyDue.summary.delivery_deadline_status, "ON_TIME");
  const oneMillisecondLate = carrierProgress(
    progressOrder({ expectedDeliveryAt: new NativeDate(fixed - 1) }),
    new NativeDate(fixed),
  );
  assert.equal(oneMillisecondLate.summary.delivery_deadline_status, "OVERDUE");
});

test("TC-144: lịch sử legacy giữ unknown và dữ liệu giao vượt số đặt báo đối soát", () => {
  const now = new Date("2026-12-01T10:00:00.000Z");
  const legacy = carrierProgress(
    progressOrder({ expectedDeliveryAt: null, source: null }),
    now,
  );
  assert.equal(legacy.summary.delivery_deadline_status, "UNSET");
  assert.equal(legacy.allocations[0].attempts[0].source, null);
  assert.equal(legacy.allocations[0].attempts[0].carrier_shipment_id, null);
  assert.ok(legacy.allocations[0].attempts[0].trip_id);

  assert.throws(
    () =>
      carrierProgress(
        progressOrder({
          expectedDeliveryAt: null,
          delivered: 2,
          source: "DEMO_SERVICE",
        }),
        now,
      ),
    (error) =>
      error.getStatus() === 409 &&
      error.getResponse().code === "DELIVERY_TOTAL_INCONSISTENT",
  );
});

test("TC-149/150: cap hạ xuống 0 chặn issue lô giao lại READY mà không tiêu thụ tồn hay lượt", async () => {
  const { context, warehouse, order, lot } = await issuedLot(1);
  const admin = await login("admin01");
  const staff = await makeAccount("warehouse01");
  const carrier = await createCarrier(admin);
  const failed = await simulate(
    context,
    await handover(context, await createShipment(context, lot, carrier)),
    "FAILED",
  );
  await patch("/fulfillment/staff/" + staff.id, context.co, {
    warehouse_id: warehouse.id,
  });
  await receive(staff, failed.attempt, 1);

  const child = await retry(context, lot, order.items[0], 1);
  assert.equal(child.retry_no, 1);
  assert.equal(child.root_allocation_id, lot.id);
  const taskPath = "/fulfillment/tasks/" + child.task_id;
  await patch(taskPath, context.co, {
    action: "assign",
    assignee_id: staff.id,
  });
  await patch(taskPath, staff, { action: "start" });
  await patch(taskPath, staff, { action: "ready" });

  const beforeStock = await stock(warehouse.id, context.product.id);
  const beforeMovements = (
    await rows(
      "SELECT count(*)::int AS total FROM inventory_movements WHERE reference_type='ALLOCATION' AND reference_id=$1 AND movement_type='DEDUCT'",
      [child.id],
    )
  )[0].total;
  assert.equal(beforeStock.reserved_quantity, 1);
  assert.equal(beforeMovements, 0);

  const port = await unusedLocalPort();
  const base = "http://127.0.0.1:" + port;
  const server = spawn(
    process.execPath,
    [path.join(__dirname, "../dist/src/main.js")],
    {
      cwd: path.join(__dirname, ".."),
      env: {
        ...process.env,
        HOST: "127.0.0.1",
        PORT: String(port),
        DATABASE_URL: process.env.AUTH_TEST_DATABASE_URL,
        AUTH_CSRF_SECRET: randomBytes(32).toString("base64url"),
        AUTH_ALLOWED_ORIGINS: "http://localhost:5173",
        FULFILLOPS_ALERT_INTERVAL_MS: "0",
        FULFILLOPS_CARRIER_MODE: "1",
        MAX_DELIVERY_RETRIES: "0",
      },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let logs = "";
  for (const stream of [server.stdout, server.stderr])
    stream.on("data", (chunk) => {
      logs += chunk;
    });
  const exited = once(server, "exit");
  try {
    let ready = false;
    const deadline = Date.now() + 10_000;
    while (server.exitCode === null && Date.now() < deadline) {
      if ((await fetch(base + "/api/health").catch(() => null))?.ok) {
        ready = true;
        break;
      }
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    assert.ok(ready, logs);
    const [{ username }] = await rows(
      "SELECT username FROM users WHERE id=$1",
      [staff.id],
    );
    const childStaff = await childLogin(base, username);
    const rejected = await childPatch(
      base,
      taskPath,
      childStaff,
      { action: "issue" },
      409,
    );
    assert.equal(rejected.code, "REISSUE_LIMIT_EXCEEDED");

    assert.deepEqual(
      await stock(warehouse.id, context.product.id),
      beforeStock,
    );
    assert.equal(
      (
        await rows(
          "SELECT count(*)::int AS total FROM inventory_movements WHERE reference_type='ALLOCATION' AND reference_id=$1 AND movement_type='DEDUCT'",
          [child.id],
        )
      )[0].total,
      beforeMovements,
    );
    assert.deepEqual(
      await rows(
        "SELECT a.status,a.retry_no,t.status AS task_status FROM allocations a JOIN warehouse_tasks t ON t.allocation_id=a.id WHERE a.id=$1",
        [child.id],
      ),
      [{ status: "HELD", retry_no: 1, task_status: "READY" }],
    );
    assert.equal(
      (
        await rows(
          "SELECT count(*)::int AS total FROM allocations WHERE origin_allocation_id=$1 AND status='ISSUED'",
          [lot.id],
        )
      )[0].total,
      0,
    );
  } finally {
    if (server.exitCode === null) server.kill();
    await exited;
  }

  await command(
    "/control/carrier-retries/" + child.id + "/cancel",
    context.co,
    { reason: "Dọn fixture cap sau nghiệm thu" },
    200,
  );
  assert.equal(
    (await stock(warehouse.id, context.product.id)).reserved_quantity,
    0,
  );
});

test("TC-149/150: giới hạn giao lại mặc định 2 và chỉ chấp nhận số nguyên 0–10", () => {
  assert.equal(
    withEnvironment("MAX_DELIVERY_RETRIES", undefined, deliveryRetryLimit),
    2,
  );
  for (const value of ["0", "1", "2", "10"])
    assert.equal(
      withEnvironment("MAX_DELIVERY_RETRIES", value, deliveryRetryLimit),
      Number(value),
    );
  for (const value of ["-1", "11", "1.5", "02", "x", ""])
    assert.throws(
      () => withEnvironment("MAX_DELIVERY_RETRIES", value, deliveryRetryLimit),
      /số nguyên từ 0 đến 10/,
    );
});

test("TC-111/131/144: API giữ kết quả chuyến cũ, từ chối cấp vận đơn hoặc thu hồi cho lô đã dispatch", async () => {
  const { context, warehouse, order, lot } = await issuedLot(2);
  const coordinator = context.co;
  const [driver, vehicle, trip, attempt] = Array.from(
    { length: 4 },
    randomUUID,
  );
  await rows(
    "INSERT INTO users(id,username,password_hash,role,active,updated_at) SELECT $1,$2,password_hash,'DRIVER',true,now() FROM users WHERE username='coordinator01'",
    [driver, "legacy-history-" + identifier()],
  );
  await rows(
    "INSERT INTO vehicles(id,vehicle_code,plate_number,max_payload_grams) VALUES($1,$2,$3,10000)",
    [vehicle, "QA-" + identifier(), "QA-" + identifier()],
  );
  await rows(
    `
    INSERT INTO trips(id,trip_code,warehouse_id,driver_user_id,vehicle_id,scheduled_start_at,scheduled_end_at,status,created_by,started_at,completed_at)
    VALUES($1,$2,$3,$4,$5,now()-interval '2 hour',now()-interval '1 hour','COMPLETED',$6,now()-interval '2 hour',now()-interval '1 hour')
  `,
    [
      trip,
      "SHIP-HISTORY-" + identifier(),
      warehouse.id,
      driver,
      vehicle,
      coordinator.id,
    ],
  );
  await rows(
    "INSERT INTO trip_allocations(trip_id,allocation_id,added_by,added_at) VALUES($1,$2,$3,now()-interval '3 hour')",
    [trip, lot.id, coordinator.id],
  );
  await rows(
    "INSERT INTO delivery_attempts(id,trip_id,allocation_id,idempotency_key,payload_hash,sequence,reported_by) VALUES($1,$2,$3,$4,'legacy',1,$5)",
    [attempt, trip, lot.id, randomUUID(), driver],
  );
  await rows(
    "INSERT INTO delivery_result_lines(attempt_id,allocation_item_id,outcome,delivered_quantity) VALUES($1,$2,'FULL',2)",
    [attempt, lot.items[0].id],
  );

  const admin = await login("admin01");
  const carrier = await createCarrier(admin);
  const rejected = await command(
    shipmentPrefix,
    coordinator,
    {
      allocation_id: lot.id,
      carrier_id: carrier.id,
      handover_due_at: dueToday(),
    },
    409,
  );
  assert.equal(rejected.code, "ALLOCATION_DISPATCHED_BY_LEGACY_TRIP");
  await command(
    "/carrier-demo/allocations/" + lot.id + "/recall",
    coordinator,
    { reason: "Lô cũ đã dispatch" },
    409,
  );
  assert.ok(
    !(
      await get(
        "/carrier-demo/eligible-allocations?q=" + order.order_code,
        coordinator,
      )
    ).items.some((item) => item.id === lot.id),
  );
  const history = await get("/transport/trips/" + trip, coordinator);
  assert.equal(history.status, "COMPLETED");
  const detail = await get("/orders/" + order.id, coordinator);
  assert.equal(detail.items[0].delivery_progress.delivered_quantity, 2);
  assert.equal(detail.allocations[0].attempts[0].source, null);
  assert.equal(detail.allocations[0].attempts[0].trip_id, trip);
});

test("TC-137: hạn bàn giao bắt buộc có offset, đổi ngày chuyển quota và ghi audit đúng before/after", async () => {
  const { context, lot } = await issuedLot(2);
  const carrier = await createCarrier(await login("admin01"), 1);
  const original = await createShipment(context, lot, carrier);
  const path = shipmentPrefix + "/" + original.id;
  const reason = "Dời lịch sang ngày mai";
  const change = (value, status) =>
    patch(
      path,
      context.co,
      {
        expected_version: original.version,
        handover_due_at: value,
        reason,
      },
      status,
    );
  await change("2036-12-01T12:00:00", 400);
  const date = new Date(
    Date.parse(original.handover_due_at) + 24 * 60 * 60 * 1000,
  );
  const updated = await change(date.toISOString(), 200);
  assert.equal(updated.handover_due_at, date.toISOString());
  assert.equal(updated.version, original.version + 1);
  await change(date.toISOString(), 409);
  const capacity = async (date) =>
    (
      await get(
        "/carrier-demo/carriers/eligible?handover_due_at=" +
          encodeURIComponent(date) +
          "&page_size=100",
        context.co,
      )
    ).items.find((item) => item.id === carrier.id).remaining_capacity;
  assert.equal(await capacity(original.handover_due_at), 1);
  assert.equal(await capacity(updated.handover_due_at), 0);
  const [audit] = await rows(
    "SELECT reason,before_state,after_state FROM audit_logs WHERE entity_id=$1 AND action='CARRIER_SHIPMENT_UPDATED'",
    [original.id],
  );
  assert.equal(audit.reason, reason);
  assert.equal(audit.before_state.handover_due_at, original.handover_due_at);
  assert.equal(audit.after_state.handover_due_at, updated.handover_due_at);
});

test("TC-127: thiếu tồn phân biệt tồn đã biết với chưa kiểm kê, projection chỉ đọc", async () => {
  const fixtureOrders = ["enough", "short", "unknown"].map((id) => ({
    id,
    status: "CONFIRMED",
    closedShortAt: null,
    allocations: [],
    items: [{ productId: id, quantity: 3 }],
  }));
  const result = await allocationShortages(
    {
      warehouse: { count: async () => 2 },
      inventory: {
        findMany: async () => [
          { productId: "enough", quantity: 5, reservedQuantity: 1 },
          { productId: "short", quantity: 2, reservedQuantity: 1 },
          { productId: "short", quantity: 1, reservedQuantity: 0 },
          { productId: "unknown", quantity: 1, reservedQuantity: 0 },
        ],
      },
    },
    fixtureOrders,
  );
  assert.deepEqual(
    [...result],
    [
      ["enough", false],
      ["short", true],
      ["unknown", null],
    ],
  );
  const context = await fixture([5]);
  const order = await context.order(6);
  const stockBefore = await stock(context.warehouses[0].id, context.product.id);
  const listed = (
    await get("/orders?q=" + order.order_code, context.co)
  ).items.find((item) => item.id === order.id);
  assert.equal(listed.allocation_shortage, null);
  assert.equal(
    (await get("/orders/" + order.id, context.co)).allocation_shortage,
    null,
  );
  assert.deepEqual(
    await stock(context.warehouses[0].id, context.product.id),
    stockBefore,
  );
});
