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
  assert.deepEqual(validateSetInventoryBody({ quantity: 0 }), { quantity: 0 });
  for (const body of [
    { quantity: -1 },
    { quantity: 1.5 },
    { quantity: "0" },
    { quantity: 0, extra: true },
  ]) {
    assert.throws(
      () => validateSetInventoryBody(body),
      (error) =>
        error.getStatus() === 422 &&
        error.getResponse().code === "VALIDATION_FAILED",
    );
  }
});

test("lọc sản phẩm phân biệt thiếu bản ghi UNKNOWN với bản ghi quantity bằng 0", async () => {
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

test("ghi tồn dùng upsert, giữ quantity 0 và từ chối tham chiếu inactive", async () => {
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
    inventory: {
      upsert: async (args) => {
        upsertArgs = args;
        return {
          id: "33333333-3333-4333-8333-333333333333",
          warehouseId: WAREHOUSE_ID,
          productId: PRODUCT_ID,
          quantity: args.update.quantity,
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
  await assert.rejects(
    () => service.setInventory(WAREHOUSE_ID, PRODUCT_ID, { quantity: 1 }),
    (error) =>
      error.getStatus() === 422 &&
      error.getResponse().code === "PRODUCT_INACTIVE",
  );
  assert.equal(upsertArgs, null);
});
