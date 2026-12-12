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
