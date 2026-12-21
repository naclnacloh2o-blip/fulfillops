const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

function requireBuiltModule(moduleBaseName) {
  const candidates = [
    path.resolve(
      __dirname,
      "../dist/src/modules/inventory",
      `${moduleBaseName}.js`,
    ),
    path.resolve(
      __dirname,
      "../dist/modules/inventory",
      `${moduleBaseName}.js`,
    ),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return require(candidate);
  }
  throw new Error(`Không tìm thấy file build cho ${moduleBaseName}.`);
}

const { InventoryService } = requireBuiltModule("inventory.service");
const {
  validateInventoryListQuery,
  validateSetInventoryBody,
} = requireBuiltModule("inventory.validation");

const WAREHOUSE_ID = "22222222-2222-4222-8222-222222222222";
const PRODUCT_ID = "7b56d3de-7cba-4c02-849b-9603f16759fc";

test("validation chuẩn hóa product_code và chỉ nhận quantity nguyên không âm", () => {
  assert.deepEqual(validateInventoryListQuery({ product_code: " NUOC001 " }), {
    page: 1,
    page_size: 20,
    product_code: "nuoc001",
  });
  assert.deepEqual(validateSetInventoryBody({ quantity: 0, reason: "Kiểm kê" }), { quantity: 0, reason: "Kiểm kê" });
  for (const body of [
    { quantity: -1 },
    { quantity: 1.5 },
    { quantity: "0" },
    { quantity: 0, extra: true },
    { quantity: 0 },
  ]) {
    assert.throws(
      () => validateSetInventoryBody(body),
      (error) =>
        error.getStatus() === 422 &&
        error.getResponse().code === "VALIDATION_FAILED",
    );
  }
});

test("Sprint 1 TC-012: lọc sản phẩm phân biệt thiếu bản ghi UNKNOWN với bản ghi quantity bằng 0", async () => {
  let rows = [];
  const service = new InventoryService({
    warehouse: { findUnique: async () => ({ id: WAREHOUSE_ID }) },
    product: { findUnique: async () => ({ id: PRODUCT_ID }) },
    inventory: {
      findMany: async () => rows,
      count: async () => rows.length,
    },
  });

  const unknown = await service.listInventory(WAREHOUSE_ID, {
    product_code: "nuoc001",
  });
  assert.equal(unknown.inventory_status, "UNKNOWN");
  assert.deepEqual(unknown.items, []);
  assert.equal(unknown.pagination.total_items, 0);

  rows = [
    {
      id: "33333333-3333-4333-8333-333333333333",
      warehouseId: WAREHOUSE_ID,
      productId: PRODUCT_ID,
      quantity: 0,
      updatedAt: new Date("2026-10-31T03:30:00.000Z"),
      product: { productCode: "nuoc001", name: "Nước suối", unit: "chai" },
    },
  ];
  const known = await service.listInventory(WAREHOUSE_ID, {
    product_code: "nuoc001",
  });
  assert.equal(known.inventory_status, "KNOWN");
  assert.equal(known.items[0].quantity, 0);
});

test("UC-08: nhân viên kho bị chặn khi đọc tồn kho khác", async () => {
  const service = new InventoryService({
    user: { findUnique: async () => ({ warehouseId: "99999999-9999-4999-8999-999999999999" }) },
  });
  await assert.rejects(
    () => service.listInventory(WAREHOUSE_ID, {}, { id: "11111111-1111-4111-8111-111111111111", role: "WAREHOUSE_STAFF" }),
    (error) => error.getStatus() === 403 && error.getResponse().code === "WAREHOUSE_SCOPE_FORBIDDEN",
  );
});

test("ghi tồn dùng upsert, giữ quantity 0 và cho phép kiểm kê tham chiếu inactive", async () => {
  let upsertArgs = null;
  const lockCalls = [];
  let productActive = true;
  const transactionClient = {
    $queryRaw: async (strings, id) => {
      const sql = strings.join("?");
      lockCalls.push({ sql, id });
      return sql.includes('FROM "warehouses"')
        ? [{ id: WAREHOUSE_ID, active: true }]
        : [{ id: PRODUCT_ID, active: productActive }];
    },
    inventoryMovement: { create: async () => {} },
    inventory: {
      findUnique: async () => null,
      upsert: async (args) => {
        upsertArgs = args;
        return {
          id: "33333333-3333-4333-8333-333333333333",
          warehouseId: WAREHOUSE_ID,
          productId: PRODUCT_ID,
          quantity: args.create.quantity,
          version: 1,
          reservedQuantity: 0,
          updatedAt: new Date("2026-10-31T03:30:00.000Z"),
          product: { productCode: "nuoc001", name: "Nước suối", unit: "chai" },
        };
      },
    },
  };
  const database = {
    $transaction: async (callback) => callback(transactionClient),
  };
  const service = new InventoryService(database);
  const result = await service.setInventory(WAREHOUSE_ID, PRODUCT_ID, {
    quantity: 0,
    reason: "Kiểm kê lần đầu",
  });
  assert.equal(result.quantity, 0);
  assert.deepEqual(upsertArgs.where, {
    warehouseId_productId: { warehouseId: WAREHOUSE_ID, productId: PRODUCT_ID },
  });
  assert.equal(lockCalls.length, 2);
  assert.match(lockCalls[0].sql, /FROM "warehouses"[\s\S]*FOR UPDATE/);
  assert.equal(lockCalls[0].id, WAREHOUSE_ID);
  assert.match(lockCalls[1].sql, /FROM "products"[\s\S]*FOR UPDATE/);
  assert.equal(lockCalls[1].id, PRODUCT_ID);

  productActive = false;
  upsertArgs = null;
  await service.setInventory(WAREHOUSE_ID, PRODUCT_ID, { quantity: 1, reason: "Kiểm kê sản phẩm ngừng hoạt động" });
  assert.equal(upsertArgs.create.quantity, 1);
});

test("TC-013 & TC-014: ghi tồn lưu sổ cái InventoryMovement và chặn Lost Update bằng expected_version", async () => {
  const ACTOR_ID = "11111111-1111-4111-8111-111111111111";
  const movements = [];
  let currentRow = {
    id: "33333333-3333-4333-8333-333333333333",
    warehouseId: WAREHOUSE_ID,
    productId: PRODUCT_ID,
    quantity: 10,
    reservedQuantity: 0,
    version: 2,
    updatedAt: new Date("2026-10-31T03:30:00.000Z"),
    product: { productCode: "nuoc001", name: "Nước suối", unit: "chai" },
  };

  const txClient = {
    $queryRaw: async (strings) => {
      const sql = strings.join("?");
      return sql.includes('FROM "warehouses"')
        ? [{ id: WAREHOUSE_ID, active: true }]
        : [{ id: PRODUCT_ID, active: true }];
    },
    inventory: {
      findUnique: async () => currentRow,
      upsert: async ({ update }) => {
        currentRow = {
          ...currentRow,
          quantity: update.quantity,
          version: currentRow.version + 1,
        };
        return currentRow;
      },
    },
    inventoryMovement: {
      create: async ({ data }) => {
        movements.push(data);
        return data;
      },
    },
  };

  const service = new InventoryService({
    $transaction: async (cb) => cb(txClient),
  });

  // Stale expected_version = 1 while current version = 2 -> 409 CONCURRENT_UPDATE
  await assert.rejects(
    () =>
      service.setInventory(
        WAREHOUSE_ID,
        PRODUCT_ID,
        { quantity: 18, expected_version: 1, reason: "Kiểm kê cũ" },
        ACTOR_ID,
      ),
    (error) =>
      error.getStatus() === 409 &&
      error.getResponse().code === "CONCURRENT_UPDATE",
  );
  assert.equal(movements.length, 0);
  assert.equal(currentRow.quantity, 10);

  // Matching expected_version = 2 -> updates to 25, version = 3, logs movement
  const updated = await service.setInventory(
    WAREHOUSE_ID,
    PRODUCT_ID,
    { quantity: 25, expected_version: 2, reason: "Nhập bổ sung" },
    ACTOR_ID,
  );
  assert.equal(updated.quantity, 25);
  assert.equal(updated.version, 3);
  assert.equal(movements.length, 1);
  assert.deepEqual(movements[0], {
    warehouseId: WAREHOUSE_ID,
    productId: PRODUCT_ID,
    movementType: "ADJUST",
    beforeOnHand: 10,
    deltaOnHand: 15,
    afterOnHand: 25,
    beforeReserved: 0,
    deltaReserved: 0,
    afterReserved: 0,
    referenceType: "MANUAL",
    reason: "Nhập bổ sung",
    actorId: ACTOR_ID,
  });
});
