const assert = require("node:assert/strict");
const { test } = require("node:test");
const {
  rankAllocationPlans,
} = require("../dist/src/modules/control/allocation-ranking");
const { parseIsoInstant } = require("../dist/src/modules/shared/iso-instant");

function warehouse(id, code, quantities, workload = 0) {
  return { id, code, workload, available: new Map(Object.entries(quantities)) };
}

test("TC-087: workload and stable canonical tie-break never bypass per-SKU capacity", () => {
  const items = [{ id: "order-item", productId: "sku", quantity: 8 }];
  const a = warehouse("warehouse-z", "a", { sku: 10 }, 2);
  const b = warehouse("warehouse-y", "b", { sku: 10 }, 1);
  const c = warehouse("warehouse-x", "c", { sku: 10 }, 1);
  const insufficient = warehouse("warehouse-w", "d", { otherSku: 100 }, 0);
  const candidates = rankAllocationPlans(
    items,
    [c, insufficient, a, b],
    new Map(),
  );
  assert.deepEqual(
    candidates.map(({ lines }) => lines[0].warehouse_id),
    [b.id, c.id, a.id],
  );
  assert.deepEqual(
    candidates.map(
      ({ components }) => components.open_task_count_at_candidate_warehouses,
    ),
    [1, 1, 2],
  );
  assert.equal(candidates[0].components.minimum_availability_slack_bps, 2000);
  assert.deepEqual(
    rankAllocationPlans(items, [b, a, insufficient, c], new Map()),
    candidates,
  );
});

test("TC-087: a valid split across warehouses is considered, an unchanged plan and a shortage are excluded", () => {
  const items = [
    { id: "i-a", productId: "p-a", quantity: 5 },
    { id: "i-b", productId: "p-b", quantity: 3 },
  ];
  const a = warehouse("a", "a", { "p-a": 4, "p-b": 3 });
  const b = warehouse("b", "b", { "p-a": 3, "p-b": 0 });
  assert.deepEqual(rankAllocationPlans(items, [a], new Map()), []);
  const candidates = rankAllocationPlans(items, [a, b], new Map());
  assert.equal(candidates.length, 2);
  assert.ok(
    candidates.every(({ components }) => components.warehouse_count === 2),
  );
  const selected = new Map(
    candidates[0].lines.map((line) => [
      line.order_item_id + ":" + line.warehouse_id,
      line.quantity,
    ]),
  );
  const changed = rankAllocationPlans(items, [a, b], selected);
  assert.equal(changed.length, 1);
  assert.notEqual(changed[0].signature, candidates[0].signature);
});

test("TC-058 TC-083: ISO parsing preserves timezone offset and rejects invalid dates", () => {
  assert.equal(
    parseIsoInstant("2030-06-03T17:00+07:00").toISOString(),
    "2030-06-03T10:00:00.000Z",
  );
  assert.equal(
    parseIsoInstant("2028-02-29T08:30:40.011Z").toISOString(),
    "2028-02-29T08:30:40.011Z",
  );
  for (const invalid of [
    "2027-02-29T08:30Z",
    "2034-02-30T12:00Z",
    "2028-12-01T24:00Z",
    "2028-12-01T11:00",
    null,
  ]) {
    assert.equal(parseIsoInstant(invalid), null);
  }
});
