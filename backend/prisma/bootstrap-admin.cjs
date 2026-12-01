const { promisify } = require("node:util");
const { randomBytes, randomUUID, scrypt: scryptCallback } = require("node:crypto");
const { resolve } = require("node:path");
const { Client } = require("pg");
const { config } = require("dotenv");

config({ path: resolve(__dirname, "../../.env"), quiet: true });

const scrypt = promisify(scryptCallback);
const SCRYPT_OPTIONS = Object.freeze({
  N: 32768,
  r: 8,
  p: 3,
  maxmem: 64 * 1024 * 1024,
});
const USERNAME_PATTERN = /^[a-z0-9._-]{3,50}$/;

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derivedKey = await scrypt(password, salt, 32, SCRYPT_OPTIONS);
  return [
    "scrypt",
    "v=1",
    `N=${SCRYPT_OPTIONS.N}`,
    `r=${SCRYPT_OPTIONS.r}`,
    `p=${SCRYPT_OPTIONS.p}`,
    `maxmem=${SCRYPT_OPTIONS.maxmem}`,
    `salt=${salt.toString("base64url")}`,
    `hash=${derivedKey.toString("base64url")}`,
  ].join("$");
}

async function main() {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Admin demo bootstrap is disabled in production.");
  }
  const username = (process.env.DEMO_ADMIN_USERNAME ?? "").trim().toLowerCase();
  const password = process.env.DEMO_ADMIN_PASSWORD ?? "";
  if (!USERNAME_PATTERN.test(username)) {
    throw new Error("DEMO_ADMIN_USERNAME must be 3-50 lowercase-safe characters.");
  }
  if (password.length < 12 || password.length > 128) {
    throw new Error("DEMO_ADMIN_PASSWORD must contain 12-128 characters.");
  }
  const connectionString =
    process.env.DATABASE_URL ??
    "postgresql://fulfillops:fulfillops_local@127.0.0.1:5432/fulfillops";
  const client = new Client({ connectionString, connectionTimeoutMillis: 3000 });
  await client.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1)", [721900772]);
    const eligibility = await client.query(`
      SELECT
        EXISTS (SELECT 1 FROM users WHERE role = 'ADMIN'::user_role) AS has_admin,
        EXISTS (SELECT 1 FROM audit_logs WHERE action = 'ADMIN_BOOTSTRAPPED') AS has_marker
    `);
    if (eligibility.rows[0].has_admin || eligibility.rows[0].has_marker) {
      await client.query("COMMIT");
      console.log("Admin bootstrap already completed; no account changed.");
      return;
    }
    const duplicate = await client.query(
      "SELECT id FROM users WHERE lower(username) = $1 LIMIT 1",
      [username],
    );
    if (duplicate.rowCount > 0) {
      throw new Error("DEMO_ADMIN_USERNAME already belongs to a non-Admin account.");
    }
    const userId = randomUUID();
    const passwordHash = await hashPassword(password);
    await client.query(
      `
        INSERT INTO users
          (id, username, password_hash, role, active, version, created_at, updated_at)
        VALUES ($1, $2, $3, 'ADMIN'::user_role, TRUE, 1, NOW(), NOW())
      `,
      [userId, username, passwordHash],
    );
    await client.query(
      `
        INSERT INTO audit_logs
          (id, actor_id, action, entity_type, entity_id, after_state, created_at)
        VALUES
          ($1, NULL, 'ADMIN_BOOTSTRAPPED', 'USER', $2,
           jsonb_build_object('username', $3::text, 'role', 'ADMIN', 'active', TRUE, 'version', 1),
           NOW())
      `,
      [randomUUID(), userId, username],
    );
    await client.query("COMMIT");
    console.log(`Bootstrapped Admin account: ${username}.`);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error("Admin bootstrap failed:", error.message);
  process.exitCode = 1;
});
