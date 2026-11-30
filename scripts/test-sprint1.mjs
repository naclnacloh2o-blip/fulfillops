import { spawnSync } from "node:child_process";

const { AUTH_TEST_BASE_URL, AUTH_TEST_DATABASE_URL, AUTH_UI_REAL_BASE_URL } = process.env;
for (const [name, value] of Object.entries({ AUTH_TEST_BASE_URL, AUTH_UI_REAL_BASE_URL })) {
  if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(value ?? "")) {
    throw new Error(name + " must point to a local test server.");
  }
}
const database = new URL(AUTH_TEST_DATABASE_URL ?? "about:blank");
if (!["postgresql:", "postgres:"].includes(database.protocol) ||
    !["localhost", "127.0.0.1"].includes(database.hostname) ||
    !database.pathname.startsWith("/fulfillops_test")) {
  throw new Error("AUTH_TEST_DATABASE_URL must point to a disposable local fulfillops_test database.");
}
if (process.env.FULFILLOPS_TEST_ALLOW_WRITES !== "yes") {
  throw new Error("Set FULFILLOPS_TEST_ALLOW_WRITES=yes for the disposable application and database.");
}
const env = { ...process.env, TEST_BASE: AUTH_TEST_BASE_URL, TEST_DATABASE_URL: AUTH_TEST_DATABASE_URL };
const npm = process.platform === "win32" ? "npm.cmd" : "npm";
for (const args of [
  ["run", "test:unit", "--workspace=@fulfillops/backend"],
  ["run", "test:acceptance", "--workspace=@fulfillops/backend"],
  ["run", "test", "--workspace=@fulfillops/frontend"],
]) {
  const result = spawnSync(npm, args, { env, stdio: "inherit", shell: process.platform === "win32" });
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status ?? 1);
}
