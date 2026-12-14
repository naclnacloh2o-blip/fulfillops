const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const {
  db,
  send,
  request,
  get,
  post,
  patch,
  rows,
  stock,
  fixture,
  makeAccount,
  issue,
} = setup(after);

function vnDate(date) {
  return new Date(date.getTime() + 7 * 3_600_000).toISOString().slice(0, 10);
}

function sameVnDayFutureIso() {
  const todayVn = vnDate(new Date());
  return `${todayVn}T23:59:50+07:00`;
}

function futureDayIso(daysAhead = 1) {
  return new Date(Date.now() + daysAhead * 86_400_000 + 3_600_000).toISOString();
}

async function createCarrier(
  { active = true, dailyLotLimit = 2 } = {},
  prefix = "TV8",
) {
  const code = `${prefix}_${randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`;
  const res = await db.query(
    `INSERT INTO carriers (code, name, active, daily_lot_limit)
     VALUES ($1, $2, $3, $4)
     RETURNING id, code, name, active, daily_lot_limit, version`,
    [code, `Đối tác ${code}`, active, dailyLotLimit],
  );
  return res.rows[0];
}

async function buildIssuedLot(context, quantity = 5, orderFields = {}) {
  const { co, staff, warehouses, order, line, approve } = context;
  const warehouse = warehouses[0];
  const saved = await order(quantity, orderFields);
  const {
    items: [allocation],
  } = await approve(saved, [line(saved, warehouse, quantity)]);
  const issued = await issue(co, staff, allocation);
  return { saved, allocation: issued, warehouse };
}

test("UC-033 (TC-111..114): create DRAFT, idempotency replay/conflict, update/cancel slot release", async () => {
  const ctx = await fixture([20, 10]);
  const staff = await makeAccount("warehouse01");
  ctx.staff = staff;

  const { allocation: heldAlloc } = await (async () => {
    const o = await ctx.order(4);
    const {
      items: [a],
    } = await ctx.approve(o, [ctx.line(o, ctx.warehouses[0], 4)]);
    return { allocation: a };
  })();

  const { allocation } = await buildIssuedLot(ctx, 5);
  const carrier1 = await createCarrier({ dailyLotLimit: 2 });
  const carrier2 = await createCarrier({ dailyLotLimit: 2 });
  const due1 = futureDayIso(2);
  const due2 = futureDayIso(3);

  // Non-issued allocation is blocked
  const nonIssued = await send("/carrier-demo/shipments", {
    method: "POST",
    session: ctx.co,
    headers: { "Idempotency-Key": `key-${randomUUID()}` },
    body: {
      allocation_id: heldAlloc.id,
      carrier_id: carrier1.id,
      handover_due_at: due1,
    },
  });
  assert.equal(nonIssued.status, 409);
  assert.equal(nonIssued.data.code, "ALLOCATION_NOT_ISSUED");

  // Eligible allocations contains issued lot
  const eligibleBefore = await get("/carrier-demo/eligible-allocations", ctx.co);
  assert.ok(eligibleBefore.items.some((item) => item.id === allocation.id));

  const createKey = `create-${randomUUID()}`;
  const payload = {
    allocation_id: allocation.id,
    carrier_id: carrier1.id,
    handover_due_at: due1,
    delivery_note: "Giao cổng A",
  };
  const created = await request("/carrier-demo/shipments", 201, {
    method: "POST",
    session: ctx.co,
    headers: { "Idempotency-Key": createKey },
    body: payload,
  });
  assert.equal(created.status, "DRAFT");
  assert.equal(created.demo, true);
  assert.ok(created.tracking_code.startsWith("DEMO-"));
  assert.equal(created.version, 1);

  // Replay with same key & payload returns same shipment
  const replayed = await request("/carrier-demo/shipments", 201, {
    method: "POST",
    session: ctx.co,
    headers: { "Idempotency-Key": createKey },
    body: payload,
  });
  assert.equal(replayed.id, created.id);

  // Same key with different payload returns 409 IDEMPOTENCY_CONFLICT
  const conflictKey = await send("/carrier-demo/shipments", {
    method: "POST",
    session: ctx.co,
    headers: { "Idempotency-Key": createKey },
    body: { ...payload, carrier_id: carrier2.id },
  });
  assert.equal(conflictKey.status, 409);
  assert.equal(conflictKey.data.code, "IDEMPOTENCY_CONFLICT");

  // Second active shipment on same allocation returns 409 SHIPMENT_ALREADY_EXISTS
  const secondClaim = await send("/carrier-demo/shipments", {
    method: "POST",
    session: ctx.co,
    headers: { "Idempotency-Key": `key-${randomUUID()}` },
    body: { ...payload, carrier_id: carrier2.id },
  });
  assert.equal(secondClaim.status, 409);
  assert.equal(secondClaim.data.code, "SHIPMENT_ALREADY_EXISTS");

  // PATCH moves carrier/date atomically
  const updated = await patch(`/carrier-demo/shipments/${created.id}`, ctx.co, {
    expected_version: created.version,
    carrier_id: carrier2.id,
    handover_due_at: due2,
    reason: "Chuyển sang đối tác B",
  });
  assert.equal(updated.carrier_id, carrier2.id);
  assert.equal(updated.version, 2);

  // Carrier1 slot was freed on due1
  const eligibleForDue1 = await get(
    `/carrier-demo/carriers/eligible?handover_due_at=${encodeURIComponent(due1)}`,
    ctx.co,
  );
  const c1Choice = eligibleForDue1.items.find((c) => c.id === carrier1.id);
  assert.equal(c1Choice.committed_count, 0);
  assert.equal(c1Choice.remaining_capacity, 2);

  // Cancel draft frees carrier2 slot and allows recreating shipment
  const cancelled = await post(
    `/carrier-demo/shipments/${updated.id}/cancel`,
    ctx.co,
    { expected_version: updated.version, reason: "Lập lại kế hoạch" },
    200,
  );
  assert.equal(cancelled.status, "CANCELLED");

  const recreated = await request("/carrier-demo/shipments", 201, {
    method: "POST",
    session: ctx.co,
    headers: { "Idempotency-Key": `recreate-${randomUUID()}` },
    body: payload,
  });
  assert.notEqual(recreated.id, created.id);
  assert.equal(recreated.status, "DRAFT");

  const detail = await get(`/carrier-demo/shipments/${recreated.id}`, ctx.co);
  assert.ok(
    detail.audit.some((entry) => entry.action === "CARRIER_SHIPMENT_CREATED"),
  );
});

test("UC-033 blocks allocation already dispatched by legacy Trip", async () => {
  const ctx = await fixture([20]);
  ctx.staff = await makeAccount("warehouse01");
  const driver = await makeAccount("driver01");
  const { allocation } = await buildIssuedLot(ctx, 4);
  const vehicle = await post("/transport/vehicles", ctx.co, {
    vehicle_code: `tv8-${randomUUID().slice(0, 8)}`,
    plate_number: `TV8-${randomUUID().slice(0, 6)}`,
    max_payload_grams: "100000",
  });
  const trip = await post("/transport/trips", ctx.co, {
    warehouse_id: ctx.warehouses[0].id,
    driver_user_id: driver.id,
    vehicle_id: vehicle.id,
    scheduled_start_at: "2035-05-01T08:00:00Z",
    scheduled_end_at: "2035-05-01T10:00:00Z",
    allocation_ids: [allocation.id],
  });
  const ready = await post(
    `/transport/trips/${trip.id}/ready`,
    ctx.co,
    { expected_version: trip.version },
    200,
  );
  await post(
    `/transport/trips/${ready.id}/start`,
    driver,
    { expected_version: ready.version },
    200,
  );

  const carrier = await createCarrier({ dailyLotLimit: 2 });
  const res = await send("/carrier-demo/shipments", {
    method: "POST",
    session: ctx.co,
    headers: { "Idempotency-Key": `legacy-${randomUUID()}` },
    body: {
      allocation_id: allocation.id,
      carrier_id: carrier.id,
      handover_due_at: futureDayIso(2),
    },
  });
  assert.equal(res.status, 409);
  assert.equal(res.data.code, "ALLOCATION_DISPATCHED_BY_LEGACY_TRIP");
});

test("UC-034 (TC-115..117): full-lot handover, discrepancy rejection, inactive/date/version/RBAC guards", async () => {
  const ctx = await fixture([20]);
  ctx.staff = await makeAccount("warehouse01");
  const driver = await makeAccount("driver01");
  const { allocation, warehouse } = await buildIssuedLot(ctx, 6);
  const carrier = await createCarrier({ dailyLotLimit: 3 });

  const dueToday = sameVnDayFutureIso();
  const shipment = await request("/carrier-demo/shipments", 201, {
    method: "POST",
    session: ctx.co,
    headers: { "Idempotency-Key": `handover-${randomUUID()}` },
    body: {
      allocation_id: allocation.id,
      carrier_id: carrier.id,
      handover_due_at: dueToday,
    },
  });

  // RBAC: WAREHOUSE_STAFF & DRIVER blocked
  for (const session of [ctx.staff, driver]) {
    const forbidden = await send(
      `/carrier-demo/shipments/${shipment.id}/handover`,
      {
        method: "POST",
        session,
        body: {
          expected_version: shipment.version,
          evidence: "BB",
          lines: [
            {
              allocation_item_id: shipment.lines[0].allocation_item_id,
              actual_quantity: 6,
            },
          ],
        },
      },
    );
    assert.equal(forbidden.status, 403);
  }

  // Quantity mismatch keeps DRAFT
  const mismatch = await send(
    `/carrier-demo/shipments/${shipment.id}/handover`,
    {
      method: "POST",
      session: ctx.co,
      body: {
        expected_version: shipment.version,
        evidence: "BB-thieu",
        lines: [
          {
            allocation_item_id: shipment.lines[0].allocation_item_id,
            actual_quantity: 5,
          },
        ],
      },
    },
  );
  assert.equal(mismatch.status, 409);
  assert.equal(mismatch.data.code, "HANDOVER_QUANTITY_MISMATCH");

  // Rejection keeps DRAFT and writes audit
  const rejected = await post(
    `/carrier-demo/shipments/${shipment.id}/handover-rejections`,
    ctx.co,
    {
      expected_version: shipment.version,
      reason: "Thiếu 1 sản phẩm khi kiểm đếm",
      lines: [
        {
          allocation_item_id: shipment.lines[0].allocation_item_id,
          actual_quantity: 5,
        },
      ],
    },
    200,
  );
  assert.equal(rejected.status, "DRAFT");

  // Wrong business date blocks handover
  const lotTomorrow = await buildIssuedLot(ctx, 2);
  const tomorrowShipment = await request("/carrier-demo/shipments", 201, {
    method: "POST",
    session: ctx.co,
    headers: { "Idempotency-Key": `tmrw-${randomUUID()}` },
    body: {
      allocation_id: lotTomorrow.allocation.id,
      carrier_id: carrier.id,
      handover_due_at: futureDayIso(2),
    },
  });
  const wrongDate = await send(
    `/carrier-demo/shipments/${tomorrowShipment.id}/handover`,
    {
      method: "POST",
      session: ctx.co,
      body: {
        expected_version: tomorrowShipment.version,
        evidence: "BB-som",
        lines: [
          {
            allocation_item_id: tomorrowShipment.lines[0].allocation_item_id,
            actual_quantity: 2,
          },
        ],
      },
    },
  );
  assert.equal(wrongDate.status, 409);
  assert.equal(wrongDate.data.code, "HANDOVER_BUSINESS_DATE_PASSED");

  // Stock snapshot before handover
  const invBefore = await stock(warehouse.id, ctx.product.id);
  const movCountBefore = (
    await rows(
      "SELECT COUNT(*)::int AS count FROM inventory_movements WHERE warehouse_id = $1 AND product_id = $2",
      [warehouse.id, ctx.product.id],
    )
  )[0].count;

  // Full-lot handover succeeds
  const handed = await post(
    `/carrier-demo/shipments/${shipment.id}/handover`,
    ctx.co,
    {
      expected_version: shipment.version,
      evidence: "Biên bản bàn giao #BB-001",
      lines: [
        {
          allocation_item_id: shipment.lines[0].allocation_item_id,
          actual_quantity: 6,
        },
      ],
    },
    200,
  );
  assert.equal(handed.status, "HANDED_OVER");
  assert.ok(handed.handed_over_at);
  assert.equal(handed.version, 2);

  // Inventory and movements unchanged
  const invAfter = await stock(warehouse.id, ctx.product.id);
  const movCountAfter = (
    await rows(
      "SELECT COUNT(*)::int AS count FROM inventory_movements WHERE warehouse_id = $1 AND product_id = $2",
      [warehouse.id, ctx.product.id],
    )
  )[0].count;
  assert.deepEqual(invAfter, invBefore);
  assert.equal(movCountAfter, movCountBefore);

  // Stale version / state conflict after handover
  const stale = await send(`/carrier-demo/shipments/${shipment.id}/cancel`, {
    method: "POST",
    session: ctx.co,
    body: { expected_version: 1, reason: "Stale" },
  });
  assert.equal(stale.status, 409);
  assert.equal(stale.data.code, "CONCURRENT_UPDATE");

  // Inactive carrier blocks handover on tomorrowShipment
  await db.query("UPDATE carriers SET active = false WHERE id = $1", [
    carrier.id,
  ]);
  const blockedInactive = await send(
    `/carrier-demo/shipments/${tomorrowShipment.id}/handover`,
    {
      method: "POST",
      session: ctx.co,
      body: {
        expected_version: tomorrowShipment.version,
        evidence: "BB-off",
        lines: [
          {
            allocation_item_id: tomorrowShipment.lines[0].allocation_item_id,
            actual_quantity: 2,
          },
        ],
      },
    },
  );
  assert.equal(blockedInactive.status, 409);
  assert.equal(blockedInactive.data.code, "CARRIER_INACTIVE");
});

test("UC-038 & UC-039 (TC-134..138): capacity race, exclusion reasons, deadlines, and handover_overdue", async () => {
  const ctx = await fixture([30]);
  ctx.staff = await makeAccount("warehouse01");
  const orderDeadline = futureDayIso(5);
  const { allocation: lotA } = await buildIssuedLot(ctx, 2, {
    expected_delivery_at: orderDeadline,
  });
  const { allocation: lotB } = await buildIssuedLot(ctx, 2);

  const carrierLimited = await createCarrier({ active: true, dailyLotLimit: 1 });
  const carrierInactive = await createCarrier({
    active: false,
    dailyLotLimit: 5,
  });
  const carrierNoLimit = await createCarrier({
    active: true,
    dailyLotLimit: null,
  });

  const due = futureDayIso(3);

  // Eligible carriers query reports exclusion reasons
  const choices = await get(
    `/carrier-demo/carriers/eligible?handover_due_at=${encodeURIComponent(due)}`,
    ctx.co,
  );
  assert.deepEqual(
    choices.items.find((c) => c.id === carrierInactive.id).exclusion_reasons,
    ["CARRIER_INACTIVE"],
  );
  assert.deepEqual(
    choices.items.find((c) => c.id === carrierNoLimit.id).exclusion_reasons,
    ["CARRIER_CAPACITY_NOT_CONFIGURED"],
  );

  // Handover deadline must be before order expected_delivery_at
  const invalidDeadline = await send("/carrier-demo/shipments", {
    method: "POST",
    session: ctx.co,
    headers: { "Idempotency-Key": `bad-due-${randomUUID()}` },
    body: {
      allocation_id: lotA.id,
      carrier_id: carrierLimited.id,
      handover_due_at: futureDayIso(6),
    },
  });
  assert.equal(invalidDeadline.status, 409);
  assert.equal(invalidDeadline.data.code, "INVALID_HANDOVER_DEADLINE");

  // Concurrent creation for last slot (daily_lot_limit = 1): exactly 1 succeeds and 1 gets CARRIER_DAILY_CAPACITY_EXCEEDED
  const [resA, resB] = await Promise.all([
    send("/carrier-demo/shipments", {
      method: "POST",
      session: ctx.co,
      headers: { "Idempotency-Key": `race-a-${randomUUID()}` },
      body: {
        allocation_id: lotA.id,
        carrier_id: carrierLimited.id,
        handover_due_at: due,
      },
    }),
    send("/carrier-demo/shipments", {
      method: "POST",
      session: ctx.co,
      headers: { "Idempotency-Key": `race-b-${randomUUID()}` },
      body: {
        allocation_id: lotB.id,
        carrier_id: carrierLimited.id,
        handover_due_at: due,
      },
    }),
  ]);
  const statuses = [resA.status, resB.status].sort((a, b) => a - b);
  assert.deepEqual(statuses, [201, 409]);
  const failed = resA.status === 409 ? resA : resB;
  const succeeded = resA.status === 201 ? resA : resB;
  assert.equal(failed.data.code, "CARRIER_DAILY_CAPACITY_EXCEEDED");

  // Simulate overdue DRAFT in DB and verify handover_overdue filter & read projection without mutating status
  await db.query(
    "UPDATE carrier_shipments SET handover_due_at = now() - interval '2 hours' WHERE id = $1",
    [succeeded.data.id],
  );
  const overdueList = await get(
    `/carrier-demo/shipments?handover_overdue=true&q=${encodeURIComponent(succeeded.data.tracking_code)}`,
    ctx.co,
  );
  assert.equal(overdueList.items.length, 1);
  assert.equal(overdueList.items[0].status, "DRAFT");
  assert.equal(overdueList.items[0].handover_overdue, true);
});
