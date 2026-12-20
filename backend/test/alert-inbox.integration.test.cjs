const assert = require("node:assert/strict");
const { after, test } = require("node:test");
const { setup } = require("./fulfillment-fixture.cjs");

const { get, login, send } = setup(after);

test("alert inbox exposes only the read-only Coordinator alert feed", async () => {
  const coordinator = await login("coordinator01");
  const page = await get("/control/alerts?page=1&page_size=20", coordinator);
  assert.deepEqual(Object.keys(page).sort(), [
    "items",
    "page",
    "page_size",
    "total",
  ]);
  assert.equal(Array.isArray(page.items), true);

  const warehouseStaff = await login("warehouse01");
  assert.equal(
    (await get("/control/alerts", warehouseStaff, 403)).code,
    "FORBIDDEN",
  );
  assert.equal(
    (
      await send("/control/alerts/evaluate", {
        method: "POST",
        session: coordinator,
        body: {},
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await send("/control/recommendations", {
        session: coordinator,
      })
    ).status,
    404,
  );
  assert.equal(
    (
      await send("/control/returns/eligible", {
        session: warehouseStaff,
      })
    ).status,
    404,
  );
});
