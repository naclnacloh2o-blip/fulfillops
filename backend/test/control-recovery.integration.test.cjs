const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { operationalFixture } = require("./operational-fixture.cjs");

const {
  db,
  send,
  request,
  get,
  post,
  patch,
  rows,
  stock,
  makeAccount,
  scenario,
  vehicle,
  hold,
  block,
  issueOrder,
  issue,
  deliver,
  trip,
  transition,
  recommend,
  approveRecommendation,
} = operationalFixture(after);
const ALLOCATION = "ALLOCATION_REPLACEMENT";
const TRIP = "TRIP_REASSIGNMENT";
const RECOVERY = "DELIVERY_RECOVERY";

const stableCandidates = (entry) =>
  entry.candidates.map(({ id, ...candidate }) => candidate);
const ledger = (product) =>
  rows(
    "SELECT warehouse_id,movement_type,delta_on_hand,delta_reserved,reference_id FROM inventory_movements WHERE product_id=$1 ORDER BY created_at,id",
    [product.id],
  );
const openAllocations = (order) =>
  rows(
    "SELECT id,warehouse_id,generation FROM allocations WHERE order_id=$1 AND status='HELD' ORDER BY id",
    [order.id],
  );

test("TC-086 TC-087 TC-089: allocation ranking is deterministic, tiered, explainable and read-only", async () => {
  const context = await scenario([10, 9, 9, 0]);
  const {
    co,
    product,
    warehouses: [source, a, b, empty],
  } = context;
  const old = await hold([source, 5], context);
  await block(context, old.allocation);
  await patch("/warehouses/" + source.id, co, { active: false });
  const before = await ledger(product);
  const baseline = await Promise.all(
    context.warehouses.map((warehouse) => stock(warehouse.id, product.id)),
  );
  const first = await recommend(co, ALLOCATION, old.saved.id);
  const second = await recommend(co, ALLOCATION, old.saved.id);
  assert.equal(first.status, "READY");
  assert.deepEqual(stableCandidates(first), stableCandidates(second));
  const single = first.candidates.filter(
    (candidate) => candidate.rank_components.warehouse_count === 1,
  );
  assert.equal(single.length, 2);
  assert.deepEqual(
    single.map((candidate) => candidate.proposed_changes.lines[0].warehouse_id),
    [a.id, b.id],
  );
  assert.equal(
    single[0].rank_components.minimum_availability_slack_bps,
    Math.floor((4 * 10000) / 9),
  );
  assert.deepEqual(single[0].rank_components, single[1].rank_components);
  assert.ok(single[0].canonical_signature < single[1].canonical_signature);
  for (const candidate of first.candidates) {
    assert.equal(candidate.feasible, true);
    assert.ok(
      candidate.hard_constraints.length > 0 &&
        candidate.hard_constraints.every((check) => check.passed),
    );
    assert.equal(
      candidate.proposed_changes.lines.reduce(
        (sum, line) => sum + line.quantity,
        0,
      ),
      5,
    );
    assert.ok(
      candidate.proposed_changes.lines.every(
        (line) =>
          line.warehouse_id !== source.id && line.warehouse_id !== empty.id,
      ),
    );
  }
  const stored = await get("/control/recommendations/" + first.id, co);
  assert.deepEqual(stored.candidates, first.candidates);
  assert.ok(
    (
      await get("/control/recommendations?target_id=" + old.saved.id, co)
    ).items.some((item) => item.id === first.id),
  );
  const splitOrder = await context.order(15);
  const split = await recommend(co, ALLOCATION, splitOrder.id);
  assert.equal(split.status, "READY");
  assert.ok(split.candidates.length >= 2);
  for (const { proposed_changes, rank_components } of split.candidates) {
    assert.equal(rank_components.warehouse_count, 2);
    assert.equal(
      proposed_changes.lines.reduce((sum, line) => sum + line.quantity, 0),
      15,
    );
    assert.ok(
      proposed_changes.lines.every(
        (line) =>
          [a.id, b.id].includes(line.warehouse_id) && line.quantity <= 9,
      ),
    );
  }
  const unattainable = await context.order(2000);
  const none = await recommend(co, ALLOCATION, unattainable.id);
  assert.equal(none.status, "NO_FEASIBLE_OPTION");
  assert.deepEqual(none.candidates, []);
  assert.ok(none.no_feasible_reasons.length > 0);
  const rejected = await post(
    "/control/recommendations/" + none.id + "/reject",
    co,
    {
      expected_version: none.version,
      reason: "Chờ có thêm tồn",
    },
    200,
  );
  assert.equal(rejected.status, "REJECTED");
  assert.equal(
    (
      await post(
        "/control/recommendations/" + none.id + "/reject",
        co,
        {
          expected_version: rejected.version,
          reason: "Không lặp quyết định",
        },
        409,
      )
    ).code,
    "RECOMMENDATION_ALREADY_DECIDED",
  );
  assert.deepEqual(await ledger(product), before);
  assert.deepEqual(
    await Promise.all(
      context.warehouses.map((warehouse) => stock(warehouse.id, product.id)),
    ),
    baseline,
  );
});

test("TC-090 TC-091: pre-issue replacement is atomic, versioned and cannot rewrite issued history", async () => {
  const context = await scenario([10, 12, 12]);
  const {
    co,
    driver,
    staff,
    product,
    warehouses: [source, a, b],
  } = context;
  const old = await hold([source, 5], context);
  await block(context, old.allocation);
  await patch("/warehouses/" + source.id, co, { active: false });
  const stale = await recommend(co, ALLOCATION, old.saved.id);
  const target = stale.candidates[0].proposed_changes.lines[0].warehouse_id;
  const targetStock = await stock(target, product.id);
  await request("/warehouses/" + target + "/inventory/" + product.id, 200, {
    method: "PUT",
    session: co,
    body: {
      quantity: targetStock.quantity - 1,
      expected_version: targetStock.version,
      reason: "Đổi tồn khi đề xuất đang mở",
    },
  });
  assert.equal(
    (await approveRecommendation(co, stale, undefined, 409)).code,
    "RECOMMENDATION_STALE",
  );
  assert.equal((await openAllocations(old.saved))[0].id, old.allocation.id);
  const fresh = await recommend(co, ALLOCATION, old.saved.id);
  const best = fresh.candidates[0];
  const replacementWarehouse = best.proposed_changes.lines[0].warehouse_id;
  const priorLedger = await ledger(product);
  const priorStock = await Promise.all(
    [source, a, b].map((warehouse) => stock(warehouse.id, product.id)),
  );
  const failureConstraint = "tc091_" + randomUUID().slice(0, 8);
  await db.query(
    "ALTER TABLE inventory_movements ADD CONSTRAINT " +
      failureConstraint +
      " CHECK (movement_type <> 'RESERVE' OR warehouse_id <> '" +
      replacementWarehouse +
      "') NOT VALID",
  );
  try {
    await approveRecommendation(co, fresh, best, 500);
  } finally {
    await db.query(
      "ALTER TABLE inventory_movements DROP CONSTRAINT " + failureConstraint,
    );
  }
  assert.deepEqual(await ledger(product), priorLedger);
  assert.deepEqual(
    await Promise.all(
      [source, a, b].map((warehouse) => stock(warehouse.id, product.id)),
    ),
    priorStock,
  );
  assert.equal((await openAllocations(old.saved))[0].id, old.allocation.id);
  assert.equal(
    (await get("/control/recommendations/" + fresh.id, co)).status,
    "READY",
  );
  await approveRecommendation(driver, fresh, best, 403);

  const approvePath = "/control/recommendations/" + fresh.id + "/approve";
  const headers = {
    method: "POST",
    session: co,
    body: {
      expected_version: fresh.version,
      candidate_id: best.id,
      reason: "Kho nguồn bị chặn",
    },
  };
  const race = await Promise.all([
    send(approvePath, headers),
    send(approvePath, headers),
  ]);
  assert.deepEqual(race.map((result) => result.status).sort(), [200, 409]);
  assert.equal(
    race.find((result) => result.status === 200).data.recommendation.status,
    "APPROVED",
  );
  assert.equal(
    (
      await rows("SELECT status FROM allocations WHERE id=$1", [
        old.allocation.id,
      ])
    )[0].status,
    "CANCELLED",
  );
  assert.equal(
    (
      await rows("SELECT status FROM warehouse_tasks WHERE id=$1", [
        old.allocation.task.id,
      ])
    )[0].status,
    "CANCELLED",
  );
  const newPlan = await openAllocations(old.saved);
  assert.equal(newPlan.length, 1);
  assert.equal(newPlan[0].warehouse_id, replacementWarehouse);
  assert.equal(newPlan[0].generation, 2);
  assert.equal((await stock(source.id, product.id)).reserved_quantity, 0);
  assert.equal((await stock(source.id, product.id)).quantity, 10);
  assert.equal(
    (await stock(replacementWarehouse, product.id)).reserved_quantity,
    5,
  );
  assert.deepEqual(
    (await ledger(product))
      .slice(-2)
      .map((row) => [row.movement_type, row.delta_on_hand, row.delta_reserved])
      .sort(),
    [
      ["RELEASE", 0, -5],
      ["RESERVE", 0, 5],
    ],
  );
  const history = await rows(
    "SELECT actor_id,reason FROM audit_logs WHERE actor_id=$1 AND reason='Kho nguồn bị chặn'",
    [co.id],
  );
  assert.ok(history.length > 0);

  const { allocation: issued, saved: issuedOrder } = await issueOrder(
    {
      ...context,
      warehouses: [a],
    },
    2,
  );
  const afterIssue = await recommend(co, ALLOCATION, issuedOrder.id);
  assert.equal(afterIssue.status, "NO_FEASIBLE_OPTION");
  assert.ok(
    afterIssue.no_feasible_reasons.some(
      (item) => item.code === "REALLOCATION_AFTER_ISSUE_FORBIDDEN",
    ),
  );
  assert.equal(
    (await rows("SELECT status FROM allocations WHERE id=$1", [issued.id]))[0]
      .status,
    "ISSUED",
  );
  assert.ok(staff.id);
});

test("TC-088 TC-092 TC-093: trip alternatives obey load, ranking, approval and departure boundaries", async () => {
  const context = await scenario([20]);
  const { co, driver, alternate, product } = context;
  const issued = await issueOrder(context, 4);
  const large = await vehicle(co, "qa-large", "8000");
  const closer = await vehicle(co, "qa-close-a", "2000");
  const tie = await vehicle(co, "qa-close-b", "2000");
  const tooSmall = await vehicle(co, "qa-small", "1999");
  const inactive = await vehicle(co, "qa-inactive", "2000");
  await patch("/transport/vehicles/" + inactive.id, co, {
    expected_version: inactive.version,
    active: false,
  });
  const original = await trip(context, [issued.allocation], { truck: large });
  const ready = await transition(original, co, "ready");
  const start = "2085-09-01T10:00:00Z";
  const end = "2085-09-01T11:00:00Z";
  const before = await ledger(product);
  const candidateSet = await recommend(co, TRIP, ready.id, {
    scheduled_start_at: start,
    scheduled_end_at: end,
  });
  assert.equal(candidateSet.status, "READY");
  assert.ok(
    candidateSet.candidates.every(
      ({ proposed_changes: plan }) =>
        plan.vehicle_id !== tooSmall.id && plan.vehicle_id !== inactive.id,
    ),
  );
  const options = candidateSet.candidates.filter(
    ({ proposed_changes: plan }) =>
      [closer.id, tie.id].includes(plan.vehicle_id) &&
      plan.driver_user_id === alternate.id,
  );
  assert.equal(options.length, 2);
  assert.equal(options[0].proposed_changes.vehicle_id, closer.id);
  assert.equal(options[0].rank_components.vehicle_capacity_slack_grams, "0");
  const result = await approveRecommendation(co, candidateSet, options[0]);
  const updated = result.result;
  assert.equal(updated.driver_user_id, alternate.id);
  assert.equal(updated.vehicle_id, closer.id);
  assert.equal(updated.scheduled_start_at, new Date(start).toISOString());
  assert.equal(updated.status, "READY");
  assert.equal(updated.allocations[0].id, issued.allocation.id);
  await get("/transport/trips/" + ready.id, driver, 404);
  const racingPlan = await recommend(co, TRIP, ready.id);
  const started = await transition(updated, alternate, "start");
  assert.equal(started.status, "IN_TRANSIT");
  await approveRecommendation(co, racingPlan, undefined, 409);
  const completed = await recommend(co, TRIP, ready.id);
  assert.ok(
    completed.no_feasible_reasons.some(
      (item) => item.code === "TRIP_ALREADY_DEPARTED",
    ),
  );
  assert.deepEqual(await ledger(product), before);
  assert.equal(
    (
      await rows(
        "SELECT count(*)::int AS n FROM trip_allocations WHERE allocation_id=$1 AND removed_at IS NULL",
        [issued.allocation.id],
      )
    )[0].n,
    1,
  );
});

test("TC-094 TC-095 TC-096: return receipt, custody, approved recovery and delivery reconcile end to end", async () => {
  const context = await scenario([15]);
  const {
    co,
    staff,
    driver,
    alternate,
    product,
    warehouses: [warehouse],
  } = context;
  const { saved, allocation } = await issueOrder(context, 5);
  const failed = await deliver(
    context,
    allocation,
    "PARTIAL",
    2,
    "Người nhận chỉ nhận hai kiện",
  );
  const item = allocation.items[0];
  const balance = await stock(warehouse.id, product.id);
  assert.deepEqual(balance, { quantity: 10, reserved_quantity: 0, version: 3 });
  const preview = await recommend(co, RECOVERY, allocation.id);
  assert.equal(preview.status, "NO_FEASIBLE_OPTION");
  await get("/control/returns/eligible", driver, 403);
  const outsider = await makeAccount("warehouse01");
  assert.deepEqual(
    (await get("/control/returns/eligible", outsider)).items,
    [],
  );
  const returnable = (await get("/control/returns/eligible", staff)).items.find(
    (row) => row.allocation_id === allocation.id,
  );
  assert.equal(returnable.trip_code, failed.trip_code);
  assert.equal(returnable.lines[0].returnable_quantity, 3);
  const body = {
    allocation_id: allocation.id,
    lines: [{ allocation_item_id: item.id, quantity: 3 }],
    reason: "Đếm ba kiện trả tại kho",
  };
  const confirm = (operator, key, payload = body, status = 201) =>
    request("/control/returns", status, {
      method: "POST",
      session: operator,
      headers: { "Idempotency-Key": key },
      body: payload,
    });
  await confirm(outsider, randomUUID(), body, 409);
  await confirm(driver, randomUUID(), body, 403);
  const tooMany = { ...body, lines: [{ ...body.lines[0], quantity: 4 }] };
  assert.equal(
    (await confirm(staff, randomUUID(), tooMany, 409)).code,
    "RETURN_EXCEEDS_OUTSTANDING",
  );
  assert.deepEqual(await stock(warehouse.id, product.id), balance);

  const key = randomUUID();
  const concurrentReceipt = await Promise.all([
    confirm(staff, key),
    confirm(staff, key),
  ]);
  assert.equal(concurrentReceipt[0].id, concurrentReceipt[1].id);
  assert.equal(concurrentReceipt[0].confirmed_by, staff.id);
  assert.equal(
    (await confirm(staff, key, { ...body, reason: "Thử dùng key cũ" }, 409))
      .code,
    "IDEMPOTENCY_CONFLICT",
  );
  assert.equal(
    (await confirm(staff, randomUUID(), body, 409)).code,
    "RETURN_EXCEEDS_OUTSTANDING",
  );
  assert.deepEqual(await stock(warehouse.id, product.id), {
    quantity: 13,
    reserved_quantity: 0,
    version: 4,
  });
  const movement = (await ledger(product)).filter(
    (row) => row.movement_type === "RETURN",
  );
  assert.deepEqual(
    movement.map((row) => [
      row.delta_on_hand,
      row.delta_reserved,
      row.reference_id,
    ]),
    [[3, 0, concurrentReceipt[0].id]],
  );
  assert.ok(
    !(await get("/control/returns/eligible", staff)).items.some(
      (row) => row.allocation_id === allocation.id,
    ),
  );
  const recovered = await recommend(co, RECOVERY, allocation.id);
  assert.equal(recovered.status, "READY");
  assert.equal(recovered.candidates[0].proposed_changes.lines[0].quantity, 3);
  const secondRecovery = await recommend(co, RECOVERY, allocation.id);
  const approvals = await Promise.all(
    [recovered, secondRecovery].map((recommendation) =>
      send("/control/recommendations/" + recommendation.id + "/approve", {
        method: "POST",
        session: co,
        body: {
          expected_version: recommendation.version,
          candidate_id: recommendation.candidates[0].id,
          reason: "Cạnh tranh dùng cùng phiếu trả",
        },
      }),
    ),
  );
  assert.deepEqual(approvals.map((result) => result.status).sort(), [200, 409]);
  const recovery = (
    await get("/fulfillment?order_id=" + saved.id, co)
  ).items.find((row) => row.status === "HELD");
  const origin = (
    await rows("SELECT origin_allocation_id FROM allocations WHERE id=$1", [
      recovery.id,
    ])
  )[0];
  assert.equal(origin.origin_allocation_id, allocation.id);
  assert.deepEqual(await stock(warehouse.id, product.id), {
    quantity: 13,
    reserved_quantity: 3,
    version: 5,
  });
  const duplicatePlan = await recommend(co, RECOVERY, allocation.id);
  assert.equal(duplicatePlan.status, "NO_FEASIBLE_OPTION");
  const issuedRecovery = await issue(co, staff, recovery);
  await deliver(context, issuedRecovery, "FULL", 3, undefined, {
    driver: alternate,
  });
  const progress = await get("/transport/orders/" + saved.id + "/progress", co);
  assert.equal(progress.fulfillment_status, "DELIVERED");
  assert.equal(progress.items[0].delivered_quantity, 5);
  assert.deepEqual(await stock(warehouse.id, product.id), {
    quantity: 10,
    reserved_quantity: 0,
    version: 6,
  });
  assert.equal(
    (
      await rows(
        "SELECT count(*)::int AS n FROM return_receipts WHERE allocation_id=$1",
        [allocation.id],
      )
    )[0].n,
    1,
  );
});

test("TC-092: approved transfer between planned trips preserves allocation and inventory history", async () => {
  const context = await scenario([15]);
  const { co, alternate, product } = context;
  const first = await issueOrder(context, 4);
  const second = await issueOrder(context, 3);
  const oldTrip = await transition(
    await trip(context, [first.allocation]),
    co,
    "ready",
  );
  const destination = await transition(
    await trip(context, [second.allocation], { driver: alternate }),
    co,
    "ready",
  );
  const before = await ledger(product);
  const proposed = await recommend(co, TRIP, oldTrip.id, {
    destination_trip_id: destination.id,
  });
  assert.equal(proposed.status, "READY");
  assert.equal(
    proposed.candidates[0].proposed_changes.destination_trip_id,
    destination.id,
  );
  const applied = await approveRecommendation(co, proposed);
  assert.equal(applied.result.id, destination.id);
  assert.equal(applied.result.payload_grams, "3500");
  assert.deepEqual(
    applied.result.allocations.map((item) => item.id).sort(),
    [first.allocation.id, second.allocation.id].sort(),
  );
  assert.equal(
    (await get("/transport/trips/" + oldTrip.id, co)).status,
    "CANCELLED",
  );
  const records = await rows(
    "SELECT trip_id,removed_at,remove_reason FROM trip_allocations WHERE allocation_id=$1 ORDER BY added_at",
    [first.allocation.id],
  );
  assert.equal(records.length, 2);
  assert.equal(records[0].trip_id, oldTrip.id);
  assert.ok(records[0].removed_at && records[0].remove_reason);
  assert.deepEqual(records[1], {
    trip_id: destination.id,
    removed_at: null,
    remove_reason: null,
  });
  assert.deepEqual(await ledger(product), before);
});

test("TC-095: different return keys cannot consume the same outstanding quantity twice", async () => {
  const context = await scenario([15]);
  const {
    staff,
    product,
    warehouses: [warehouse],
  } = context;
  const { allocation } = await issueOrder(context, 4);
  await deliver(context, allocation, "FAILED", 0, "Không giao được");
  const before = await stock(warehouse.id, product.id);
  const body = {
    allocation_id: allocation.id,
    lines: [{ allocation_item_id: allocation.items[0].id, quantity: 3 }],
  };
  const competing = await Promise.all(
    [1, 2].map(() =>
      send("/control/returns", {
        method: "POST",
        session: staff,
        headers: { "Idempotency-Key": randomUUID() },
        body,
      }),
    ),
  );
  assert.deepEqual(competing.map(({ status }) => status).sort(), [201, 409]);
  assert.equal(
    competing.find(({ status }) => status === 409).data.code,
    "RETURN_EXCEEDS_OUTSTANDING",
  );
  assert.equal(
    (await stock(warehouse.id, product.id)).quantity,
    before.quantity + 3,
  );
  assert.deepEqual(
    (await ledger(product))
      .filter((move) => move.movement_type === "RETURN")
      .map((move) => move.delta_on_hand),
    [3],
  );
});
