import { Module } from "@nestjs/common";
import { DatabaseModule } from "./database/database.module";
import { AuthModule } from "./modules/auth/auth.module";
import { HealthModule } from "./modules/health/health.module";
import { OrdersModule } from "./modules/orders/orders.module";

@Module({
  imports: [DatabaseModule, HealthModule, AuthModule, OrdersModule],
})
export class AppModule {}