const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");

function built(name) {
  const candidates = [path.resolve(__dirname, "../dist/src/modules/admin", `${name}.js`), path.resolve(__dirname, "../dist/modules/admin", `${name}.js`)];
  return require(candidates.find(fs.existsSync));
}
const { validateCreateCarrier, validateUpdateCarrier } = built("admin-carriers.validation");
const { AdminCarriersService } = built("admin-carriers.service");

test("UC-04 validation giữ mã bất biến và không nhận hạn mức lô", () => {
  assert.deepEqual(validateCreateCarrier({ code: " ghn ", name: " Giao hàng nhanh " }), { code: "GHN", name: "Giao hàng nhanh" });
  assert.throws(() => validateCreateCarrier({ code: "ghn", name: "GHN", daily_lot_limit: 2 }), (error) => error.getStatus() === 422);
  assert.deepEqual(validateUpdateCarrier({ name: "GHN mới", active: false, expected_version: 1 }), { name: "GHN mới", active: false, expected_version: 1 });
  assert.throws(() => validateUpdateCarrier({ code: "new", expected_version: 1 }), (error) => error.getStatus() === 422);
});

test("UC-04 tạo đối tác không cấu hình slot và ghi audit", async () => {
  let createData;
  let auditData;
  const service = new AdminCarriersService({ $transaction: async (callback) => callback({ carrier: { create: async ({ data }) => { createData = data; return { id: "11111111-1111-4111-8111-111111111111", ...data, version: 1, createdAt: new Date(0), updatedAt: new Date(0) }; } }, auditLog: { create: async ({ data }) => { auditData = data; } } }) });
  const result = await service.create({ code: "GHN", name: "GHN" }, "22222222-2222-4222-8222-222222222222");
  assert.equal(createData.dailyLotLimit, null);
  assert.equal("daily_lot_limit" in result, false);
  assert.equal(auditData.action, "CARRIER_CREATED");
});
