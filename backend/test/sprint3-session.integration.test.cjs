const assert = require("node:assert/strict");
const { after, test } = require("node:test");
const api = require("./fulfillment-fixture.cjs").setup(after);

test("B14 TC-004: Origin trước cấp phiên và hai header sau cấp phiên", async () => {
  const base = process.env.AUTH_TEST_BASE_URL + "/api";
  const body = JSON.stringify({ username: "coordinator01",
    password: process.env.FULFILLOPS_DEMO_PASSWORD ?? "FulfillOps-Demo-2026!" });
  const denied = await fetch(base + "/auth/login", { method: "POST", body,
    headers: { "content-type": "application/json" } });
  assert.equal(denied.status, 400);
  assert.equal((await denied.json()).code, "ORIGIN_FORBIDDEN");
  const session = await api.login("coordinator01");
  for (const path of ["/orders", "/auth/logout"]) {
    for (const header of [{ origin: "http://localhost:5173" }, { "x-csrf-token": session.csrf }]) {
      const response = await fetch(base + path, { method: "POST", body: "{}",
        headers: { cookie: session.cookie, "content-type": "application/json", ...header } });
      assert.equal(response.status, 403);
    }
  }
  await api.post("/auth/logout", session, {}, 204);
  await api.get("/auth/me", session, 401);
});
