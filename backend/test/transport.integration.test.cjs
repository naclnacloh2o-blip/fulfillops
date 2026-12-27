const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const {
  db,
  send,
  request,
  login,
  get,
  post,
  patch,
  rows,
  stock,
  fixture,
  makeAccount,
  issue,
} = setup(after);
const root = "/transport";
const tripPath = (trip) => root + "/trips/" + trip.id;
const vehiclePath = (vehicle) => root + "/vehicles/" + vehicle.id;
const driverPath = (driver) => root + "/drivers/" + driver.id;
const progressPath = (order) => root + "/orders/" + order.id + "/progress";
const SLOT = Date.UTC(2034, 0, 1, 10);
const hour = (hourOffset) =>
  new Date(SLOT + hourOffset * 3600_000).toISOString();

function vehicleBody(grams = "1000") {
  const key = randomUUID().slice(0, 8);
  return {
    vehicle_code: "qa-" + key,
    plate_number: "QA-" + key,
    max_payload_grams: grams,
  };
}

function plan(
  warehouse,
  driver,
  vehicle,
  allocations,
  firstHour = 0,
  lastHour = 1,
) {
  return {
    warehouse_id: warehouse.id,
    driver_user_id: driver.id,
    vehicle_id: vehicle.id,
    scheduled_start_at: hour(firstHour),
    scheduled_end_at: hour(lastHour),
    allocation_ids: allocations.map((item) => item.id),
  };
}

function lifecycle(trip, session, action, details = {}, status = 200) {
  return post(
    tripPath(trip) + "/" + action,
    session,
    { expected_version: trip.version, ...details },
    status,
  );
}

function resultLine(allocation, outcome, deliveredQuantity, reason) {
  return {
    allocation_item_id: allocation.items[0].id,
    outcome,
    delivered_quantity: deliveredQuantity,
    ...(reason === undefined ? {} : { reason }),
  };
}

function attempt(trip, session, key, allocation, lines, status = 201) {
  return request(tripPath(trip) + "/delivery-attempts", status, {
    method: "POST",
    session,
    headers: { "Idempotency-Key": key },
    body: { allocation_id: allocation.id, lines },
  });
}

async function suite(
  quantities = [40, 40],
  productFields = {},
  grams = "10000",
) {
  const context = await fixture(quantities, productFields);
  const [staff, driver, otherDriver] = await Promise.all([
    makeAccount("warehouse01"),
    makeAccount("driver01"),
    makeAccount("driver01"),
  ]);
  const vehicle = await post(
    root + "/vehicles",
    context.co,
    vehicleBody(grams),
  );
  return { ...context, staff, driver, otherDriver, vehicle };
}

async function buildCargo(
  context,
  quantity,
  warehouse = context.warehouses[0],
  orderFields = {},
) {
  const { co, staff, order, line, approve } = context;
  const saved = await order(quantity, orderFields);
  const {
    items: [allocation],
  } = await approve(saved, [line(saved, warehouse, quantity)]);
  const issued = await issue(co, staff, allocation);
  return { saved, allocation: issued };
}

test("TC-058: manual metadata is optional, strictly validated and projected by scope", async () => {
  const {
    co,
    product,
    warehouses: [warehouse],
  } = await fixture();
  const [staff, driver, otherDriver] = await Promise.all([
    makeAccount("warehouse01"),
    makeAccount("driver01"),
    makeAccount("driver01"),
  ]);
  const phone = "+84 912 345 678";
  const instant = "2034-01-01T17:00:43.542+07:00";
  const canonical = "2034-01-01T10:00:43.542Z";
  const body = {
    order_code: "qa-contact-" + randomUUID().slice(0, 8),
    recipient_name: "Khách vận chuyển",
    delivery_address: "Địa chỉ thử",
    items: [{ product_id: product.id, quantity: 2 }],
  };
  for (const change of [
    { recipient_phone: "+(123)" },
    { recipient_phone: "1234567x" },
    { expected_delivery_at: "2034-01-01T17:00" },
    { expected_delivery_at: "2034-02-30T17:00:00Z" },
  ]) {
    const error = await post("/orders", co, { ...body, ...change }, 422);
    assert.equal(error.code, "VALIDATION_FAILED");
    assert.ok(
      error.details.some((item) => item.field === Object.keys(change)[0]),
    );
  }
  const saved = await post("/orders", co, {
    ...body,
    recipient_phone: " " + phone,
    expected_delivery_at: instant,
  });
  assert.equal(saved.recipient_phone, phone);
  assert.equal(saved.expected_delivery_at, canonical);
  const orderPath = "/orders/" + saved.id;
  assert.deepEqual(
    (
      await rows(
        "SELECT recipient_phone,expected_delivery_at FROM orders WHERE id=$1",
        [saved.id],
      )
    )[0],
    {
      recipient_phone: phone,
      expected_delivery_at: new Date(canonical),
    },
  );
  const cleared = await patch(orderPath, co, {
    expected_version: saved.version,
    recipient_phone: null,
    expected_delivery_at: null,
    reason: "Xóa thông tin giao dự kiến",
  });
  assert.equal(cleared.recipient_phone, null);
  assert.equal(cleared.expected_delivery_at, null);
  const restored = await patch(orderPath, co, {
    expected_version: cleared.version,
    recipient_phone: phone,
    expected_delivery_at: canonical,
    reason: "Khôi phục thông tin giao dự kiến",
  });
  const confirmed = await post(orderPath + "/confirm", co, undefined, 200);
  for (const viewer of [staff, driver, otherDriver]) {
    const view = await get(orderPath, viewer);
    assert.equal("recipient_phone" in view, false);
    assert.equal("expected_delivery_at" in view, false);
  }
  const {
    items: [allocation],
  } = await post("/fulfillment/orders/" + saved.id + "/approve", co, {
    lines: [
      {
        order_item_id: confirmed.items[0].id,
        warehouse_id: warehouse.id,
        quantity: 2,
      },
    ],
  });
  await issue(co, staff, allocation);
  const vehicle = await post(root + "/vehicles", co, vehicleBody("1000"));
  const trip = await post(
    root + "/trips",
    co,
    plan(warehouse, driver, vehicle, [allocation]),
  );
  const view = await get(tripPath(trip), driver);
  assert.equal(view.allocations[0].recipient_phone, phone);
  assert.equal(view.allocations[0].expected_delivery_at, canonical);
  await get(tripPath(trip), otherDriver, 404);
  const audit = (await get(orderPath + "/audit", co)).items;
  assert.ok(
    audit.some(
      (event) =>
        event.after_state.version === restored.version &&
        event.before_state.expected_delivery_at === null &&
        event.after_state.expected_delivery_at === canonical,
    ),
  );
  const currentBalance = await stock(warehouse.id, product.id);
  await lifecycle(trip, co, "cancel", { reason: "Kết thúc kiểm tra liên hệ" });
  assert.deepEqual(await stock(warehouse.id, product.id), currentBalance);
  const form = new FormData();
  const csvCode = body.order_code + "-csv";
  form.set(
    "file",
    new Blob(
      [
        "order_code,recipient_name,delivery_address,product_code,quantity\n" +
          [csvCode, "Khách CSV", "Địa chỉ thử", product.product_code, 1].join(
            ",",
          ) +
          "\n",
      ],
      { type: "text/csv" },
    ),
    "metadata-legacy.csv",
  );
  await request("/order-imports/csv", 201, {
    method: "POST",
    session: co,
    form,
  });
  assert.deepEqual(
    (
      await rows(
        "SELECT recipient_phone,expected_delivery_at FROM orders WHERE order_code=$1",
        [csvCode],
      )
    )[0],
    { recipient_phone: null, expected_delivery_at: null },
  );
});

test("TC-060 TC-061 TC-062: transport resources validate identity, version, roles and busy state", async () => {
  const context = await suite([20], {}, "1600");
  const {
    co,
    staff,
    driver,
    vehicle,
    warehouses: [warehouse],
  } = context;
  assert.equal(vehicle.max_payload_grams, "1600");
  for (const viewer of [staff, driver]) {
    await post(root + "/vehicles", viewer, vehicleBody(), 403);
    await get(root + "/resources", viewer, 403);
  }
  for (const invalid of [
    "0",
    "9223372036854775808",
    Number.MAX_SAFE_INTEGER + 1,
  ]) {
    assert.equal(
      (await post(root + "/vehicles", co, vehicleBody(invalid), 400)).code,
      "VALIDATION_ERROR",
    );
  }
  const biggest = await post(
    root + "/vehicles",
    co,
    vehicleBody("9223372036854775807"),
  );
  assert.equal(biggest.max_payload_grams, "9223372036854775807");
  await post(
    root + "/vehicles",
    co,
    { ...vehicleBody(), vehicle_code: vehicle.vehicle_code },
    409,
  );
  await post(
    root + "/vehicles",
    co,
    { ...vehicleBody(), plate_number: vehicle.plate_number },
    409,
  );
  const renamed = await patch(vehiclePath(vehicle), co, {
    expected_version: vehicle.version,
    max_payload_grams: "2000",
  });
  assert.equal(renamed.version, vehicle.version + 1);
  assert.equal(
    (
      await patch(
        vehiclePath(vehicle),
        co,
        { expected_version: vehicle.version, active: false },
        409,
      )
    ).code,
    "CONCURRENT_UPDATE",
  );
  const initialDriver = (await get(root + "/resources", co)).drivers.find(
    (entry) => entry.id === driver.id,
  );
  assert.equal(initialDriver.license_number, null);
  const profile = await patch(driverPath(driver), co, {
    expected_version: initialDriver.version,
    license_number: "TEST-123",
  });
  assert.equal(profile.license_number, "TEST-123");
  assert.equal(profile.active, true);
  const { allocation } = await buildCargo(context, 4);
  await post(
    root + "/trips",
    co,
    plan(warehouse, staff, renamed, [allocation]),
    404,
  );
  const trip = await post(
    root + "/trips",
    co,
    plan(warehouse, driver, renamed, [allocation]),
  );
  await patch(
    driverPath(driver),
    co,
    { expected_version: profile.version, active: false },
    409,
  );
  await patch(
    vehiclePath(renamed),
    co,
    { expected_version: renamed.version, active: false },
    409,
  );
  const busy = await get(root + "/resources", co);
  assert.ok(
    busy.drivers
      .find((entry) => entry.id === driver.id)
      .busy_intervals.some((interval) => interval.trip_id === trip.id),
  );
  assert.ok(
    busy.vehicles
      .find((entry) => entry.id === vehicle.id)
      .busy_intervals.some((interval) => interval.trip_id === trip.id),
  );
  await lifecycle(trip, co, "cancel", {
    reason: "Kết thúc kiểm tra nguồn lực",
  });
  const disabledDriver = await patch(driverPath(driver), co, {
    expected_version: profile.version,
    active: false,
  });
  assert.equal(disabledDriver.active, false);
  assert.equal((await get("/auth/me", driver)).user.id, driver.id);
  const disabledVehicle = await patch(vehiclePath(renamed), co, {
    expected_version: renamed.version,
    active: false,
  });
  assert.equal(disabledVehicle.active, false);
  assert.ok(
    (
      await rows(
        "SELECT action FROM audit_logs WHERE entity_id=$1 AND actor_id=$2",
        [vehicle.id, co.id],
      )
    ).length >= 3,
  );
});

test("TC-063 TC-064 TC-065 TC-068 TC-069: planning joins issued cargo and enforces capacity from snapshots", async () => {
  const context = await suite([20, 20], {}, "2500");
  const {
    co,
    driver,
    otherDriver,
    vehicle,
    product,
    warehouses: [first, second],
  } = context;
  const firstCargo = await buildCargo(context, 3, first);
  const secondCargo = await buildCargo(context, 2, first);
  const outside = await buildCargo(context, 2, second);
  const eligible = await get(
    root + "/eligible-allocations?warehouse_id=" + first.id,
    co,
  );
  assert.ok(
    eligible.items.some((item) => item.id === firstCargo.allocation.id),
  );
  assert.ok(!eligible.items.some((item) => item.id === outside.allocation.id));
  const before = await stock(first.id, product.id);
  const ledger = await rows(
    "SELECT id FROM inventory_movements WHERE product_id=$1",
    [product.id],
  );
  const foreign = await post(
    root + "/trips",
    co,
    plan(first, driver, vehicle, [firstCargo.allocation, outside.allocation]),
    409,
  );
  assert.equal(foreign.code, "WAREHOUSE_MISMATCH");
  const pending = await context.order(2);
  const {
    items: [held],
  } = await context.approve(pending, [context.line(pending, first, 2)]);
  assert.equal(
    (await post(root + "/trips", co, plan(first, driver, vehicle, [held]), 409))
      .code,
    "ALLOCATION_NOT_ISSUED",
  );
  assert.equal(
    (
      await rows(
        "SELECT count(*)::int AS count FROM trip_allocations WHERE allocation_id=ANY($1)",
        [[firstCargo.allocation.id, outside.allocation.id, held.id]],
      )
    )[0].count,
    0,
  );
  await patch("/warehouses/" + first.id, co, { active: false });
  const beforeTrip = await stock(first.id, product.id);
  const beforeLedger = await rows(
    "SELECT id FROM inventory_movements WHERE product_id=$1",
    [product.id],
  );
  assert.equal(before.quantity, beforeTrip.quantity);
  assert.equal(beforeLedger.length, ledger.length + 1);
  const tooSmall = await post(root + "/vehicles", co, vehicleBody("2499"));
  const cargos = [firstCargo.allocation, secondCargo.allocation];
  assert.equal(
    (
      await post(
        root + "/trips",
        co,
        plan(first, driver, tooSmall, cargos),
        409,
      )
    ).code,
    "VEHICLE_CAPACITY_EXCEEDED",
  );
  const trip = await post(
    root + "/trips",
    co,
    plan(first, driver, vehicle, cargos),
  );
  assert.equal(trip.payload_grams, "2500");
  assert.equal(trip.scheduled_start_at, hour(0));
  assert.equal(trip.allocations.length, 2);
  assert.equal(
    (
      await post(
        root + "/trips",
        co,
        plan(first, otherDriver, vehicle, [firstCargo.allocation], 1, 2),
        409,
      )
    ).code,
    "ALLOCATION_ALREADY_ASSIGNED",
  );
  assert.equal(
    (
      await rows(
        "SELECT count(*)::int AS count FROM trip_allocations WHERE trip_id=$1 AND removed_at IS NULL",
        [trip.id],
      )
    )[0].count,
    2,
  );
  assert.deepEqual(await stock(first.id, product.id), beforeTrip);
  assert.deepEqual(
    await rows("SELECT id FROM inventory_movements WHERE product_id=$1", [
      product.id,
    ]),
    beforeLedger,
  );
  const reduced = await patch(tripPath(trip), co, {
    expected_version: trip.version,
    allocation_ids: [firstCargo.allocation.id],
  });
  const restored = await patch(tripPath(trip), co, {
    expected_version: reduced.version,
    allocation_ids: cargos.map((item) => item.id),
  });
  assert.equal(restored.allocations.length, 2);
  const membershipHistory = await rows(
    "SELECT removed_at,remove_reason FROM trip_allocations WHERE trip_id=$1 AND allocation_id=$2 ORDER BY added_at",
    [trip.id, secondCargo.allocation.id],
  );
  assert.equal(membershipHistory.length, 2);
  assert.ok(membershipHistory[0].removed_at);
  assert.ok(membershipHistory[0].remove_reason);
  assert.deepEqual(membershipHistory[1], {
    removed_at: null,
    remove_reason: null,
  });
  const noWeight = await suite([10], { unit_weight_kg: null });
  const missing = await buildCargo(noWeight, 1);
  await patch("/products/" + noWeight.product.id, noWeight.co, {
    unit_weight_kg: "0.500",
  });
  const noWeightFailure = await post(
    root + "/trips",
    noWeight.co,
    plan(noWeight.warehouses[0], noWeight.driver, noWeight.vehicle, [
      missing.allocation,
    ]),
    409,
  );
  assert.equal(noWeightFailure.code, "WEIGHT_SNAPSHOT_REQUIRED");
  assert.ok(
    JSON.stringify(noWeightFailure.details).includes(
      missing.allocation.items[0].id,
    ),
  );
});

test("TC-066 TC-067 TC-069 TC-070 TC-071 TC-072: adjacent and competing trips respect state and resource locks", async () => {
  const context = await suite([40]);
  const {
    co,
    staff,
    driver,
    otherDriver,
    vehicle,
    product,
    warehouses: [warehouse],
  } = context;
  const [{ allocation: a }, { allocation: b }, { allocation: c }] = [
    await buildCargo(context, 2),
    await buildCargo(context, 2),
    await buildCargo(context, 2),
  ];
  const body = (allocation) => plan(warehouse, driver, vehicle, [allocation]);
  assert.equal(
    (
      await post(
        root + "/trips",
        co,
        {
          ...body(a),
          scheduled_start_at: "2034-02-30T10:00:00Z",
          scheduled_end_at: "2034-03-04T11:00:00Z",
        },
        400,
      )
    ).code,
    "VALIDATION_ERROR",
  );
  const race = await Promise.all(
    [a, b].map((allocation) =>
      send(root + "/trips", {
        method: "POST",
        session: co,
        body: body(allocation),
      }),
    ),
  );
  assert.deepEqual(race.map(({ status }) => status).sort(), [201, 409]);
  assert.equal(
    race.find(({ status }) => status === 409).data.code,
    "RESOURCE_SCHEDULE_CONFLICT",
  );
  let first = race.find(({ status }) => status === 201).data;
  const unused = first.allocations[0].id === a.id ? b : a;
  const alternate = await post(root + "/vehicles", co, vehicleBody("1000"));
  const sharedDriver = await post(
    root + "/trips",
    co,
    plan(warehouse, driver, alternate, [c]),
    409,
  );
  assert.equal(sharedDriver.code, "RESOURCE_SCHEDULE_CONFLICT");
  const sharedVehicle = await post(
    root + "/trips",
    co,
    plan(warehouse, otherDriver, vehicle, [c]),
    409,
  );
  assert.equal(sharedVehicle.code, "RESOURCE_SCHEDULE_CONFLICT");
  let next = await post(
    root + "/trips",
    co,
    plan(warehouse, driver, vehicle, [unused], 1, 2),
  );
  await lifecycle(first, driver, "start", {}, 409);
  await get(tripPath(first), otherDriver, 404);
  await get(tripPath(first), staff, 403);
  assert.ok(
    (await get(root + "/trips", otherDriver)).items.every(
      (item) => item.id !== first.id,
    ),
  );
  const driverView = await get(tripPath(first), driver);
  assert.ok(!JSON.stringify(driverView).includes("order_total_vnd"));
  const beforeVersion = first.version;
  first = await patch(tripPath(first), co, {
    expected_version: first.version,
    scheduled_end_at: hour(0.5),
  });
  assert.equal(first.scheduled_end_at, hour(0.5));
  assert.equal(
    (
      await patch(
        tripPath(first),
        co,
        { expected_version: beforeVersion, scheduled_end_at: hour(0.25) },
        409,
      )
    ).code,
    "CONCURRENT_UPDATE",
  );
  const cancelled = await lifecycle(next, co, "cancel", {
    reason: "Đổi lịch giao",
  });
  assert.equal(cancelled.status, "CANCELLED");
  const oldMembership = (
    await rows(
      "SELECT removed_at,remove_reason FROM trip_allocations WHERE trip_id=$1",
      [next.id],
    )
  )[0];
  assert.ok(oldMembership.removed_at);
  assert.equal(oldMembership.remove_reason, "Đổi lịch giao");
  const cancellationAudit = (
    await rows(
      "SELECT before_state,after_state,reason FROM audit_logs WHERE entity_id=$1 AND action='TRIP_CANCELLED'",
      [next.id],
    )
  )[0];
  assert.deepEqual(cancellationAudit.before_state.allocation_ids, [unused.id]);
  assert.deepEqual(cancellationAudit.after_state.allocation_ids, []);
  assert.equal(cancellationAudit.reason, "Đổi lịch giao");
  next = await post(
    root + "/trips",
    co,
    plan(warehouse, driver, vehicle, [unused], 1, 2),
  );
  first = await lifecycle(first, co, "ready");
  next = await lifecycle(next, co, "ready");
  await patch(
    tripPath(first),
    co,
    { expected_version: first.version, scheduled_end_at: hour(0.3) },
    409,
  );
  const before = await stock(warehouse.id, product.id);
  await lifecycle(first, otherDriver, "start", {}, 404);
  const started = await lifecycle(first, driver, "start");
  assert.equal(started.status, "IN_TRANSIT");
  assert.ok(started.started_at);
  assert.equal(
    (await lifecycle(next, driver, "start", {}, 409)).code,
    "RESOURCE_SCHEDULE_CONFLICT",
  );
  assert.equal(
    (
      await lifecycle(
        started,
        co,
        "cancel",
        { reason: "Sau khi xuất phát" },
        409,
      )
    ).code,
    "TRIP_STATE_CONFLICT",
  );
  assert.deepEqual(await stock(warehouse.id, product.id), before);
  const memberships = await rows(
    "SELECT allocation_id FROM trip_allocations WHERE trip_id=$1 AND removed_at IS NULL",
    [first.id],
  );
  assert.deepEqual(memberships, [{ allocation_id: first.allocations[0].id }]);
});

test("TC-073 TC-074 TC-075 TC-076 TC-077 TC-078 TC-079: partial delivery, idempotent retry, failure, rollback and order projection", async () => {
  const context = await suite([30, 30]);
  const {
    co,
    staff,
    driver,
    otherDriver,
    vehicle,
    product,
    warehouses: [first, second],
    order,
    line,
    approve,
  } = context;
  const saved = await order(7);
  const progress = () => get(progressPath(saved), co);
  assert.equal((await progress()).fulfillment_status, "UNALLOCATED");
  const { items } = await approve(saved, [
    line(saved, first, 4),
    line(saved, second, 3),
  ]);
  const a = items.find((item) => item.warehouse_id === first.id);
  const b = items.find((item) => item.warehouse_id === second.id);
  assert.equal((await progress()).fulfillment_status, "PREPARING");
  await issue(co, staff, a);
  await issue(co, staff, b);
  assert.equal((await progress()).fulfillment_status, "READY_FOR_TRANSPORT");
  const balances = [
    await stock(first.id, product.id),
    await stock(second.id, product.id),
  ];
  const ledger = await rows(
    "SELECT id FROM inventory_movements WHERE product_id=$1",
    [product.id],
  );
  const otherVehicle = await post(root + "/vehicles", co, vehicleBody("2000"));
  const create = async (warehouse, operator, truck, allocation) => {
    const draft = await post(
      root + "/trips",
      co,
      plan(warehouse, operator, truck, [allocation]),
    );
    const ready = await lifecycle(draft, co, "ready");
    return lifecycle(ready, operator, "start");
  };
  let firstTrip = await create(first, driver, vehicle, a);
  assert.equal((await progress()).fulfillment_status, "IN_TRANSIT");
  assert.equal(
    (await lifecycle(firstTrip, driver, "complete", {}, 409)).code,
    "DELIVERY_RESULT_REQUIRED",
  );
  for (const invalid of [
    resultLine(a, "PARTIAL", 0, "Thiếu số lượng"),
    resultLine(a, "PARTIAL", 1),
    resultLine(a, "FAILED", 2, "Sai lượng"),
    resultLine(b, "FULL", 3),
  ]) {
    await attempt(firstTrip, driver, randomUUID(), a, [invalid], 400);
  }
  assert.deepEqual(
    await rows("SELECT id FROM delivery_attempts WHERE trip_id=$1", [
      firstTrip.id,
    ]),
    [],
  );
  const constraint = "tc075_" + randomUUID().slice(0, 8);
  await db.query(
    "ALTER TABLE delivery_result_lines ADD CONSTRAINT " +
      constraint +
      " CHECK (allocation_item_id <> '" +
      a.items[0].id +
      "')",
  );
  try {
    await attempt(
      firstTrip,
      driver,
      randomUUID(),
      a,
      [resultLine(a, "PARTIAL", 2, "Lỗi ghi thử")],
      500,
    );
  } finally {
    await db.query(
      "ALTER TABLE delivery_result_lines DROP CONSTRAINT " + constraint,
    );
  }
  assert.deepEqual(
    await rows("SELECT id FROM delivery_attempts WHERE trip_id=$1", [
      firstTrip.id,
    ]),
    [],
  );
  const auditConstraint = "tc075_audit_" + randomUUID().slice(0, 8);
  await db.query(
    "ALTER TABLE audit_logs ADD CONSTRAINT " +
      auditConstraint +
      " CHECK (action <> 'DELIVERY_ATTEMPT_RECORDED' OR entity_id <> '" +
      firstTrip.id +
      "')",
  );
  try {
    await attempt(
      firstTrip,
      driver,
      randomUUID(),
      a,
      [resultLine(a, "FULL", 4)],
      500,
    );
  } finally {
    await db.query("ALTER TABLE audit_logs DROP CONSTRAINT " + auditConstraint);
  }
  assert.deepEqual(
    await rows("SELECT id FROM delivery_attempts WHERE trip_id=$1", [
      firstTrip.id,
    ]),
    [],
  );
  assert.deepEqual(
    await rows(
      "SELECT id FROM delivery_result_lines WHERE allocation_item_id=$1",
      [a.items[0].id],
    ),
    [],
  );
  assert.equal(
    (await rows("SELECT version FROM trips WHERE id=$1", [firstTrip.id]))[0]
      .version,
    firstTrip.version,
  );
  const key = randomUUID();
  const lines = [resultLine(a, "PARTIAL", 2, "Khách nhận hai kiện trước")];
  const initial = await attempt(firstTrip, driver, key, a, lines);
  await assert.rejects(
    db.query(
      "INSERT INTO delivery_attempts(trip_id,allocation_id,idempotency_key,payload_hash,sequence,reported_by) VALUES($1,$2,$3,'fixture',5000,$4)",
      [firstTrip.id, b.id, randomUUID(), driver.id],
    ),
    { code: "23514" },
  );
  await assert.rejects(
    db.query(
      "INSERT INTO delivery_result_lines(attempt_id,allocation_item_id,outcome,delivered_quantity) VALUES($1,$2,'FULL',1)",
      [initial.attempt_id, b.items[0].id],
    ),
    { code: "23514" },
  );
  await assert.rejects(
    db.query("DELETE FROM delivery_attempts WHERE id=$1", [initial.attempt_id]),
    { code: "55000" },
  );
  const retry = await attempt(firstTrip, driver, key, a, lines);
  assert.equal(initial.attempt_id, retry.attempt_id);
  assert.equal(retry.trip.allocations[0].items[0].delivered_quantity, 2);
  assert.equal(
    (
      await attempt(
        firstTrip,
        driver,
        key,
        a,
        [resultLine(a, "FAILED", 0, "Khác payload")],
        409,
      )
    ).code,
    "IDEMPOTENCY_CONFLICT",
  );
  firstTrip = initial.trip;
  const pending = () =>
    send(tripPath(firstTrip) + "/delivery-attempts", {
      method: "POST",
      session: driver,
      headers: { "Idempotency-Key": randomUUID() },
      body: { allocation_id: a.id, lines: [resultLine(a, "FULL", 2)] },
    });
  const completedRace = await Promise.all([pending(), pending()]);
  assert.deepEqual(
    completedRace.map(({ status }) => status).sort(),
    [201, 409],
  );
  firstTrip = completedRace.find(({ status }) => status === 201).data.trip;
  const sequences = await rows(
    "SELECT sequence FROM delivery_attempts WHERE trip_id=$1 ORDER BY sequence",
    [firstTrip.id],
  );
  assert.equal(sequences.length, 2);
  assert.equal(sequences[1].sequence, sequences[0].sequence + 1);
  assert.equal(
    (await lifecycle(firstTrip, driver, "complete")).status,
    "COMPLETED",
  );
  assert.equal((await progress()).fulfillment_status, "PARTIALLY_DELIVERED");
  let secondTrip = await create(second, otherDriver, otherVehicle, b);
  const failure = await attempt(secondTrip, otherDriver, randomUUID(), b, [
    resultLine(b, "FAILED", 0, "Địa chỉ đóng cửa"),
  ]);
  assert.equal(failure.trip.allocations[0].items[0].remaining_quantity, 3);
  secondTrip = (
    await attempt(failure.trip, otherDriver, randomUUID(), b, [
      resultLine(b, "FULL", 3),
    ])
  ).trip;
  assert.equal(secondTrip.allocations[0].items[0].last_outcome, "FULL");
  assert.equal(secondTrip.allocations[0].items[0].last_reason, null);
  await lifecycle(secondTrip, otherDriver, "complete");
  const summary = await progress();
  assert.equal(summary.fulfillment_status, "DELIVERED");
  assert.equal(summary.status, "CONFIRMED");
  assert.deepEqual(summary.items, [
    {
      order_item_id: saved.items[0].id,
      product_code: product.product_code,
      ordered_quantity: 7,
      delivered_quantity: 7,
    },
  ]);
  assert.deepEqual(
    [await stock(first.id, product.id), await stock(second.id, product.id)],
    balances,
  );
  assert.deepEqual(
    await rows("SELECT id FROM inventory_movements WHERE product_id=$1", [
      product.id,
    ]),
    ledger,
  );
  const persisted = await rows(
    "SELECT sum(drl.delivered_quantity)::int AS delivered FROM delivery_result_lines drl JOIN allocation_items ai ON ai.id=drl.allocation_item_id WHERE ai.order_item_id=$1",
    [saved.items[0].id],
  );
  assert.deepEqual(persisted, [{ delivered: 7 }]);
  assert.ok(
    (
      await rows("SELECT action FROM audit_logs WHERE entity_id=ANY($1)", [
        [firstTrip.id, secondTrip.id],
      ])
    ).length >= 4,
  );
  const unsuccessful = await buildCargo(context, 3, second);
  const failedTrip = await create(
    second,
    otherDriver,
    otherVehicle,
    unsuccessful.allocation,
  );
  const failedBalance = await stock(second.id, product.id);
  const notDelivered = await attempt(
    failedTrip,
    otherDriver,
    randomUUID(),
    unsuccessful.allocation,
    [resultLine(unsuccessful.allocation, "FAILED", 0, "Người nhận đóng cửa")],
  );
  assert.equal(
    (await lifecycle(notDelivered.trip, otherDriver, "complete")).status,
    "COMPLETED",
  );
  assert.equal(
    (await get(progressPath(unsuccessful.saved), co)).fulfillment_status,
    "EXCEPTION",
  );
  assert.deepEqual(await stock(second.id, product.id), failedBalance);
  const cancelled = await order(1);
  await post(
    "/orders/" + cancelled.id + "/cancel",
    co,
    { reason: "Không giao" },
    200,
  );
  assert.equal(
    (await get(progressPath(cancelled), co)).fulfillment_status,
    "CANCELLED",
  );
});
