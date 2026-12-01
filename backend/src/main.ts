import { NestFactory } from "@nestjs/core";
import type { NestExpressApplication } from "@nestjs/platform-express";
import { config } from "dotenv";
import { resolve } from "node:path";
import { AppModule } from "./app.module";

import { DatabaseService } from "./database/database.service";
import { inspectCarrierReadiness } from "./database/carrier-preflight";
import { deliveryRetryLimit, isCarrierMode } from "./modules/shared/carrier-mode";

config({ path: resolve(process.cwd(), "../.env"), quiet: true });

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  if (isCarrierMode()) {
    try {
      deliveryRetryLimit();
      const readiness = await inspectCarrierReadiness(app.get(DatabaseService));
      if (!readiness.ready) {
        const { trips, unresolvedLines, heldRecoveries, pendingIssuedRecoveries } = readiness;
        throw new Error(`Carrier preflight blocked: ${JSON.stringify({ trips, unresolvedLines, heldRecoveries, pendingIssuedRecoveries })}`);
      }
    } catch (error) {
      await app.close();
      throw error;
    }
  }
  app.useBodyParser("json", { limit: "2mb" });
  app.setGlobalPrefix("api");
  app.enableShutdownHooks();
  await app.listen(
    Number(process.env.PORT ?? 3000),
    process.env.HOST ?? "127.0.0.1",
  );
}

void bootstrap();
