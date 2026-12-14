const assert = require("node:assert/strict");
const { test } = require("node:test");
const validation = require("../dist/src/modules/transport/carrier-shipment.validation.js");

test("vietnamBusinessDate converts UTC instant around Vietnam midnight", () => {
  assert.equal(
    validation.vietnamBusinessDate(new Date("2026-12-09T16:59:59.999Z")),
    "2026-12-09",
  );
  assert.equal(
    validation.vietnamBusinessDate(new Date("2026-12-09T17:00:00.000Z")),
    "2026-12-10",
  );
  const range = validation.vietnamBusinessRange(
    new Date("2026-12-09T17:00:00.000Z"),
  );
  assert.equal(range.date, "2026-12-10");
  assert.equal(range.start.toISOString(), "2026-12-09T17:00:00.000Z");
  assert.equal(range.end.toISOString(), "2026-12-10T17:00:00.000Z");
});

test("shipment create and update enforce UUID, timezone offset, and mandatory reason", () => {
  const allocationId = "00000000-0000-4000-8000-000000000001";
  const carrierId = "00000000-0000-4000-8000-000000000002";

  const created = validation.validateShipmentCreate({
    allocation_id: allocationId,
    carrier_id: carrierId,
    handover_due_at: "2035-01-01T10:00:00+07:00",
    delivery_note: "  Giao giờ hành chính  ",
  });
  assert.equal(created.allocation_id, allocationId);
  assert.equal(created.carrier_id, carrierId);
  assert.equal(created.delivery_note, "Giao giờ hành chính");

  assert.throws(
    () =>
      validation.validateShipmentCreate({
        allocation_id: allocationId,
        carrier_id: carrierId,
        handover_due_at: "2035-01-01T10:00:00",
      }),
    (error) => error.getStatus() === 400,
  );

  assert.throws(
    () =>
      validation.validateShipmentUpdate({
        expected_version: 1,
        carrier_id: carrierId,
      }),
    (error) => error.getStatus() === 400,
  );

  assert.doesNotThrow(() =>
    validation.validateShipmentUpdate({
      expected_version: 1,
      carrier_id: carrierId,
      reason: "Đổi đối tác còn chỗ",
    }),
  );
});

test("idempotency key, cancel, and handover rejection validations are strict", () => {
  assert.equal(
    validation.validateIdempotencyKey("tv8-key-0001"),
    "tv8-key-0001",
  );
  assert.throws(
    () => validation.validateIdempotencyKey("short"),
    (error) => error.getStatus() === 400,
  );
  assert.throws(
    () =>
      validation.validateCancelShipment({
        expected_version: 1,
        reason: "   ",
      }),
    (error) => error.getStatus() === 400,
  );
  assert.doesNotThrow(() =>
    validation.validateHandoverRejection({
      expected_version: 2,
      reason: "Thiếu kiện hàng",
    }),
  );
});

test("handover rejects duplicate lines and asserts exact full-lot match", () => {
  const itemA = "00000000-0000-4000-8000-000000000011";
  const itemB = "00000000-0000-4000-8000-000000000012";

  assert.throws(
    () =>
      validation.validateHandover({
        expected_version: 1,
        evidence: "BB-01",
        lines: [
          { allocation_item_id: itemA, actual_quantity: 5 },
          { allocation_item_id: itemA, actual_quantity: 5 },
        ],
      }),
    (error) => error.getStatus() === 400,
  );

  const expected = [
    { id: itemA, quantity: 5 },
    { id: itemB, quantity: 3 },
  ];

  assert.doesNotThrow(() =>
    validation.assertHandoverMatchesAllocation(expected, [
      { allocation_item_id: itemA, actual_quantity: 5 },
      { allocation_item_id: itemB, actual_quantity: 3 },
    ]),
  );

  for (const actual of [
    [{ allocation_item_id: itemA, actual_quantity: 5 }],
    [
      { allocation_item_id: itemA, actual_quantity: 4 },
      { allocation_item_id: itemB, actual_quantity: 3 },
    ],
    [
      { allocation_item_id: itemA, actual_quantity: 6 },
      { allocation_item_id: itemB, actual_quantity: 3 },
    ],
    [
      { allocation_item_id: itemA, actual_quantity: 5 },
      {
        allocation_item_id: "00000000-0000-4000-8000-000000000099",
        actual_quantity: 3,
      },
    ],
  ]) {
    assert.throws(
      () => validation.assertHandoverMatchesAllocation(expected, actual),
      (error) =>
        error.getStatus() === 409 &&
        error.getResponse().code === "HANDOVER_QUANTITY_MISMATCH",
    );
  }
});
