const assert = require("node:assert/strict");
const { test } = require("node:test");
const validation = require("../dist/src/modules/transport/carrier.validation.js");
const mode = require("../dist/src/modules/shared/carrier-mode.js");
const {
  TransportController,
} = require("../dist/src/modules/transport/transport.controller.js");

function withMode(value, run) {
  const previous = process.env.FULFILLOPS_CARRIER_MODE;
  if (value === undefined) delete process.env.FULFILLOPS_CARRIER_MODE;
  else process.env.FULFILLOPS_CARRIER_MODE = value;
  try {
    return run();
  } finally {
    if (previous === undefined) delete process.env.FULFILLOPS_CARRIER_MODE;
    else process.env.FULFILLOPS_CARRIER_MODE = previous;
  }
}

test("carrier deployment flag enables exactly one writer model", () => {
  withMode(undefined, () => {
    assert.equal(mode.isCarrierMode(), false);
    assert.doesNotThrow(() => mode.requireLegacyWrites());
    assert.throws(
      () => mode.requireCarrierMode(),
      (error) => error.getStatus() === 404,
    );
  });
  withMode("1", () => {
    assert.equal(mode.isCarrierMode(), true);
    assert.doesNotThrow(() => mode.requireCarrierMode());
    assert.throws(
      () => mode.requireLegacyWrites(),
      (error) =>
        error.getStatus() === 409 &&
        error.getResponse().code === "LEGACY_READ_ONLY",
    );
  });
});

test("legacy Trip history rejects DRIVER after carrier conversion", () => {
  const controller = new TransportController({
    listTrips: () => ({ ok: true }),
    getTrip: () => ({ ok: true }),
  });
  withMode("1", () => {
    assert.throws(
      () =>
        controller.listTrips(
          { auth: { user: { id: "u", role: "DRIVER" } } },
          {},
        ),
      (error) => error.getStatus() === 403,
    );
    assert.deepEqual(
      controller.listTrips(
        { auth: { user: { id: "u", role: "COORDINATOR" } } },
        {},
      ),
      { ok: true },
    );
  });
});

test("carrier payload normalization and daily limit bounds are deterministic", () => {
  assert.deepEqual(
    validation.validateCarrierCreate({
      code: " demo_01 ",
      name: " Demo ",
      daily_lot_limit: 2,
    }),
    {
      code: "DEMO_01",
      name: "Demo",
      active: true,
      daily_lot_limit: 2,
      reason: undefined,
    },
  );
  assert.throws(
    () =>
      validation.validateCarrierCreate({
        code: "x",
        name: "Demo",
        daily_lot_limit: 0,
      }),
    (error) => error.getStatus() === 400,
  );
  assert.throws(
    () =>
      validation.validateCarrierUpdate({ expected_version: 1, active: false }),
    (error) => error.getStatus() === 400,
  );
});

test("shipment commands require strict versions, reasons and ASCII idempotency keys", () => {
  assert.throws(
    () =>
      validation.validateShipmentUpdate({
        expected_version: 1,
        carrier_id: "00000000-0000-4000-8000-000000000001",
      }),
    (error) => error.getStatus() === 400,
  );
  assert.equal(
    validation.validateIdempotencyKey("retry-key-001"),
    "retry-key-001",
  );
  assert.throws(
    () => validation.validateIdempotencyKey("ngắn"),
    (error) => error.getStatus() === 400,
  );
});

test("handover rejects duplicate lines before persistence", () => {
  const id = "00000000-0000-4000-8000-000000000001";
  assert.throws(
    () =>
      validation.validateHandover({
        expected_version: 1,
        evidence: "Biên bản giả lập",
        lines: [
          { allocation_item_id: id, actual_quantity: 1 },
          { allocation_item_id: id, actual_quantity: 1 },
        ],
      }),
    (error) => error.getStatus() === 400,
  );
});

test("TC-120: từ chối output bộ mô phỏng thiếu/trùng dòng, sai lượng, trạng thái hoặc thiếu lý do", () => {
  const items = [
    { id: "a", quantity: 3 },
    { id: "b", quantity: 2 },
  ];
  const a = {
    allocationItemId: "a",
    deliveredQuantity: 3,
    outcome: "FULL",
    reason: null,
  };
  const b = {
    allocationItemId: "b",
    deliveredQuantity: 1,
    outcome: "PARTIAL",
    reason: "Giao thiếu",
  };
  assert.doesNotThrow(() => validation.validateSimulatorLines(items, [a, b]));
  for (const lines of [
    [a],
    [a, a, b],
    [a, { ...b, allocationItemId: "lô khác" }],
    [a, { ...b, deliveredQuantity: 3 }],
    [a, { ...b, deliveredQuantity: 1.5 }],
    [{ ...a, deliveredQuantity: 2 }, b],
    [a, { ...b, outcome: "FAILED" }],
    [a, { ...b, outcome: "UNKNOWN" }],
    [a, { ...b, deliveredQuantity: 0 }],
    [a, { ...b, reason: " " }],
    [a, { ...b, outcome: "FAILED", deliveredQuantity: 0, reason: null }],
  ]) {
    assert.throws(
      () => validation.validateSimulatorLines(items, lines),
      (error) =>
        error.getStatus() === 409 &&
        error.getResponse().code === "DELIVERY_TOTAL_INCONSISTENT",
    );
  }
});
