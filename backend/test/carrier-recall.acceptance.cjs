const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const {
  fixture,
  login,
  makeAccount,
  post,
  patch,
  get,
  send,
  request,
  stock,
  rows,
  issue,
} = setup(after);
const shipments = "/carrier-demo/shipments";
const due = () =>
  new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10) +
  "T23:59:59.999+07:00";
const recallPath = (allocation) =>
  "/carrier-demo/allocations/" + allocation.id + "/recall";
const receivePath = "/control/returns";
const json = (session, body, key = randomUUID()) => ({
  method: "POST",
  session,
  body,
  headers: { "idempotency-key": key },
});
const command = (path, session, body, status, key) =>
  request(path, status, json(session, body, key));
const recall = (allocation, co, status = 200, key) =>
  command(
    recallPath(allocation),
    co,
    { reason: "Lô ở điểm xuất cần thu hồi" },
    status,
    key,
  );
const confirm = (allocation, staff, lines, status = 201, key) =>
  command(
    receivePath,
    staff,
    {
      recall_allocation_id: allocation.id,
      lines,
    },
    status,
    key,
  );
const line = (allocation, good, damaged = 0, missing = 0) => ({
  allocation_item_id: allocation.items[0].id,
  eligible_quantity: good,
  not_eligible_quantity: damaged,
  missing_quantity: missing,
  ...(damaged || missing
    ? {
        condition_reason: "Đã kiểm hỏng hoặc thiếu",
        evidence: "Biên bản đối soát DEMO",
      }
    : {}),
});
const close = (order, co, status = 200) =>
  command(
    "/control/orders/" + order.id + "/close-short",
    co,
    {
      expected_version: order.version,
      reason: "Kết thúc phần thiếu",
      evidence: "Đã kiểm chứng lượng thu hồi",
    },
    status,
  );
const draftPayload = (allocation, partner) => ({
  allocation_id: allocation.id,
  carrier_id: partner.id,
  handover_due_at: due(),
});
const draft = (allocation, co, partner, status = 201) =>
  command(shipments, co, draftPayload(allocation, partner), status);
const acceptBody = (shipment) => ({
  expected_version: shipment.version,
  evidence: "Biên bản bàn giao DEMO",
  lines: shipment.lines.map((line) => ({
    allocation_item_id: line.allocation_item_id,
    actual_quantity: line.quantity,
  })),
});
const result = (shipment, co, scenario) =>
  command(
    shipments + "/" + shipment.id + "/simulator/result",
    co,
    {
      expected_version: shipment.version,
      scenario,
    },
    201,
  );
const partner = (admin, limit = 1) =>
  post("/admin/carriers", admin, {
    code: "REC-" + randomUUID().slice(0, 8),
    name: "Đối tác nghiệm thu thu hồi",
    daily_lot_limit: limit,
  });
const details = (order, co) => get("/orders/" + order.id, co);
const movement = (allocation) =>
  rows(
    `
  SELECT im.delta_on_hand,im.delta_reserved FROM inventory_movements im
  JOIN return_receipts r ON r.id=im.reference_id
  WHERE r.allocation_id=$1 AND im.movement_type='RETURN'
  ORDER BY im.id
`,
    [allocation.id],
  );

async function issued(quantity = 6) {
  const context = await fixture([12]);
  const {
    co,
    product,
    warehouses: [warehouse],
  } = context;
  const order = await context.order(quantity);
  const allocation = (
    await context.approve(order, [context.line(order, warehouse, quantity)])
  ).items[0];
  const staff = await makeAccount("warehouse01");
  await issue(co, staff, allocation);
  return { context, co, product, warehouse, order, allocation, staff };
}

test("TC-153: đổi đối tác, thu hồi hủy nháp chỉ trả chỗ, replay và quyền", async () => {
  const { co, product, warehouse, allocation, staff } = await issued();
  const admin = await login("admin01");
  const [a, b] = await Promise.all([partner(admin), partner(admin)]);
  const snapshot = await stock(warehouse.id, product.id);
  const original = await draft(allocation, co, a);
  const moved = await patch(shipments + "/" + original.id, co, {
    expected_version: original.version,
    carrier_id: b.id,
    reason: "Thử tiếp tục với đối tác khác",
  });
  assert.equal(moved.carrier_id, b.id);
  assert.deepEqual(await stock(warehouse.id, product.id), snapshot);
  const lookup = async () =>
    (
      await get(
        "/carrier-demo/carriers/eligible?handover_due_at=" +
          encodeURIComponent(due()) +
          "&page_size=100",
        co,
      )
    ).items.find((item) => item.id === b.id);
  assert.equal((await lookup()).remaining_capacity, 0);
  await recall(allocation, staff, 403);
  await recall(allocation, admin, 403);
  await confirm(allocation, staff, [line(allocation, 1)], 409);
  const key = randomUUID();
  const attempts = await Promise.all([
    recall(allocation, co, 200, key),
    recall(allocation, co, 200, key),
  ]);
  assert.deepEqual(attempts[0], attempts[1]);
  assert.equal(attempts[0].cancelled_shipment_id, moved.id);
  assert.equal((await lookup()).remaining_capacity, 1);
  assert.deepEqual(await stock(warehouse.id, product.id), snapshot);
  assert.equal((await get(shipments + "/" + moved.id, co)).status, "CANCELLED");
  await post(
    shipments + "/" + moved.id + "/handover",
    co,
    acceptBody(moved),
    409,
  );
  await draft(allocation, co, b, 409);
  await recall(allocation, co, 409);
  assert.equal(
    (await command(recallPath(allocation), co, { reason: "Khác" }, 409, key))
      .code,
    "IDEMPOTENCY_CONFLICT",
  );
  assert.equal(
    (await get("/carrier-demo/eligible-allocations?q=" + moved.order_code, co))
      .items.length,
    0,
  );
  assert.deepEqual(
    await rows("SELECT id FROM delivery_attempts WHERE allocation_id=$1", [
      allocation.id,
    ]),
    [],
  );
  assert.equal(
    (
      await rows(
        "SELECT COUNT(*)::int AS count FROM audit_logs WHERE entity_id=$1 AND action='PRE_HANDOVER_RECALL_REQUESTED'",
        [allocation.id],
      )
    )[0].count,
    1,
  );

  const raced = await issued(3);
  const current = await draft(raced.allocation, raced.co, a);
  const concurrent = await Promise.all([
    send(
      recallPath(raced.allocation),
      json(raced.co, { reason: "Tranh giữ trách nhiệm" }),
    ),
    send(shipments + "/" + current.id + "/handover", {
      method: "POST",
      session: raced.co,
      body: acceptBody(current),
    }),
  ]);
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 409]);
  const saved = await get(shipments + "/" + current.id, raced.co);
  assert.equal(
    saved.status,
    concurrent[0].status === 200 ? "CANCELLED" : "HANDED_OVER",
  );
  const handed = await issued(2);
  const handedDraft = await draft(
    handed.allocation,
    handed.co,
    await partner(admin),
  );
  await post(
    shipments + "/" + handedDraft.id + "/handover",
    handed.co,
    acceptBody(handedDraft),
    200,
  );
  await recall(handed.allocation, handed.co, 409);
});

test("TC-154/155: kho gốc thực nhận từng phần, chứng cứ hỏng/mất, thay lô gốc và giữ lịch sử", async () => {
  const { context, co, product, warehouse, order, allocation, staff } =
    await issued();
  const outsider = await makeAccount("warehouse01");
  const otherWarehouse = await post("/warehouses", co, {
    warehouse_code: "wrong-" + randomUUID().slice(0, 8),
    name: "Kho khác",
    address: "Địa chỉ test",
  });
  await patch("/fulfillment/staff/" + outsider.id, co, {
    warehouse_id: otherWarehouse.id,
  });
  assert.equal((await recall(allocation, co)).cancelled_shipment_id, null);
  const expected = (await get(receivePath + "/eligible", staff)).items.find(
    (item) => item.allocation_id === allocation.id,
  );
  assert.equal(expected.pre_handover_recall, true);
  assert.equal(expected.lines[0].returnable_quantity, 6);
  assert.equal(
    (await get(receivePath + "/eligible", outsider)).items.some(
      (item) => item.allocation_id === allocation.id,
    ),
    false,
  );
  await confirm(allocation, outsider, [line(allocation, 1)], 403);
  await confirm(allocation, co, [line(allocation, 1)], 403);
  const incomplete = line(allocation, 0, 1, 1);
  delete incomplete.evidence;
  await confirm(allocation, staff, [incomplete], 422);
  await confirm(allocation, staff, [line(allocation, 7)], 409);
  const before = await stock(warehouse.id, product.id);
  const partialKey = randomUUID();
  const part = () =>
    confirm(allocation, staff, [line(allocation, 2, 1, 1)], 201, partialKey);
  const [first, same] = await Promise.all([part(), part()]);
  assert.deepEqual(first, same);
  assert.equal(first.pre_handover_recall, true);
  assert.equal(first.lines[0].missing_quantity, 1);
  assert.equal(first.lines[0].evidence, "Biên bản đối soát DEMO");
  assert.equal(
    (await stock(warehouse.id, product.id)).quantity,
    before.quantity + 2,
  );
  assert.deepEqual(await movement(allocation), [
    { delta_on_hand: 2, delta_reserved: 0 },
  ]);
  const progress = (await details(order, co)).items[0].delivery_progress;
  assert.equal(progress.awaiting_handover_quantity, 0);
  assert.equal(progress.recall_pending_quantity, 2);
  assert.equal(progress.failed_quantity, 0);
  assert.equal(progress.replacement_quantity, 0);
  await close(order, co, 409);
  await context.approve(order, [context.line(order, warehouse, 6)], 409);
  const closeLine = line(allocation, 0, 0, 2);
  const race = await Promise.all(
    [1, 2].map(() =>
      send(
        receivePath,
        json(staff, {
          recall_allocation_id: allocation.id,
          lines: [closeLine],
        }),
      ),
    ),
  );
  assert.deepEqual(race.map((reply) => reply.status).sort(), [201, 409]);
  assert.deepEqual(await part(), first);
  const full = await details(order, co);
  assert.equal(full.items[0].delivery_progress.replacement_quantity, 6);
  assert.equal(full.items[0].delivery_progress.recall_pending_quantity, 0);
  assert.equal(full.items[0].delivery_progress.issued_quantity, 0);
  assert.equal(full.allocations[0].status, "ISSUED");
  assert.ok(full.allocations[0].recall_completed_at);
  assert.equal(full.allocations[0].receipts.length, 2);
  assert.equal(full.allocations[0].attempts.length, 0);
  assert.deepEqual(await movement(allocation), [
    { delta_on_hand: 2, delta_reserved: 0 },
  ]);
  await context.approve(order, [context.line(order, warehouse, 5)], 409);
  const replacement = (
    await context.approve(order, [context.line(order, warehouse, 6)])
  ).items[0];
  assert.notEqual(replacement.id, allocation.id);
  await context.approve(order, [context.line(order, warehouse, 6)], 409);
  await issue(co, staff, replacement);
  const newDraft = await draft(
    replacement,
    co,
    await partner(await login("admin01")),
  );
  const shipped = await post(
    shipments + "/" + newDraft.id + "/handover",
    co,
    acceptBody(newDraft),
    200,
  );
  await result(shipped, co, "FULL");
  const final = await details(order, co);
  assert.equal(final.fulfillment_outcome, "DELIVERED");
  assert.equal(final.items[0].delivery_progress.delivered_quantity, 6);
  assert.equal(final.items[0].delivery_progress.issued_quantity, 6);
  assert.equal(
    final.allocations.find((lot) => lot.id === allocation.id).status,
    "ISSUED",
  );
});

test("TC-155: thu hồi lô con đã xuất giữ lượt, kiểm cap và đóng thiếu", async () => {
  const { co, product, warehouse, order, allocation, staff } = await issued(2);
  const carrier = await partner(await login("admin01"), 5);
  const original = await draft(allocation, co, carrier);
  const handed = await post(
    shipments + "/" + original.id + "/handover",
    co,
    acceptBody(original),
    200,
  );
  const failed = await result(handed, co, "FAILED");
  await command(
    receivePath,
    staff,
    {
      delivery_attempt_id: failed.attempt.id,
      lines: [
        {
          allocation_item_id: allocation.items[0].id,
          eligible_quantity: 2,
          not_eligible_quantity: 0,
        },
      ],
    },
    201,
  );
  const retry = (status) =>
    command(
      "/control/carrier-retries",
      co,
      {
        root_allocation_id: allocation.id,
        lines: [{ order_item_id: order.items[0].id, quantity: 2 }],
        reason: "Giao lại DEMO",
      },
      status,
    );
  for (let n = 1; n <= 2; n++) {
    const child = await retry(201);
    assert.equal(child.retry_no, n);
    await issue(co, staff, {
      warehouse_id: warehouse.id,
      task: { id: child.task_id },
    });
    const detail = await details(order, co);
    const childLine = detail.allocations.find((lot) => lot.id === child.id)
      .lines[0];
    if (n === 1) {
      const planned = await draft(child, co, carrier);
      await post(
        shipments + "/" + planned.id + "/cancel",
        co,
        {
          expected_version: planned.version,
          reason: "Đổi mã trước thu hồi",
        },
        200,
      );
      const replacement = await draft(child, co, carrier);
      assert.notEqual(planned.tracking_code, replacement.tracking_code);
      const unchanged = (await details(order, co)).allocations.find(
        (lot) => lot.id === child.id,
      );
      assert.equal(unchanged.retry_no, n);
      assert.equal(unchanged.status, "ISSUED");
    }
    await recall(child, co);
    await close(order, co, 409);
    await confirm(
      { id: child.id, items: [{ id: childLine.allocation_item_id }] },
      staff,
      [
        {
          allocation_item_id: childLine.allocation_item_id,
          eligible_quantity: 2,
          not_eligible_quantity: 0,
          missing_quantity: 0,
        },
      ],
    );
    const saved = (await details(order, co)).allocations.find(
      (lot) => lot.id === child.id,
    );
    assert.equal(saved.retry_no, n);
    assert.equal(saved.status, "ISSUED");
    assert.equal(saved.attempts.length, 0);
  }
  assert.equal((await retry(409)).code, "REISSUE_LIMIT_EXCEEDED");
  const before = await stock(warehouse.id, product.id);
  const closed = await close(order, co);
  assert.equal(closed.fulfillment_outcome, "CLOSED_SHORT");
  assert.equal(closed.items[0].delivery_progress.missing_quantity, 2);
  assert.equal(closed.items[0].delivery_progress.failed_quantity, 0);
  assert.deepEqual(await stock(warehouse.id, product.id), before);
});
