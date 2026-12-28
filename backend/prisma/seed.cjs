const { promisify } = require("node:util");
const {
  randomBytes,
  randomUUID,
  scrypt: scryptCallback,
} = require("node:crypto");
const { resolve } = require("node:path");
const { Client } = require("pg");
const { config } = require("dotenv");
const { seedCarriers } = require("./seed-carriers.cjs");

config({ path: resolve(__dirname, "../../.env"), quiet: true });

// Development/demo only. Existing usernames are intentionally never modified:
// changing FULFILLOPS_DEMO_PASSWORD affects only accounts inserted by this run.

const scrypt = promisify(scryptCallback);
const SCRYPT_OPTIONS = Object.freeze({
  N: 32768,
  r: 8,
  p: 3,
  maxmem: 64 * 1024 * 1024,
});
const KEY_LENGTH = 32;
const DEFAULT_DEMO_PASSWORD = "FulfillOps-Demo-2026!";

const demoUsers = [
  { username: "coordinator01", role: "COORDINATOR" },
  { username: "warehouse01", role: "WAREHOUSE_STAFF" },
  { username: "driver01", role: "DRIVER" },
];

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derivedKey = await scrypt(password, salt, KEY_LENGTH, SCRYPT_OPTIONS);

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
    throw new Error("Demo seed is disabled when NODE_ENV=production.");
  }

  const connectionString =
    process.env.DATABASE_URL ??
    "postgresql://fulfillops:fulfillops_local@127.0.0.1:5432/fulfillops";
  const demoPassword =
    process.env.FULFILLOPS_DEMO_PASSWORD ?? DEFAULT_DEMO_PASSWORD;

  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 3000,
  });
  await client.connect();

  try {
    await client.query("BEGIN");
    const insertedUsers = [];
    const skippedUsers = [];

    for (const user of demoUsers) {
      const existing = await client.query(
        "SELECT username FROM users WHERE username = $1",
        [user.username],
      );

      if (existing.rowCount > 0) {
        skippedUsers.push(user.username);
        continue;
      }

      const passwordHash = await hashPassword(demoPassword);
      const inserted = await client.query(
        `
          INSERT INTO users (id, username, password_hash, role, active, created_at, updated_at)
          VALUES ($1, $2, $3, $4::user_role, TRUE, NOW(), NOW())
          ON CONFLICT (username) DO NOTHING
          RETURNING username
        `,
        [randomUUID(), user.username, passwordHash, user.role],
      );

      if (inserted.rowCount === 1) {
        insertedUsers.push(user.username);
      } else {
        skippedUsers.push(user.username);
      }
    }

    const insertedCarriers = await seedCarriers(client);
    await client.query("COMMIT");
    console.log(`Inserted ${insertedUsers.length} demo users.`);
    console.log(`Inserted ${insertedCarriers} demo carriers; existing carriers kept unchanged.`);
    if (skippedUsers.length > 0) {
      console.warn(
        `Kept existing users unchanged: ${skippedUsers.join(", ")}. ` +
          "Changing FULFILLOPS_DEMO_PASSWORD does not reset existing accounts.",
      );
    }
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error("Demo seed failed:", error.message);
  process.exitCode = 1;
});
