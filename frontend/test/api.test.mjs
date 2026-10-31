import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";

const source = await readFile(
  new URL("../src/shared/api/client.ts", import.meta.url),
  "utf8",
);
const js = stripTypeScriptTypes(source);
const { request, ApiError } = await import(
  `data:text/javascript;base64,${Buffer.from(js).toString("base64")}`
);
globalThis.location = { protocol: "http:" };
globalThis.document = { cookie: "fulfillops_csrf=csrf-value" };
globalThis.window = new EventTarget();

test("login sends JSON without requiring an existing CSRF token", async () => {
  let options;
  globalThis.fetch = async (_url, opts) => {
    options = opts;
    return new Response(JSON.stringify({ user: { role: "DRIVER" } }), {
      status: 200,
    });
  };
  const response = await request("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ username: "driver", password: "fake" }),
  });
  assert.equal(response.user.role, "DRIVER");
  assert.equal(options.headers.get("Content-Type"), "application/json");
  assert.equal(options.headers.get("X-CSRF-Token"), null);
  assert.equal(options.credentials, "same-origin");
});

test("logout sends CSRF cookie in header and accepts 204", async () => {
  let options;
  globalThis.fetch = async (_url, opts) => {
    options = opts;
    return new Response(null, { status: 204 });
  };
  assert.equal(
    await request("/api/auth/logout", { method: "POST" }),
    undefined,
  );
  assert.equal(options.headers.get("X-CSRF-Token"), "csrf-value");
});

test("unauthorized protected request reports session expiry", async () => {
  let expired = false;
  window.addEventListener(
    "fulfillops:session-expired",
    () => {
      expired = true;
    },
    { once: true },
  );
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        code: "AUTHENTICATION_REQUIRED",
        message: "Phiên đã hết hạn",
      }),
      { status: 401 },
    );
  await assert.rejects(
    request("/api/orders"),
    (error) =>
      error instanceof ApiError &&
      error.status === 401 &&
      error.code === "AUTHENTICATION_REQUIRED",
  );
  assert.equal(expired, true);
});

test("connection failures have a user-readable error", async () => {
  globalThis.fetch = async () => {
    throw new Error("network");
  };
  await assert.rejects(
    request("/api/auth/me"),
    (error) => error instanceof ApiError && error.status === 0,
  );
});
