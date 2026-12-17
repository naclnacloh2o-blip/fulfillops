const assert = require("node:assert/strict");
const { test } = require("node:test");
const { reserveOrderAllocation } = require("../dist/src/modules/fulfillment/reserve-order-allocation.js");

const ORDER_ID = "10000000-0000-4000-8000-000000000001";
const WAREHOUSE_ID = "20000000-0000-4000-8000-000000000002";
const ACTOR_ID = "30000000-0000-4000-8000-000000000003";
const PRODUCT_A = "40000000-0000-4000-8000-000000000004";
const PRODUCT_B = "40000000-0000-4000-8000-000000000005";
const ITEM_1 = "50000000-0000-4000-8000-000000000006";
const ITEM_2 = "50000000-0000-4000-8000-000000000007";
const ALLOCATION_ID = "60000000-0000-4000-8000-000000000008";

function createMockTx(options = {}) {
  const state = {
    updates: [],
    movements: [],
    audits: [],
    createdAllocation: null,
  };
  const warehouse = "warehouse" in options
    ? options.warehouse
    : { id: WAREHOUSE_ID, active: true };
  const activeProducts = options.activeProducts ?? new Set([PRODUCT_A, PRODUCT_B]);
  const inventories = options.inventories ?? [
    { id: "inv-a", warehouseId: WAREHOUSE_ID, productId: PRODUCT_A, quantity: 10, reservedQuantity: 2 },
    { id: "inv-b", warehouseId: WAREHOUSE_ID, productId: PRODUCT_B, quantity: 5, reservedQuantity: 0 },
  ];

  const tx = {
    $queryRaw: async () => [],
    warehouse: {
      findUnique: async () => warehouse,
    },
    product: {
      count: async ({ where }) =>
        where.id.in.filter((id) => activeProducts.has(id)).length,
    },
    inventory: {
      findMany: async ({ where }) =>
        inventories.filter((row) => where.productId.in.includes(row.productId)),
      update: async ({ where, data }) => {
        state.updates.push({ id: where.id, ...data });
        return { id: where.id, ...data };
      },
    },
    allocation: {
      aggregate: async () => ({ _max: { generation: options.latestGeneration ?? 0 } }),
      create: async ({ data }) => {
        state.createdAllocation = data;
        return { id: ALLOCATION_ID, ...data };
      },
    },
    inventoryMovement: {
      create: async ({ data }) => {
        state.movements.push(data);
        return data;
      },
    },
    auditLog: {
      create: async ({ data }) => {
        state.audits.push(data);
        return data;
      },
    },
  };
  return { tx, state };
}

test("UC-16: rejects empty reservation items or non-positive quantities", async () => {
  const { tx } = createMockTx();
  await assert.rejects(
    () =>
      reserveOrderAllocation(tx, {
        orderId: ORDER_ID,
        warehouseId: WAREHOUSE_ID,
        actorId: ACTOR_ID,
        items: [],
      }),
    (error) =>
      error.getStatus() === 400 && error.getResponse().code === "VALIDATION_ERROR",
  );

  for (const quantity of [0, -2, 1.5]) {
    await assert.rejects(
      () =>
        reserveOrderAllocation(tx, {
          orderId: ORDER_ID,
          warehouseId: WAREHOUSE_ID,
          actorId: ACTOR_ID,
          items: [{ id: ITEM_1, productId: PRODUCT_A, quantity }],
        }),
      (error) =>
        error.getStatus() === 400 && error.getResponse().code === "VALIDATION_ERROR",
    );
  }
});

test("UC-16: rejects missing or inactive warehouse and inactive product", async () => {
  const missing = createMockTx({ warehouse: null });
  await assert.rejects(
    () =>
      reserveOrderAllocation(missing.tx, {
        orderId: ORDER_ID,
        warehouseId: WAREHOUSE_ID,
        actorId: ACTOR_ID,
        items: [{ id: ITEM_1, productId: PRODUCT_A, quantity: 2 }],
      }),
    (error) =>
      error.getStatus() === 404 && error.getResponse().code === "WAREHOUSE_NOT_FOUND",
  );

  const inactiveWh = createMockTx({ warehouse: { id: WAREHOUSE_ID, active: false } });
  await assert.rejects(
    () =>
      reserveOrderAllocation(inactiveWh.tx, {
        orderId: ORDER_ID,
        warehouseId: WAREHOUSE_ID,
        actorId: ACTOR_ID,
        items: [{ id: ITEM_1, productId: PRODUCT_A, quantity: 2 }],
      }),
    (error) =>
      error.getStatus() === 409 && error.getResponse().code === "WAREHOUSE_INACTIVE",
  );

  const inactiveProduct = createMockTx({ activeProducts: new Set([PRODUCT_A]) });
  await assert.rejects(
    () =>
      reserveOrderAllocation(inactiveProduct.tx, {
        orderId: ORDER_ID,
        warehouseId: WAREHOUSE_ID,
        actorId: ACTOR_ID,
        items: [
          { id: ITEM_1, productId: PRODUCT_A, quantity: 1 },
          { id: ITEM_2, productId: PRODUCT_B, quantity: 1 },
        ],
      }),
    (error) =>
      error.getStatus() === 409 && error.getResponse().code === "PRODUCT_INACTIVE",
  );
});

test("TC-031/UC-16: reserves single-warehouse lot atomically and writes movement and audit", async () => {
  const { tx, state } = createMockTx({ latestGeneration: 1 });
  const id = await reserveOrderAllocation(tx, {
    orderId: ORDER_ID,
    warehouseId: WAREHOUSE_ID,
    actorId: ACTOR_ID,
    items: [
      { id: ITEM_1, productId: PRODUCT_A, quantity: 3 },
      { id: ITEM_2, productId: PRODUCT_B, quantity: 5 },
    ],
  });

  assert.equal(id, ALLOCATION_ID);
  assert.equal(state.createdAllocation.generation, 2);
  assert.equal(state.updates.length, 2);
  assert.equal(state.updates[0].reservedQuantity, 5);
  assert.equal(state.updates[1].reservedQuantity, 5);
  assert.equal(state.movements.length, 2);
  assert.equal(state.movements[0].movementType, "RESERVE");
  assert.equal(state.movements[0].beforeReserved, 2);
  assert.equal(state.movements[0].afterReserved, 5);
  assert.equal(state.audits.length, 1);
  assert.equal(state.audits[0].action, "ALLOCATION_RESERVED");
});

test("TC-032/UC-16: accumulates repeated product lines against available stock", async () => {
  const enough = createMockTx({
    inventories: [
      { id: "inv-a", warehouseId: WAREHOUSE_ID, productId: PRODUCT_A, quantity: 10, reservedQuantity: 3 },
    ],
  });
  await reserveOrderAllocation(enough.tx, {
    orderId: ORDER_ID,
    warehouseId: WAREHOUSE_ID,
    actorId: ACTOR_ID,
    items: [
      { id: ITEM_1, productId: PRODUCT_A, quantity: 4 },
      { id: ITEM_2, productId: PRODUCT_A, quantity: 3 },
    ],
  });
  assert.equal(enough.state.movements[0].beforeReserved, 3);
  assert.equal(enough.state.movements[0].afterReserved, 7);
  assert.equal(enough.state.movements[1].beforeReserved, 7);
  assert.equal(enough.state.movements[1].afterReserved, 10);

  const overflow = createMockTx({
    inventories: [
      { id: "inv-a", warehouseId: WAREHOUSE_ID, productId: PRODUCT_A, quantity: 10, reservedQuantity: 3 },
    ],
  });
  await assert.rejects(
    () =>
      reserveOrderAllocation(overflow.tx, {
        orderId: ORDER_ID,
        warehouseId: WAREHOUSE_ID,
        actorId: ACTOR_ID,
        items: [
          { id: ITEM_1, productId: PRODUCT_A, quantity: 5 },
          { id: ITEM_2, productId: PRODUCT_A, quantity: 3 },
        ],
      }),
    (error) => {
      const response = error.getResponse();
      return (
        error.getStatus() === 409 &&
        response.code === "INSUFFICIENT_AVAILABLE_STOCK" &&
        response.details[0].requested === 3 &&
        response.details[0].available === 2
      );
    },
  );
  assert.equal(overflow.state.createdAllocation, null);
});
