const assert = require("node:assert/strict");
const { test } = require("node:test");
const security = require("../dist/src/modules/auth/auth-security.service.js");
const password = require("../dist/src/modules/auth/password.js");
const {
  CsrfGuard,
  RolesGuard,
  SessionAuthGuard,
} = require("../dist/src/modules/auth/auth.guards.js");
const { AuthService } = require("../dist/src/modules/auth/auth.service.js");

test("TC-038: production cookies use secure host scope and protect only the session cookie from JavaScript", () => {
  const environment = {
    NODE_ENV: "production",
    AUTH_COOKIE_SECURE: "true",
    AUTH_CSRF_SECRET: Buffer.alloc(32, 9).toString("base64url"),
  };
  const original = Object.fromEntries(Object.keys(environment).map((key) => [key, process.env[key]]));
  Object.assign(process.env, environment);
  try {
    const cookies = [];
    new security.AuthSecurityService().issueSessionCookies(
      { append: (_name, value) => cookies.push(value) }, "local-token", "local-session",
    );
    assert.equal(cookies.length, 2);
    assert.match(cookies[0], /^__Host-fulfillops_session=/);
    assert.match(cookies[1], /^__Host-fulfillops_csrf=/);
    for (const cookie of cookies) {
      assert.match(cookie, /; Secure/);
      assert.match(cookie, /; SameSite=Lax/);
      assert.match(cookie, /; Path=\//);
      assert.doesNotMatch(cookie, /; Domain=/i);
    }
    assert.match(cookies[0], /; HttpOnly/);
    assert.doesNotMatch(cookies[1], /; HttpOnly/);
  } finally {
    for (const [key, value] of Object.entries(original)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});

test("password hash round-trip and wrong password", async () => {
  const encoded = await password.hashPassword("demo-password");
  assert.match(encoded, /^scrypt\$v=1\$N=32768\$r=8\$p=3\$maxmem=67108864\$/);
  assert.equal(await password.verifyPassword("demo-password", encoded), true);
  assert.equal(await password.verifyPassword("wrong-password", encoded), false);
  assert.equal(
    await password.verifyPassword(
      "demo-password",
      encoded.replace("N=32768", "N=16384"),
    ),
    false,
  );
});

test("TC-006: me recovers a missing or obsolete CSRF cookie bound to the session", () => {
  const previous = process.env.AUTH_CSRF_SECRET;
  process.env.AUTH_CSRF_SECRET = Buffer.alloc(32, 9).toString("base64url");
  try {
    const service = new security.AuthSecurityService();
    const cookies = [];
    const response = { append: (_name, value) => cookies.push(value) };
    service.refreshCsrfIfInvalid(
      { headers: {}, method: "GET" },
      response,
      "session-one",
      new Date(Date.now() + 60000),
    );
    assert.equal(cookies.length, 1);
    const token = cookies[0].split(";", 1)[0].split("=")[1];
    assert.equal(
      security.verifyCsrfToken(token, "session-one", Buffer.alloc(32, 9)),
      true,
    );
    const obsoleteToken = security.createCsrfToken("session-one", Buffer.alloc(32, 8));
    cookies.length = 0;
    service.refreshCsrfIfInvalid(
      { headers: { cookie: "fulfillops_csrf=" + obsoleteToken }, method: "GET" },
      response,
      "session-one",
      new Date(Date.now() + 60000),
    );
    assert.equal(cookies.length, 1);
    const replacement = cookies[0].split(";", 1)[0].split("=")[1];
    assert.notEqual(replacement, obsoleteToken);
    assert.equal(security.verifyCsrfToken(replacement, "session-one", Buffer.alloc(32, 9)), true);
  } finally {
    if (previous === undefined) delete process.env.AUTH_CSRF_SECRET;
    else process.env.AUTH_CSRF_SECRET = previous;
  }
});

test("session token is represented by a stable SHA-256 hash", () => {
  const raw = "a".repeat(43);
  const digest = security.hashSessionToken(raw);
  assert.match(digest, /^[a-f0-9]{64}$/);
  assert.equal(digest, security.hashSessionToken(raw));
  assert.equal(digest.includes(raw), false);
});

test("CSRF token is bound to the current session and secret", () => {
  const secret = Buffer.alloc(32, 7);
  const token = security.createCsrfToken("session-one", secret);
  assert.equal(security.verifyCsrfToken(token, "session-one", secret), true);
  assert.equal(security.verifyCsrfToken(token, "session-two", secret), false);
  assert.equal(
    security.verifyCsrfToken(token, "session-one", Buffer.alloc(32, 8)),
    false,
  );
  assert.equal(
    security.verifyCsrfToken(`${token}x`, "session-one", secret),
    false,
  );
});

test("cookie parser preserves opaque values and first occurrence", () => {
  const cookies = security.parseCookies(
    "first=abc; malformed; second=a=b; first=ignored",
  );
  assert.equal(cookies.get("first"), "abc");
  assert.equal(cookies.get("second"), "a=b");
  assert.equal(cookies.size, 2);
});

test("role guard permits declared role and rejects a different role", () => {
  const reflector = {
    getAllAndOverride: (key) =>
      key === "fulfillops:auth_roles" ? ["COORDINATOR"] : false,
  };
  const contextFor = (role) => ({
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({ getRequest: () => ({ auth: { user: { role } } }) }),
  });
  const guard = new RolesGuard(reflector);
  assert.equal(guard.canActivate(contextFor("COORDINATOR")), true);
  assert.throws(
    () => guard.canActivate(contextFor("DRIVER")),
    (error) =>
      error.getStatus() === 403 && error.getResponse().code === "FORBIDDEN",
  );
});

test("role guard fails closed when an endpoint has no roles configured", () => {
  const guard = new RolesGuard({ getAllAndOverride: () => undefined });
  const context = {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({
      getRequest: () => ({ auth: { user: { role: "COORDINATOR" } } }),
    }),
  };
  assert.throws(
    () => guard.canActivate(context),
    (error) => error.getStatus() === 403,
  );
});

test("default auth guard rejects a request without a session cookie", async () => {
  const guard = new SessionAuthGuard(
    {
      authenticateSession: async () =>
        assert.fail("must not query without token"),
    },
    { readSessionToken: () => null },
    { getAllAndOverride: () => false },
  );
  const context = {
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({
      getRequest: () => ({ headers: {}, method: "GET" }),
    }),
  };
  await assert.rejects(
    () => guard.canActivate(context),
    (error) =>
      error.getStatus() === 401 &&
      error.getResponse().code === "AUTHENTICATION_REQUIRED",
  );
});

test("write guard enforces origin and session-bound CSRF while safe GET skips it", () => {
  const calls = [];
  const guard = new CsrfGuard(
    {
      assertAllowedOrigin: () => calls.push("origin"),
      assertCsrf: (_request, sessionId) => calls.push(`csrf:${sessionId}`),
    },
    { getAllAndOverride: () => false },
  );
  const contextFor = (method) => ({
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
    switchToHttp: () => ({
      getRequest: () => ({
        method,
        auth: { sessionId: "session-1", user: { role: "COORDINATOR" } },
      }),
    }),
  });
  assert.equal(guard.canActivate(contextFor("GET")), true);
  assert.deepEqual(calls, []);
  assert.equal(guard.canActivate(contextFor("PATCH")), true);
  assert.deepEqual(calls, ["origin", "csrf:session-1"]);
});

test("expired database session is rejected even when its token hash exists", async () => {
  const service = new AuthService({
    session: {
      findUnique: async () => ({
        id: "session-expired",
        expiresAt: new Date(Date.now() - 1_000),
        revokedAt: null,
        user: {
          id: "user-1",
          username: "coordinator01",
          role: "COORDINATOR",
          active: true,
        },
      }),
    },
  });
  await assert.rejects(
    () => service.authenticateSession("a".repeat(43)),
    (error) =>
      error.getStatus() === 401 &&
      error.getResponse().code === "AUTHENTICATION_REQUIRED",
  );
});
