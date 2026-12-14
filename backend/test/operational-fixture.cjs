const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { setup } = require("./fulfillment-fixture.cjs");

function operationalFixture(after) {
  const api = setup(after);
  const { request, get, post, patch, makeAccount, issue, fixture } = api;

  async function scenario(quantities, productFields = {}) {
    const context = await fixture(quantities, productFields);
    const [staff, driver, alternate] = await Promise.all([
      makeAccount("warehouse01"),
      makeAccount("driver01"),
      makeAccount("driver01"),
    ]);
    return { ...context, staff, driver, alternate };
  }

  async function vehicle(co, code, grams = "10000") {
    const suffix = randomUUID().slice(0, 8);
    return post("/transport/vehicles", co, {
      vehicle_code: code + "-" + suffix,
      plate_number: "QA-" + suffix,
      max_payload_grams: grams,
    });
  }

  async function hold([warehouse, quantity], context, orderFields = {}) {
    const saved = await context.order(quantity, orderFields);
    const {
      items: [allocation],
    } = await context.approve(saved, [
      context.line(saved, warehouse, quantity),
    ]);
    return { saved, allocation };
  }

  async function issueOrder(context, quantity, orderFields = {}) {
    const {
      co,
      staff,
      warehouses: [warehouse],
    } = context;
    const { saved, allocation } = await hold(
      [warehouse, quantity],
      context,
      orderFields,
    );
    return { saved, allocation: await issue(co, staff, allocation) };
  }

  async function block(context, allocation, reason = "Hư hỏng hàng mẫu") {
    const task = "/fulfillment/tasks/" + allocation.task.id;
    await patch("/fulfillment/staff/" + context.staff.id, context.co, {
      warehouse_id: allocation.warehouse_id,
    });
    await patch(task, context.co, {
      action: "assign",
      assignee_id: context.staff.id,
    });
    await patch(task, context.staff, { action: "start" });
    const result = await patch(task, context.staff, {
      action: "report",
      reason,
    });
    assert.equal(result.task.status, "BLOCKED");
    return result;
  }

  const tripPath = (trip) => "/transport/trips/" + trip.id;
  async function trip(
    context,
    allocations,
    {
      scheduled_start_at = "2036-03-01T10:00:00Z",
      scheduled_end_at = "2036-03-01T11:00:00Z",
      driver = context.driver,
      truck,
    } = {},
  ) {
    const vehicleForTrip = truck ?? (await vehicle(context.co, "control"));
    return post("/transport/trips", context.co, {
      warehouse_id: allocations[0].warehouse_id,
      vehicle_id: vehicleForTrip.id,
      driver_user_id: driver.id,
      scheduled_start_at,
      scheduled_end_at,
      allocation_ids: allocations.map((allocation) => allocation.id),
    });
  }

  function transition(trip, session, action, status = 200) {
    return post(
      tripPath(trip) + "/" + action,
      session,
      { expected_version: trip.version },
      status,
    );
  }

  async function deliver(
    context,
    allocation,
    outcome,
    quantity,
    reason,
    options,
  ) {
    const draft = await trip(context, [allocation], options);
    const ready = await transition(draft, context.co, "ready");
    const driver = options?.driver ?? context.driver;
    const started = await transition(ready, driver, "start");
    const { trip: updated } = await request(
      tripPath(started) + "/delivery-attempts",
      201,
      {
        method: "POST",
        session: driver,
        headers: { "Idempotency-Key": randomUUID() },
        body: {
          allocation_id: allocation.id,
          lines: [
            {
              allocation_item_id: allocation.items[0].id,
              outcome,
              delivered_quantity: quantity,
              ...(reason ? { reason } : {}),
            },
          ],
        },
      },
    );
    return transition(updated, driver, "complete");
  }

  const recommend = (co, type, target, extras = {}, status = 201) =>
    post(
      "/control/recommendations",
      co,
      { type, target_id: target, ...extras },
      status,
    );
  const approveRecommendation = (
    co,
    recommendation,
    candidate = recommendation.candidates[0],
    status = 200,
  ) =>
    post(
      "/control/recommendations/" + recommendation.id + "/approve",
      co,
      {
        candidate_id: candidate.id,
        expected_version: recommendation.version,
        reason: "Duyệt phương án kiểm thử",
      },
      status,
    );

  const getAlert = async (co, rule, id) =>
    (await get("/control/alerts?rule_code=" + rule + "&entity_id=" + id, co))
      .items;
  const evaluate = (co, instant) =>
    post(
      "/control/alerts/evaluate",
      co,
      instant ? { evaluation_instant: instant } : {},
      200,
    );
  return {
    ...api,
    scenario,
    vehicle,
    hold,
    issueOrder,
    block,
    trip,
    transition,
    deliver,
    recommend,
    approveRecommendation,
    getAlert,
    evaluate,
  };
}

module.exports = { operationalFixture };
