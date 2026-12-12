const assert = require("node:assert/strict");
const { test } = require("node:test");

const baseUrl = process.env.AUTH_TEST_BASE_URL;
const origin = "http://localhost:5173";
const password =
  process.env.FULFILLOPS_DEMO_PASSWORD ?? "FulfillOps-Demo-2026!";

function cookieValue(setCookies, name) {
  const prefix = `${name}=`;
  const cookie = setCookies.find((value) => value.startsWith(prefix));
  return cookie?.slice(prefix.length).split(";", 1)[0];
}

function cookieHeader(setCookies) {
  return setCookies.map((value) => value.split(";", 1)[0]).join("; ");
}

async function login(username = "coordinator01") {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify({ username, password }),
  });
  return {
    response,
    body: await response.json(),
    setCookies: response.headers.getSetCookie(),
  };
}

test(
  "TC-002 TC-005: auth rejects unauthenticated, invalid request, wrong origin and credentials",
  { skip: !baseUrl },
  async () => {
    const me = await fetch(`${baseUrl}/api/auth/me`);
    assert.equal(me.status, 401);
    assert.deepEqual((await me.json()).details, []);
    const wrongOrigin = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        origin: "http://evil.invalid",
      },
      body: JSON.stringify({ username: "coordinator01", password }),
    });
    assert.equal(wrongOrigin.status, 400);
    assert.equal((await wrongOrigin.json()).code, "ORIGIN_FORBIDDEN");
    const wrongType = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "text/plain", origin },
      body: "hello",
    });
    assert.equal(wrongType.status, 415);
    const malformed = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: "{",
    });
    assert.equal(malformed.status, 400);
    assert.equal((await malformed.json()).code, "INVALID_JSON");
    const extraField = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({
        username: "coordinator01",
        password,
        extra: true,
      }),
    });
    assert.equal(extraField.status, 422);
    assert.equal((await extraField.json()).code, "VALIDATION_FAILED");
    const wrongPassword = await fetch(`${baseUrl}/api/auth/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin },
      body: JSON.stringify({ username: "coordinator01", password: "wrong" }),
    });
    assert.equal(wrongPassword.status, 401);
    assert.equal((await wrongPassword.json()).code, "INVALID_CREDENTIALS");
  },
);

test(
  "TC-001 TC-003 TC-005: login, me, CSRF-protected logout and revocation",
  { skip: !baseUrl },
  async () => {
    const session = await login();
    assert.equal(session.response.status, 200);
    assert.equal(session.body.user.role, "COORDINATOR");
    assert.equal("token" in session.body, false);
    assert.equal(session.setCookies.length, 2);
    const sessionCookie = session.setCookies.find((value) =>
      value.startsWith("fulfillops_session="),
    );
    const csrfCookie = session.setCookies.find((value) =>
      value.startsWith("fulfillops_csrf="),
    );
    assert.match(sessionCookie, /HttpOnly/);
    assert.match(sessionCookie, /SameSite=Lax/);
    assert.doesNotMatch(csrfCookie, /HttpOnly/);
    const cookies = cookieHeader(session.setCookies);
    const csrf = cookieValue(session.setCookies, "fulfillops_csrf");
    const me = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie: cookies },
    });
    assert.equal(me.status, 200);
    assert.equal((await me.json()).user.id, session.body.user.id);
    const missingOrigin = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { cookie: cookies, "x-csrf-token": csrf },
    });
    assert.equal(missingOrigin.status, 403);
    assert.equal((await missingOrigin.json()).code, "ORIGIN_FORBIDDEN");
    const wrongCsrf = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { cookie: cookies, origin, "x-csrf-token": `${csrf}x` },
    });
    assert.equal(wrongCsrf.status, 403);
    assert.equal((await wrongCsrf.json()).code, "CSRF_INVALID");
    const logout = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: { cookie: cookies, origin, "x-csrf-token": csrf },
    });
    assert.equal(logout.status, 204);
    assert.equal(logout.headers.getSetCookie().length, 2);
    assert.ok(
      logout.headers
        .getSetCookie()
        .every((value) => value.includes("Max-Age=0")),
    );
    const revoked = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie: cookies },
    });
    assert.equal(revoked.status, 401);
  },
);

test(
  "TC-003 TC-005: sessions are independent and the historical driver role is rejected",
  { skip: !baseUrl },
  async () => {
    const first = await login();
    const second = await login();
    const crossSessionCsrf = await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: {
        cookie: cookieHeader(second.setCookies),
        origin,
        "x-csrf-token": cookieValue(first.setCookies, "fulfillops_csrf"),
      },
    });
    assert.equal(crossSessionCsrf.status, 403);
    assert.equal((await crossSessionCsrf.json()).code, "CSRF_INVALID");
    await fetch(`${baseUrl}/api/auth/logout`, {
      method: "POST",
      headers: {
        cookie: cookieHeader(first.setCookies),
        origin,
        "x-csrf-token": cookieValue(first.setCookies, "fulfillops_csrf"),
      },
    });
    const secondMe = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { cookie: cookieHeader(second.setCookies) },
    });
    assert.equal(secondMe.status, 200);
    const warehouse = await login("warehouse01");
    const driver = await login("driver01");
    assert.equal(warehouse.body.user.role, "WAREHOUSE_STAFF");
    assert.equal(driver.response.status, 401);
    assert.equal(driver.body.code, "INVALID_CREDENTIALS");
    assert.deepEqual(driver.setCookies, []);
  },
);
