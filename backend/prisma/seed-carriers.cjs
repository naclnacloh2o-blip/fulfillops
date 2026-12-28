const { Client } = require("pg");
const { config } = require("dotenv");
const { resolve } = require("node:path");

const demoCarriers = [
  { code: "GHN", name: "Giao Hàng Nhanh" },
  { code: "GHTK", name: "Giao Hàng Tiết Kiệm" },
  { code: "VTP", name: "Viettel Post" },
];

async function seedCarriers(client) {
  let inserted = 0;
  for (const carrier of demoCarriers) {
    const result = await client.query(
      `INSERT INTO carriers (code, name, active)
       VALUES ($1, $2, TRUE)
       ON CONFLICT (code) DO NOTHING`,
      [carrier.code, carrier.name],
    );
    inserted += result.rowCount;
  }
  return inserted;
}

module.exports = { seedCarriers };

if (require.main === module) {
  config({ path: resolve(__dirname, "../../.env"), quiet: true });
  async function main() {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Demo seed is disabled when NODE_ENV=production.");
    }
    const client = new Client({
      connectionString: process.env.DATABASE_URL ??
        "postgresql://fulfillops:fulfillops_local@127.0.0.1:5432/fulfillops",
      connectionTimeoutMillis: 3000,
    });
    await client.connect();
    try {
      await client.query("BEGIN");
      const inserted = await seedCarriers(client);
      await client.query("COMMIT");
      console.log(`Inserted ${inserted} demo carriers; existing carriers kept unchanged.`);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      await client.end();
    }
  }
  main().catch((error) => {
    console.error("Carrier seed failed:", error.message);
    process.exitCode = 1;
  });
}
