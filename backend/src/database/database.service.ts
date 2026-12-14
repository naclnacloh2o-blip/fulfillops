import { Injectable, OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

@Injectable()
export class DatabaseService
  extends PrismaClient
  implements OnModuleDestroy
{
  constructor() {
    const databaseUrl = new URL(
      process.env.DATABASE_URL ??
      "postgresql://fulfillops:fulfillops_local@127.0.0.1:5432/fulfillops",
    );
    // The Prisma adapter formats timestamps in UTC without an offset on writes.
    const options = databaseUrl.searchParams.get("options");
    databaseUrl.searchParams.set("options", options ? options + " -c timezone=UTC" : "-c timezone=UTC");

    super({
      adapter: new PrismaPg({ connectionString: databaseUrl.toString(), connectionTimeoutMillis: 3000 }),
    });
  }

  async checkConnection(): Promise<void> {
    await this.$queryRaw`SELECT 1`;
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
  }
}
