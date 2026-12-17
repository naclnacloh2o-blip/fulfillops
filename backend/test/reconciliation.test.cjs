const assert = require("node:assert/strict");
const { test } = require("node:test");
const validation = require("../dist/src/modules/reconciliation/reconciliation.validation.js");
const { projectReconciliationOrder } = require("../dist/src/modules/reconciliation/reconciliation.service.js");

const ID_A = "00000000-0000-4000-8000-000000000001";
const ID_B = "00000000-0000-4000-8000-000000000002";
const ID_C = "00000000-0000-4000-8000-000000000003";

test("TC-052 accepts a multi-line partial result when every lot line has quantity one", () => {
  const parsed = validation.resultBody({
    lines: [
      { allocation_item_id: ID_A, delivered_quantity: 1 },
      {
        allocation_item_id: ID_B,
        delivered_quantity: 0,
        reason: "Khách từ chối mặt hàng này",
      },
    ],
  });
  assert.equal(parsed.lines[0].delivered_quantity, 1);
  assert.equal(parsed.lines[1].delivered_quantity, 0);
});

test("TC-054 requires a reason for damaged returns and keeps good/damaged quantities separate", () => {
  assert.throws(
    () =>
      validation.returnBody({
        delivery_attempt_id: ID_A,
        lines: [
          {
            allocation_item_id: ID_B,
            eligible_quantity: 1,
            damaged_quantity: 1,
          },
        ],
      }),
    (error) => error.getStatus() === 400,
  );
  const parsed = validation.returnBody({
    delivery_attempt_id: ID_A,
    lines: [
      {
        allocation_item_id: ID_B,
        eligible_quantity: 1,
        damaged_quantity: 1,
        damage_reason: "Vỡ bao bì",
      },
    ],
  });
  assert.equal(parsed.lines[0].eligible_quantity, 1);
  assert.equal(parsed.lines[0].damaged_quantity, 1);
});

test("TC-056 computes missing and supplemental ceiling once per in-flight lot", () => {
  const orderItem = {
    id: ID_A,
    productId: ID_B,
    productCodeSnapshot: "SP-1",
    productNameSnapshot: "Sản phẩm 1",
    quantity: 10,
  };
  const item = (id, quantity, results = []) => ({
    id,
    orderItemId: ID_A,
    quantity,
    orderItem,
    deliveryResultLines: results,
    returnReceiptLines: [],
  });
  const allocation = (id, originAllocationId, allocationItem, attempt) => ({
    id,
    originAllocationId,
    warehouseId: ID_C,
    warehouse: { id: ID_C, warehouseCode: "KHO-A", name: "Kho A" },
    status: "ISSUED",
    task: { id: ID_B, status: "ISSUED" },
    items: [allocationItem],
    shipments: [
      {
        id,
        trackingCode: `VD-${id.slice(-1)}`,
        status: attempt ? "RESULT_RECORDED" : "HANDED_OVER",
        handedOverAt: new Date("2026-12-12T00:00:00Z"),
        carrier: { code: "GHN", name: "Giao hàng" },
        deliveryAttempt: attempt,
      },
    ],
  });
  const progress = projectReconciliationOrder({
    id: ID_A,
    orderCode: "DH-1",
    status: "CONFIRMED",
    closedShortAt: null,
    items: [orderItem],
    allocations: [
      allocation(ID_A, null, item(ID_A, 10, [{ deliveredQuantity: 6 }]), {
        id: ID_B,
      }),
      allocation(ID_B, ID_A, item(ID_B, 3), null),
    ],
  });
  assert.equal(progress.items[0].delivered_quantity, 6);
  assert.equal(progress.items[0].missing_quantity, 4);
  assert.equal(progress.items[0].supplemental_in_process_quantity, 3);
  assert.equal(progress.items[0].supplemental_available_quantity, 1);
  assert.equal(progress.lots[1].lines[0].in_transit_quantity, 3);
  assert.equal(progress.lots[1].lines[0].outside_warehouse_quantity, 0);
});

test("TC-054 reports every physical return including damaged goods and its reason", () => {
  const confirmedAt = new Date("2026-12-13T03:00:00Z");
  const orderItem = {
    id: ID_A,
    productId: ID_B,
    productCodeSnapshot: "AO-1",
    productNameSnapshot: "Áo",
    quantity: 10,
  };
  const progress = projectReconciliationOrder({
    id: ID_A,
    orderCode: "DH-RETURN",
    status: "CONFIRMED",
    closedShortAt: null,
    items: [orderItem],
    allocations: [{
      id: ID_A,
      originAllocationId: null,
      warehouseId: ID_C,
      warehouse: { id: ID_C, warehouseCode: "KHO-A", name: "Kho A" },
      status: "ISSUED",
      task: { id: ID_B, status: "COMPLETED" },
      items: [{
        id: ID_B,
        orderItemId: ID_A,
        quantity: 10,
        orderItem,
        deliveryResultLines: [{ deliveredQuantity: 7 }],
        returnReceiptLines: [{
          quantity: 2,
          notEligibleQuantity: 1,
          conditionReason: "Rách bao bì",
          receipt: { id: ID_C, confirmedAt },
        }],
      }],
      shipments: [{
        id: ID_A,
        trackingCode: "VD-RETURN",
        status: "RESULT_RECORDED",
        handedOverAt: confirmedAt,
        carrier: { code: "GHN", name: "Giao hàng" },
        deliveryAttempt: { id: ID_B },
      }],
    }],
  });

  const line = progress.lots[0].lines[0];
  assert.equal(line.returned_eligible_quantity, 2);
  assert.equal(line.returned_damaged_quantity, 1);
  assert.equal(line.returned_total_quantity, 3);
  assert.equal(line.outside_warehouse_quantity, 0);
  assert.deepEqual(line.return_receipts, [{
    return_receipt_id: ID_C,
    eligible_quantity: 2,
    damaged_quantity: 1,
    damage_reason: "Rách bao bì",
    confirmed_at: confirmedAt.toISOString(),
  }]);
});

test("TC-057 rejects duplicate supplemental product lines at the request boundary", () => {
  assert.throws(
    () =>
      validation.supplementBody({
        warehouse_id: ID_C,
        reason: "Giao bù",
        lines: [
          { order_item_id: ID_A, quantity: 1 },
          { order_item_id: ID_A, quantity: 1 },
        ],
      }),
    (error) => error.getStatus() === 400,
  );
});

test("TC-057/UC-24 rejects empty supplemental lines, zero quantity, or blank reason", () => {
  for (const payload of [
    { warehouse_id: ID_C, reason: "Giao bù", lines: [] },
    { warehouse_id: ID_C, reason: "Giao bù", lines: [{ order_item_id: ID_A, quantity: 0 }] },
    { warehouse_id: ID_C, reason: "   ", lines: [{ order_item_id: ID_A, quantity: 1 }] },
  ]) {
    assert.throws(
      () => validation.supplementBody(payload),
      (error) => error.getStatus() === 400,
    );
  }
});

test("TC-058/UC-25 rejects close-short payload with blank reason, duplicate loss, or missing evidence", () => {
  for (const payload of [
    { reason: "   ", losses: [] },
    {
      reason: "Đóng thiếu",
      losses: [
        { allocation_item_id: ID_A, quantity: 1, reason: "Mất hàng", evidence: "BB-01" },
        { allocation_item_id: ID_A, quantity: 1, reason: "Mất hàng", evidence: "BB-02" },
      ],
    },
    {
      reason: "Đóng thiếu",
      losses: [{ allocation_item_id: ID_A, quantity: 1, reason: "Mất hàng", evidence: " " }],
    },
  ]) {
    assert.throws(
      () => validation.closeBody(payload),
      (error) => error.getStatus() === 400,
    );
  }
});

test("TC-059/UC-25 projects closed-short outcome with zero supplemental ceiling and recorded loss", () => {
  const closedAt = new Date("2026-12-16T08:00:00Z");
  const orderItem = {
    id: ID_A,
    productId: ID_B,
    productCodeSnapshot: "AO-1",
    productNameSnapshot: "Áo",
    quantity: 10,
  };
  const progress = projectReconciliationOrder({
    id: ID_A,
    orderCode: "DH-CLOSE-SHORT",
    status: "CONFIRMED",
    closedShortAt: closedAt,
    items: [orderItem],
    allocations: [{
      id: ID_A,
      originAllocationId: null,
      warehouseId: ID_C,
      warehouse: { id: ID_C, warehouseCode: "KHO-A", name: "Kho A" },
      status: "ISSUED",
      task: { id: ID_B, status: "COMPLETED" },
      items: [{
        id: ID_B,
        orderItemId: ID_A,
        quantity: 10,
        orderItem,
        deliveryResultLines: [{ deliveredQuantity: 7 }],
        returnReceiptLines: [{
          quantity: 2,
          notEligibleQuantity: 0,
          conditionReason: null,
          receipt: { id: ID_C, confirmedAt: closedAt },
        }],
      }],
      shipments: [{
        id: ID_A,
        trackingCode: "VD-CLOSE",
        status: "RESULT_RECORDED",
        handedOverAt: closedAt,
        carrier: { code: "GHN", name: "Giao hàng" },
        deliveryAttempt: { id: ID_B },
      }],
    }],
  });

  assert.equal(progress.fulfillment_outcome, "CLOSED_SHORT");
  assert.equal(progress.closed_short_at, closedAt.toISOString());
  assert.equal(progress.items[0].delivered_quantity, 7);
  assert.equal(progress.items[0].missing_quantity, 3);
  assert.equal(progress.items[0].supplemental_available_quantity, 0);
  assert.equal(progress.lots[0].lines[0].lost_quantity, 1);
  assert.equal(progress.lots[0].lines[0].outside_warehouse_quantity, 0);
});
