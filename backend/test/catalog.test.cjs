const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

function built(feature, name) {
  const candidates = [
    path.resolve(__dirname, "../dist/src/modules", feature, `${name}.js`),
    path.resolve(__dirname, "../dist/modules", feature, `${name}.js`),
  ];
  const match = candidates.find(fs.existsSync);
  if (!match) throw new Error(`Không tìm thấy build ${feature}/${name}.`);
  return require(match);
}

const { validateProductBody, validateProductListQuery } = built("products", "products.validation");
const { projectProduct } = built("products", "products.projection");
const { ProductsService } = built("products", "products.service");
const { ProductsController } = built("products", "products.controller");
const { validateWarehouseBody, validateWarehouseListQuery } = built("warehouses", "warehouses.validation");
const { WarehousesController } = built("warehouses", "warehouses.controller");
const { WarehousesService } = built("warehouses", "warehouses.service");

test("product validation chuẩn hóa code, giữ giá 0 và từ chối PATCH rỗng", () => {
  const input = validateProductBody({
    product_code: "  NUOC001 ", name: " Nước suối ", unit: "chai",
    current_unit_price_vnd: "0", unit_weight_kg: null,
  }, false);
  assert.equal(input.product_code, "nuoc001");
  assert.equal(input.name, "Nước suối");
  assert.equal(input.current_unit_price_vnd, "0");
  assert.throws(() => validateProductBody({}, true), (error) => error.getStatus() === 422 && error.getResponse().code === "VALIDATION_FAILED");
});

test("product validation xử lý an toàn chuỗi giá rất dài có số 0 đầu", () => {
  const zeros = "0".repeat(100000);
  assert.equal(validateProductBody({ current_unit_price_vnd: zeros }, true).current_unit_price_vnd, "0");
  assert.equal(validateProductBody({ current_unit_price_vnd: `000${"9223372036854775807"}` }, true).current_unit_price_vnd, "9223372036854775807");
  assert.throws(
    () => validateProductBody({ current_unit_price_vnd: "9".repeat(100000) }, true),
    (error) => error.getStatus() === 422 && error.getResponse().code === "VALIDATION_FAILED",
  );
});

test("catalog query kiểm tra pagination, active và query lạ", () => {
  assert.deepEqual(validateProductListQuery({ page: "2", page_size: "100", active: "false", q: " nước " }), {
    page: 2, page_size: 100, active: false, q: "nước",
  });
  assert.throws(() => validateProductListQuery({ page_size: "101" }), (error) => error.getStatus() === 400 && error.getResponse().code === "INVALID_PAGINATION");
  assert.throws(() => validateWarehouseListQuery({ extra: "x" }), (error) => error.getStatus() === 400 && error.getResponse().code === "INVALID_QUERY");
});

test("product projection trả snake_case và serialize bigint 0", () => {
  const projected = projectProduct({
    id: "p1", productCode: "nuoc001", name: "Nước", unit: "chai",
    currentUnitPriceVnd: 0n, unitWeightKg: null, active: true,
    createdAt: new Date("2026-10-31T03:00:00.000Z"), updatedAt: new Date("2026-10-31T03:00:00.000Z"),
  });
  assert.equal(projected.product_code, "nuoc001");
  assert.equal(projected.current_unit_price_vnd, "0");
  assert.equal(projected.unit_weight_kg, null);
  assert.equal("productCode" in projected, false);
});

test("product list áp dụng filter, pagination và envelope contract", async () => {
  let findArgs;
  const record = {
    id: "p1", productCode: "nuoc001", name: "Nước", unit: "chai",
    currentUnitPriceVnd: 6000n, unitWeightKg: "0.520", active: true,
    createdAt: new Date("2026-10-31T03:00:00.000Z"), updatedAt: new Date("2026-10-31T03:00:00.000Z"),
  };
  const service = new ProductsService({ product: {
    findMany: async (args) => { findArgs = args; return [record]; }, count: async () => 21,
  } });
  const result = await service.findAll({ page: 2, page_size: 20, active: true, q: "nước" }, true);
  assert.equal(findArgs.skip, 20);
  assert.equal(findArgs.take, 20);
  assert.equal(findArgs.where.active, true);
  assert.deepEqual(result.pagination, { page: 2, page_size: 20, total_items: 21, total_pages: 2 });
  assert.equal(result.items[0].product_code, "nuoc001");
});

test("warehouse validation chuẩn hóa dữ liệu và từ chối field thừa", () => {
  assert.deepEqual(validateWarehouseBody({ warehouse_code: " KHO-HN ", name: " Kho Hà Nội ", address: " 12 Minh Khai " }, false), {
    warehouse_code: "kho-hn", name: "Kho Hà Nội", address: "12 Minh Khai",
  });
  assert.throws(() => validateWarehouseBody({ active: true }, false), (error) => error.getStatus() === 422);
});

test("endpoint ghi catalog từ chối content type không phải JSON trước khi gọi service", () => {
  let calls = 0;
  const products = new ProductsController({ create: () => { calls += 1; } });
  const warehouses = new WarehousesController({ update: () => { calls += 1; } });
  const request = { headers: { "content-type": "text/plain" } };
  assert.throws(() => products.create(request, {}), (error) => error.getStatus() === 415 && error.getResponse().code === "UNSUPPORTED_MEDIA_TYPE");
  assert.throws(() => warehouses.update(request, "22222222-2222-4222-8222-222222222222", {}), (error) => error.getStatus() === 415 && error.getResponse().code === "UNSUPPORTED_MEDIA_TYPE");
  assert.equal(calls, 0);
});

test("UC-06: staff chỉ nhận kho được phân công", async () => {
  let where;
  const service = new WarehousesService({
    user: { findUnique: async () => ({ warehouseId: "22222222-2222-4222-8222-222222222222" }) },
    warehouse: {
      findMany: async (args) => { where = args.where; return []; },
      count: async () => 0,
    },
  });
  await service.findAll({ page: 1, page_size: 20 }, { id: "11111111-1111-4111-8111-111111111111", role: "WAREHOUSE_STAFF" });
  assert.equal(where.id, "22222222-2222-4222-8222-222222222222");
  await assert.rejects(() => service.findOne("33333333-3333-4333-8333-333333333333", { id: "11111111-1111-4111-8111-111111111111", role: "WAREHOUSE_STAFF" }), (error) => error.getStatus() === 403);
});

test("UC-07: đổi đơn vị khi còn tồn yêu cầu xác nhận cảnh báo", async () => {
  const calls = [];
  const tx = {
    $queryRaw: async () => { calls.push("lock"); },
    product: { findUnique: async () => { calls.push("read"); return { id: "11111111-1111-4111-8111-111111111111", productCode: "sp1", name: "SP", unit: "cai", currentUnitPriceVnd: 1n, unitWeightKg: null, active: true }; } },
    inventory: { aggregate: async () => { calls.push("stock"); return { _sum: { quantity: 5, reservedQuantity: 1 } }; } },
  };
  const service = new ProductsService({
    $transaction: async (callback) => callback(tx),
  });
  await assert.rejects(
    () => service.update("11111111-1111-4111-8111-111111111111", { unit: "hop" }),
    (error) => error.getStatus() === 409 && error.getResponse().code === "CATALOG_CONFIRMATION_REQUIRED",
  );
  assert.deepEqual(calls, ["lock", "read", "stock"]);
});

test("UC-07: ngừng kho khóa và đọc lại trạng thái trước khi kiểm tra tồn/nghiệp vụ", async () => {
  const calls = [];
  const tx = {
    $queryRaw: async () => { calls.push("lock"); },
    warehouse: {
      findUnique: async () => {
        calls.push("read");
        return {
          id: "22222222-2222-4222-8222-222222222222",
          warehouseCode: "kho-01",
          name: "Kho 01",
          address: "Hà Nội",
          active: true,
        };
      },
    },
    inventory: {
      aggregate: async () => {
        calls.push("stock");
        return { _sum: { quantity: 0, reservedQuantity: 0 } };
      },
    },
    allocation: {
      count: async () => {
        calls.push("work");
        return 1;
      },
    },
  };
  const service = new WarehousesService({
    $transaction: async (callback) => callback(tx),
  });
  await assert.rejects(
    () => service.update("22222222-2222-4222-8222-222222222222", { active: false }),
    (error) => error.getStatus() === 409 && error.getResponse().code === "CATALOG_CONFIRMATION_REQUIRED",
  );
  assert.deepEqual(calls.slice(0, 2), ["lock", "read"]);
  assert.deepEqual(new Set(calls.slice(2)), new Set(["stock", "work"]));
});
