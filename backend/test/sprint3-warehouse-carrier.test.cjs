const assert = require("node:assert/strict");
const test = require("node:test");

const fulfillment = require("../dist/src/modules/fulfillment/fulfillment.validation.js");
const carrier = require("../dist/src/modules/transport/carrier-shipment.validation.js");

test("UC-19 rejects the retired issue action", () => {
  assert.throws(
    () => fulfillment.validateTaskAction({ action: "issue" }),
    (error) => error.getResponse().code === "VALIDATION_FAILED",
  );
});

test("UC-19 keeps READY and discrepancy actions in the warehouse contract", () => {
  assert.deepEqual(fulfillment.validateTaskAction({ action: "ready" }), {
    action: "ready",
  });
  assert.deepEqual(
    fulfillment.validateTaskAction({
      action: "report",
      reason: "Thiếu một kiện khi kiểm đếm",
    }),
    { action: "report", reason: "Thiếu một kiện khi kiểm đếm" },
  );
});

test("UC-18 transfer requires a replacement assignee and a reason", () => {
  assert.throws(
    () =>
      fulfillment.validateTaskAction({
        action: "transfer",
        assignee_id: "00000000-0000-4000-8000-000000000001",
      }),
    (error) => error.getResponse().code === "VALIDATION_FAILED",
  );
  assert.deepEqual(
    fulfillment.validateTaskAction({
      action: "transfer",
      assignee_id: "00000000-0000-4000-8000-000000000001",
      reason: "Nhân viên không thể tiếp tục",
    }),
    {
      action: "transfer",
      assignee_id: "00000000-0000-4000-8000-000000000001",
      reason: "Nhân viên không thể tiếp tục",
    },
  );
});

test("UC-21 requires an exact per-line handover", () => {
  const expected = [
    { id: "00000000-0000-4000-8000-000000000001", quantity: 1 },
    { id: "00000000-0000-4000-8000-000000000002", quantity: 1 },
  ];
  carrier.assertHandoverMatchesAllocation(expected, [
    { allocation_item_id: expected[0].id, actual_quantity: 1 },
    { allocation_item_id: expected[1].id, actual_quantity: 1 },
  ]);
  assert.throws(
    () =>
      carrier.assertHandoverMatchesAllocation(expected, [
        { allocation_item_id: expected[0].id, actual_quantity: 1 },
        { allocation_item_id: expected[1].id, actual_quantity: 0 },
      ]),
    (error) => error.getResponse().code === "HANDOVER_QUANTITY_MISMATCH",
  );
});
