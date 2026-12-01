const { DatabaseService } = require("../dist/src/database/database.service.js");
const { inspectCarrierReadiness } = require("../dist/src/database/carrier-preflight.js");

async function main() {
  if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL explicitly for the target database.");
  const db = new DatabaseService();
  try {
    const report = await db.$transaction(async (tx) => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      return inspectCarrierReadiness(tx);
    });
    console.log(JSON.stringify(report, null, 2));
    if (!report.ready) process.exitCode = 2;
  } finally {
    await db.$disconnect();
  }
}

main().catch((error) => {
  console.error("Carrier preflight failed:", error.code ?? error.name);
  process.exitCode = 1;
});
